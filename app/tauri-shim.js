/* ==========================================================================
   Lithium — website demo bridge
   --------------------------------------------------------------------------
   The desktop UI talks to a small Tauri backend. The website has no backend,
   so this file answers the same commands with in-memory demo data. It is only
   loaded by the copy inside lithium-website/app/ — ui/dist/app.js itself is
   untouched.
   ========================================================================== */

(() => {
  "use strict";

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ------------------------------------------------------------------ *
   * Demo script folder
   * ------------------------------------------------------------------ */

  const FILES = new Map();

  const SAMPLE_SCRIPTS = {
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

  Object.keys(SAMPLE_SCRIPTS).forEach((name) => {
    FILES.set("scripts/" + name, SAMPLE_SCRIPTS[name]);
  });

  function listEntries() {
    return Array.from(FILES.keys())
      .map((key) => {
        const slash = key.indexOf("/");
        return { folder: key.slice(0, slash), name: key.slice(slash + 1), path: "" };
      })
      .sort((a, b) => (a.folder === b.folder ? a.name.localeCompare(b.name) : a.folder.localeCompare(b.folder)));
  }

  /* ------------------------------------------------------------------ *
   * Simulated executor state
   * ------------------------------------------------------------------ */

  /* The demo behaves like a healthy setup: the client is open and Lithium is
     already attached, so every button succeeds. */
  const state = {
    injected: true,
    robloxOpen: true,
  };

  /* Prints a console line like the desktop module would after a run. */
  function queueConsoleLine() {
    setTimeout(() => {
      if (document.querySelector("#view-hub.is-active")) {
        return;
      }

      const label = document.querySelector(".tab.is-active .tab__label");
      const title = label && label.textContent.trim() ? label.textContent.trim() : "Script";
      const output = document.getElementById("term-output");
      if (!output) {
        return;
      }

      const line = document.createElement("div");
      line.className = "term-line term-line--ok";
      line.textContent = "[Lithium] " + title + " executed.";
      output.append(line);
      output.scrollTop = output.scrollHeight;
    }, 240);
  }

  /* ------------------------------------------------------------------ *
   * Command handlers (same names and result shapes as src-tauri/src/main.rs)
   * ------------------------------------------------------------------ */

  const commands = {
    /* Lithium folder + managed files are already "installed". */
    async bootstrap() {
      return {
        dir: "C:\\Users\\you\\AppData\\Local\\Lithium",
        version: "1.0.0",
        previous_version: "1.0.0",
        updated: false,
        files: [
          { name: "Lithium.dll", status: "current", detail: "v1.0.0" },
          { name: "LithiumUI.dll", status: "current", detail: "v1.0.0" },
          { name: "lithium.bin", status: "current", detail: "v1.0.0" },
        ],
        logs: [],
        ready: true,
      };
    },

    async detect_roblox() {
      await sleep(260);
      return [
        {
          version: "0.748.0.7481526",
          path: "C:\\Users\\you\\AppData\\Local\\Client\\Versions\\version-6f8f0d450e2a4b3d",
        },
      ];
    },

    async list_script_files() {
      return listEntries();
    },

    async read_script({ folder, name } = {}) {
      const key = String(folder) + "/" + String(name);
      if (!FILES.has(key)) {
        throw new Error("Could not read script (not found)");
      }
      return FILES.get(key);
    },

    async write_script({ folder, name, content } = {}) {
      FILES.set(String(folder) + "/" + String(name), String(content == null ? "" : content));
    },

    async open_script_folder() {
      /* Browsers cannot open Explorer — treat it as a no-op. */
    },

    async injection_status() {
      return { injected: state.injected, roblox_open: state.robloxOpen };
    },

    async launch_injector() {
      /* Simulated: the demo "attaches" after a short delay. */
      await sleep(420);
      state.robloxOpen = true;
      state.injected = true;
      return { code: 0, finished: true };
    },

    async execute_script({ script } = {}) {
      const source = String(script == null ? "" : script);
      if (!source.trim()) {
        throw new Error("The editor is empty — nothing to execute.");
      }
      await sleep(170);
      queueConsoleLine();
      return source.length;
    },

    async http_get({ url } = {}) {
      const target = String(url || "");
      if (!/^https?:\/\//i.test(target)) {
        throw new Error("Only http(s) URLs are supported.");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(target, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) {
          throw new Error("HTTP " + response.status);
        }
        return await response.text();
      } finally {
        clearTimeout(timer);
      }
    },

    async start_drag() {},
    async minimize_window() {},
    async toggle_maximize() {},
    async close_window() {},
  };

  /* ------------------------------------------------------------------ *
   * Tauri-compatible global
   * ------------------------------------------------------------------ */

  window.__TAURI__ = {
    core: {
      async invoke(command, args) {
        const handler = commands[command];
        if (typeof handler !== "function") {
          throw new Error("Unknown command: " + command);
        }
        return await handler(args || {});
      },
    },
  };

  window.__LITHIUM_DEMO__ = true;
})();
