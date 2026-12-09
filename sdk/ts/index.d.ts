/// <reference path="types/tessoa.d.ts" />

// The part of @tessoa/plugin-sdk that a plugin's script imports and bundles:
// web pages. The global `tessoa` is declared in types/tessoa.d.ts.

/** A file the plugin was given, as the web page sees it. */
export interface WebFile {
  ref: tessoa.files.FileRef;
  name: string;
  size: number;
  modifiedMs: number;
  isDir: boolean;
  exists: boolean;
}

/** One open web page, as `defineWebPage` hands it to the definition. */
export interface WebPage<D = Record<string, unknown>> {
  /** The page kind, the id of its [[pages]] entry. */
  readonly kind: string;
  /** The page's id, for `tessoa.pagesHost`. */
  readonly id: tessoa.pagesHost.PageId;
  /** What `tessoa.pagesHost.open` passed; undefined otherwise. */
  readonly args: unknown;
  /**
   * What the web content last kept with `tessoa.page.setState`; tessoa saves
   * it with the session. Null or undefined for a new page.
   */
  readonly state: unknown;
  /** Whether the web content has said hello since the page opened. */
  readonly ready: boolean;
  /** The plugin's own values for this page; the SDK never touches them. */
  data: D;
  /** Send a value JSON can hold to the web content; at most 1 MiB as JSON. */
  post(message: unknown): void;
  /** The title on the page's tab, shown after the next render. */
  setTitle(title: string): void;
}

/** The common errands the web library can ask the plugin for. */
export type Errand =
  | "storage.get"
  | "storage.set"
  | "storage.remove"
  | "storage.keys"
  | "net.fetch"
  | "files.pick"
  | "refs.info"
  | "refs.read"
  | "ui.confirm"
  | "ui.notify"
  | "openUrl"
  | "clipboard.writeText";

/** Every field may be left out. */
export interface WebPageDefinition<D = Record<string, unknown>> {
  /**
   * The page opened: `saved` is what `save` returned before tessoa restarted
   * or the page was reloaded. Set `page.data` here.
   */
  open?(page: WebPage<D>, saved: unknown): void;
  /**
   * The web content has loaded, after the page opened or after a reload: send
   * it what it shows now. It already has `page.state`.
   */
  onWebReady?(page: WebPage<D>): void | Promise<void>;
  /** A message the web content sent with `tessoa.send`, parsed from JSON. */
  onMessage?(page: WebPage<D>, message: any): void | Promise<void>;
  /**
   * Files were dropped on the web content, already references issued to the
   * plugin. They go on to the web content unless this returns false.
   */
  onFilesDropped?(page: WebPage<D>, files: WebFile[]): boolean | void;
  /** A value JSON can hold, kept beside the web content's state; handed to `open`. */
  save?(page: WebPage<D>): unknown;
  /** The title on the page's tab; without it, the one from `setTitle` or plugin.toml. */
  title?(page: WebPage<D>): string | undefined;
  /** The page came into view, or went out of it. */
  onActivated?(page: WebPage<D>, visible: boolean): void;
  /** The page closed. */
  close?(page: WebPage<D>): void;
  /**
   * Which common errands the web content may ask for: all of them (the
   * default, `true`), none (`false`), or those named. Each one is carried out
   * by the plugin, with the permissions in plugin.toml.
   */
  errands?: boolean | Errand[];
  /**
   * The line shown where the page is drawn from its tree, by a tessoa or a
   * runner that does not know web pages. By default it says, in the user's
   * language, that the page needs a newer tessoa.
   */
  fallback?: string;
}

/**
 * Define a web page under the id of its `[[pages]]` entry, which names a
 * `web` file. Call it when the script loads, once per kind.
 * `defineWebPage("main", {})` serves web content that only uses the common
 * errands.
 */
export function defineWebPage<D = Record<string, unknown>>(kind: string, definition?: WebPageDefinition<D>): void;

/** The page event key tessoa uses for files dropped on web content. */
export const WEB_DROP_ZONE: "tessoa.web-drop";

/** The names of the common errands. */
export const ERRAND_NAMES: readonly Errand[];

/** Bytes as base64. */
export function toBase64(bytes: Uint8Array): string;

/** Base64 as bytes; throws on anything that is not base64. */
export function fromBase64(text: string): Uint8Array;
