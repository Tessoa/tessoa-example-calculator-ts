<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# web-host

Web pages: what a plugin sends to the web content of its pages. A page
whose manifest entry names a `web` file shows that file, and the files
beside it, in a browser view instead of a tree of nodes. The page still
opens, renders, takes events and closes through `pages`; tessoa only
reads the title and the state of its trees.

Messages go to the web content of a web page once it has loaded, in order. The web content cannot reach the network or the user's files itself; it asks the plugin, which has the permissions. In Rust this needs the SDK's `web` feature.

## Functions

### post

```
wit  post: func(page: page-id, data: string)
rust tessoa_plugin_sdk::web_host::post(page: PageId, data: &str)
ts   tessoa.webHost.post(page: PageId, data: string): void
```

Send a message to the web content of a page: JSON text, at most
1 MiB. tessoa delivers it once the content has loaded, in order. A
page that is not open, or is not a web page, drops it, and so does a
larger message; the plugin log says so.

Permission: none.

## Types

### page-id

Defined in [pages-host](pages-host.md#page-id).
