//! Web pages written with the SDK: what `defineWebPage` is to a TypeScript
//! plugin. Needs the SDK's `web` feature.
//!
//! A web page shows an HTML file the plugin brings (the `web` key of its
//! `[[pages]]` entry) instead of a tree of nodes. It is still a page: tessoa
//! opens, renders and closes it, and keeps its title and its state. [`Web`]
//! turns a [`WebPage`], the page's logic, into such a page:
//!
//! - it speaks the messages the web library of the TypeScript SDK
//!   (`@tessoa/plugin-sdk/web`) sends, whose `type` starts with `sdk.`: the
//!   hello after the content loaded ([`WebPage::web_ready`]), the value the
//!   content keeps with `tessoa.page.setState` (saved with the page), files
//!   dropped on the content, and the common errands;
//! - it renders one line saying the page needs a newer tessoa, which is what
//!   a tessoa or a runner that does not know web pages shows;
//! - everything else the content sends goes to [`WebPage::message`] as JSON.
//!
//! ```ignore
//! use tessoa_plugin_sdk::pages::*;
//! use tessoa_plugin_sdk::web::{self, Content, Value, WebPage, json};
//!
//! struct Notes;
//!
//! impl WebPage for Notes {
//!     fn open(_page: PageId, _saved: Option<Value>, _args: Option<Vec<u8>>) -> Self {
//!         Notes
//!     }
//!     fn message(&mut self, content: &mut Content, message: Value) -> Result<(), String> {
//!         if message["type"] == "ping" {
//!             content.post(&json!({ "type": "pong" }));
//!         }
//!         Ok(())
//!     }
//! }
//!
//! tessoa_plugin_sdk::export_pages!(web::Web<Notes> => "notes");
//! ```
//!
//! The common errands are calls the plugin could make itself, carried out
//! here with the plugin's permissions: the web content gains nothing the
//! plugin does not have. [`Web`] carries out the ones that need no
//! permission: `storage.get`, `storage.set`, `storage.remove`,
//! `storage.keys`, `refs.info`, `ui.confirm`, `ui.notify` and `openUrl`. A
//! component's imports decide the permissions its manifest must declare, so
//! the ones that need a permission are not linked in unless the page asks
//! for them: answer `refs.read` and `clipboard.writeText` in
//! [`WebPage::errand`] with [`errands::refs_read`] and
//! [`errands::clipboard_write_text`]. `net.fetch` and `files.pick`, whose
//! answers arrive later as events, are the TypeScript SDK's; in Rust, ask
//! for them in your own messages.

use crate::pages::{DialogId, Event, FileRef, Node, Page, PageId, text};
pub use serde_json::{self, Value, json};

/// The page event key tessoa uses for files dropped on web content.
pub const WEB_DROP_ZONE: &str = "tessoa.web-drop";

/// What tessoa delivers to web content at most, as JSON text.
pub const MESSAGE_LIMIT: usize = 1 << 20;

/// The errands [`Web`] carries out itself, by the name the web library
/// sends. None of them needs a permission.
pub const ERRANDS: &[&str] = &[
    "storage.get",
    "storage.set",
    "storage.remove",
    "storage.keys",
    "refs.info",
    "ui.confirm",
    "ui.notify",
    "openUrl",
];

/// The logic of a web page. Only `open` is required.
pub trait WebPage: 'static {
    /// The page opened. `saved` is what [`WebPage::save`] returned before
    /// tessoa restarted or the page was reloaded; `args` what
    /// [`crate::pages_host::open`] passed. Keep `page` to ask questions or
    /// set the title.
    fn open(page: PageId, saved: Option<Value>, args: Option<Vec<u8>>) -> Self
    where
        Self: Sized;

    /// The web content has loaded, after the page opened or after a reload:
    /// send it what it shows now. It already has [`Content::state`].
    fn web_ready(&mut self, content: &mut Content) {
        let _ = content;
    }

    /// A message the web content sent with `tessoa.send`, parsed from JSON.
    /// An `Err` goes to the plugin log; every open page renders afterwards.
    fn message(&mut self, content: &mut Content, message: Value) -> Result<(), String> {
        let _ = (content, message);
        Err("this web page takes no messages: implement WebPage::message".to_string())
    }

    /// Files were dropped on the web content, already references issued to
    /// the plugin. They go on to the web content unless this returns false.
    fn files_dropped(&mut self, content: &mut Content, files: &[FileRef]) -> bool {
        let _ = (content, files);
        true
    }

    /// Any other event of the page: answers to the questions the logic
    /// asked, transfers it started, the page coming into view.
    fn event(&mut self, content: &mut Content, event: Event) -> Result<(), String> {
        let _ = (content, event);
        Ok(())
    }

    /// A value kept beside the web content's state, handed to `open`.
    fn save(&self) -> Option<Value> {
        None
    }

    /// The title on the page's tab; `None` keeps the one from `plugin.toml`.
    fn title(&self) -> Option<String> {
        None
    }

    /// An errand the web content asked for, before [`Web`] looks at it:
    /// `Some` answers it (`Ok` with the value, `Err` with an error built by
    /// [`errands::failure`]), `None` leaves it to [`Web`]. Use it for the
    /// errands that need a permission, with the functions in [`errands`].
    fn errand(&mut self, content: &mut Content, name: &str, args: &Value) -> Option<Result<Value, Value>> {
        let _ = (content, name, args);
        None
    }

    /// Whether the web content may ask for the errand `name` (one of
    /// [`ERRANDS`]). All of them by default.
    fn offers(&self, name: &str) -> bool {
        let _ = name;
        true
    }

    /// The line a tessoa that does not know web pages shows instead. By
    /// default it says, in the user's language, that the page needs a newer
    /// tessoa.
    fn fallback(&self) -> Option<String> {
        None
    }
}

/// The web content of one page, as its logic sees it.
pub struct Content {
    id: PageId,
    state: Option<Value>,
    ready: bool,
}

impl Content {
    /// The page's id.
    pub fn id(&self) -> PageId {
        self.id
    }

    /// What the web content last kept with `tessoa.page.setState`.
    pub fn state(&self) -> Option<&Value> {
        self.state.as_ref()
    }

    /// Whether the web content has said hello since the page opened.
    pub fn is_ready(&self) -> bool {
        self.ready
    }

    /// Send a value to the web content, as JSON of at most 1 MiB. tessoa
    /// holds it until the content has loaded and delivers in order.
    pub fn post(&self, message: &Value) {
        self.post_text(&message.to_string());
    }

    /// Send JSON text to the web content.
    pub fn post_text(&self, json: &str) {
        crate::web_host::post(self.id, json);
    }
}

/// A question the page asked for its web content, waiting for the answer.
enum Waiting {
    Confirm { call: Value },
    OpenUrl { call: Value, url: String },
}

/// A [`WebPage`] as a page: put `Web<YourLogic>` in
/// [`crate::export_pages!`].
pub struct Web<T: WebPage> {
    content: Content,
    logic: T,
    waiting: Vec<(DialogId, Waiting)>,
}

impl<T: WebPage> Web<T> {
    /// The page's logic.
    pub fn logic(&self) -> &T {
        &self.logic
    }

    fn sdk(&mut self, message: &Value) -> Result<(), String> {
        match message["type"].as_str().unwrap_or_default() {
            "sdk.hello" => {
                self.content.ready = true;
                self.content.post(&json!({
                    "type": "sdk.welcome",
                    "v": 1,
                    "page": self.content.id,
                    "state": self.content.state.clone().unwrap_or(Value::Null),
                }));
                self.logic.web_ready(&mut self.content);
                Ok(())
            }
            "sdk.state" => {
                self.content.state = match &message["state"] {
                    Value::Null => None,
                    v => Some(v.clone()),
                };
                Ok(())
            }
            "sdk.call" => {
                self.errand(message);
                Ok(())
            }
            other => Err(format!("the web content sent {other:?}, which this SDK does not know")),
        }
    }

    fn errand(&mut self, message: &Value) {
        let call = message["id"].clone();
        let op = message["op"].as_str().unwrap_or_default().to_string();
        let args = &message["args"];
        if let Some(r) = self.logic.errand(&mut self.content, &op, args) {
            self.reply(&call, r);
            return;
        }
        let reply = if !ERRANDS.contains(&op.as_str()) || !self.logic.offers(&op) {
            Err(failure(
                "not-offered",
                format!("this page does not offer the errand {op:?}"),
            ))
        } else {
            match self.run(&op, args, &call) {
                Some(r) => r,
                // Answered later, by the dialog it opened.
                None => return,
            }
        };
        self.reply(&call, reply);
    }

    /// Carry out an errand; `None` when the answer comes with a dialog event.
    fn run(&mut self, op: &str, a: &Value, call: &Value) -> Option<Result<Value, Value>> {
        let s = |k: &str| a[k].as_str().map(str::to_string);
        let need = |k: &str| s(k).ok_or_else(|| failure("invalid", format!("{k} must be a string")));
        Some(match op {
            "storage.get" => need("key").map(|k| {
                crate::storage::get(&k)
                    .map(|b| Value::String(String::from_utf8_lossy(&b).into_owned()))
                    .unwrap_or(Value::Null)
            }),
            "storage.set" => need("key").and_then(|k| {
                let v = need("value")?;
                crate::storage::set(&k, v.as_bytes())
                    .map(|()| Value::Null)
                    .map_err(|e| failure("storage", format!("{e:?}")))
            }),
            "storage.remove" => need("key").map(|k| {
                crate::storage::remove(&k);
                Value::Null
            }),
            "storage.keys" => Ok(json!(crate::storage::keys())),
            "refs.info" => match a["refs"].as_array() {
                Some(list) => {
                    let refs: Vec<FileRef> = list.iter().filter_map(Value::as_u64).collect();
                    Ok(Value::Array(crate::refs::info(&refs).iter().map(ref_json).collect()))
                }
                None => Err(failure("invalid", "refs must be an array of file references")),
            },
            "ui.notify" => need("title").map(|t| {
                crate::ui::notify(&t, &s("body").unwrap_or_default());
                Value::Null
            }),
            "ui.confirm" => match need("title") {
                Ok(title) => {
                    let lang = crate::ui::language();
                    let ok = s("ok").unwrap_or_else(|| "OK".to_string());
                    let cancel = s("cancel").unwrap_or_else(|| words(&lang).2.to_string());
                    let body = s("body").unwrap_or_default();
                    let id = crate::pages_host::ask(self.content.id, &title, &body, &[], &ok, &cancel);
                    if id == 0 {
                        Ok(Value::Bool(false))
                    } else {
                        self.waiting.push((id, Waiting::Confirm { call: call.clone() }));
                        return None;
                    }
                }
                Err(e) => Err(e),
            },
            // A message from web content is not something the user did, so the
            // runner refuses `ui.open-url` while one is handled. tessoa asks
            // first, with the whole address; the answer is the user's action.
            "openUrl" => match need("url") {
                Ok(url) => {
                    let (title, open, cancel) = words(&crate::ui::language());
                    let id = crate::pages_host::ask(self.content.id, title, &url, &[], open, cancel);
                    if id == 0 {
                        Ok(Value::Bool(false))
                    } else {
                        self.waiting.push((
                            id,
                            Waiting::OpenUrl {
                                call: call.clone(),
                                url,
                            },
                        ));
                        return None;
                    }
                }
                Err(e) => Err(e),
            },
            _ => Err(failure("not-offered", format!("there is no errand {op:?}"))),
        })
    }

    fn reply(&self, call: &Value, result: Result<Value, Value>) {
        let mut reply = match result {
            Ok(value) => json!({ "type": "sdk.reply", "id": call, "ok": true, "value": value }),
            Err(error) => json!({ "type": "sdk.reply", "id": call, "ok": false, "error": error }),
        };
        if reply.to_string().len() > MESSAGE_LIMIT {
            reply = json!({
                "type": "sdk.reply",
                "id": call,
                "ok": false,
                "error": failure("too-large", "the answer is larger than a message to web content can be (1 MiB)"),
            });
        }
        self.content.post(&reply);
    }

    fn answered(&mut self, id: DialogId, ok: bool) -> bool {
        let Some(at) = self.waiting.iter().position(|(d, _)| *d == id) else {
            return false;
        };
        let (_, waiting) = self.waiting.remove(at);
        match waiting {
            Waiting::Confirm { call } => self.reply(&call, Ok(Value::Bool(ok))),
            Waiting::OpenUrl { call, url } => {
                let result = if !ok {
                    Ok(Value::Bool(false))
                } else {
                    crate::ui::open_url(&url)
                        .map(|()| Value::Bool(true))
                        .map_err(|why| failure("refused", why))
                };
                self.reply(&call, result);
            }
        }
        true
    }
}

impl<T: WebPage> Page for Web<T> {
    fn open(page: PageId, state: Option<Vec<u8>>, args: Option<Vec<u8>>) -> Self {
        let saved: Option<Value> = state.and_then(|b| serde_json::from_slice(&b).ok());
        let (web, data) = match saved {
            Some(Value::Object(mut o)) => (o.remove("web"), o.remove("data")),
            _ => (None, None),
        };
        Web {
            content: Content {
                id: page,
                state: web.filter(|v| !v.is_null()),
                ready: false,
            },
            logic: T::open(page, data, args),
            waiting: Vec::new(),
        }
    }

    fn event(&mut self, event: Event) -> Result<(), String> {
        match event {
            Event::DropFiles { zone, files } if zone == WEB_DROP_ZONE => {
                if self.logic.files_dropped(&mut self.content, &files) {
                    let list: Vec<Value> = crate::refs::info(&files).iter().map(ref_json).collect();
                    self.content
                        .post(&json!({ "type": "sdk.files-dropped", "files": list }));
                }
                Ok(())
            }
            Event::Dialog { id, ok } if self.answered(id, ok) => Ok(()),
            other => self.logic.event(&mut self.content, other),
        }
    }

    fn render(&self) -> Node {
        text(
            self.logic
                .fallback()
                .unwrap_or_else(|| fallback_line(&crate::ui::language()).to_string()),
        )
    }

    fn title(&self) -> Option<String> {
        self.logic.title()
    }

    fn save(&self) -> Option<Vec<u8>> {
        let mut out = serde_json::Map::new();
        if let Some(state) = &self.content.state {
            out.insert("web".into(), state.clone());
        }
        if let Some(data) = self.logic.save() {
            out.insert("data".into(), data);
        }
        (!out.is_empty()).then(|| Value::Object(out).to_string().into_bytes())
    }

    fn message(&mut self, data: &str) -> Result<(), String> {
        let message: Value =
            serde_json::from_str(data).map_err(|e| format!("a message from the web content is not JSON: {e}"))?;
        let sdk = message["type"].as_str().is_some_and(|t| t.starts_with("sdk."));
        if sdk {
            self.sdk(&message)
        } else {
            self.logic.message(&mut self.content, message)
        }
    }
}

use errands::failure;

/// Errands that need a permission, for [`WebPage::errand`]. Calling one
/// links its function into the component, and the manifest must declare
/// the permission it needs.
///
/// ```ignore
/// fn errand(&mut self, _: &mut Content, name: &str, args: &Value) -> Option<Result<Value, Value>> {
///     match name {
///         "refs.read" => Some(web::errands::refs_read(args)),
///         _ => None,
///     }
/// }
/// ```
pub mod errands {
    use super::{Value, base64, files_failure, json};

    /// An error for an errand's answer: `kind` is what the web library puts
    /// in the error's `kind`, such as "invalid" or "not-allowed".
    pub fn failure(kind: &str, message: impl Into<String>) -> Value {
        json!({ "name": "Error", "kind": kind, "message": message.into() })
    }

    /// `refs.read`: a whole referenced file, as text (UTF-8) or, with
    /// `as: "base64"`, as base64. Needs `files.read-selected`.
    pub fn refs_read(args: &Value) -> Result<Value, Value> {
        let Some(r) = args["ref"].as_u64() else {
            return Err(failure("invalid", "ref must be a file reference"));
        };
        let bytes = crate::refs::read_all(r).map_err(files_failure)?;
        Ok(Value::String(if args["as"] == "base64" {
            base64(&bytes)
        } else {
            String::from_utf8_lossy(&bytes).into_owned()
        }))
    }

    /// `clipboard.writeText`. Needs `clipboard.write`.
    pub fn clipboard_write_text(args: &Value) -> Result<Value, Value> {
        let Some(text) = args["text"].as_str() else {
            return Err(failure("invalid", "text must be a string"));
        };
        crate::clipboard::write_text(text)
            .map(|()| Value::Null)
            .map_err(files_failure)
    }
}

fn files_failure(e: crate::refs::Error) -> Value {
    use crate::refs::Error;
    let (kind, message) = match e {
        Error::NotGranted(m) => ("not-granted", m),
        Error::PermissionDenied(m) => ("permission-denied", m),
        Error::Io(m) => ("io", m),
        Error::Invalid(m) => ("invalid", m),
    };
    json!({ "name": "FilesError", "kind": kind, "message": message })
}

fn ref_json(r: &crate::refs::RefInfo) -> Value {
    json!({
        "ref": r.ref_,
        "name": r.name,
        "size": r.size,
        "modifiedMs": r.modified_ms,
        "isDir": r.is_dir,
        "exists": r.exists,
    })
}

fn fallback_line(lang: &str) -> &'static str {
    match lang {
        "zh" => "此页需要更新版本的 tessoa。",
        "ja" => "このページには新しいバージョンの tessoa が必要です。",
        "de" => "Diese Seite braucht eine neuere Version von tessoa.",
        _ => "This page needs a newer version of tessoa.",
    }
}

/// The question before a web address goes to the browser: title, the button
/// that opens, the button that does not.
fn words(lang: &str) -> (&'static str, &'static str, &'static str) {
    match lang {
        "zh" => ("在浏览器中打开？", "打开", "取消"),
        "ja" => ("ブラウザーで開きますか？", "開く", "キャンセル"),
        "de" => ("Im Browser öffnen?", "Öffnen", "Abbrechen"),
        _ => ("Open in the browser?", "Open", "Cancel"),
    }
}

fn base64(bytes: &[u8]) -> String {
    const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0u32, |n, (i, b)| n | (u32::from(*b) << (16 - 8 * i)));
        for i in 0..4 {
            if i <= chunk.len() {
                out.push(B64[(n >> (18 - 6 * i)) as usize & 63] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_matches_the_standard_alphabet() {
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"f"), "Zg==");
        assert_eq!(base64(b"fo"), "Zm8=");
        assert_eq!(base64(b"foo"), "Zm9v");
        assert_eq!(base64(b"foobar"), "Zm9vYmFy");
        assert_eq!(base64(&[0xff, 0xfe, 0x00]), "//4A");
    }

    #[test]
    fn every_language_has_its_words() {
        for lang in ["en", "zh", "ja", "de", "xx"] {
            assert!(!fallback_line(lang).is_empty());
            let (t, o, c) = words(lang);
            assert!(!t.is_empty() && !o.is_empty() && !c.is_empty());
        }
    }
}
