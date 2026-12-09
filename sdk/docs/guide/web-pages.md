# Web pages

A web page is a page whose content is a small website the plugin brings:
HTML, CSS and scripts, shown by tessoa in a browser view in place of a tree
of nodes. Use one for what nodes cannot draw: a chart, a canvas, rich text
being edited, a JavaScript library that already does the job.

Write a page of nodes first ([pages.md](pages.md)). It looks and behaves
like tessoa (the user's component style, the keyboard, Vim keys), costs
next to no memory and works everywhere tessoa runs. A web page costs tens of
megabytes for the browser processes, looks only roughly like tessoa, has no
Vim keys, and is shown on Windows only, with tessoa 0.33.1 or later; on
other systems and older versions it shows one line asking for a newer
tessoa.

| Example | What it shows |
|---|---|
| `examples/md-notes-web-ts` | An editor and a preview of Markdown; the note in the plugin's storage, a layout picker (`<t-select>`), buttons with tooltips (`data-tip`), files dropped on the editor, links opened in the browser. |

## A web page in a few files

`tessoa-plugin new <dir> --lang ts --web --id <id>` (or `init --lang ts
--web` in a project made from the template) starts one:

```
plugin.toml          the page, with web = "dist/web/index.html"
src/plugin.ts        the plugin behind the page: defineWebPage("main", {})
web/index.html       the page
web/app.ts           its script: import { tessoa } from "@tessoa/plugin-sdk/web"
web/app.css          its styles, after @tessoa/plugin-sdk/kit.css
tests/scenarios/     scenarios for the plugin side
```

`npm run build` bundles `src/plugin.ts` into `dist/plugin.js` and the page
into `dist/web` (index.html, app.js, app.css). The manifest names the built
page:

```toml
[[pages]]
id = "main"
title = "Notes"
single = true
web = "dist/web/index.html"
```

## The web root

The directory of the `web` file is the web root. The page loads the files
under it, and nothing else: not `plugin.toml`, not the plugin's script, not
the files of another plugin, not the network. Keep it to what the page
needs: the bundled script, the styles, fonts and pictures. `check` refuses a
web root of more than 2000 files; while a plugin is in development, tessoa
reloads the page when a file in it changes, and it looks at no more than
that.

## The page and its plugin

Behind every web page is the plugin, as for any page: tessoa opens the page
through it, keeps its title and its state, and closes it. `defineWebPage`
from `@tessoa/plugin-sdk` defines the plugin's side; the web library,
`@tessoa/plugin-sdk/web`, is the page's side. They talk in messages of JSON,
at most 1 MiB each.

```ts
// src/plugin.ts
import { defineWebPage } from "@tessoa/plugin-sdk";

defineWebPage("main", {
  onWebReady(page) {
    page.post({ type: "hello", at: Date.now() });   // the page has loaded
  },
  async onMessage(page, message) {
    if (message.type === "fetch-readme") {
      const r = await tessoa.net.fetch(message.url);  // the plugin's permissions
      page.post({ type: "readme", text: await r.text() });
    }
  },
});
```

```ts
// web/app.ts
import { tessoa } from "@tessoa/plugin-sdk/web";

tessoa.onMessage((m) => {
  if (m.type === "readme") show(m.text);
});
document.querySelector("#load")!.addEventListener("click", () =>
  tessoa.send({ type: "fetch-readme", url: "https://api.example.com/readme" }),
);
```

- The page says hello when it has loaded, and again after every reload (a
  change in development, a crash of the browser process, a page tessoa set
  aside to save memory). The plugin answers with the page's state and then
  calls `onWebReady(page)`: send what the page shows from there, not from
  `open`.
- `tessoa.page.setState(value)` keeps a value with the session, at most
  16 KiB as JSON; after a restart or a reload it is `tessoa.page.state`, once
  `tessoa.ready` has settled. Call it as often as you like: it is sent at most
  every 100 ms. Keep what every window shares in the plugin's storage
  instead.
- `page.post(message)` sends to the page; `tessoa.onMessage` hears it.
  `tessoa.send(message)` sends to the plugin; `onMessage(page, message)`
  hears it. Messages whose `type` starts with `sdk.` belong to the SDK.
- A message from the page is not something the user did: the page can send
  one whenever it likes. What the interface allows only in a user's action,
  such as offering a web address, is done through tessoa (see `openUrl`).
- `page.setTitle(text)` names the tab; `page.data` holds the plugin's own
  values for the page; `save(page)` keeps a value beside the page's state.

## Common errands

The web library can ask the plugin for the things a page usually needs,
without a line in `src/plugin.ts`. Each one is a call the plugin makes, with
the permissions in `plugin.toml`: the page gains nothing the plugin does not
have.

| In the page | What the plugin does | Permission |
|---|---|---|
| `tessoa.storage.get(key)`, `set(key, text)`, `remove(key)`, `keys()` | The plugin's storage, as text | none |
| `tessoa.net.fetch(url, init)` | `tessoa.net.fetch`; resolves to `{ status, ok, url, headers, body }`, the body as text, or as base64 with `as: "base64"` | the website under `net` |
| `tessoa.net.fetchAsObjectUrl(url)` | The same, as a `blob:` address for `<img src>` | the website under `net` |
| `tessoa.files.pick({ title, extensions, multiple })` | tessoa's file picker; resolves to the picked files as references | none |
| `tessoa.refs.info(refs)`, `tessoa.refs.read(ref, as)` | Describe or read a file the plugin was given, as text or as base64 | `read-selected` to read |
| `tessoa.ui.confirm(title, body)`, `tessoa.ui.notify(title, body)` | tessoa's question on the page, a notification | none |
| `tessoa.openUrl(url)` | tessoa asks the user, with the whole address, then offers it to the browser | none |
| `tessoa.clipboard.writeText(text)` | Puts text on the clipboard | `clipboard.write` |

Each returns a promise; a refused call rejects with an error whose `kind` is
the plugin interface's (`not-allowed`, `permission-denied`, ...).
`errands: false` in the definition turns them off, `errands: ["storage.get"]`
keeps only those named.

`openUrl` asks twice in a way: the page asks the plugin, tessoa shows the
question with the whole address, and when the user says yes, tessoa offers
the address as it does for every plugin. The page cannot open a browser on
its own.

## Files dropped on the page

The page never gets the files themselves. An element with `data-drop-files`
takes files dragged onto it (`kit.css` marks it while they are over it); the
files go to the plugin as references, and come back to the page:

```ts
tessoa.onFilesDropped(async ({ files, x, y }) => {
  for (const f of files) insert(await tessoa.refs.read(f.ref));   // needs read-selected
});
```

`x` and `y` are where the drop was, in CSS pixels. While files are dragged,
the page sees the type `application/x-tessoa-files` and, on the drop, how
many there are; nothing else.

## Menus and tooltips

The browser's own pop-ups are windows above tessoa: the list of a select
element, the tooltip of a title attribute, the pickers of date, time and
colour inputs, the suggestions of a datalist. They would cover tessoa's menus
and dialogs. Use what tessoa draws instead:

```html
<t-select id="layout">
  <t-option value="both">Editor and preview</t-option>
  <t-option value="editor">Editor only</t-option>
</t-select>
<button data-tip="Insert a link at the cursor">Link</button>
```

- `<t-select>` opens tessoa's menu below it. It has `value`, `name` (it takes
  part in forms), `disabled`, `selectedIndex`, and fires `input` and
  `change`. The arrow keys change the choice; Enter, Space and Alt+Down open
  the list.
- `data-tip` shows tessoa's tooltip below the element while the pointer is
  on it.
- `tessoa.menu.show({ x, y, items })` opens tessoa's menu at a point of the
  page and resolves to the chosen id, or null; `tessoa.tip.show(element, text)`
  and `tessoa.tip.hide()` show a tooltip by hand.
- A right click shows no menu unless the page asks for one with
  `tessoa.menu.show` in its `contextmenu` handler.

Date, time and colour inputs and datalists have no replacement yet; they
work, and cover tessoa's menus while open.

## The look

tessoa writes its colours, radius and font on the page's root element and
keeps them up to date: `--tessoa-bg`, `--tessoa-surface`, `--tessoa-text`,
`--tessoa-text-dim`, `--tessoa-accent`, `--tessoa-danger`, `--tessoa-border`,
`--tessoa-radius`, `--tessoa-font-family`, `--tessoa-font-size`, with
`color-scheme`, `data-tessoa-theme="light"` or `"dark"`, `data-tessoa-style`
and `lang`. A plugin with a `[theme]` gets its own colours. One CSS pixel is
one of tessoa's pixels at any scale.

`@tessoa/plugin-sdk/kit.css` styles the body, buttons (`t-primary`,
`t-danger`, `t-quiet`), fields, `t-select`, focus rings and scroll bars from
these variables, close to tessoa's flat component style. Import it first and
your own styles after it.

`tessoa.on("theme", f)`, `tessoa.on("language", f)` and `tessoa.on("scale", f)`
hear the changes; `tessoa.theme`, `tessoa.language` and `tessoa.scale` are the
current values.

## What the page cannot do

The page runs offline, under rules tessoa sets. Write it for them:

- No network: every request outside the web root is refused, WebSocket and
  WebRTC included. Reach a website through `tessoa.net.fetch`.
- No code inside the HTML: a `<script>` with a body, an `onclick=`
  attribute or a `javascript:` address does not run. Put the code in a file of
  the web root and load it with `<script src>`; add listeners from there.
  Styles inside the HTML are fine.
- No `alert`, `confirm` or `prompt`; use `tessoa.ui.confirm`. No file input or
  file system pickers; use `tessoa.files.pick`. No full screen, no printing,
  no service workers.
- Links do not navigate: open them with `tessoa.openUrl`.
- While the user types in an input method (Chinese, Japanese), the page gets
  `compositionstart`, `compositionupdate` and `compositionend`, and no
  `keydown`: tell composition from typing by those events.
- The browser's own keys (F5, Ctrl+F, zoom) are off, and tessoa keeps
  Ctrl+Tab, Ctrl+W and the shortcuts that have Alt or Win in them. Tab out of
  the last control gives the focus back to tessoa; `tessoa.focusOut()` does
  the same.
- `localStorage` works but is not part of the user's settings backup: keep data
  in `tessoa.storage`.
- The page draws whatever it likes inside its tab, but nothing outside it.
  Never draw anything that looks like a question from tessoa: tessoa asks
  for permissions itself, in its own window.

## What check looks for

`tessoa-plugin check` reads the web root of every web page:

- a problem (check fails): script inside the HTML, an `on...=` attribute, a
  `javascript:` address, more than 2000 files;
- a warning: a select element, a title attribute, a date, time or colour
  input, a datalist, in the HTML or in the scripts.

`build` prints both as warnings.

## Testing

The plugin side is tested with page scenarios ([testing.md](testing.md)), as
any page, with three steps that stand in for the page:

```toml
[[steps]]
open-page = "main"

[[steps]]
web-hello = true                              # the page has loaded
expect-web-post = '{"type":"sdk.welcome","state":null}'

[[steps]]
web-send = { type = "fetch-readme", url = "https://api.example.com/readme" }
expect-web-post = { type = "readme" }

[[steps]]
web-drop-files = ["notes.md"]                 # files dropped on the page
expect-web-post = { type = "sdk.files-dropped", files = [{ name = "notes.md" }] }
```

An errand is a message too: `web-send = { type = "sdk.call", id = 1, op =
"storage.get", args = { key = "note" } }` and `expect-web-post = { type =
"sdk.reply", id = 1, ok = true }`.

The page itself runs in any browser with `@tessoa/plugin-sdk/web-mock`, a
stand-in for tessoa: import it before the web library. It sets tessoa's
light colours, answers the hello with `mock.state`, carries out the errands
from memory (`mock.storage`, `mock.files`) or with the browser, draws plain
menus and tooltips, and plays the plugin in `mock.onMessage`:

```ts
import { mock } from "@tessoa/plugin-sdk/web-mock";
import { tessoa } from "@tessoa/plugin-sdk/web";

mock.state = { layout: "editor" };
mock.onMessage = (m) => m.type === "fetch-readme" && mock.post({ type: "readme", text: "# Hi" });
mock.setTheme("dark");
```

What only tessoa shows (the page inside the tab, input, the offline rules)
is seen by installing the plugin: `tessoa-plugin install`.

## Developing

A plugin installed from its folder (`tessoa-plugin install`, `dev`) is in
development:

- tessoa reloads the page when a file of its web root changes, while the
  page is in view, and when it comes back into view otherwise.
- The tab's menu has Open developer tools: the browser's tools for the page.
  F12 does nothing.
- Errors of the page (uncaught exceptions, rejected promises,
  `console.error`) go to tessoa's extensions log, and in development
  `console.log`, `info` and `warn` too; `tessoa.log.info(...)` writes there
  directly. At most 20 lines a second per page.

A plugin installed from a package has none of these.

## Older tessoa and runners

tessoa shows web pages from 0.33.1 on (`min-host = "0.33.1"`; `check`
reminds you). An older tessoa, or a runner from before web pages, opens the
page as one drawn from its tree, and `defineWebPage` renders one line there,
in the user's language: the page needs a newer tessoa. `fallback: "..."` in
the definition changes the line. The plugin's commands work as usual.

A TypeScript plugin may keep `api = "tessoa:plugin@0.2.0"`: the script
imports nothing itself, so a runner from before web pages still loads it and
shows that line. A Rust plugin with the `web` feature imports `web-host` and
needs `api = "tessoa:plugin@0.2.1"`.

## In Rust

Turn on the SDK's `web` feature and wrap the page's logic in `web::Web`:

```rust
use tessoa_plugin_sdk::pages::*;
use tessoa_plugin_sdk::web::{self, Content, Value, WebPage, json};

struct Notes;

impl WebPage for Notes {
    fn open(_page: PageId, _saved: Option<Value>, _args: Option<Vec<u8>>) -> Self {
        Notes
    }
    fn web_ready(&mut self, content: &mut Content) {
        content.post(&json!({ "type": "hello" }));
    }
    fn message(&mut self, content: &mut Content, message: Value) -> Result<(), String> {
        if message["type"] == "ping" {
            content.post(&json!({ "type": "pong" }));
        }
        Ok(())
    }
}

tessoa_plugin_sdk::export_pages!(web::Web<Notes> => "notes");
```

`Web` answers the hello, keeps the page's state and passes dropped files on
as `defineWebPage` does, and carries out the errands that need no
permission. A component's imports decide the permissions its manifest must
declare, so `refs.read` and `clipboard.writeText` are linked in only when
the page asks for them in `WebPage::errand` with `web::errands::refs_read`
and `web::errands::clipboard_write_text`. `net.fetch` and `files.pick`,
whose answers arrive later as events, are not errands in Rust: ask for them
in messages of your own. The page side is the same TypeScript as above.
