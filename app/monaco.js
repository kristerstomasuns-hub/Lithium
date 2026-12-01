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

  const LUAPARSE = "https://cdn.jsdelivr.net/npm/luaparse@0.3.1/luaparse.js";

  function load(src, ok, bad) {
    const el = document.createElement("script");
    el.src = src;
    el.onload = ok;
    el.onerror = bad;
    document.head.append(el);
  }

  // luaparse first: loaded after Monaco's AMD loader it would register as a module instead of window.luaparse
  load(LUAPARSE, startMonaco, startMonaco);
  function startMonaco() {
    load(BASE + "/vs/loader.js", boot, () => console.warn("[Lithium] Monaco didn't load; using the basic editor."));
  }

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
    registerLuau(monaco);

    monaco.editor.defineTheme("lithium", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "6A9955", fontStyle: "italic" },
        { token: "string", foreground: "CE9178" },
        { token: "string.escape", foreground: "D7BA7D" },
        { token: "number", foreground: "B5CEA8" },
        { token: "keyword", foreground: "569CD6" },
        { token: "keyword.control", foreground: "C586C0" },
        { token: "constant", foreground: "569CD6" },
        { token: "global", foreground: "4EC9B0" },
        { token: "function", foreground: "DCDCAA" },
        { token: "property", foreground: "9CDCFE" },
        { token: "identifier", foreground: "9CDCFE" },
        { token: "operator", foreground: "D4D4D4" },
        { token: "delimiter", foreground: "D4D4D4" },
      ],
      colors: {
        "editor.background": "#000000",
        "editor.foreground": "#D4D4D4",
        "editorLineNumber.foreground": "#4a4a4a",
        "editorLineNumber.activeForeground": "#c6c6c6",
        "editorGutter.background": "#050505",
        "editor.lineHighlightBackground": "#0d0d0d",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": "#264F78",
        "editor.inactiveSelectionBackground": "#3A3D41",
        "editorCursor.foreground": "#AEAFAD",
        "editorIndentGuide.background1": "#1a1a1a",
        "editorIndentGuide.activeBackground1": "#333333",
        "editorWidget.background": "#0f0f0f",
        "editorWidget.border": "#222222",
        "editorHoverWidget.background": "#0f0f0f",
        "editorHoverWidget.border": "#2a2a2a",
        "editorSuggestWidget.background": "#0f0f0f",
        "editorSuggestWidget.border": "#222222",
        "editorSuggestWidget.selectedBackground": "#04395E",
        "editorError.foreground": "#F14C4C",
        "editorWarning.foreground": "#CCA700",
        "scrollbarSlider.background": "#ffffff14",
        "scrollbarSlider.hoverBackground": "#ffffff24",
        "scrollbarSlider.activeBackground": "#ffffff30",
        "minimap.background": "#000000",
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
      language: "luau",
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
      bracketPairColorization: { enabled: true },
      guides: { indentation: true },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false, alwaysConsumeMouseWheel: false },
      fixedOverflowWidgets: true,
      contextmenu: false,
      renderValidationDecorations: "on",
      quickSuggestions: { other: true, comments: false, strings: false },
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

    /* Syntax errors: red squiggles + hover message, like in VS Code */
    let lintTimer = 0;
    function lint() {
      const model = editor.getModel();
      if (!model) return;
      const markers = [];
      if (window.luaparse) {
        try {
          window.luaparse.parse(toLua53(model.getValue()), { luaVersion: "5.3", comments: false, locations: false, scope: false });
        } catch (e) {
          if (typeof e.index === "number") {
            const start = model.getPositionAt(e.index);
            const word = model.getWordAtPosition(start);
            markers.push({
              severity: monaco.MarkerSeverity.Error,
              message: String(e.message || "Syntax error").replace(/^\[\d+:\d+\]\s*/, ""),
              startLineNumber: start.lineNumber,
              startColumn: start.column,
              endLineNumber: start.lineNumber,
              endColumn: word ? word.endColumn : start.column + 1,
              source: "Lua",
            });
          }
        }
      }
      monaco.editor.setModelMarkers(model, "lua", markers);
    }
    editor.onDidChangeModelContent(() => { clearTimeout(lintTimer); lintTimer = setTimeout(lint, 250); });
    lint();

    window.lithiumMonaco = editor;
  }

  /* Luau extras (continue, +=, ...) rewritten in place to Lua 5.3 the parser
     understands. Same length, so error positions still line up. */
  function toLua53(src) {
    return src
      .replace(/\bcontinue\b/g, "goto con")
      .replace(/\.\.=/g, "  =")
      .replace(/([+\-*/%^])=/g, " =");
  }

  /* Lua / Luau colouring: keywords, control flow, Roblox globals, calls, properties */
  function registerLuau(monaco) {
    monaco.languages.register({ id: "luau" });
    monaco.languages.setLanguageConfiguration("luau", {
      comments: { lineComment: "--", blockComment: ["--[[", "]]"] },
      brackets: [["{", "}"], ["[", "]"], ["(", ")"]],
      autoClosingPairs: [
        { open: "{", close: "}" }, { open: "[", close: "]" }, { open: "(", close: ")" },
        { open: '"', close: '"', notIn: ["string"] }, { open: "'", close: "'", notIn: ["string"] },
      ],
      surroundingPairs: [{ open: "{", close: "}" }, { open: "[", close: "]" }, { open: "(", close: ")" }, { open: '"', close: '"' }, { open: "'", close: "'" }],
      indentationRules: {
        increaseIndentPattern: /^\s*((\b(else|function|then|do|repeat)\b((?!\b(end|until)\b).)*)|(\{\s*))$/,
        decreaseIndentPattern: /^\s*((\b(elseif|else|end|until)\b)|(\})|(\)))/,
      },
    });
    monaco.languages.setMonarchTokensProvider("luau", {
      defaultToken: "",
      keywords: ["and", "break", "do", "else", "elseif", "end", "for", "function", "goto", "if", "in", "local", "not", "or", "repeat", "return", "then", "until", "while", "continue", "export", "type"],
      control: ["if", "then", "else", "elseif", "end", "for", "while", "do", "repeat", "until", "return", "break", "continue", "in"],
      constants: ["true", "false", "nil", "self"],
      globals: ["game", "workspace", "script", "shared", "_G", "Instance", "Enum", "Vector2", "Vector3", "CFrame", "Color3", "UDim", "UDim2", "BrickColor", "Ray", "TweenInfo", "task", "math", "table", "string", "coroutine", "os", "debug", "utf8", "bit32", "buffer", "Drawing", "getgenv", "getrenv", "getgc", "hookfunction", "hookmetamethod", "loadstring", "request", "syn", "fluxus", "identifyexecutor"],
      builtins: ["print", "warn", "error", "assert", "pcall", "xpcall", "require", "select", "type", "typeof", "tostring", "tonumber", "pairs", "ipairs", "next", "rawget", "rawset", "rawequal", "setmetatable", "getmetatable", "unpack", "wait", "spawn", "delay", "tick"],
      symbols: /[=><!~?:&|+\-*\/\^%#.]+/,
      tokenizer: {
        root: [
          [/--\[(=*)\[/, { token: "comment", next: "@blockComment.$1" }],
          [/--.*$/, "comment"],
          [/\[(=*)\[/, { token: "string", next: "@longString.$1" }],
          [/"/, { token: "string", next: "@dstring" }],
          [/'/, { token: "string", next: "@sstring" }],
          [/`/, { token: "string", next: "@bstring" }],
          [/0[xX][0-9a-fA-F_]+/, "number"],
          [/0[bB][01_]+/, "number"],
          [/\d[\d_]*(\.\d+)?([eE][+-]?\d+)?/, "number"],
          [/(\.|:)([a-zA-Z_]\w*)(?=\s*[\(\{"'])/, ["delimiter", "function"]],
          [/(\.|:)([a-zA-Z_]\w*)/, ["delimiter", "property"]],
          [/[a-zA-Z_]\w*(?=\s*[\(\{"'])/, {
            cases: { "@control": "keyword.control", "@keywords": "keyword", "@globals": "global", "@default": "function" },
          }],
          [/[a-zA-Z_]\w*/, {
            cases: {
              "@constants": "constant", "@control": "keyword.control", "@keywords": "keyword",
              "@globals": "global", "@builtins": "function", "@default": "identifier",
            },
          }],
          [/[{}()\[\]]/, "@brackets"],
          [/@symbols/, "operator"],
          [/[;,]/, "delimiter"],
          [/\s+/, ""],
        ],
        blockComment: [
          [/\](=*)\]/, { cases: { "$1==$S2": { token: "comment", next: "@pop" }, "@default": "comment" } }],
          [/./, "comment"],
        ],
        longString: [
          [/\](=*)\]/, { cases: { "$1==$S2": { token: "string", next: "@pop" }, "@default": "string" } }],
          [/./, "string"],
        ],
        dstring: [[/\\./, "string.escape"], [/"/, { token: "string", next: "@pop" }], [/[^\\"]+/, "string"]],
        sstring: [[/\\./, "string.escape"], [/'/, { token: "string", next: "@pop" }], [/[^\\']+/, "string"]],
        bstring: [[/\\./, "string.escape"], [/`/, { token: "string", next: "@pop" }], [/\{[^}]*\}/, "identifier"], [/[^\\`{]+/, "string"]],
      },
    });
  }
})();
