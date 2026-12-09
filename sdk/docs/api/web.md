<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# web

Web pages: what the web content of a page sends to the plugin.

A plugin with web pages exports this interface: it is built for the world `tessoa-plugin-web`. A web page is a page whose `[[pages]]` entry names a `web` file; tessoa shows that file and the files beside it, offline, and passes messages between the web content and the plugin. In Rust, turn on the SDK's `web` feature and implement `Page::message` on the page's type. In TypeScript, give the page's definition an `onMessage(state, data)`. Every script plugin exports this interface; a script without web pages answers that it has none.

## Functions

### message

```
wit  message: func(page: page-id, data: string) -> result<_, string>
rust fn message(&mut self, data: &str) -> Result<(), String>   (in impl Page, with the SDK's `web` feature; every open page is rendered again afterwards)
ts   tessoa.pages.define(kind, { ..., onMessage(state, data) })   (data is the JSON text the web content sent)
```

A message from the web content of an open web page of this plugin:
JSON text, at most 1 MiB. An error goes to the plugin log; the page
stays open. The page is rendered again afterwards, like after an
event.

## Types

### page-id

Defined in [pages-host](pages-host.md#page-id).
