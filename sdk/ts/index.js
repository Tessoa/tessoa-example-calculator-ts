// The part of @tessoa/plugin-sdk that runs in a plugin's script: web pages.
//
// `defineWebPage(kind, definition)` defines a page whose `[[pages]]` entry
// names a `web` file. It is written on top of `tessoa.pages.define` and is
// bundled into dist/plugin.js with the plugin's own code, so it works with
// whatever runner the user has:
//
// - tessoa shows the web content and keeps only the title and the state of
//   the page; what `render` describes is not drawn.
// - A tessoa or a runner that does not know web pages opens the page as one
//   drawn from its tree. The render below is for that case: one line that
//   says the page needs a newer tessoa.
//
// Between the web content and the plugin travels JSON text. The web library
// (`@tessoa/plugin-sdk/web`) and this file agree on a few messages whose
// `type` starts with "sdk."; everything else is the plugin's own:
//
//   web -> plugin   sdk.hello   the content has loaded (again, after a reload)
//                   sdk.state   the value tessoa keeps for the page
//                   sdk.call    one of the common errands below, by name
//   plugin -> web   sdk.welcome the answer to sdk.hello, with the kept value
//                   sdk.reply   the answer to an sdk.call
//                   sdk.files-dropped  files dropped on the content, as
//                               references issued to this plugin
//
// The errands (`storage.get`, `net.fetch`, `refs.read`, `openUrl`, ...) call
// the plugin interface from here, so the runner checks them against the
// manifest like any other call: the web content gains nothing the plugin
// does not already have.

/** The page event tessoa uses for files dropped on web content. */
export const WEB_DROP_ZONE = "tessoa.web-drop";

/** What tessoa delivers to web content at most, as JSON text. */
const MESSAGE_LIMIT = 1024 * 1024;

const FALLBACK = {
  en: "This page needs a newer version of tessoa.",
  zh: "此页需要更新版本的 tessoa。",
  ja: "このページには新しいバージョンの tessoa が必要です。",
  de: "Diese Seite braucht eine neuere Version von tessoa.",
};

const OPEN_TITLE = {
  en: "Open in the browser?",
  zh: "在浏览器中打开？",
  ja: "ブラウザーで開きますか？",
  de: "Im Browser öffnen?",
};

const OPEN_OK = { en: "Open", zh: "打开", ja: "開く", de: "Öffnen" };
const CANCEL = { en: "Cancel", zh: "取消", ja: "キャンセル", de: "Abbrechen" };

function language() {
  try {
    const l = tessoa.ui.language();
    return Object.prototype.hasOwnProperty.call(FALLBACK, l) ? l : "en";
  } catch (_) {
    return "en";
  }
}

function utf8Length(text) {
  return new TextEncoder().encode(text).length;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Bytes as base64, for the errands that carry bytes in JSON. */
export function toBase64(bytes) {
  let out = "";
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += B64[n >> 18] + B64[(n >> 12) & 63] + "==";
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + "=";
  }
  return out;
}

/** Base64 as bytes; throws on anything that is not base64. */
export function fromBase64(text) {
  const clean = String(text).replace(/=+$/, "");
  if (/[^A-Za-z0-9+/]/.test(clean) || clean.length % 4 === 1) throw new TypeError("not base64");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let at = 0;
  for (const c of clean) {
    value = (value << 6) | B64.indexOf(c);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (value >> bits) & 255;
    }
  }
  return out;
}

function errorOf(e) {
  if (e && typeof e === "object") {
    const out = { name: String(e.name || "Error"), message: String(e.message || e) };
    if (typeof e.kind === "string") out.kind = e.kind;
    return out;
  }
  return { name: "Error", message: String(e) };
}

function text(value, what) {
  if (typeof value !== "string") throw new TypeError(`${what} must be a string`);
  return value;
}

function info(refs) {
  return tessoa.refs.info(refs).map((r) => ({
    ref: r.ref,
    name: r.name,
    size: r.size,
    modifiedMs: r.modifiedMs,
    isDir: r.isDir,
    exists: r.exists,
  }));
}

// The common errands, by the name the web library sends. Each one is a call
// the plugin could make itself; the runner checks it against the manifest.
const ERRANDS = {
  "storage.get"(a) {
    const b = tessoa.storage.get(text(a.key, "key"));
    return b === undefined ? null : new TextDecoder().decode(b);
  },
  "storage.set"(a) {
    tessoa.storage.set(text(a.key, "key"), new TextEncoder().encode(text(a.value, "value")));
    return null;
  },
  "storage.remove"(a) {
    tessoa.storage.remove(text(a.key, "key"));
    return null;
  },
  "storage.keys"() {
    return tessoa.storage.keys();
  },
  async "net.fetch"(a) {
    const init = {};
    if (typeof a.method === "string") init.method = a.method;
    if (a.headers && typeof a.headers === "object") init.headers = a.headers;
    if (typeof a.body === "string") init.body = a.body;
    else if (typeof a.bodyBase64 === "string") init.body = fromBase64(a.bodyBase64);
    if (typeof a.timeoutMs === "number") init.timeoutMs = a.timeoutMs;
    const r = await tessoa.net.fetch(text(a.url, "url"), init);
    const out = { status: r.status, ok: r.ok, url: r.url, headers: r.headers };
    if (a.as === "base64") out.body = toBase64(r.body);
    else out.body = await r.text();
    return out;
  },
  async "files.pick"(a) {
    const options = {};
    if (typeof a.title === "string") options.title = a.title;
    if (Array.isArray(a.extensions)) options.extensions = a.extensions.map(String);
    if (a.multiple) options.multiple = true;
    const refs = await tessoa.files.pickFiles(options);
    return refs.length ? info(refs) : [];
  },
  "refs.info"(a) {
    if (!Array.isArray(a.refs)) throw new TypeError("refs must be an array of file references");
    return info(a.refs.map(Number));
  },
  "refs.read"(a) {
    const ref = Number(a.ref);
    const bytes =
      a.offset !== undefined || a.maxLen !== undefined
        ? tessoa.refs.read(ref, Number(a.offset ?? 0), Number(a.maxLen ?? MESSAGE_LIMIT))
        : tessoa.refs.readAll(ref);
    return a.as === "base64" ? toBase64(bytes) : new TextDecoder().decode(bytes);
  },
  "ui.confirm"(a) {
    return tessoa.ui.confirm(
      text(a.title, "title"),
      text(a.body ?? "", "body"),
      a.ok === undefined ? undefined : text(a.ok, "ok"),
      a.cancel === undefined ? undefined : text(a.cancel, "cancel"),
    );
  },
  "ui.notify"(a) {
    tessoa.ui.notify(text(a.title, "title"), text(a.body ?? "", "body"));
    return null;
  },
  // A web address goes to the browser only after the user says so. A message
  // from web content is not something the user did (the content can send one
  // whenever it likes), so the runner refuses `ui.open-url` while one is
  // handled. The question below is drawn by tessoa with the whole address;
  // the answer is the user's action, and tessoa then offers the address the
  // way it offers every plugin's.
  async openUrl(a) {
    const url = text(a.url, "url");
    const l = language();
    const yes = await tessoa.ui.confirm(OPEN_TITLE[l], url, OPEN_OK[l], CANCEL[l]);
    if (!yes) return false;
    tessoa.ui.openUrl(url);
    return true;
  },
  "clipboard.writeText"(a) {
    tessoa.clipboard.writeText(text(a.text, "text"));
    return null;
  },
};

/** The names of the common errands the web library can ask for. */
export const ERRAND_NAMES = Object.freeze(Object.keys(ERRANDS));

function errandsOf(choice) {
  if (choice === false) return new Map();
  if (choice === undefined || choice === true) return new Map(Object.entries(ERRANDS));
  if (Array.isArray(choice)) {
    const out = new Map();
    for (const name of choice) {
      if (!Object.prototype.hasOwnProperty.call(ERRANDS, name)) {
        throw new TypeError(`defineWebPage: there is no errand ${JSON.stringify(name)}; the names are ${ERRAND_NAMES.join(", ")}`);
      }
      out.set(name, ERRANDS[name]);
    }
    return out;
  }
  throw new TypeError("defineWebPage: errands is true, false or a list of errand names");
}

class WebPage {
  constructor(kind, id, args) {
    /** The page kind, the id of its [[pages]] entry. */
    this.kind = kind;
    /** The page's id, as the plugin interface numbers pages. */
    this.id = id;
    /** What `tessoa.pagesHost.open` passed; undefined otherwise. */
    this.args = args;
    /** What the web content last kept with `tessoa.page.setState`. */
    this.state = undefined;
    /** Whether the web content has loaded since the page opened or reloaded. */
    this.ready = false;
    /** The plugin's own values for this page; the SDK never touches them. */
    this.data = {};
    this._title = undefined;
  }

  /** Send a value JSON can hold to the web content; at most 1 MiB as JSON. */
  post(message) {
    const t = JSON.stringify(message);
    if (t === undefined) throw new TypeError("WebPage.post: the message cannot be written as JSON");
    if (utf8Length(t) > MESSAGE_LIMIT) throw new RangeError("WebPage.post: the message is larger than 1 MiB");
    if (!tessoa.webHost) return; // A runner that does not know web pages: there is no content to tell.
    tessoa.webHost.post(this.id, t);
  }

  /** The title on the page's tab, until the next one. */
  setTitle(title) {
    this._title = String(title);
  }
}

function fallback(def, page, lang) {
  const h = tessoa.pages.h;
  const line = typeof def.fallback === "string" ? def.fallback : FALLBACK[lang];
  // The zone carries the files tessoa drops on the web content: their event
  // goes to the handler of the node with this key. tessoa does not draw the
  // tree of a web page, so it only shows where the page is drawn from it.
  return h(
    "drop-zone",
    { key: WEB_DROP_ZONE, accepts: "files", onDropFiles: (files) => dropped(def, page, files) },
    h("text", { key: "tessoa.web-fallback" }, line),
  );
}

function dropped(def, page, refs) {
  const files = info(refs);
  if (typeof def.onFilesDropped === "function" && def.onFilesDropped(page, files) === false) return;
  page.post({ type: "sdk.files-dropped", files });
}

/**
 * Define a web page under the id of its `[[pages]]` entry, which names a
 * `web` file. Call it when the script loads, once per kind. Every field of
 * `definition` may be left out; `defineWebPage("main", {})` serves web
 * content that only uses the common errands.
 */
export function defineWebPage(kind, definition) {
  if (typeof kind !== "string" || kind === "") {
    throw new TypeError("defineWebPage: the kind is the id of a [[pages]] entry in plugin.toml");
  }
  const def = definition || {};
  const errands = errandsOf(def.errands);

  async function call(page, msg) {
    const id = msg.id;
    const op = msg.op;
    let reply;
    try {
      const run = errands.get(op);
      if (!run) {
        const why = Object.prototype.hasOwnProperty.call(ERRANDS, op)
          ? `this page does not offer the errand ${JSON.stringify(op)}`
          : `there is no errand ${JSON.stringify(op)}`;
        throw Object.assign(new Error(why), { kind: "not-offered" });
      }
      const value = await run(msg.args && typeof msg.args === "object" ? msg.args : {}, page);
      reply = { type: "sdk.reply", id, ok: true, value: value === undefined ? null : value };
    } catch (e) {
      reply = { type: "sdk.reply", id, ok: false, error: errorOf(e) };
    }
    const t = JSON.stringify(reply);
    if (t === undefined || utf8Length(t) > MESSAGE_LIMIT) {
      reply = {
        type: "sdk.reply",
        id,
        ok: false,
        error: { name: "Error", kind: "too-large", message: "the answer is larger than a message to web content can be (1 MiB)" },
      };
    }
    page.post(reply);
  }

  function sdk(page, msg) {
    switch (msg.type) {
      case "sdk.hello":
        page.ready = true;
        page.post({ type: "sdk.welcome", v: 1, page: page.id, state: page.state === undefined ? null : page.state });
        if (typeof def.onWebReady === "function") return def.onWebReady(page);
        return undefined;
      case "sdk.state":
        page.state = msg.state === undefined ? null : msg.state;
        return undefined;
      case "sdk.call":
        return call(page, msg);
      default:
        tessoa.log.warn(`web page ${kind}: the web content sent ${JSON.stringify(msg.type)}, which this SDK does not know`);
        return undefined;
    }
  }

  tessoa.pages.define(kind, {
    open(o) {
      const page = new WebPage(kind, o.page, o.args);
      const saved = o.state;
      if (saved && typeof saved === "object" && Object.prototype.hasOwnProperty.call(saved, "web")) {
        page.state = saved.web;
        if (typeof def.open === "function") def.open(page, saved.data);
      } else if (typeof def.open === "function") {
        def.open(page, undefined);
      }
      return page;
    },
    render(page) {
      return fallback(def, page, language());
    },
    save(page) {
      const out = {};
      if (page.state !== undefined && page.state !== null) out.web = page.state;
      if (typeof def.save === "function") {
        const data = def.save(page);
        if (data !== undefined) out.data = data;
      }
      return Object.keys(out).length ? out : undefined;
    },
    title(page) {
      if (typeof def.title === "function") return def.title(page);
      return page._title;
    },
    onActivated(page, visible) {
      if (typeof def.onActivated === "function") def.onActivated(page, visible);
    },
    onMessage(page, data) {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch (e) {
        tessoa.log.warn(`web page ${kind}: a message from the web content is not JSON: ${e.message}`);
        return undefined;
      }
      if (msg && typeof msg === "object" && typeof msg.type === "string" && msg.type.startsWith("sdk.")) {
        return sdk(page, msg);
      }
      if (typeof def.onMessage === "function") return def.onMessage(page, msg);
      tessoa.log.warn(`web page ${kind}: the web content sent a message and the page has no onMessage`);
      return undefined;
    },
    close(page) {
      if (typeof def.close === "function") def.close(page);
    },
  });
}
