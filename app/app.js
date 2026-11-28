/* Lithium — executor UI logic (frontend only) */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const inTauri = () => Boolean(window.__TAURI__ && window.__TAURI__.core);
  const tauriInvoke = (command, args) => {
    if (!inTauri()) {
      return Promise.reject(new Error("Tauri API is unavailable"));
    }
    return window.__TAURI__.core.invoke(command, args);
  };

  /* ------------------------------------------------------------------ *
   * Settings (persisted on this machine)
   * ------------------------------------------------------------------ */

  const SETTINGS_KEY = "lithium.settings";

  const DEFAULT_SETTINGS = {
    detectRoblox: true,
    openTerminal: true,
    confirmUninstall: true,
    fontSize: 13,
    fontFamily: "jetbrains",
    tabSize: 4,
  };

  const SETTING_INPUTS = $$("[data-setting]");
  const settingsSaved = $("#settings-saved");

  let settings = loadSettings();
  let savedTimer = 0;

  function loadSettings() {
    const merged = Object.assign({}, DEFAULT_SETTINGS);

    try {
      const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      Object.keys(DEFAULT_SETTINGS).forEach((key) => {
        if (stored && typeof stored[key] === typeof DEFAULT_SETTINGS[key]) {
          merged[key] = stored[key];
        }
      });
    } catch (error) {
      /* Unreadable or unavailable storage — keep the defaults. */
    }

    return merged;
  }

  function persistSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
      /* Storage can be unavailable — settings stay in memory. */
    }
  }

  const EDITOR_FONTS = {
    jetbrains: '"JetBrains Mono", "Cascadia Mono", Consolas, monospace',
    cascadia: '"Cascadia Mono", Consolas, monospace',
    consolas: 'Consolas, "Courier New", monospace',
    fira: '"Fira Code", "Cascadia Mono", Consolas, monospace',
  };

  function applySettings() {
    const root = document.documentElement;
    root.style.setProperty("--editor-font-size", settings.fontSize + "px");
    root.style.setProperty("--editor-line-height", Math.round(settings.fontSize * 1.55) + "px");
    root.style.setProperty(
      "--editor-font-family",
      EDITOR_FONTS[settings.fontFamily] || EDITOR_FONTS.jetbrains
    );

    SETTING_INPUTS.forEach((input) => {
      const value = settings[input.dataset.setting];
      if (input.type === "checkbox") {
        input.checked = Boolean(value);
      } else {
        input.value = String(value);
      }
    });
  }

  function flashSaved(text) {
    if (!settingsSaved) {
      return;
    }
    settingsSaved.textContent = text;
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => {
      settingsSaved.textContent = "";
    }, 1600);
  }

  SETTING_INPUTS.forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.setting;
      const fallback = DEFAULT_SETTINGS[key];

      if (input.type === "checkbox") {
        settings[key] = input.checked;
      } else if (input.type === "number") {
        const min = Number(input.min || fallback);
        const max = Number(input.max || fallback);
        const parsed = Number(input.value);
        settings[key] = Math.min(max, Math.max(min, parsed || fallback));
        input.value = String(settings[key]);
      } else if (typeof fallback === "string") {
        settings[key] = input.value;
      } else {
        settings[key] = Number(input.value);
      }

      persistSettings();
      applySettings();
      flashSaved("Saved");
    });
  });

  $("#settings-reset").addEventListener("click", () => {
    settings = Object.assign({}, DEFAULT_SETTINGS);
    persistSettings();
    applySettings();
    flashSaved("Defaults restored");
  });

  /* ------------------------------------------------------------------ *
   * Scripts
   * ------------------------------------------------------------------ */

  const DEFAULT_SCRIPT = `-- Untitled 1 · Lithium executor
print("Lithium")
`;

  const SCRIPTS = {
    "infiniteyield.lua": `-- infiniteyield.lua
-- Example autoexec loader

local ENTRY = "https://raw.githubusercontent.com/EdgeIY/infiniteyield/master/source"

local ok, source = pcall(function()
    return game:HttpGet(ENTRY)
end)

if not ok then
    warn("Lithium: could not fetch Infinite Yield")
    return
end

local chunk, err = loadstring(source)
if not chunk then
    warn("Lithium: " .. tostring(err))
    return
end

chunk()
print("[Lithium] Infinite Yield loaded")
`,
    "lithium-hub.lua": `-- lithium-hub.lua
local CoreGui = game:GetService("CoreGui")

local gui = Instance.new("ScreenGui")
gui.Name = "LithiumHub"
gui.ResetOnSpawn = false
gui.Parent = CoreGui

local window = Instance.new("Frame")
window.Name = "Window"
window.Size = UDim2.fromOffset(340, 240)
window.Position = UDim2.fromScale(0.5, 0.5)
window.AnchorPoint = Vector2.new(0.5, 0.5)
window.BackgroundColor3 = Color3.fromRGB(14, 20, 17)
window.BorderSizePixel = 0
window.Parent = gui

local title = Instance.new("TextLabel")
title.Size = UDim2.new(1, 0, 0, 40)
title.BackgroundColor3 = Color3.fromRGB(18, 26, 22)
title.BorderSizePixel = 0
title.Font = Enum.Font.GothamBold
title.Text = "Lithium"
title.TextColor3 = Color3.fromRGB(61, 220, 132)
title.TextSize = 15
title.Parent = window

print("[Lithium] hub loaded")
`,
    "auto-farm.lua": `-- auto-farm.lua
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local LocalPlayer = Players.LocalPlayer

local ENABLED = true

local function nearestEnemy()
    local character = LocalPlayer.Character
    if not character or not character:FindFirstChild("HumanoidRootPart") then
        return nil
    end

    local origin = character.HumanoidRootPart.Position
    local best, bestDistance = nil, math.huge

    for _, player in ipairs(Players:GetPlayers()) do
        if player ~= LocalPlayer and player.Character then
            local root = player.Character:FindFirstChild("HumanoidRootPart")
            if root then
                local distance = (root.Position - origin).Magnitude
                if distance < bestDistance then
                    best, bestDistance = root, distance
                end
            end
        end
    end

    return best
end

RunService.Heartbeat:Connect(function()
    if not ENABLED then
        return
    end

    local target = nearestEnemy()
    if target then
        print("[Lithium] target at", math.floor(target.Position.X), math.floor(target.Position.Z))
    end
end)
`,
  };

  /* ------------------------------------------------------------------ *
   * Terminal
   * ------------------------------------------------------------------ */

  const terminal = $("#terminal");
  const termOutput = $("#term-output");
  const termInput = $("#term-input");

  function log(text, variant = "") {
    const line = document.createElement("div");
    line.className = "term-line" + (variant ? " " + variant : "");
    line.textContent = text;
    termOutput.append(line);
    termOutput.scrollTop = termOutput.scrollHeight;
  }

  /* ------------------------------------------------------------------ *
   * Notifications + live injection state
   * ------------------------------------------------------------------ */

  const toastHost = $("#toasts");
  let injected = false;
  let robloxOpen = false;
  let launchPolling = false;
  let autoexecRan = false;

  function notify(message, variant = "ok") {
    if (!toastHost) {
      return;
    }

    const toast = document.createElement("div");
    toast.className = "toast" + (variant ? " toast--" + variant : "");

    const mark = document.createElement("span");
    mark.className = "toast__mark";
    mark.append(svgIcon(variant === "err" ? "i-x" : variant === "warn" ? "i-bolt" : "i-check", "icon"));

    const text = document.createElement("span");
    text.className = "toast__text";
    text.textContent = message;

    const close = document.createElement("button");
    close.type = "button";
    close.className = "toast__close";
    close.setAttribute("aria-label", "Dismiss notification");
    close.append(svgIcon("i-x", "icon"));

    let timer = 0;
    function dismiss() {
      clearTimeout(timer);
      if (!toast.isConnected || toast.classList.contains("is-leaving")) {
        return;
      }
      toast.classList.add("is-leaving");
      setTimeout(() => toast.remove(), 220);
    }

    toast.addEventListener("click", dismiss);
    toast.append(mark, text, close);
    toastHost.append(toast);
    timer = setTimeout(dismiss, 4200);
  }

  /* The module's TCP port answers only while it is loaded in Roblox. */
  async function refreshStatus(announce = false) {
    if (!inTauri()) {
      return null;
    }

    let status;
    try {
      status = await tauriInvoke("injection_status");
    } catch (error) {
      return null;
    }
    if (!status) {
      return null;
    }

    const wasInjected = injected;
    const wasRobloxOpen = robloxOpen;
    injected = Boolean(status.injected);
    robloxOpen = Boolean(status.roblox_open);
    if (!injected) {
      autoexecRan = false;
    }

    setInstance(
      injected ? "Injected" : robloxOpen ? "Roblox open" : "No instances",
      injected ? "ok" : robloxOpen ? "idle" : "off"
    );
    const step = $("#step-instance");
    setStepDone(step, injected);
    $("#step-instance .step__desc").textContent = injected
      ? "Lithium is injected — execute scripts now."
      : robloxOpen
        ? "Roblox is open — inject Lithium to execute scripts."
        : "Launch the game to establish a connection.";

    if (announce && !launchPolling) {
      if (!wasInjected && injected) {
        notify("Injected", "ok");
        runAutoexec();
      } else if (wasInjected && !injected) {
        notify("Not injected", "warn");
      } else if (wasRobloxOpen && !robloxOpen) {
        notify("Roblox isn't open", "warn");
      }
    }

    return status;
  }

  function setTerminal(open) {
    terminal.classList.toggle("is-hidden", !open);
    if (open) {
      terminal.classList.remove("is-expanded");
    }
  }

  function runCommand(raw) {
    const command = raw.trim().toLowerCase();
    if (!command) {
      return;
    }

    log("lithium ❯ " + raw.trim(), "term-line--muted");

    switch (command) {
      case "help":
        log("Commands:", "term-line--muted");
        log("  help      list available commands", "term-line--muted");
        log("  status    executor and instance state", "term-line--muted");
        log("  launch    launch Roblox and inject Lithium", "term-line--muted");
        log("  execute   run the active script in the game", "term-line--muted");
        log("  version   print the Lithium version", "term-line--muted");
        log("  clear     clear the terminal", "term-line--muted");
        break;
      case "clear":
        termOutput.replaceChildren();
        break;
      case "status":
        log("Lithium v1.0.0", "term-line--ok");
        log("instance: " + $("#instance-label").textContent, "term-line--muted");
        break;
      case "version":
        log("Lithium v" + appVersion + " (build 2026.11.27)", "term-line--ok");
        break;
      case "launch":
      case "inject":
        launch();
        break;
      case "run":
      case "execute":
        executeActiveScript();
        break;
      default:
        log('Unknown command: "' + command + '" — type help.', "term-line--err");
    }
  }

  termInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") {
      return;
    }
    const value = termInput.value;
    termInput.value = "";
    runCommand(value);
  });

  $("#clear-term").addEventListener("click", () => termOutput.replaceChildren());
  $("#close-term").addEventListener("click", () => setTerminal(false));
  $("#expand-term").addEventListener("click", () => {
    if (terminal.classList.contains("is-hidden")) {
      setTerminal(true);
      return;
    }
    terminal.classList.toggle("is-expanded");
  });
  $("#layout-btn").addEventListener("click", () => {
    setTerminal(terminal.classList.contains("is-hidden"));
  });
  $("#term-search").addEventListener("input", (event) => {
    const query = event.target.value.trim().toLowerCase();
    $$(".term-line", termOutput).forEach((line) => {
      line.hidden = Boolean(query) && !line.textContent.toLowerCase().includes(query);
    });
  });

  log("Lithium v1.0.0", "term-line--ok");
  log('Type "help" for available commands.', "term-line--muted");

  /* ------------------------------------------------------------------ *
   * Instance + checklist
   * ------------------------------------------------------------------ */

  const steps = $$(".step");
  const instanceDot = $("#instance-dot");
  const instanceLabel = $("#instance-label");

  function setInstance(label, state) {
    instanceLabel.textContent = label;
    instanceDot.className = "dot" + (state === "ok" ? " dot--ok" : state === "idle" ? " dot--idle" : "");
  }

  function refreshStepCount() {
    const done = steps.filter((step) => step.classList.contains("is-done")).length;
    $("#step-count").textContent = done + " of " + steps.length;
  }

  function setStepDone(step, done) {
    step.classList.toggle("is-done", done);
    step.classList.toggle("is-pending", !done);
    refreshStepCount();
  }

  /* Finds the newest installed Roblox version folder and fills in the path. */
  async function detectRoblox(options = {}) {
    const manual = Boolean(options.manual);
    const pathInput = $("#game-path");
    const step = $("#step-game");

    if (manual) {
      setTerminal(true);
      log("> Scanning for Roblox installations…", "term-line--muted");
    }

    if (!inTauri()) {
      pathInput.value = "C:\\Program Files\\Roblox\\Versions\\version-6f8f0d450e2a4b3d";
      setStepDone(step, true);
      if (manual) {
        log("  Browser preview — Roblox detection runs in the desktop build.", "term-line--muted");
      }
      return;
    }

    try {
      const installs = await tauriInvoke("detect_roblox");
      const newest = Array.isArray(installs) && installs.length > 0 ? installs[0] : null;

      if (newest) {
        pathInput.value = newest.path;
        setStepDone(step, true);
        log("✓ Roblox " + newest.version + " detected", "term-line--ok");
        if (installs.length > 1) {
          log("  Ignored " + (installs.length - 1) + " older version(s).", "term-line--muted");
        }
      } else {
        pathInput.value = "";
        pathInput.placeholder = "No Roblox installation found";
        setStepDone(step, false);
        log("No Roblox installation found — install Roblox or set the path manually.", "term-line--err");
      }
    } catch (error) {
      setStepDone(step, false);
      log("Roblox detection failed: " + error, "term-line--err");
    }
  }

  steps.forEach((step) => {
    const node = $(".step__node", step);
    if (!node) {
      return;
    }
    node.addEventListener("click", () => setStepDone(step, !step.classList.contains("is-done")));
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setStepDone(step, !step.classList.contains("is-done"));
      }
    });
  });

  let launching = false;

  /* Runs the injector that lives in %LOCALAPPDATA%\Lithium. */
  async function launch() {
    if (launching) {
      return;
    }
    launching = true;

    if (settings.openTerminal) {
      setTerminal(true);
    }
    log("> Starting injector.exe…", "term-line--muted");

    if (!inTauri()) {
      log("  Browser preview — injection runs in the desktop build.", "term-line--muted");
      launching = false;
      return;
    }

    try {
      // The injector stays silent; its exit code tells us why it stopped.
      const result = await tauriInvoke("launch_injector");
      setInstance("Injecting…", "idle");
      setStepDone($("#step-instance"), false);
      $("#step-instance .step__desc").textContent = "Injector started — waiting for the game.";

      if (result && result.finished) {
        if (result.code === 2) {
          notify("Roblox isn't open", "warn");
          log("✗ Roblox isn't open — start Roblox, then inject.", "term-line--err");
          return;
        }
        if (result.code === 3) {
          notify("Not injected", "warn");
          log("✗ Not injected — the injector could not load Lithium.", "term-line--err");
          return;
        }
      }

      // Code 0 (or a still-running injector) needs the module's TCP port to
      // confirm the injection actually took effect.
      launchPolling = true;
      let ready = false;
      try {
        for (let attempt = 0; attempt < 40; attempt += 1) {
          await sleep(500);
          const status = await refreshStatus(false);
          if (status && status.injected) {
            ready = true;
            break;
          }
        }
      } finally {
        launchPolling = false;
      }

      if (ready) {
        notify("Injected", "ok");
        log("✓ Lithium is injected — execute scripts now.", "term-line--ok");
        runAutoexec();
      } else {
        notify("Not injected", "warn");
        log("✗ Not injected — the injector did not confirm a connection.", "term-line--err");
      }
    } catch (error) {
      launchPolling = false;
      log("✗ Inject failed: " + error, "term-line--err");
    } finally {
      launching = false;
    }
  }

  $("#launch-btn").addEventListener("click", launch);

  $("#updates-btn").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (button.disabled) {
      return;
    }
    button.disabled = true;
    setTerminal(true);
    log("> Checking for Lithium updates…", "term-line--muted");
    try {
      await runBootstrap(false);
    } finally {
      button.disabled = false;
    }
  });

  let uninstallArmed = false;
  let uninstallTimer = 0;

  $("#uninstall-btn").addEventListener("click", (event) => {
    const button = event.currentTarget;

    if (settings.confirmUninstall && !uninstallArmed) {
      uninstallArmed = true;
      button.classList.add("is-armed");
      setTerminal(true);
      log("Click Uninstall again to remove the Lithium files.", "term-line--muted");
      clearTimeout(uninstallTimer);
      uninstallTimer = setTimeout(() => {
        uninstallArmed = false;
        button.classList.remove("is-armed");
      }, 4000);
      return;
    }

    uninstallArmed = false;
    clearTimeout(uninstallTimer);
    button.classList.remove("is-armed");

    const step = $("#step-files");
    const installed = !step.classList.contains("is-done");
    setStepDone(step, installed);
    $$("#step-files .chip").forEach((chip) => chip.classList.toggle("is-muted", !installed));
    setTerminal(true);
    log(
      installed
        ? "✓ Lithium.dll, LithiumUI.dll and lithium.bin restored."
        : "Removed Lithium.dll, LithiumUI.dll and lithium.bin.",
      installed ? "term-line--ok" : "term-line--muted"
    );
  });

  $("#browse-btn").addEventListener("click", () => {
    detectRoblox({ manual: true });
  });

  $("#game-path").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
      log("Roblox path updated: " + event.currentTarget.value, "term-line--muted");
    }
  });

  /* ------------------------------------------------------------------ *
   * Disk-backed script folders
   * `scripts\` feeds the Scripts list; `autoexec\` runs on inject.
   * ------------------------------------------------------------------ */

  const scriptFiles = [];

  function scriptFileElement(entry) {
    const item = document.createElement("li");
    item.className = "file-item";
    item.dataset.script = entry.name;
    item.dataset.folder = entry.folder;
    item.title = entry.folder === "autoexec" ? "Autoexec · " + entry.name : entry.name;
    item.innerHTML =
      '<svg class="icon file-icon" width="13" height="13" aria-hidden="true"><use href="#i-file"/></svg>' +
      '<span class="file-name"></span>';
    $(".file-name", item).textContent = entry.name;
    return item;
  }

  function renderScriptLists(search = "") {
    const needle = search.trim().toLowerCase();
    const matches = (folder) => scriptFiles.filter(
      (entry) => entry.folder === folder && entry.name.toLowerCase().includes(needle)
    );
    const scripts = matches("scripts");
    const autoexec = matches("autoexec");

    const scriptList = $("#script-list");
    const autoList = $("#autoexec-list");
    if (scriptList) {
      scriptList.replaceChildren(...scripts.map(scriptFileElement));
    }
    if (autoList) {
      autoList.replaceChildren(...autoexec.map(scriptFileElement));
    }

    const scriptsEmpty = $("#scripts-empty");
    const autoEmpty = $("#autoexec-empty");
    if (scriptsEmpty) {
      scriptsEmpty.hidden = scripts.length > 0;
    }
    if (autoEmpty) {
      autoEmpty.hidden = autoexec.length > 0;
    }

    updateSidebarActive(activeTab());
  }

  async function loadScriptFiles() {
    scriptFiles.length = 0;

    if (!inTauri()) {
      Object.keys(SCRIPTS).forEach((name) => {
        scriptFiles.push({ folder: "scripts", name, path: "" });
      });
      renderScriptLists($("#script-search") ? $("#script-search").value : "");
      return;
    }

    try {
      const entries = await tauriInvoke("list_script_files");
      (entries || []).forEach((entry) => {
        scriptFiles.push({ folder: entry.folder, name: entry.name, path: entry.path });
      });
      renderScriptLists($("#script-search") ? $("#script-search").value : "");
    } catch (error) {
      log("✗ Could not read script folders: " + error, "term-line--err");
    }
  }

  async function readScript(folder, name) {
    if (!inTauri()) {
      return SCRIPTS[name] || "-- " + name + "\n";
    }
    return await tauriInvoke("read_script", { folder, name });
  }

  async function writeScript(folder, name, content) {
    if (!inTauri()) {
      return;
    }
    await tauriInvoke("write_script", { folder, name, content });
  }

  async function openFolder(folder) {
    if (!inTauri()) {
      return;
    }
    try {
      await tauriInvoke("open_script_folder", { folder });
    } catch (error) {
      notify("Could not open folder", "err");
      log("✗ Could not open " + folder + " folder: " + error, "term-line--err");
    }
  }

  async function createScript(folder) {
    const used = new Set(
      scriptFiles
        .filter((entry) => entry.folder === folder)
        .map((entry) => entry.name.toLowerCase())
    );
    const prefix = folder === "autoexec" ? "autoexec-" : "script-";
    let index = 1;
    let name = prefix + index + ".lua";
    while (used.has(name.toLowerCase())) {
      index += 1;
      name = prefix + index + ".lua";
    }

    const content = "-- " + name + "\n-- Created in " + folder + "\n\n";

    try {
      await writeScript(folder, name, content);
      await loadScriptFiles();
      await openScript(name, folder);
      notify("Created " + name, "ok");
      log("✓ Created " + folder + "\\" + name, "term-line--ok");
    } catch (error) {
      notify("Could not create script", "err");
      log("✗ Could not create script: " + error, "term-line--err");
    }
  }

  async function saveActiveScript() {
    const tab = activeTab();
    if (!tab || tab.kind !== "script" || !tab.folder || !tab.script) {
      notify("Open a saved script first", "warn");
      return;
    }

    tab.content = codeEl.value;
    try {
      await writeScript(tab.folder, tab.script, tab.content);
      tab.dirty = false;
      renderTabs();
      notify("Saved " + tab.script, "ok");
      log("✓ Saved " + tab.folder + "\\" + tab.script, "term-line--ok");
    } catch (error) {
      notify("Could not save script", "err");
      log("✗ Could not save script: " + error, "term-line--err");
    }
  }

  async function runAutoexec() {
    if (!inTauri() || autoexecRan || !injected) {
      return;
    }
    autoexecRan = true;

    const files = scriptFiles.filter((entry) => entry.folder === "autoexec");
    if (!files.length) {
      log("  No autoexec scripts — add .lua files to the autoexec folder.", "term-line--muted");
      return;
    }

    log("> Running " + files.length + " autoexec script(s)…", "term-line--muted");
    for (const entry of files) {
      try {
        const source = await readScript("autoexec", entry.name);
        if (!source.trim()) {
          continue;
        }
        await tauriInvoke("execute_script", { script: source });
        log("✓ Autoexec: " + entry.name, "term-line--ok");
      } catch (error) {
        log("✗ Autoexec " + entry.name + ": " + error, "term-line--err");
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Tabs + editor
   * ------------------------------------------------------------------ */

  const tabs = [
    { id: "home", title: "Home", kind: "home" },
    { id: "untitled-1", title: "Untitled 1", kind: "script", dirty: true, content: DEFAULT_SCRIPT },
  ];
  let activeTabId = "home";
  let previousTabId = "home";
  let untitledCount = 1;

  const tabStrip = $("#tabs");
  const executeBtn = $("#execute-btn");
  const codeEl = $("#code");
  const highlightEl = $("#highlight");
  const gutterEl = $("#gutter");
  const posEl = $("#pos");
  const settingsView = $("#view-settings");
  const railButtons = $$(".rail-btn");
  const explorerBtn = $("#explorer-btn");
  const settingsBtn = $("#settings-btn");

  const LUA_KEYWORDS = new Set([
    "and", "break", "do", "else", "elseif", "end", "false", "for", "function", "if",
    "in", "local", "nil", "not", "or", "repeat", "return", "then", "true", "until",
    "while", "continue",
  ]);

  const LUA_GLOBALS = new Set([
    "game", "workspace", "script", "shared", "_G", "Instance", "Enum", "Vector2",
    "Vector3", "CFrame", "Color3", "UDim", "UDim2", "task", "wait", "print", "warn",
    "pcall", "tick", "Players", "require", "loadstring", "math", "table", "string",
  ]);

  const TOKEN_PATTERN = /(--\[\[[\s\S]*?\]\]|--[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g;

  function escapeHtml(value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightLua(source) {
    let output = "";
    let cursor = 0;
    let match;

    TOKEN_PATTERN.lastIndex = 0;
    while ((match = TOKEN_PATTERN.exec(source)) !== null) {
      output += escapeHtml(source.slice(cursor, match.index));

      const [token, comment, string, number, word] = match;
      let className = "";

      if (comment) {
        className = "tok-com";
      } else if (string) {
        className = "tok-str";
      } else if (number) {
        className = "tok-num";
      } else if (word) {
        if (LUA_KEYWORDS.has(word)) {
          className = "tok-kw";
        } else if (LUA_GLOBALS.has(word)) {
          className = "tok-glob";
        } else if (source[match.index + word.length] === "(") {
          className = "tok-fn";
        }
      }

      output += className
        ? '<span class="' + className + '">' + escapeHtml(token) + "</span>"
        : escapeHtml(token);

      cursor = TOKEN_PATTERN.lastIndex;
    }

    return output + escapeHtml(source.slice(cursor));
  }

  function activeTab() {
    return tabs.find((tab) => tab.id === activeTabId) || null;
  }

  /* The Run button in the tab bar only applies to script tabs. */
  function syncRunButton(tab) {
    executeBtn.style.display = tab && tab.kind === "script" ? "" : "none";
  }

  function renderTabs() {
    tabStrip.replaceChildren();

    tabs.forEach((tab) => {
      const element = document.createElement("div");
      element.className = "tab" + (tab.id === activeTabId ? " is-active" : "");
      element.setAttribute("role", "tab");
      element.setAttribute("aria-selected", String(tab.id === activeTabId));
      element.dataset.tab = tab.id;

      const iconId = tab.kind === "home" ? "i-home" : tab.kind === "hub" ? "i-script" : "i-file";
      element.innerHTML =
        '<svg class="icon" width="14" height="14" aria-hidden="true"><use href="#' + iconId + '"/></svg>' +
        '<span class="tab__label"></span>' +
        (tab.kind === "script" && tab.dirty ? '<span class="tab__dot" aria-label="Unsaved changes"></span>' : "") +
        '<button class="tab__close" type="button" aria-label="Close tab"><svg class="icon" width="11" height="11" aria-hidden="true"><use href="#i-x"/></svg></button>';

      $(".tab__label", element).textContent = tab.title;

      element.addEventListener("click", (event) => {
        if (event.target.closest(".tab__close")) {
          closeTab(tab.id);
          return;
        }
        activateTab(tab.id);
      });

      tabStrip.append(element);
    });
  }

  function syncEditorScroll() {
    gutterEl.style.transform = "translateY(" + -codeEl.scrollTop + "px)";
    highlightEl.scrollTop = codeEl.scrollTop;
    highlightEl.scrollLeft = codeEl.scrollLeft;
  }

  function renderEditor() {
    const text = codeEl.value;
    const lineCount = text.split("\n").length;
    const numbers = [];

    for (let index = 1; index <= lineCount; index += 1) {
      numbers.push(index);
    }

    gutterEl.textContent = numbers.join("\n");
    highlightEl.innerHTML = highlightLua(text) + "\n";
    syncEditorScroll();
  }

  function updatePosition() {
    const tab = activeTab();
    if (!tab || tab.kind !== "script") {
      posEl.textContent = "Ln 1, Col 1";
      return;
    }

    const caret = codeEl.selectionStart || 0;
    const before = codeEl.value.slice(0, caret);
    const line = before.split("\n").length;
    const column = caret - before.lastIndexOf("\n");

    posEl.textContent = "Ln " + line + ", Col " + column;
  }

  function updateSidebarActive(tab) {
    $$("#script-list .file-item, #autoexec-list .file-item").forEach((item) => {
      const active = Boolean(tab) &&
        tab.kind === "script" &&
        item.dataset.script === tab.script &&
        item.dataset.folder === (tab.folder || "scripts");
      item.classList.toggle("is-active", active);
    });
  }

  function activateTab(id) {
    const tab = tabs.find((entry) => entry.id === id);
    if (!tab) {
      return;
    }

    if (activeTabId !== id) {
      previousTabId = activeTabId;
    }
    activeTabId = id;
    renderTabs();

    const isEditor = tab.kind === "script";
    const isHub = tab.kind === "hub";
    syncRunButton(tab);
    settingsView.classList.remove("is-active");
    setImmersive(isHub);
    setRail(isHub ? $("#hub-btn") : explorerBtn);
    $("#view-home").classList.toggle("is-active", !isEditor && !isHub);
    $("#view-hub").classList.toggle("is-active", isHub);
    $("#view-editor").classList.toggle("is-active", isEditor);

    if (isHub) {
      $("#hub-query").focus({ preventScroll: true });
    }

    if (isEditor) {
      codeEl.value = tab.content || "";
      codeEl.scrollTop = 0;
      codeEl.scrollLeft = 0;
      renderEditor();
      codeEl.focus({ preventScroll: true });
    }

    updateSidebarActive(tab);
    updatePosition();
  }

  function setRail(activeButton) {
    railButtons.forEach((button) => button.classList.toggle("is-active", button === activeButton));
  }

  /* Settings and the Script Hub take over the window — no sidebar, tabs or terminal. */
  function setImmersive(on) {
    $(".app").classList.toggle("is-immersive", on);
  }

  function openSettings() {
    $("#view-home").classList.remove("is-active");
    $("#view-editor").classList.remove("is-active");
    $("#view-hub").classList.remove("is-active");
    settingsView.classList.add("is-active");
    setImmersive(true);
    setRail(settingsBtn);
    $$("#script-list .file-item, #autoexec-list .file-item").forEach((item) => {
      item.classList.remove("is-active");
    });
    posEl.textContent = "Ln 1, Col 1";
  }

  settingsBtn.addEventListener("click", () => {
    if (settingsView.classList.contains("is-active")) {
      activateTab(activeTabId);
      return;
    }
    openSettings();
  });

  $("#settings-back").addEventListener("click", () => activateTab(activeTabId));

  /* Settings page: section nav + search */
  const settingsNavItems = $$(".settings-nav__item");
  const settingsPanels = $$(".settings-panel");
  const settingsCards = $$(".settings-card");
  const settingsSearch = $("#settings-search");
  let settingsPanelKey = "editor";

  function resetSettingsFilter() {
    settingsCards.forEach((card) => {
      card.hidden = false;
    });
    $$(".setting-row").forEach((row) => {
      row.hidden = false;
    });
  }

  function showSettingsPanel(key) {
    settingsPanelKey = key;
    settingsPanels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== key;
    });
    settingsNavItems.forEach((item) => {
      item.classList.toggle("is-active", item.dataset.settingsPanel === key);
    });
  }

  settingsNavItems.forEach((item) => {
    item.addEventListener("click", () => {
      settingsSearch.value = "";
      resetSettingsFilter();
      showSettingsPanel(item.dataset.settingsPanel);
    });
  });

  settingsSearch.addEventListener("input", () => {
    const query = settingsSearch.value.trim().toLowerCase();

    if (!query) {
      resetSettingsFilter();
      showSettingsPanel(settingsPanelKey);
      return;
    }

    settingsPanels.forEach((panel) => {
      panel.hidden = false;
    });

    settingsCards.forEach((card) => {
      let matches = 0;
      $$(".setting-row", card).forEach((row) => {
        const hit = row.textContent.toLowerCase().includes(query);
        row.hidden = !hit;
        if (hit) {
          matches += 1;
        }
      });
      card.hidden = matches === 0;
    });
  });

  function closeTab(id) {
    const index = tabs.findIndex((tab) => tab.id === id);
    if (index === -1) {
      return;
    }

    tabs.splice(index, 1);

    if (!tabs.length) {
      tabs.push({ id: "home", title: "Home", kind: "home" });
      activeTabId = "home";
      activateTab("home");
      return;
    }

    if (activeTabId === id) {
      const next = tabs[index] || tabs[index - 1];
      activeTabId = next ? next.id : tabs[0].id;
    }

    activateTab(activeTabId);
  }

  function newTab() {
    untitledCount += 1;
    const tab = {
      id: "untitled-" + untitledCount,
      title: "Untitled " + untitledCount,
      kind: "script",
      dirty: true,
      content: DEFAULT_SCRIPT,
    };
    tabs.push(tab);
    activateTab(tab.id);
  }

  async function openScript(name, folder = "scripts") {
    const existing = tabs.find(
      (tab) => tab.kind === "script" && tab.script === name && tab.folder === folder
    );
    if (existing) {
      activateTab(existing.id);
      return;
    }

    let content;
    try {
      content = await readScript(folder, name);
    } catch (error) {
      notify("Could not open script", "err");
      log("✗ Could not open " + folder + "\\" + name + ": " + error, "term-line--err");
      return;
    }

    const tab = {
      id: "script:" + folder + ":" + name,
      title: name,
      kind: "script",
      script: name,
      folder,
      dirty: false,
      content,
    };

    tabs.push(tab);
    activateTab(tab.id);
  }

  $("#new-tab").addEventListener("click", newTab);
  $("#new-script").addEventListener("click", newTab);
  $("#new-script-alt").addEventListener("click", () => createScript("scripts"));
  $("#new-script-file").addEventListener("click", () => createScript("scripts"));
  $("#new-autoexec").addEventListener("click", () => createScript("autoexec"));
  $("#new-autoexec-file").addEventListener("click", () => createScript("autoexec"));
  $("#save-script").addEventListener("click", saveActiveScript);
  $("#open-workspace").addEventListener("click", () => openFolder("workspace"));
  $("#open-autoexec").addEventListener("click", () => openFolder("autoexec"));

  [["#script-list", "scripts"], ["#autoexec-list", "autoexec"]].forEach(([selector, folder]) => {
    const list = $(selector);
    if (!list) {
      return;
    }
    list.addEventListener("click", (event) => {
      const item = event.target.closest(".file-item");
      if (item && item.dataset.script) {
        openScript(item.dataset.script, item.dataset.folder || folder);
      }
    });
  });

  codeEl.addEventListener("input", () => {
    const tab = activeTab();
    if (!tab || tab.kind !== "script") {
      return;
    }

    tab.content = codeEl.value;
    if (!tab.dirty) {
      tab.dirty = true;
      renderTabs();
    }

    renderEditor();
    updatePosition();
  });

  codeEl.addEventListener("scroll", syncEditorScroll);
  codeEl.addEventListener("keyup", updatePosition);
  codeEl.addEventListener("click", updatePosition);
  codeEl.addEventListener("select", updatePosition);

  codeEl.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") {
      return;
    }
    event.preventDefault();
    const start = codeEl.selectionStart;
    const end = codeEl.selectionEnd;
    codeEl.setRangeText(" ".repeat(settings.tabSize), start, end, "end");
    codeEl.dispatchEvent(new Event("input", { bubbles: true }));
  });

  /* ------------------------------------------------------------------ *
   * Execute — ships the active script to the injected module
   * ------------------------------------------------------------------ */

  let executing = false;

  async function executeActiveScript() {
    if (executing) {
      return;
    }

    // Nothing executes until the module's TCP server is answering.
    const status = await refreshStatus(false);
    if (inTauri() && (!status || !status.injected)) {
      notify("Not injected", "err");
      setTerminal(true);
      log("✗ Not injected — inject into Roblox before executing.", "term-line--err");
      return;
    }

    const tab = activeTab();
    if (!tab || tab.kind !== "script") {
      setTerminal(true);
      log("Open a script tab before executing.", "term-line--err");
      return;
    }

    const source = codeEl.value;
    if (!source.trim()) {
      setTerminal(true);
      log("Nothing to execute — the editor is empty.", "term-line--err");
      return;
    }

    executing = true;
    executeBtn.classList.add("is-active");
    setTerminal(true);
    log("> Executing " + tab.title + " — " + source.length + " bytes…", "term-line--muted");

    if (!inTauri()) {
      log("  Browser preview — execution runs in the desktop build.", "term-line--muted");
      executing = false;
      executeBtn.classList.remove("is-active");
      return;
    }

    try {
      await tauriInvoke("execute_script", { script: source });
      setInstance("Injected", "ok");
      log("✓ " + tab.title + " handed to Lithium.", "term-line--ok");
    } catch (error) {
      log("✗ Execute failed: " + error, "term-line--err");
    } finally {
      executing = false;
      executeBtn.classList.remove("is-active");
    }
  }

  executeBtn.addEventListener("click", executeActiveScript);

  /* ------------------------------------------------------------------ *
   * Inject — opens the downloaded injector.exe
   * ------------------------------------------------------------------ */

  const injectBtn = $("#inject-btn");

  injectBtn.addEventListener("click", async () => {
    injectBtn.classList.add("is-active");
    try {
      await launch();
    } finally {
      injectBtn.classList.remove("is-active");
    }
  });

  /* ------------------------------------------------------------------ *
   * Lithium files — created and kept current in %LOCALAPPDATA%\Lithium
   * ------------------------------------------------------------------ */

  let appVersion = "1.0.0";

  function logEntry(line) {
    const text = String(line);
    const variant = text.startsWith("✓")
      ? "term-line--ok"
      : text.startsWith("✗")
        ? "term-line--err"
        : "term-line--muted";
    log("  " + text, variant);
  }

  function svgIcon(id, className) {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", className);
    icon.setAttribute("width", "12");
    icon.setAttribute("height", "12");
    icon.setAttribute("aria-hidden", "true");

    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#" + id);
    icon.append(use);

    return icon;
  }

  // The game client is swapped behind the scenes — never surface it in the UI.
  const HIDDEN_FILES = new Set(["robloxplayerbeta.dll"]);

  function isHiddenFile(name) {
    return HIDDEN_FILES.has(String(name).toLowerCase());
  }

  function renderFileChips(files) {
    const container = $("#file-chips");
    if (!container || !Array.isArray(files) || !files.length) {
      return;
    }

    container.replaceChildren();

    files.filter((file) => !isHiddenFile(file.name)).forEach((file) => {
      const chip = document.createElement("span");
      chip.className = "chip" + (file.status === "failed" ? " is-muted" : "");
      chip.append(svgIcon(file.status === "failed" ? "i-x" : "i-check", "icon"));

      const label = document.createElement("span");
      label.textContent = file.name;
      chip.append(label);

      if (file.detail) {
        const detail = document.createElement("span");
        detail.className = "chip__ver";
        detail.textContent = file.detail;
        chip.append(detail);
      }

      container.append(chip);
    });
  }

  /* Creates the Lithium folder, downloads what is missing and applies updates. */
  async function runBootstrap(startup) {
    if (!inTauri()) {
      log("  Browser preview — Lithium files are managed by the desktop build.", "term-line--muted");
      return null;
    }

    try {
      const report = await tauriInvoke("bootstrap", { startup: Boolean(startup) });
      (report.logs || [])
        .filter((entry) => !/robloxplayerbeta\.dll/i.test(String(entry)))
        .forEach(logEntry);

      if (report.version) {
        appVersion = report.version;
      }

      renderFileChips(report.files);
      setStepDone($("#step-files"), Boolean(report.ready));

      if (report.updated) {
        log("✓ Lithium updated to v" + report.version + " — files refreshed.", "term-line--ok");
      }

      return report;
    } catch (error) {
      log("✗ Lithium setup failed: " + error, "term-line--err");
      return null;
    }
  }

  /* ------------------------------------------------------------------ *
   * Script Hub — ScriptBlox search
   * ------------------------------------------------------------------ */

  const hubBtn = $("#hub-btn");
  const hubStatus = $("#hub-status");
  const hubResults = $("#hub-results");
  const hubQueryInput = $("#hub-query");

  let hubRequest = 0;
  let hubQuery = "";

  /* ScriptBlox is its own tab, next to Home and the open scripts. */
  function openHubTab() {
    const existing = tabs.find((tab) => tab.kind === "hub");

    if (existing) {
      activateTab(existing.id);
    } else {
      tabs.push({ id: "hub", title: "Script Hub", kind: "hub" });
      activateTab("hub");
    }

    // Give the tab something to show the first time it opens.
    if (!hubResults.childElementCount && !hubQuery) {
      hubQueryInput.value = "hub";
      hubSearch("hub");
    }

    hubQueryInput.focus();
  }

  hubBtn.addEventListener("click", openHubTab);

  $("#hub-back").addEventListener("click", () => {
    const target = tabs.find((tab) => tab.id === previousTabId && tab.kind !== "hub");
    activateTab(target ? target.id : "home");
  });

  function formatCount(value) {
    const count = Number(value) || 0;
    if (count >= 1e6) return (count / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (count >= 1e3) return (count / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
    return String(count);
  }

  function hubTag(label, tone) {
    const tag = document.createElement("span");
    tag.className = "tag" + (tone ? " tag--" + tone : "");
    tag.textContent = label;
    return tag;
  }

  function hubSource(script) {
    if (typeof script.script === "string" && script.script.trim()) {
      return script.script.trim();
    }
    return 'loadstring(game:HttpGet("scriptblox.com/raw/' + script.slug + '"))()';
  }

  function hubCard(script) {
    const game = script.game && script.game.name ? script.game.name : "Universal";

    const card = document.createElement("article");
    card.className = "hub-card";

    const title = document.createElement("h2");
    title.className = "hub-card__title";
    title.textContent = script.title;
    title.title = script.title;

    const gameLine = document.createElement("p");
    gameLine.className = "hub-card__game";
    gameLine.textContent = game;
    gameLine.title = game;

    const tags = document.createElement("div");
    tags.className = "hub-card__tags";
    if (script.keyless) {
      tags.append(hubTag("Keyless", "ok"));
    } else if (script.key) {
      tags.append(hubTag("Key required", "warn"));
    }
    if (script.verified) {
      tags.append(hubTag("Verified"));
    }
    if (script.isPatched) {
      tags.append(hubTag("Patched", "danger"));
    }
    if (script.scriptType === "paid") {
      tags.append(hubTag("Paid", "warn"));
    }

    const stats = document.createElement("div");
    stats.className = "hub-card__stats";

    const views = document.createElement("span");
    views.textContent = formatCount(script.views) + " views";

    const runs = document.createElement("span");
    runs.textContent = formatCount(script.executes) + " executes";

    stats.append(views, runs);

    const actions = document.createElement("div");
    actions.className = "hub-card__actions";

    const runButton = document.createElement("button");
    runButton.type = "button";
    runButton.className = "btn btn--sm btn--primary";
    runButton.textContent = "Execute";
    runButton.addEventListener("click", () => executeHubScript(script, runButton));

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "btn btn--sm";
    openButton.textContent = "Open";
    openButton.addEventListener("click", () => openHubScript(script));

    actions.append(runButton, openButton);
    card.append(title, gameLine, tags, stats, actions);

    return card;
  }

  /* Runs a hub script in the game without opening a tab. */
  async function executeHubScript(script, button) {
    // Script Hub executes go through the same injected-module gate.
    const status = await refreshStatus(false);
    if (inTauri() && (!status || !status.injected)) {
      notify("Not injected", "err");
      setTerminal(true);
      log("✗ Not injected — inject into Roblox before executing.", "term-line--err");
      return;
    }

    setTerminal(true);
    log("> Executing " + script.title + " from the hub…", "term-line--muted");

    if (!inTauri()) {
      log("  Browser preview — execution runs in the desktop build.", "term-line--muted");
      return;
    }

    if (button) {
      button.disabled = true;
    }

    try {
      await tauriInvoke("execute_script", { script: hubSource(script) });
      setInstance("Injected", "ok");
      log("✓ " + script.title + " handed to Lithium.", "term-line--ok");
    } catch (error) {
      log("✗ Execute failed: " + error, "term-line--err");
    } finally {
      if (button) {
        button.disabled = false;
      }
    }
  }

  function openHubScript(script) {
    const id = "hub:" + (script._id || script.slug || script.title);
    if (tabs.some((tab) => tab.id === id)) {
      activateTab(id);
      return;
    }

    const game = script.game && script.game.name ? script.game.name : "Universal";
    const loader =
      typeof script.script === "string" && script.script.trim()
        ? script.script.trim()
        : 'loadstring(game:HttpGet("scriptblox.com/raw/' + script.slug + '"))()';
    const content = "-- " + script.title + "\n-- " + game + " · scriptblox.com\n\n" + loader + "\n";

    tabs.push({
      id,
      title: script.title.slice(0, 28),
      kind: "script",
      dirty: false,
      content,
    });

    activateTab(id);
  }

  async function hubSearch(query) {
    const trimmed = query.trim();
    hubQuery = trimmed;

    if (!trimmed) {
      hubResults.replaceChildren();
      hubStatus.textContent = "Type a game or script name.";
      return;
    }

    const request = ++hubRequest;
    hubStatus.textContent = "Searching ScriptBlox…";
    hubResults.replaceChildren();

    if (!inTauri()) {
      hubStatus.textContent = "Script Hub needs the desktop build.";
      return;
    }

    try {
      const url =
        "https://scriptblox.com/api/script/search?q=" + encodeURIComponent(trimmed) + "&page=1";
      const raw = await tauriInvoke("http_get", { url });

      if (request !== hubRequest) {
        return;
      }

      const payload = JSON.parse(raw);
      const scripts = (payload && payload.result && payload.result.scripts) || [];

      if (!scripts.length) {
        hubStatus.textContent = 'No scripts for "' + trimmed + '".';
        return;
      }

      scripts.forEach((script) => hubResults.append(hubCard(script)));
      hubStatus.textContent = scripts.length + " scripts · ScriptBlox";
    } catch (error) {
      if (request !== hubRequest) {
        return;
      }
      hubStatus.textContent = "Search failed: " + error;
    }
  }

  function submitHubSearch() {
    hubSearch(hubQueryInput.value);
  }

  hubQueryInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submitHubSearch();
    }
  });

  $("#hub-search-btn").addEventListener("click", submitHubSearch);
  $("#hub-refresh").addEventListener("click", submitHubSearch);

  /* Sidebar search */
  $("#script-search").addEventListener("input", (event) => {
    renderScriptLists(event.target.value);
  });

  $("#refresh-explorer").addEventListener("click", async () => {
    const search = $("#script-search");
    search.value = "";
    await loadScriptFiles();
    log("Explorer refreshed from scripts and autoexec folders.", "term-line--muted");
  });

  /* Section collapse */
  $$(".section-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const section = toggle.closest(".section");
      const collapsed = section.classList.toggle("is-collapsed");
      toggle.setAttribute("aria-expanded", String(!collapsed));
    });
  });

  /* Empty-state buttons are wired to the disk-backed folders above. */

  /* ------------------------------------------------------------------ *
   * Window controls (Tauri; no-op in a plain browser)
   * ------------------------------------------------------------------ */

  const WINDOW_COMMANDS = {
    min: "minimize_window",
    max: "toggle_maximize",
    close: "close_window",
  };

  $$(".wc").forEach((button) => {
    button.addEventListener("click", async () => {
      const command = WINDOW_COMMANDS[button.dataset.win];
      if (!command || !inTauri()) {
        return;
      }
      try {
        await tauriInvoke(command);
      } catch (error) {
        console.warn("Window action failed:", command, error);
      }
    });
  });

  /* Dragging is handled by the Rust side so it works with a frameless window. */
  const titlebar = $(".titlebar");

  let lastTitlePress = 0;

  titlebar.addEventListener("mousedown", (event) => {
    if (event.button !== 0 || !inTauri()) {
      return;
    }
    if (event.target.closest("button, input, a")) {
      return;
    }

    const now = Date.now();
    if (now - lastTitlePress < 350) {
      lastTitlePress = 0;
      tauriInvoke("toggle_maximize").catch(() => {});
      return;
    }

    lastTitlePress = now;
    tauriInvoke("start_drag").catch(() => {});
  });

  titlebar.addEventListener("dblclick", (event) => {
    if (!inTauri() || event.target.closest("button, input, a")) {
      return;
    }
    tauriInvoke("toggle_maximize").catch(() => {});
  });

  /* ------------------------------------------------------------------ *
   * Desktop app: suppress the WebView right-click menu
   * ------------------------------------------------------------------ */

  document.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  /* ------------------------------------------------------------------ *
   * Keyboard shortcuts
   * ------------------------------------------------------------------ */

  document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (event.ctrlKey && key === "b") {
      event.preventDefault();
      $("#sidebar").classList.toggle("is-hidden");
    }

    if (event.ctrlKey && event.key === "`") {
      event.preventDefault();
      setTerminal(terminal.classList.contains("is-hidden"));
    }

    if (event.ctrlKey && event.key === "Enter") {
      event.preventDefault();
      executeActiveScript();
    }

    if (event.ctrlKey && key === "s") {
      event.preventDefault();
      saveActiveScript();
    }
  });

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  async function boot() {
    const screen = $("#boot-screen");
    const status = $("#boot-status");
    const started = Date.now();

    status.textContent = "Setting up Lithium…";
    // A download should never keep the loading screen up — it carries on in background.
    await Promise.race([runBootstrap(true), sleep(15000)]);

    status.textContent = "Loading scripts…";
    await Promise.race([loadScriptFiles(), sleep(2000)]);

    if (settings.detectRoblox) {
      status.textContent = "Scanning Roblox installations…";
      // Never let a stalled IPC call keep the loading screen up forever.
      await Promise.race([detectRoblox(), sleep(4000)]);
    } else {
      log("Roblox scan skipped (disabled in Settings).", "term-line--muted");
    }

    const elapsed = Date.now() - started;
    if (elapsed < 1150) {
      await sleep(1150 - elapsed);
    }

    status.textContent = "Ready";
    await sleep(200);
    screen.classList.add("is-hidden");
    log("Lithium ready.", "term-line--muted");
    await refreshStatus(false);
    if (injected) {
      runAutoexec();
    }
  }

  applySettings();
  renderTabs();
  refreshStepCount();
  syncRunButton(activeTab());
  setInstance("No instances", "off");
  boot();

  // Keep watching the update manifest and the game/injection state while
  // Lithium stays open.
  if (inTauri()) {
    setInterval(() => runBootstrap(false), 10 * 60 * 1000);
    setInterval(() => refreshStatus(true), 3000);
  }
})();
