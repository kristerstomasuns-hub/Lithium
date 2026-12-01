/* ==========================================================================
   Monaco editor for the website preview.
   Loaded after app.js. app.js keeps using the hidden <textarea id="code">
   as its source of truth; this file mirrors it into Monaco both ways.
   If Monaco can't load (offline, blocked CDN), the original editor stays.
   ========================================================================== */

(() => {
  "use strict";

  const VERSION = "0.52.2";
  const BASE = "https://cdn.jsdelivr.net/npm/monaco-editor@" + VERSION + "/min";

  const codeEl = document.getElementById("code");
  const editorEl = document.querySelector("#view-editor .editor");
  const posEl = document.getElementById("pos");
  if (!codeEl || !editorEl) {
    return;
  }

  const script = document.createElement("script");
  script.src = BASE + "/vs/loader.js";
  script.onload = boot;
  script.onerror = () => console.warn("[Lithium] Monaco didn't load; using the basic editor.");
  document.head.append(script);

  function boot() {
    /* Workers come from the CDN: start them through a same-origin blob. */
    window.MonacoEnvironment = {
      getWorkerUrl() {
        const src = "self.MonacoEnvironment={baseUrl:'" + BASE + "/'};importScripts('" + BASE + "/vs/base/worker/workerMain.js');";
        return URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      },
    };
    window.require.config({ paths: { vs: BASE + "/vs" } });
    window.require(["vs/editor/editor.main"], mount, (err) => console.warn("[Lithium] Monaco failed", err));
  }

  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function mount(monaco) {
    monaco.editor.defineTheme("lithium", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "5a5a5a", fontStyle: "italic" },
        { token: "string", foreground: "a8a8a8" },
        { token: "number", foreground: "d0d0d0" },
        { token: "keyword", foreground: "ffffff" },
        { token: "identifier", foreground: "dcdcdc" },
        { token: "delimiter", foreground: "8a8a8a" },
      ],
      colors: {
        "editor.background": "#000000",
        "editor.foreground": "#e9e9e9",
        "editorLineNumber.foreground": "#4a4a4a",
        "editorLineNumber.activeForeground": "#a0a0a0",
        "editorGutter.background": "#050505",
        "editor.lineHighlightBackground": "#0a0a0a",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": "#ffffff2e",
        "editor.inactiveSelectionBackground": "#ffffff1a",
        "editorCursor.foreground": "#ffffff",
        "editorIndentGuide.background1": "#151515",
        "editorIndentGuide.activeBackground1": "#2a2a2a",
        "editorWidget.background": "#0a0a0a",
        "editorWidget.border": "#1a1a1a",
        "editorSuggestWidget.background": "#0a0a0a",
        "editorSuggestWidget.border": "#1a1a1a",
        "editorSuggestWidget.selectedBackground": "#1a1a1a",
        "scrollbarSlider.background": "#ffffff14",
        "scrollbarSlider.hoverBackground": "#ffffff24",
        "scrollbarSlider.activeBackground": "#ffffff30",
        "minimap.background": "#000000",
        "editorBracketHighlight.foreground1": "#9a9a9a",
        "editorBracketHighlight.foreground2": "#9a9a9a",
        "editorBracketHighlight.foreground3": "#9a9a9a",
        "editorBracketMatch.background": "#ffffff14",
        "editorBracketMatch.border": "#ffffff30",
      },
    });

    /* Host: replaces the gutter + highlight layers inside .editor */
    const host = document.createElement("div");
    host.className = "monaco-host";
    editorEl.append(host);
    editorEl.classList.add("has-monaco");

    const fontSize = parseFloat(cssVar("--editor-font-size", "12.5px")) || 12.5;
    const editor = monaco.editor.create(host, {
      value: codeEl.value,
      language: "lua",
      theme: "lithium",
      automaticLayout: true,
      fontFamily: cssVar("--editor-font-family", '"JetBrains Mono", Consolas, monospace'),
      fontSize,
      lineHeight: Math.round(fontSize * 1.55),
      tabSize: 4,
      insertSpaces: true,
      minimap: { enabled: true, scale: 1, renderCharacters: false, showSlider: "mouseover" },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      cursorBlinking: "smooth",
      cursorSmoothCaretAnimation: "on",
      renderLineHighlight: "line",
      padding: { top: 12, bottom: 12 },
      lineNumbersMinChars: 3,
      glyphMargin: false,
      folding: true,
      bracketPairColorization: { enabled: false },
      guides: { indentation: true },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false, alwaysConsumeMouseWheel: false },
      fixedOverflowWidgets: true,
      contextmenu: false,
    });

    /* textarea.value  ->  Monaco (tab switches, opening files, clearing) */
    const proto = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
    let fromMonaco = false;
    Object.defineProperty(codeEl, "value", {
      configurable: true,
      get() { return proto.get.call(this); },
      set(v) {
        proto.set.call(this, v);
        if (!fromMonaco && editor.getValue() !== v) {
          editor.setValue(v);
          editor.setScrollTop(0);
          editor.setPosition({ lineNumber: 1, column: 1 });
        }
      },
    });

    /* Monaco  ->  textarea (+ the same "input" event app.js listens for) */
    editor.onDidChangeModelContent(() => {
      fromMonaco = true;
      proto.set.call(codeEl, editor.getValue());
      codeEl.dispatchEvent(new Event("input", { bubbles: true }));
      fromMonaco = false;
      showPos();
    });

    function showPos() {
      const p = editor.getPosition();
      if (posEl && p) posEl.textContent = "Ln " + p.lineNumber + ", Col " + p.column;
    }
    editor.onDidChangeCursorPosition(showPos);
    editor.onDidFocusEditorText(showPos);
    showPos();

    /* Ctrl+Enter / Ctrl+S use the app's own buttons */
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      const run = document.getElementById("execute-btn");
      if (run) run.click();
    });

    /* Follow the app's font settings when they change */
    new MutationObserver(() => {
      const size = parseFloat(cssVar("--editor-font-size", "12.5px")) || 12.5;
      editor.updateOptions({
        fontSize: size,
        lineHeight: Math.round(size * 1.55),
        fontFamily: cssVar("--editor-font-family", '"JetBrains Mono", Consolas, monospace'),
      });
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });

    window.lithiumMonaco = editor;
  }
})();
