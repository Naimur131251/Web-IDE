"use client";

/**
 * Editor settings (Phase 10) — persisted in this browser only,
 * applied live to Monaco, Prettier and the linter.
 */

export interface EditorSettings {
  theme: "dark" | "light";
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  minimap: boolean;
  lineNumbers: boolean;
  formatOnSave: boolean;
  lintEnabled: boolean;
  // Prettier options
  singleQuote: boolean;
  semi: boolean;
  printWidth: number;
}

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: "dark",
  fontSize: 14,
  tabSize: 2,
  wordWrap: true,
  minimap: true,
  lineNumbers: true,
  formatOnSave: false,
  lintEnabled: true,
  singleQuote: false,
  semi: true,
  printWidth: 80,
};

const SETTINGS_KEY = "web-ide-settings-v1";

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<EditorSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: EditorSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full/blocked: settings still apply for this session.
  }
}

/** Keyboard shortcuts shown in Settings (Bangla descriptions). */
export const KEYBINDINGS: { keys: string; action: string }[] = [
  { keys: "Ctrl+S", action: "Save (format-on-save চালু থাকলে format-ও হবে)" },
  { keys: "Shift+Alt+F", action: "Active file format করা (Prettier)" },
  { keys: "Ctrl+Enter", action: "Active file Run / Preview" },
  { keys: "Ctrl+P", action: "Quick open — নাম লিখে file খোলা" },
  { keys: "Ctrl+Shift+P", action: "Command palette — সব action-এর তালিকা" },
  { keys: "Ctrl+B", action: "বাম পাশের sidebar দেখানো/লুকানো" },
  { keys: "Ctrl+`", action: "নিচের panel (Output/Problems/Terminal) দেখানো/লুকানো" },
  { keys: "Ctrl+/", action: "Line comment করা/তোলা" },
  { keys: "Ctrl+D", action: "পরের একই শব্দ select করা" },
  { keys: "F12 / Ctrl+Click", action: "Definition-এ যাওয়া (JS/TS)" },
  { keys: "Ctrl+Space", action: "IntelliSense suggestion দেখানো" },
];
