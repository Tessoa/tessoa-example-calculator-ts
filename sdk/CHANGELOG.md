# Changes

What changed in each release of the SDK kit, newest first. The kit version is
the one in `sdk/VERSION`; the interface version is the `api` a plugin names in
`plugin.toml`. `tessoa-plugin upgrade` prints the sections between the kit it
replaces and the one it installs.

Each release lists its changes in up to three groups: Interface (what a plugin
can call or export), Tool (the `tessoa-plugin` command-line tool and the
runner it tests with) and Kit (the manual, the guides, the reference and the
examples).

## 0.2.2 (2026-12-09)

### Tool

- `package` takes in the web root of every web page, the directory of its
  `web` file, whole but for hidden entries and `node_modules`. 0.2.1 left it
  out, so a packaged web page showed nothing once installed. `package` also
  refuses web pages that `check` fails: script inside the HTML, an `on...=`
  attribute, a `javascript:` address or more than 2000 files in a web root.

## 0.2.1 (2026-12-08)

### Interface

- 0.2.1 adds web pages: a page whose `[[pages]]` entry names a `web` file
  shows that file, offline, instead of its tree. `web-host.post` sends JSON
  text to the page's web content and `web.message` receives what it sends,
  in the new world `tessoa-plugin-web`. Plugins built for 0.2.0 load as
  before; one built for 0.2.1 that imports `web-host` needs a runner that
  knows it.

### Tool

- The manifest's `web` key on a page names its HTML file. A path that leaves
  the plugin directory, is not an `.html` file or does not exist leaves the
  page out with a problem; a component that declares a web page without
  exporting `web` fails the audit (`audit.web-not-exported`). A web page
  with a `min-host` older than 0.33.1 is reported.
- The runner tells tessoa 0.33.1 and later which pages are web pages, in a
  frame after `Loaded`, and passes messages between the web content and the
  plugin, at most 1 MiB each and 256 waiting per page.
- The Rust SDK's `web` feature adds `web_host::post` and `Page::message`; a
  script page answers in `onMessage(state, data)` and sends with
  `tessoa.webHost.post`.
- What a plugin posts to its web content is dropped, with one line in its
  log, when tessoa is older than 0.33.1: such a tessoa knows neither web
  pages nor the frame, and took it for a broken connection.
- `init --web` and `new --web` start a TypeScript project from the skeleton
  of a web page.
- `check` reads the files of web pages: script written inside the HTML, an
  `on...=` attribute, a `javascript:` address or more than 2000 files in a web
  root is a problem; a select element, a title attribute, a date, time or
  colour input or a datalist, whose pop-ups cover tessoa's menus, is a
  warning. `build` prints both as warnings.
- Page scenarios stand in for the web content of a web page: `web-hello`,
  `web-send` and `web-drop-files` act, `expect-web-post` checks what the
  plugin posted.
- `defineWebPage` in the TypeScript SDK and `web::Web` in the Rust SDK define
  a web page: the hello the page says when it has loaded (`onWebReady`), the
  page's state kept with the session, files dropped on the page passed on as
  references, the common errands (storage, websites, picking and reading
  files, questions, opening a web address after tessoa asks, the clipboard)
  carried out with the plugin's permissions, and one line in place of the
  page where tessoa or the runner does not know web pages.
- `@tessoa/plugin-sdk/web` is the library a web page imports: `tessoa.send`,
  `onMessage`, `page.state`, the errands, `<t-select>` and `data-tip`, whose
  pop-ups tessoa draws. `@tessoa/plugin-sdk/kit.css` styles a page from the
  variables tessoa sets, and `@tessoa/plugin-sdk/web-mock` stands in for
  tessoa in a plain browser.
- Commands can name `"toolbar"` in `where`: tessoa offers them as buttons the
  user puts on its bars, run on the selection of the bar's tab group. The
  runner reports the place to tessoa as written.
- A place in a command's `where` that the runner does not know no longer
  rejects the whole manifest: it is left out and reported as a problem, so a
  plugin written for a later tessoa still loads with the places it shares.
- A command can name its own `icon` for its toolbar button, written like a
  page icon; without one the button keeps the icon of the plugin's first
  page that has one.
- A command can name a key of the plugin's storage in `toggle`: its toolbar
  button looks pressed while the storage holds the key. tessoa reads its own
  copy of the storage, so the button is drawn without starting the plugin.
  The runner sends both to tessoa 0.33.1 and later in a frame that follows
  `Loaded`; an older tessoa is not sent it and shows the button as before.

### Kit

- A guide to web pages, a section of the manual on when to write one, and
  the Markdown notes example, a web page in TypeScript.
- The manual describes toolbar buttons, and the hash files example offers
  its command on the toolbar as well as in the context menu.
- The manual describes command icons and toolbar buttons that stay pressed.
- The calculator examples work out a whole expression, with brackets and
  multiplication before addition, and keep the last 50 results in a history;
  a click on one starts again from it.
- The calculator examples keep their history out of the way: the keys have
  the whole page, with the last calculation in a quiet line above the number.
  A button on that line, or Ctrl+H, opens the history beside the keys in a
  split whose bar the user can drag; whether it is open and where the bar is
  survive a restart. A click on an entry's expression puts it back to be
  changed, a click on its result starts again from that number. A state saved
  by the previous version keeps its history.

## 0.2.0 (2026-11-10)

### Interface

- `pages-host.followed(page)`: a page declared with `follow = true` in
  `[[pages]]` shows what the user selects in one tab group, the way tessoa's
  own preview tabs do. tessoa draws the chip above the page that names what it
  follows, and the user changes it there. TypeScript pages get
  `follow(state, followed)`; Rust pages get `Page::follow` behind the SDK's
  `follow` feature. The function needs no permission, and the interface stays
  `tessoa:plugin@0.2.0`: it only grew. A tessoa before 0.30.0 opens such a page
  as a plain one.

### Tool

- Scenarios can play tessoa telling a page what it follows:
  `follow = { group = 2, file = "b.json" }`, told again after `restart`.
- A list without rows shows its `empty` text to `expect-text`.
- A list that gets shorter while its last rows are on screen no longer shows
  empty rows for a frame.
- `--json` on every command: stdout carries one JSON document at the end
  with the result and the problems, and what is printed for a person goes to
  stderr. Each problem has a stable code and a hint on how to fix it, also
  printed as a `hint:` line without `--json`. The codes are listed in
  `docs/guide/cli.md`.
- Exit statuses are the same in every command: 1 when the plugin, its build,
  its tests or the kit fail, 2 when the command cannot start (wrong
  arguments, no project, `skeleton/` left, a missing tool or tessoa). `doctor`
  now exits 2 for a missing toolchain, and a folder that is not a project
  exits 2 everywhere, where it was 1 before.
- `new <folder> --lang ts|rust --id <id>` creates a project without the
  template: the skeleton carried by the tool with the id and name filled in,
  the manual and its pointer files, the skill for coding tools, and the kit in
  `sdk/`, downloaded through the signed manifest `upgrade` reads, or taken
  from `--kit`.
- `dev` builds, audits and installs the plugin, then builds and audits again
  after every change to its sources, with `--test` running the scenarios too,
  until Ctrl+C.
- `skill install` writes the skill for coding tools into the user's own
  skills, or with `--project` into the project; `--check` only reports.
- `upgrade` prints the sections of `sdk/CHANGELOG.md` between the kit it
  replaces and the one it installs.
- `mcp` serves the commands to a coding tool as an MCP server on stdin and
  stdout: `new_project`, `doctor`, `check`, `build`, `test`, `render`,
  `package` and `install` return the `--json` document as their result, and
  `api_reference`, `manifest_reference`, `guide`, `list_examples` and
  `example_source` serve the reference, the guides and the examples built
  into the tool, which are offered as resources as well.
- `install` and `dev` on Windows no longer keep a caller waiting that reads
  their output through a pipe when they start tessoa: the tessoa they start
  gets none of their handles and is not stopped by their Ctrl+C.
- When `TESSOA_EXE` is set, `install` uses only that path and reports a
  wrong one, instead of handing the plugin to another tessoa on the PATH.

### Kit

- The JSON viewer and the CSV table examples follow the selection.
- This file, `CHANGELOG.md`, is part of the kit.
- `docs/guide/ai-tools.md`: where a coding tool finds the manual, before and
  after the project exists.
- A skill for coding tools, made from the manual word for word behind a
  short preface. The template carries it; `new` and `skill install` write it.
- `llms.txt` and `llms-full.txt`, an index and the full text of the manual,
  the guides, the API reference and the examples, are generated with each
  release, to be published under tessoa.cn/plugins/.

## 0.1.0 (2026-10-20)

The first release.

### Interface

- `tessoa:plugin@0.2.0`, frozen: plugins built for it keep working with every
  later runner. Commands on the selected files, pages (a tab or a sidebar
  section that tessoa draws with its own widgets), columns in tessoa's file
  list, settings tessoa shows and keeps, tasks for long work, connections to
  the websites a plugin lists, storage, the clipboard, images, dialogs and
  files the user picks or creates.

### Tool

- `tessoa-plugin` with `init`, `upgrade`, `doctor`, `check`, `build`, `test`,
  `render`, `run`, `package` and `install`. `test` runs scenarios against the
  plugin in the real sandbox; page scenarios play the user step by step.
  `install` hands the project to the running tessoa, which asks the user to
  confirm the permissions.
- `upgrade` updates the tool itself and replaces `sdk/` from a signed manifest.

### Kit

- The manual `AGENTS.md`, the guides, the API reference generated from the
  interface, the interface definition, the TypeScript declarations with the
  JSX runtime, and the Rust SDK.
- Examples in TypeScript and in Rust, each a project of its own under the MIT
  licence.
