// @tessoa/plugin-sdk/web-mock: a stand-in for tessoa in a plain browser.
//
//   import { mock } from "@tessoa/plugin-sdk/web-mock";   // first
//   import { tessoa } from "@tessoa/plugin-sdk/web";
//
// It puts a `window.tessoaHost` in place, as tessoa does in a web page, unless
// one is already there: the CSS variables of tessoa's light theme, the hello
// answered with `mock.state`, the common errands answered from memory (or by
// the browser where it has the same thing: fetch, confirm, the clipboard),
// tessoa's menu and tooltip drawn as plain elements. Messages meant for the
// plugin go to `mock.onMessage`, which plays the plugin: answer with
// `mock.post(...)`.
//
// What it cannot stand in for is the real thing around the page: the hole in
// tessoa's window, input, the offline gates. Those need tessoa.

const THEMES = {
  light: {
    scheme: "light",
    style: "flat",
    vars: {
      "--tessoa-bg": "#f8f9fb",
      "--tessoa-surface": "#ffffff",
      "--tessoa-text": "#1b2027",
      "--tessoa-text-dim": "#5f6b7a",
      "--tessoa-accent": "#3b7fd4",
      "--tessoa-danger": "#d14343",
      "--tessoa-border": "#d7dce3",
      "--tessoa-radius": "6px",
      "--tessoa-font-family": 'system-ui, "Segoe UI", sans-serif',
      "--tessoa-font-size": "14px",
    },
  },
  dark: {
    scheme: "dark",
    style: "flat",
    vars: {
      "--tessoa-bg": "#282c34",
      "--tessoa-surface": "#30353f",
      "--tessoa-text": "#dfe3ea",
      "--tessoa-text-dim": "#9aa3b0",
      "--tessoa-accent": "#61afef",
      "--tessoa-danger": "#e06c75",
      "--tessoa-border": "#434956",
      "--tessoa-radius": "6px",
      "--tessoa-font-family": 'system-ui, "Segoe UI", sans-serif',
      "--tessoa-font-size": "14px",
    },
  },
};

const pluginListeners = new Set();
const hostListeners = new Set();
let env = { theme: THEMES.light, language: "en", scale: 1 };

function later(f) {
  setTimeout(f, 0);
}

function copy(v) {
  return v === undefined || v === null ? null : JSON.parse(JSON.stringify(v));
}

function each(set, value) {
  for (const f of Array.from(set)) {
    try {
      f(value);
    } catch (err) {
      later(() => {
        throw err;
      });
    }
  }
}

function paint() {
  const el = document.documentElement;
  if (!el) return;
  const t = env.theme;
  for (const k of Object.keys(t.vars)) el.style.setProperty(k, String(t.vars[k]));
  el.style.colorScheme = t.scheme;
  el.setAttribute("data-tessoa-theme", t.scheme);
  el.setAttribute("data-tessoa-style", t.style);
  el.lang = env.language;
}

function toHost(op, fields) {
  const m = Object.assign({ v: 1, from: "host", op }, fields);
  later(() => each(hostListeners, Object.freeze(copy(m))));
}

// ---- tessoa's menu and tooltip, drawn plainly ----
let menuEl = null;
let menuReq = null;
function closeMenu(picked) {
  if (!menuEl) return;
  const req = menuReq;
  menuEl.remove();
  menuEl = null;
  menuReq = null;
  if (picked === null) toHost("menu-closed", { req });
  else toHost("menu-picked", { req, id: picked });
}

function drawMenu(req, x, y, items) {
  closeMenu(null);
  if (typeof mock.onMenu === "function") {
    const picked = mock.onMenu(items, { x, y });
    toHost(picked === null || picked === undefined ? "menu-closed" : "menu-picked", picked == null ? { req } : { req, id: String(picked) });
    return;
  }
  const el = document.createElement("div");
  el.setAttribute("role", "menu");
  Object.assign(el.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    zIndex: "2147483647",
    minWidth: "10em",
    padding: "4px",
    background: "var(--tessoa-surface)",
    color: "var(--tessoa-text)",
    border: "1px solid var(--tessoa-border)",
    borderRadius: "var(--tessoa-radius)",
    boxShadow: "0 4px 16px rgba(0,0,0,.2)",
    font: "inherit",
  });
  for (const i of items) {
    const row = document.createElement("div");
    row.setAttribute("role", "menuitem");
    row.textContent = `${i.checked ? "• " : ""}${i.label}`;
    Object.assign(row.style, {
      padding: "4px 10px",
      borderRadius: "4px",
      opacity: i.disabled ? "0.5" : "1",
      color: i.danger ? "var(--tessoa-danger)" : "inherit",
      borderBottom: i.separatorAfter ? "1px solid var(--tessoa-border)" : "0",
    });
    if (!i.disabled) {
      row.addEventListener("mouseenter", () => (row.style.background = "color-mix(in srgb, var(--tessoa-accent) 18%, transparent)"));
      row.addEventListener("mouseleave", () => (row.style.background = ""));
      row.addEventListener("click", (e) => {
        e.stopPropagation();
        closeMenu(i.id);
      });
    }
    el.appendChild(row);
  }
  menuEl = el;
  menuReq = req;
  document.body.appendChild(el);
}

let tipEl = null;
function drawTip(rect, text) {
  hideTip();
  if (!text) return;
  const el = document.createElement("div");
  el.textContent = text;
  Object.assign(el.style, {
    position: "fixed",
    left: `${rect[0]}px`,
    top: `${rect[1] + rect[3] + 6}px`,
    zIndex: "2147483647",
    padding: "4px 8px",
    maxWidth: "24em",
    background: "var(--tessoa-surface)",
    color: "var(--tessoa-text)",
    border: "1px solid var(--tessoa-border)",
    borderRadius: "var(--tessoa-radius)",
    boxShadow: "0 2px 8px rgba(0,0,0,.18)",
    pointerEvents: "none",
  });
  tipEl = el;
  document.body.appendChild(el);
}

function hideTip() {
  if (tipEl) tipEl.remove();
  tipEl = null;
}

// ---- The plugin's side: the SDK messages and the common errands ----
function answer(id, run) {
  Promise.resolve()
    .then(run)
    .then(
      (value) => mock.post({ type: "sdk.reply", id, ok: true, value: value === undefined ? null : value }),
      (e) =>
        mock.post({
          type: "sdk.reply",
          id,
          ok: false,
          error: { name: String((e && e.name) || "Error"), kind: e && e.kind, message: String((e && e.message) || e) },
        }),
    );
}

function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

const ERRANDS = {
  "storage.get": (a) => (mock.storage.has(a.key) ? mock.storage.get(a.key) : null),
  "storage.set": (a) => {
    mock.storage.set(a.key, String(a.value));
    return null;
  },
  "storage.remove": (a) => {
    mock.storage.delete(a.key);
    return null;
  },
  "storage.keys": () => Array.from(mock.storage.keys()).sort(),
  "net.fetch": async (a) => {
    const r = await fetch(a.url, { method: a.method, headers: a.headers, body: a.body });
    const headers = Array.from(r.headers.entries());
    const body = a.as === "base64" ? base64(new Uint8Array(await r.arrayBuffer())) : await r.text();
    return { status: r.status, ok: r.ok, url: r.url, headers, body };
  },
  "files.pick": () => mock.files.map(({ ref, name, text }) => ({ ref, name, size: text.length, modifiedMs: 0, isDir: false, exists: true })),
  "refs.info": (a) =>
    mock.files
      .filter((f) => a.refs.includes(f.ref))
      .map(({ ref, name, text }) => ({ ref, name, size: text.length, modifiedMs: 0, isDir: false, exists: true })),
  "refs.read": (a) => {
    const f = mock.files.find((x) => x.ref === a.ref);
    if (!f) throw Object.assign(new Error("not a reference of this plugin"), { name: "FilesError", kind: "not-allowed" });
    return a.as === "base64" ? base64(new TextEncoder().encode(f.text)) : f.text;
  },
  "ui.confirm": (a) => window.confirm(`${a.title}\n\n${a.body || ""}`),
  "ui.notify": (a) => {
    console.info(`[notify] ${a.title}: ${a.body || ""}`);
    return null;
  },
  openUrl: (a) => {
    if (!window.confirm(`Open in the browser?\n\n${a.url}`)) return false;
    window.open(a.url, "_blank", "noopener");
    return true;
  },
  "clipboard.writeText": async (a) => {
    await navigator.clipboard.writeText(a.text);
    return null;
  },
};

function fromPage(data) {
  mock.sent.push(copy(data));
  if (data && typeof data === "object" && data.type === "sdk.hello") {
    mock.post({ type: "sdk.welcome", v: 1, page: 1, state: mock.state === undefined ? null : copy(mock.state) });
    if (typeof mock.onWebReady === "function") later(() => mock.onWebReady());
    return;
  }
  if (data && typeof data === "object" && data.type === "sdk.state") {
    mock.state = copy(data.state);
    return;
  }
  if (data && typeof data === "object" && data.type === "sdk.call") {
    const own = mock.errands[data.op];
    const run = typeof own === "function" ? own : ERRANDS[data.op];
    if (!run) {
      answer(data.id, () => {
        throw Object.assign(new Error(`there is no errand ${JSON.stringify(data.op)}`), { kind: "not-offered" });
      });
    } else {
      answer(data.id, () => run(data.args || {}));
    }
    return;
  }
  if (typeof mock.onMessage === "function") mock.onMessage(copy(data));
}

/** The controls of the stand-in. */
export const mock = {
  /** What the page kept with setState; set it before the page loads to start from a value. */
  state: null,
  /** The plugin's storage, as text. */
  storage: new Map(),
  /** Files the errands know: { ref, name, text }; files.pick offers them all. */
  files: [],
  /** Every message the page sent to the plugin, in order. */
  sent: [],
  /** Errands of your own, by name, in place of the ones above: (args) => value. */
  errands: {},
  /** Plays the plugin: a message the page sent with tessoa.send. */
  onMessage: null,
  /** Called once the page's hello is answered, like the plugin's onWebReady. */
  onWebReady: null,
  /** Answers tessoa's menu without drawing it: (items, point) => id or null. */
  onMenu: null,
  /** Send a message to the page, as the plugin's page.post does. */
  post(message) {
    const m = copy(message);
    later(() => each(pluginListeners, m));
  },
  /** Drop files on the page: they arrive as sdk.files-dropped. */
  dropFiles(files) {
    this.files.push(...files.filter((f) => !this.files.some((g) => g.ref === f.ref)));
    this.post({
      type: "sdk.files-dropped",
      files: files.map(({ ref, name, text }) => ({ ref, name, size: text.length, modifiedMs: 0, isDir: false, exists: true })),
    });
  },
  /** Switch to "light", "dark", or a theme of your own { scheme, style, vars }. */
  setTheme(theme) {
    env.theme = typeof theme === "string" ? THEMES[theme] || THEMES.light : theme;
    paint();
    window.dispatchEvent(new CustomEvent("tessoa:theme", { detail: copy(env.theme) }));
    toHost("theme", { theme: copy(env.theme) });
  },
  /** Switch the interface language: en, zh, ja or de. */
  setLanguage(language) {
    env.language = String(language);
    paint();
    window.dispatchEvent(new CustomEvent("tessoa:language", { detail: env.language }));
    toHost("language", { language: env.language });
  },
  /** Change the scale tessoa reports. */
  setScale(scale) {
    env.scale = Number(scale);
    window.dispatchEvent(new CustomEvent("tessoa:scale", { detail: env.scale }));
    toHost("scale", { scale: env.scale });
  },
};

function install() {
  if (typeof window === "undefined" || window.tessoaHost) return;
  paint();
  if (!document.documentElement) document.addEventListener("DOMContentLoaded", paint, { once: true });
  document.addEventListener("pointerdown", (e) => {
    if (menuEl && !menuEl.contains(e.target)) closeMenu(null);
  });
  document.addEventListener("keydown", (e) => {
    if (menuEl && e.key === "Escape") closeMenu(null);
  });
  Object.defineProperty(window, "tessoaHost", {
    configurable: false,
    enumerable: false,
    writable: false,
    value: Object.freeze({
      version: 1,
      post(data) {
        const text = JSON.stringify(data);
        if (text === undefined) throw new TypeError("tessoaHost.post: the message cannot be written as JSON");
        fromPage(JSON.parse(text));
      },
      onMessage(f) {
        pluginListeners.add(f);
        return () => pluginListeners.delete(f);
      },
      info: Object.freeze({ plugin: "mock", kind: "mock", dev: true }),
      request(op, fields) {
        const f = fields || {};
        if (op === "menu") drawMenu(f.req, f.x, f.y, f.items || []);
        else if (op === "tip") drawTip(f.rect, f.text);
        else if (op === "tip-hide") hideTip();
        else if (op === "log") (console[f.level === "debug" ? "debug" : f.level] || console.log)(`[tessoa log] ${f.text}`);
        else if (op === "focus-out" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      },
      onHost(f) {
        hostListeners.add(f);
        return () => hostListeners.delete(f);
      },
      get theme() {
        return copy(env.theme);
      },
      get language() {
        return env.language;
      },
      get scale() {
        return env.scale;
      },
    }),
  });
}

install();
