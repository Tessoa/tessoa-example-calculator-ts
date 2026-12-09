// @tessoa/plugin-sdk/web-mock: a stand-in for tessoa in a plain browser.
// Import it before @tessoa/plugin-sdk/web.

import type { MenuItem, Theme } from "./web";

export interface MockFile {
  ref: number;
  name: string;
  text: string;
}

export interface Mock {
  /** What the page kept with setState; set it first to start from a value. */
  state: unknown;
  /** The plugin's storage, as text. */
  storage: Map<string, string>;
  /** Files the errands know; files.pick offers them all. */
  files: MockFile[];
  /** Every message the page sent to the plugin, in order. */
  sent: unknown[];
  /** Errands of your own, by name, in place of the stand-ins. */
  errands: Record<string, (args: any) => unknown>;
  /** Plays the plugin: a message the page sent with tessoa.send. */
  onMessage: ((message: any) => void) | null;
  /** Called once the page's hello is answered. */
  onWebReady: (() => void) | null;
  /** Answers tessoa's menu without drawing it. */
  onMenu: ((items: MenuItem[], point: { x: number; y: number }) => string | null) | null;
  /** Send a message to the page, as the plugin's page.post does. */
  post(message: unknown): void;
  /** Drop files on the page. */
  dropFiles(files: MockFile[]): void;
  setTheme(theme: "light" | "dark" | Theme): void;
  setLanguage(language: string): void;
  setScale(scale: number): void;
}

export const mock: Mock;
