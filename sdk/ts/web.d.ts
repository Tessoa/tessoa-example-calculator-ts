// @tessoa/plugin-sdk/web: the library the scripts of a web page import.

/** A file the plugin was given: dropped on the page or picked. */
export interface WebFile {
  ref: number;
  name: string;
  size: number;
  modifiedMs: number;
  isDir: boolean;
  exists: boolean;
}

/** Files dropped on an element with `data-drop-files`, and where. */
export interface FilesDropped {
  files: WebFile[];
  /** CSS pixels from the page's top left; null if the drop was not seen. */
  x: number | null;
  y: number | null;
  target: Element | null;
}

/** An item of tessoa's menu. */
export interface MenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  separatorAfter?: boolean;
  /** Drawn with a dot: the current choice. */
  checked?: boolean;
}

/** The look tessoa gives the page. */
export interface Theme {
  scheme: "light" | "dark";
  /** The component style, such as "flat". */
  style: string;
  /** The --tessoa-* variables and their values. */
  vars: Record<string, string>;
}

/** An error of an errand: the plugin's call failed or was refused. */
export interface ErrandError extends Error {
  /** Such as "not-allowed", "timeout", "too-large", "not-offered". */
  kind?: string;
}

export interface FetchInit {
  method?: string;
  headers?: Record<string, string> | [string, string][];
  /** Text, sent as UTF-8. */
  body?: string;
  /** Bytes, as base64. */
  bodyBase64?: string;
  timeoutMs?: number;
  /** The answer's body as text (the default) or as base64. */
  as?: "text" | "base64";
}

export interface FetchResponse {
  status: number;
  ok: boolean;
  url: string;
  headers: [string, string][];
  body: string;
  text(): Promise<string>;
  json(): Promise<any>;
}

export interface Tessoa {
  /** Whether the page runs in tessoa, or under web-mock. */
  readonly available: boolean;
  readonly info: { plugin: string; kind: string; dev: boolean } | null;
  /** Settles once the plugin has answered the page's hello. */
  readonly ready: Promise<void>;
  readonly page: {
    /** The page's id, after `ready`. */
    readonly id: number | null;
    /** What tessoa kept for the page: null for a new page, undefined before `ready`. */
    readonly state: unknown;
    /** Keep a value JSON can hold (at most 16 KiB as JSON) with the session. */
    setState(value: unknown): void;
  };
  /** Send a value JSON can hold to the plugin's onMessage. */
  send(message: unknown): void;
  /** Hear what the plugin posts; returns a function that stops listening. */
  onMessage(listener: (message: any) => void): () => void;
  /** Hear files dropped on an element with data-drop-files. */
  onFilesDropped(listener: (drop: FilesDropped) => void): () => void;
  on(event: "theme", listener: (theme: Theme) => void): () => void;
  on(event: "language", listener: (language: string) => void): () => void;
  on(event: "scale", listener: (scale: number) => void): () => void;
  on(event: "ready", listener: () => void): () => void;
  readonly theme: Theme | null;
  /** en, zh, ja or de. */
  readonly language: string | null;
  readonly scale: number | null;
  readonly menu: {
    /** tessoa's menu at a point of the page (CSS pixels); resolves to the chosen id, or null. */
    show(spec: { x: number; y: number; items: MenuItem[] }): Promise<string | null>;
  };
  readonly tip: {
    /** tessoa's tooltip below an element, or [x, y, width, height] in CSS pixels. */
    show(target: Element | DOMRect | [number, number, number, number], text: string): void;
    hide(): void;
  };
  /** Give the keyboard focus back to tessoa. */
  focusOut(): void;
  readonly log: {
    debug(...parts: unknown[]): void;
    info(...parts: unknown[]): void;
    warn(...parts: unknown[]): void;
    error(...parts: unknown[]): void;
  };
  readonly storage: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<null>;
    remove(key: string): Promise<null>;
    keys(): Promise<string[]>;
  };
  readonly net: {
    /** A request to a website the manifest lists, made by the plugin. */
    fetch(url: string, init?: FetchInit): Promise<FetchResponse>;
    /** Fetch through the plugin; resolves to a blob: URL for an image or a video. */
    fetchAsObjectUrl(url: string, type?: string): Promise<string>;
  };
  readonly files: {
    pick(options?: { title?: string; extensions?: string[]; multiple?: boolean }): Promise<WebFile[]>;
  };
  readonly refs: {
    info(refs: number[]): Promise<WebFile[]>;
    /** A whole referenced file as text (UTF-8), or as base64. */
    read(ref: number, as?: "text" | "base64"): Promise<string>;
  };
  readonly ui: {
    confirm(title: string, body: string, ok?: string, cancel?: string): Promise<boolean>;
    notify(title: string, body: string): Promise<null>;
  };
  /** Ask the user, in tessoa, to open a web address in the browser. */
  openUrl(url: string): Promise<boolean>;
  readonly clipboard: {
    writeText(text: string): Promise<null>;
  };
}

export const tessoa: Tessoa;

/** <t-select>: in place of the native select element. */
export interface TSelectElement extends HTMLElement {
  value: string;
  disabled: boolean;
  readonly name: string | null;
  readonly selectedIndex: number;
  readonly options: { value: string; label: string; disabled: boolean }[];
  readonly form: HTMLFormElement | null;
  showPicker(): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "t-select": TSelectElement;
    "t-option": HTMLElement;
  }
}
