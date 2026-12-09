# @tessoa/plugin-sdk

Type declarations for the host interface a tessoa plugin script sees as the
global `tessoa`, the JSX runtime for pages, and what web pages need.

- `types/tessoa.d.ts` is generated from `wit/tessoa-plugin.wit` in the SDK
  repository; the shapes of the namespaces, records and functions follow
  that file. `types/pages.d.ts` adds the rest of `tessoa.pages`: `define`,
  the elements a page renders and their attributes.
- `jsx-runtime.js` turns the JSX of a page's `render` into the plain objects
  the engine reads. It is not React and needs no DOM.
- `index.js` (`import { defineWebPage } from "@tessoa/plugin-sdk"`) defines
  a web page in the plugin's script: the hello, the page's state, files
  dropped on the page and the common errands. It is bundled with the plugin
  and written on `tessoa.pages.define`, so it works with every runner.
- `web.js` (`import { tessoa } from "@tessoa/plugin-sdk/web"`) is the library
  the scripts of a web page import, with `<t-select>` and `data-tip`.
  `kit.css` styles a page from the variables tessoa sets. `web-mock.js` stands
  in for tessoa in a plain browser; import it before `web.js`.

Add the package as a development dependency and set up `tsconfig.json`:

```json
{
  "compilerOptions": {
    "types": ["@tessoa/plugin-sdk"],
    "jsx": "react-jsx",
    "jsxImportSource": "@tessoa/plugin-sdk"
  }
}
```

and bundle with `esbuild --jsx=automatic --jsx-import-source=@tessoa/plugin-sdk`.
A plugin without pages needs neither JSX setting. The engine component
installs `tessoa` and `console` before the plugin script runs; the JSX
runtime and `defineWebPage` are the only code of this package that ends up
in the plugin's bundle. A web page is bundled on its own, with `web.js` and
`kit.css`; `docs/guide/web-pages.md` in the SDK shows the build.

Proprietary. All rights reserved. Same terms as tessoa.
