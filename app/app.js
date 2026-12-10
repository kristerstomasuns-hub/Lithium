/* ============================================================
   Lithium — executor UI
   ============================================================ */

(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ----------------------------------------------------------
     Scripts
     ---------------------------------------------------------- */

  const LIBRARY = {
    "aim_lock.lua": `-- Lithium • aim_lock.lua
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Camera = workspace.CurrentCamera

local settings = {
    fov        = 45,
    smoothness = 0.18,
    team_check = true,
}

local function closest_target()
    local best, best_dist = nil, settings.fov

    for _, player in ipairs(Players:GetPlayers()) do
        if player ~= Players.LocalPlayer and player.Character then
            local head = player.Character:FindFirstChild("Head")
            if not head then continue end

            local point, on_screen = Camera:WorldToViewportPoint(head.Position)
            if on_screen then
                local delta = Vector2.new(point.X, point.Y) - Camera.ViewportSize / 2
                if delta.Magnitude < best_dist then
                    best, best_dist = head, delta.Magnitude
                end
            end
        end
    end

    return best
end

RunService.RenderStepped:Connect(function()
    local target = closest_target()
    if target then
        local goal = CFrame.lookAt(Camera.CFrame.Position, target.Position)
        Camera.CFrame = Camera.CFrame:Lerp(goal, settings.smoothness)
    end
end)

print("aim_lock ready · fov " .. settings.fov)`,
    "esp_core.lua": `-- Lithium • esp_core.lua
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")

local highlights = {}

local function attach(player)
    local character = player.Character or player.CharacterAdded:Wait()

    local highlight = Instance.new("Highlight")
    highlight.Name = "LithiumESP"
    highlight.FillColor = Color3.fromRGB(255, 59, 92)
    highlight.FillTransparency = 0.72
    highlight.OutlineColor = Color3.fromRGB(255, 255, 255)
    highlight.Parent = character

    highlights[player] = highlight
end

Players.PlayerAdded:Connect(attach)
Players.PlayerRemoving:Connect(function(player)
    local highlight = highlights[player]
    if highlight then
        highlight:Destroy()
        highlights[player] = nil
    end
end)

for _, player in ipairs(Players:GetPlayers()) do
    if player ~= Players.LocalPlayer then
        attach(player)
    end
end

Lighting.Ambient = Color3.fromRGB(18, 18, 24)
print("esp_core loaded · " .. #Players:GetPlayers() .. " players")`,
    "auto_farm.lua": `-- Lithium • auto_farm.lua
local VirtualUser = game:GetService("VirtualUser")
local player = game:GetService("Players").LocalPlayer

local INTERVAL = 0.35
local running = true

task.spawn(function()
    while running do
        for _, tool in ipairs(player.Backpack:GetChildren()) do
            if tool:IsA("Tool") then
                tool.Parent = player.Character
                tool:Activate()
                task.wait(INTERVAL)
            end
        end
        task.wait(INTERVAL)
    end
end)

player.Idled:Connect(function()
    VirtualUser:CaptureController()
    VirtualUser:ClickButton2(Vector2.new())
end)

print("auto_farm started · interval " .. INTERVAL)`,
    "ui_library.lua": `-- Lithium • ui_library.lua
local Library = {}
Library.__index = Library

function Library.new(title)
    local self = setmetatable({}, Library)

    local gui = Instance.new("ScreenGui")
    gui.Name = "LithiumUI"
    gui.ResetOnSpawn = false
    gui.Parent = game:GetService("CoreGui")

    self.gui = gui
    self.title = title
    self.windows = {}
    return self
end

function Library:window(name)
    local frame = Instance.new("Frame")
    frame.Name = name
    frame.Size = UDim2.fromOffset(420, 300)
    frame.Position = UDim2.fromScale(0.5, 0.5)
    frame.AnchorPoint = Vector2.new(0.5, 0.5)
    frame.BackgroundColor3 = Color3.fromRGB(12, 12, 15)
    frame.BorderSizePixel = 0
    frame.Parent = self.gui

    self.windows[name] = frame
    return frame
end

return Library`,
    "startup.lua": `-- Lithium • auto-execute on attach
local Players = game:GetService("Players")

local screen = Instance.new("ScreenGui")
screen.Name = "LithiumStartup"
screen.ResetOnSpawn = false
screen.Parent = game:GetService("CoreGui")

local badge = Instance.new("TextLabel")
badge.Text = "Lithium · attached"
badge.Font = Enum.Font.GothamMedium
badge.TextSize = 13
badge.TextColor3 = Color3.fromRGB(255, 255, 255)
badge.BackgroundColor3 = Color3.fromRGB(12, 12, 15)
badge.BackgroundTransparency = 0.12
badge.Size = UDim2.fromOffset(170, 30)
badge.Position = UDim2.new(1, -190, 1, -50)
badge.Parent = screen

print("startup.lua ran for " .. Players.LocalPlayer.Name)`,
    "watermark.lua": `-- Lithium • watermark.lua
local watermark = Instance.new("TextLabel")
watermark.Text = "lithium"
watermark.Font = Enum.Font.GothamBold
watermark.TextSize = 14
watermark.TextColor3 = Color3.fromRGB(255, 59, 92)
watermark.BackgroundTransparency = 1
watermark.Position = UDim2.fromOffset(18, 18)
watermark.Parent = game:GetService("CoreGui")

print("watermark enabled")`,
  };

  const TAB_TWO = `-- Tab #2 · scratch buffer
local Players = game:GetService("Players")
local client = Players.LocalPlayer

print("hello from Lithium, " .. client.Name)
print("press Execute or Ctrl+Enter to run this buffer")
`;

  const TAB_ONE = `-- Tab #1 · scratch buffer
local Players = game:GetService("Players")
local client = Players.LocalPlayer

print("Lithium attached to " .. client.Name)
`;

  /* ----------------------------------------------------------
     Script Hub catalog
     ---------------------------------------------------------- */

  const HUB_SOURCES = { scriptblox: "ScriptBlox", roscrips: "RoScripts" };

  const HUB_CODE = {
    keyless: `-- Lithium • keyless hub build
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")

Lighting.Ambient = Color3.fromRGB(10, 10, 14)
Lighting.Brightness = 1.35
Lighting.ClockTime = 15

for _, player in ipairs(Players:GetPlayers()) do
    if player ~= Players.LocalPlayer and player.Character then
        local esp = Instance.new("Highlight")
        esp.Name = "LithiumHub"
        esp.FillColor = Color3.fromRGB(255, 59, 92)
        esp.FillTransparency = 0.7
        esp.OutlineColor = Color3.fromRGB(255, 255, 255)
        esp.Parent = player.Character
    end
end

print("keyless build loaded · no key required")`,
    farm: `-- Lithium • silent farm
local player = game:GetService("Players").LocalPlayer
local VirtualUser = game:GetService("VirtualUser")

local INTERVAL = 0.25

task.spawn(function()
    while task.wait(INTERVAL) do
        for _, tool in ipairs(player.Backpack:GetChildren()) do
            if tool:IsA("Tool") then
                tool.Parent = player.Character
                tool:Activate()
            end
        end
    end
end)

player.Idled:Connect(function()
    VirtualUser:CaptureController()
    VirtualUser:ClickButton2(Vector2.new())
end)

print("silent farm running · " .. INTERVAL .. "s tick")`,
    aim: `-- Lithium • camera lock
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Camera = workspace.CurrentCamera

local FOV, SMOOTH = 60, 0.2

local function target()
    local best, dist = nil, FOV
    for _, player in ipairs(Players:GetPlayers()) do
        local character = player ~= Players.LocalPlayer and player.Character
        local head = character and character:FindFirstChild("Head")
        if head then
            local point, visible = Camera:WorldToViewportPoint(head.Position)
            if visible then
                local delta = (Vector2.new(point.X, point.Y) - Camera.ViewportSize / 2).Magnitude
                if delta < dist then best, dist = head, delta end
            end
        end
    end
    return best
end

RunService.RenderStepped:Connect(function()
    local head = target()
    if head then
        Camera.CFrame = Camera.CFrame:Lerp(CFrame.lookAt(Camera.CFrame.Position, head.Position), SMOOTH)
    end
end)`,
    collect: `-- Lithium • auto collect
local CollectionService = game:GetService("CollectionService")
local player = game:GetService("Players").LocalPlayer

local collected = 0

local function collect(part)
    if not part:IsDescendantOf(workspace) then return end
    local character = player.Character
    if character and character:FindFirstChild("HumanoidRootPart") then
        character.HumanoidRootPart.CFrame = part.CFrame
        collected = collected + 1
        print("collected " .. collected .. " · " .. part.Name)
    end
end

for _, part in ipairs(CollectionService:GetTagged("Collectable")) do
    task.spawn(collect, part)
end

CollectionService:GetInstanceAddedSignal("Collectable"):Connect(function(part)
    task.wait(0.15)
    collect(part)
end)`,
    prison: `-- Lithium • prison utilities
local player = game:GetService("Players").LocalPlayer
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local SPEED = 48

RunService.Heartbeat:Connect(function()
    local character = player.Character
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if humanoid and humanoid.WalkSpeed ~= SPEED then
        humanoid.WalkSpeed = SPEED
    end
end)

UserInputService.JumpRequest:Connect(function()
    local character = player.Character
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if humanoid then
        humanoid.Jump = true
    end
end)

print("prison utilities loaded · speed " .. SPEED)`,
    heist: `-- Lithium • heist helper
local player = game:GetService("Players").LocalPlayer

local INTERVAL = 1

task.spawn(function()
    while task.wait(INTERVAL) do
        local character = player.Character
        if character and character:FindFirstChild("HumanoidRootPart") then
            local cash = workspace:FindFirstChild("Cash", true)
            if cash then
                character.HumanoidRootPart.CFrame = cash.CFrame + Vector3.new(0, 2, 0)
            end
        end
    end
end)

print("heist helper loaded")`,
  };

  const HUB = {
    scriptblox: {
      new: [
        {
          id: "sb-keyless",
          title: "Best Keyless Script With More Features",
          game: "Blox Fruits",
          thumb: "assets/scripts/new-horror.jpg",
          views: "30",
          age: "6 min ago",
          file: "keyless_hub.lua",
          code: HUB_CODE.keyless,
          desc: "Full keyless build with player ESP, lighting presets and an auto-rejoin loop. No key system, no popups.",
        },
        {
          id: "sb-farm",
          title: "SilentAuto Farm and more",
          game: "Pet Sim 99",
          thumb: "assets/scripts/new-pets.jpg",
          views: "40",
          age: "28 min ago",
          file: "silent_farm.lua",
          code: HUB_CODE.farm,
          desc: "Client-side auto farm with anti-idle, tool cycling and a configurable tick rate that stays under the detection threshold.",
        },
        {
          id: "sb-aim",
          title: "Aimbot Esp Skin Changer",
          game: "RIVALS",
          thumb: "assets/scripts/new-aimbot.jpg",
          views: "7",
          age: "2 min ago",
          file: "camera_lock.lua",
          code: HUB_CODE.aim,
          desc: "Smooth camera lock with a configurable FOV and target sorting by screen distance. Includes an ESP highlight pass.",
        },
      ],
      trending: [
        {
          id: "sb-collect",
          title: "Auto Collect and Merge",
          game: "Slime RNG",
          thumb: "assets/scripts/trend-slime.jpg",
          views: "1.2k",
          age: "1 hr ago",
          file: "auto_collect.lua",
          code: HUB_CODE.collect,
          desc: "Teleports to every tagged collectable as it spawns and keeps a running count in the console.",
        },
        {
          id: "sb-prison",
          title: "Prison Escape Toolkit",
          game: "Prison Life",
          thumb: "assets/scripts/trend-prison.jpg",
          views: "884",
          age: "3 hrs ago",
          file: "prison_utils.lua",
          code: HUB_CODE.prison,
          desc: "Walk speed control, infinite jump and a lightweight key bypass for the most played prison maps.",
        },
        {
          id: "sb-heist",
          title: "Bank Truck Auto Rob",
          game: "Jailbreak",
          thumb: "assets/scripts/trend-city.jpg",
          views: "2.4k",
          age: "5 hrs ago",
          file: "heist_helper.lua",
          code: HUB_CODE.heist,
          desc: "Follows the cash drops around the map and snaps your character onto every pickup it can find.",
        },
      ],
      more: [
        {
          id: "sb-esp",
          title: "Universal ESP and Tracers",
          game: "Phantom Forces",
          thumb: "assets/scripts/new-aimbot.jpg",
          views: "612",
          age: "2 days ago",
          file: "universal_esp.lua",
          code: HUB_CODE.keyless,
          desc: "Box, name, health and tracer ESP that rebuilds itself when players respawn or the map reloads.",
        },
        {
          id: "sb-speed",
          title: "Speed and Jump Modifier",
          game: "Jailbreak",
          thumb: "assets/scripts/trend-city.jpg",
          views: "1.9k",
          age: "1 day ago",
          file: "speed_jump.lua",
          code: HUB_CODE.prison,
          desc: "Walk speed and jump power sliders with a keybind toggle and a reset on death.",
        },
        {
          id: "sb-fish",
          title: "Auto Fish and Sell",
          game: "Fishing Simulator",
          thumb: "assets/scripts/trend-prison.jpg",
          views: "388",
          age: "3 days ago",
          file: "auto_fish.lua",
          code: HUB_CODE.collect,
          desc: "Casts, reels and sells the whole inventory on a loop without touching the minigame UI.",
        },
        {
          id: "sb-admin",
          title: "Admin Commands Panel",
          game: "Universal",
          thumb: "assets/scripts/new-horror.jpg",
          views: "2.7k",
          age: "4 days ago",
          file: "admin_panel.lua",
          code: HUB_CODE.keyless,
          desc: "Draggable command panel with teleport, fly, godmode and server hop in one window.",
        },
        {
          id: "sb-walkspeed",
          title: "WalkSpeed and Anti AFK",
          game: "Grow a Garden",
          thumb: "assets/scripts/new-pets.jpg",
          views: "204",
          age: "6 days ago",
          file: "walkspeed.lua",
          code: HUB_CODE.prison,
          desc: "Keeps your character moving and kicks in an anti-idle routine for unattended farming.",
        },
        {
          id: "sb-silent",
          title: "Silent Aim Rage Build",
          game: "Arsenal",
          thumb: "assets/scripts/new-aimbot.jpg",
          views: "3.4k",
          age: "1 week ago",
          file: "silent_aim.lua",
          code: HUB_CODE.aim,
          desc: "Hitbox-based silent aim with adjustable FOV and a visible-hitbox debug pass.",
        },
      ],
    },
    roscrips: {
      new: [
        {
          id: "rs-void",
          title: "Void Hub · Universal Keyless",
          game: "Universal",
          thumb: "assets/scripts/new-aimbot.jpg",
          views: "18",
          age: "12 min ago",
          file: "void_hub.lua",
          code: HUB_CODE.aim,
          desc: "Minimal universal hub with camera lock, silent aim and a resizable interface. Works without a key.",
        },
        {
          id: "rs-farm",
          title: "Instant Proximity Farm",
          game: "Grow a Garden",
          thumb: "assets/scripts/new-pets.jpg",
          views: "26",
          age: "19 min ago",
          file: "proximity_farm.lua",
          code: HUB_CODE.farm,
          desc: "Farms the nearest crop, egg or drop by proximity instead of a fixed route, so it keeps working after map updates.",
        },
        {
          id: "rs-esp",
          title: "Clean ESP Overlay Pack",
          game: "Arsenal",
          thumb: "assets/scripts/new-horror.jpg",
          views: "9",
          age: "4 min ago",
          file: "esp_pack.lua",
          code: HUB_CODE.keyless,
          desc: "Box, name and highlight ESP in one file, tuned for readability at long range and low contrast maps.",
        },
      ],
      trending: [
        {
          id: "rs-merge",
          title: "Auto Hatch and Merge Pets",
          game: "Pet Sim 99",
          thumb: "assets/scripts/trend-slime.jpg",
          views: "3.1k",
          age: "2 hrs ago",
          file: "auto_hatch.lua",
          code: HUB_CODE.collect,
          desc: "Hatches eggs as soon as they are affordable and merges duplicates without opening the inventory UI.",
        },
        {
          id: "rs-prison",
          title: "Prison Life Full Bypass",
          game: "Prison Life",
          thumb: "assets/scripts/trend-prison.jpg",
          views: "1.7k",
          age: "4 hrs ago",
          file: "prison_bypass.lua",
          code: HUB_CODE.prison,
          desc: "Speed, jump and noclip in a single toggle panel, with the old guard teleport removed.",
        },
        {
          id: "rs-heist",
          title: "Jailbreak Cash Collector",
          game: "Jailbreak",
          thumb: "assets/scripts/trend-city.jpg",
          views: "940",
          age: "6 hrs ago",
          file: "cash_collector.lua",
          code: HUB_CODE.heist,
          desc: "Quiet cash route that avoids the vault heat mechanic and resets cleanly after an arrest.",
        },
      ],
      more: [
        {
          id: "rs-moon",
          title: "Moon Hub · Keyless UI",
          game: "Universal",
          thumb: "assets/scripts/new-horror.jpg",
          views: "1.1k",
          age: "1 day ago",
          file: "moon_hub.lua",
          code: HUB_CODE.keyless,
          desc: "Small keyless hub with a tabbed UI, blur toggles and a built-in script search box.",
        },
        {
          id: "rs-mob",
          title: "Mob Farm Auto Attack",
          game: "Blox Fruits",
          thumb: "assets/scripts/new-aimbot.jpg",
          views: "2.2k",
          age: "2 days ago",
          file: "mob_farm.lua",
          code: HUB_CODE.farm,
          desc: "Pulls the closest mobs into range and attacks on a fixed tick with anti-kick protection.",
        },
        {
          id: "rs-chest",
          title: "Chest Farm with Teleport",
          game: "Blox Fruits",
          thumb: "assets/scripts/trend-city.jpg",
          views: "760",
          age: "3 days ago",
          file: "chest_farm.lua",
          code: HUB_CODE.heist,
          desc: "Sweeps every chest spawn point on the current island and resets the route when it clears.",
        },
        {
          id: "rs-clicker",
          title: "Auto Clicker and Anti AFK",
          game: "Universal",
          thumb: "assets/scripts/trend-prison.jpg",
          views: "430",
          age: "5 days ago",
          file: "auto_clicker.lua",
          code: HUB_CODE.collect,
          desc: "Configurable click interval plus an idle kick bypass that works in most experiences.",
        },
        {
          id: "rs-boss",
          title: "Boss Farm Script",
          game: "Pet Sim 99",
          thumb: "assets/scripts/new-pets.jpg",
          views: "990",
          age: "1 week ago",
          file: "boss_farm.lua",
          code: HUB_CODE.farm,
          desc: "Spawns the next boss as soon as it is available and clears the drops automatically.",
        },
        {
          id: "rs-arsenal",
          title: "Arsenal Aim Assist Pack",
          game: "Arsenal",
          thumb: "assets/scripts/trend-slime.jpg",
          views: "1.5k",
          age: "1 week ago",
          file: "arsenal_aim.lua",
          code: HUB_CODE.aim,
          desc: "Camera lock and hitbox aim in one file, with a visible FOV circle you can resize.",
        },
      ],
    },
  };

  const HUB_INDEX = {};
  Object.entries(HUB).forEach(([source, sections]) => {
    Object.entries(sections).forEach(([section, list]) => {
      list.forEach((item) => {
        HUB_INDEX[item.id] = { ...item, source, section };
      });
    });
  });

  /* ----------------------------------------------------------
     State
     ---------------------------------------------------------- */

  const state = {
    tabs: [
      { id: "welcome", name: "Welcome", kind: "welcome" },
      { id: "tab-2", name: "Tab #2", kind: "script", script: null, code: TAB_TWO },
    ],
    active: "welcome",
    view: "workspace",
    homePage: "overview",
    settingsPage: "client",
    hubSource: "scriptblox",
    hubView: "browse",
    hubQuery: "",
    hubOpen: null,
    liveResults: null,
    liveIndex: {},
    hubSearching: false,
    browse: { items: [], trending: [], page: 0, totalPages: 1, exhausted: false },
    feedIndex: {},
    feedLoading: false,
    moreLoading: false,
    resultPage: 0,
    resultTotalPages: 1,
    injected: false,
    clients: [],
    clientTargets: new Set(),
    clientTargetsTouched: false,
    clientsBusy: false,
    clientsOpen: false,
    outputLines: [],
    panel: "terminal",
    logs: [],
    untitled: 0,
    installs: null,
    detecting: false,
  };

  const els = {
    shell: $("#shell"),
    tabList: $("#tabList"),
    welcome: $("#welcomeView"),
    editor: $("#editorView"),
    monacoHost: $("#monacoHost"),
    fallback: $("#fallbackEditor"),
    search: $("#scriptSearch"),
    scriptList: $("#scriptList"),
    scriptEmpty: $("#scriptEmpty"),
    scriptCount: $("#scriptCount"),
    injectBtn: $("#injectBtn"),
    injectLabel: $("#injectLabel"),
    clientDrawer: $("#clientsDrawer"),
    clientList: $("#clientList"),
    clientsSummary: $("#clientsSummary"),
    clientsTargets: $("#clientsTargets"),
    clientsClose: $("#clientsClose"),
    clientsRefresh: $("#clientsRefresh"),
    newInstanceBtn: $("#newInstanceBtn"),
    panelBody: $("#panelBody"),
    bottom: $("#bottomPanel"),
    statusDot: $("#statusDot"),
    statusText: $("#statusText"),
    toastStack: $("#toastStack"),
    fileInput: $("#fileInput"),
    homeTitle: $("#homeTitle"),
    homeOverview: $("#homeOverview"),
    homePlaceholder: $("#homePlaceholder"),
    homePlaceholderTitle: $("#homePlaceholderTitle"),
    homePlaceholderText: $("#homePlaceholderText"),
    settingsTitle: $("#settingsTitle"),
    settingsPlaceholder: $("#settingsPlaceholder"),
    settingsPlaceholderTitle: $("#settingsPlaceholderTitle"),
    settingsPlaceholderText: $("#settingsPlaceholderText"),
    versionList: $("#versionList"),
    refreshVersions: $("#refreshVersions"),
    hubNew: $("#hubNew"),
    hubTrending: $("#hubTrending"),
    hubResults: $("#hubResults"),
    hubResultCount: $("#hubResultCount"),
    hubSearch: $("#hubSearch"),
    hubEmpty: $("#hubEmpty"),
    hubSentinel: $("#hubSentinel"),
    hubMore: $("#hubMore"),
    hubEmptyTitle: $("#hubEmptyTitle"),
    hubEmptyText: $("#hubEmptyText"),
  };

  /* ----------------------------------------------------------
     Helpers
     ---------------------------------------------------------- */

  const escapeHtml = (str) =>
    String(str).replace(/[&<>"]/g, (char) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]
    ));

  const clock = () => new Date().toLocaleTimeString("en-GB", { hour12: false });
  const activeTab = () => state.tabs.find((tab) => tab.id === state.active) || null;

  /* ----------------------------------------------------------
     Desktop (Tauri) bridge
     ---------------------------------------------------------- */

  const tauri = window.__TAURI__ || null;
  const desktopWindow = (() => {
    try {
      return tauri && tauri.window ? tauri.window.getCurrentWindow() : null;
    } catch {
      return null;
    }
  })();
  const invokeCommand = tauri && tauri.core ? tauri.core.invoke : null;
  const isDesktop = Boolean(desktopWindow && invokeCommand);

  if (isDesktop) {
    document.documentElement.classList.add("is-tauri");

    const syncMaximized = async () => {
      try {
        const maximized = await desktopWindow.isMaximized();
        document.documentElement.classList.toggle("is-maximized", maximized);
        const maxBtn = document.querySelector('[data-window="maximize"]');
        if (maxBtn) {
          maxBtn.setAttribute("aria-label", maximized ? "Restore" : "Maximize");
          maxBtn.title = maximized ? "Restore" : "Maximize";
          const use = maxBtn.querySelector("use");
          if (use) use.setAttribute("href", maximized ? "#i-win-restore" : "#i-win-max");
        }
      } catch {
        /* window may be closing */
      }
    };

    // data-tauri-drag-region only fires on the bar itself, not its children,
    // so the logo, the name and the gaps between tabs did not drag. Anything
    // that is not a control drags the window; a double click maximizes.
    const titlebar = document.querySelector(".titlebar");
    const NOT_DRAG = "button, a, input, select, textarea, [role='button'], [role='radio'], .mode-switch, .window-controls";
    if (titlebar) {
      titlebar.addEventListener("mousedown", (event) => {
        if (event.button !== 0 || event.target.closest(NOT_DRAG)) return;
        if (event.detail === 2) return;
        void desktopWindow.startDragging().catch(() => {});
      });
      titlebar.addEventListener("dblclick", (event) => {
        if (event.target.closest(NOT_DRAG)) return;
        void desktopWindow.toggleMaximize().then(syncMaximized).catch(() => {});
      });
    }

    void syncMaximized();
    if (desktopWindow.onResized) desktopWindow.onResized(syncMaximized);
  }

  /* ----------------------------------------------------------
     Discord gate

     login.html + login.css are the supplied design, unmodified, loaded in
     their own frame. Everything that makes it work — the click handler, the
     window buttons, the drag region, the status line — is bound from here,
     so the files on disk stay exactly as delivered.
     ---------------------------------------------------------- */

  const loginFrame = $("#loginFrame");
  const hwidBanner = $("#hwidBanner");
  const hwidHelp = $("#hwidHelp");

  const ovPlan = $("#ovPlan");
  const ovExpires = $("#ovExpires");
  const pageUserName = $("#pageUserName");
  const pageUserPlan = $("#pageUserPlan");
  const pageUserAvatar = $("#pageUserAvatar");
  const pageUserMenuBtn = $("#pageUserMenuBtn");
  const pageUserMenu = $("#pageUserMenu");
  const menuUserName = $("#menuUserName");
  const menuUserDiscord = $("#menuUserDiscord");
  const menuUserPlanValue = $("#menuUserPlanValue");
  const menuUserExpires = $("#menuUserExpires");
  const menuSignOut = $("#menuSignOut");
  const accountName = $("#accountName");
  const accountHandle = $("#accountHandle");
  const accountAvatar = $("#accountAvatar");
  const accountDiscord = $("#accountDiscord");
  const accountPlan = $("#accountPlan");
  const accountExpires = $("#accountExpires");
  const accountSignOut = $("#accountSignOut");
  const homeAccount = $("#homeAccount");

  const AUTH_POLL_MS = 60_000;

  const auth = {
    status: null,
    signingIn: false,
    frameDoc: null,
    gateMessage: "",
    timer: null,
  };

  /** Show exactly what the entitlement row said, title-cased. */
  const planLabel = (plan) => {
    const text = String(plan || "").trim();
    if (!text) return "—";
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const expiryLabel = (value) => {
    if (!value) return "";
    const text = String(value).trim();
    const stamp = /^\d+$/.test(text) ? Number(text) * 1000 : Date.parse(text);
    if (!Number.isFinite(stamp)) return "";
    const date = new Date(stamp);
    if (Number.isNaN(date.getTime())) return "";
    return `· ends ${date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
  };

  function describeAuthError(code, message) {
    switch (String(code || "")) {
      case "NO_PLAN":
        return "No active plan — get one at lithium-exec.com";
      case "EXPIRED":
        return "Your plan has expired — renew at lithium-exec.com";
      case "HWID_MISMATCH":
        return "This PC isn't your bound device — reset your HWID, then sign in again.";
      case "NO_DISCORD":
        return "That account has no Discord linked. Link it on lithium-exec.com.";
      case "BAD_REQUEST":
        return "The entitlement check rejected the request. Reopen Lithium.";
      default:
        return message || "Sign-in failed — try again.";
    }
  }

  /** Writes the status line inside the login frame, keeping the spinner node. */
  function setLoginStatus(text, isError = false) {
    const doc = frameAccess();
    const line = doc && doc.querySelector(".status");
    if (!line) return;

    line.classList.toggle("is-error", Boolean(isError));

    const spin = line.querySelector(".spin");
    if (spin) spin.style.display = isError ? "none" : "";

    [...line.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) node.remove();
    });
    line.appendChild(doc.createTextNode(` ${text}`));

    auth.gateMessage = text;
  }

  const FRAME_WIN_ICONS = {
    minimize: '<path d="M0 5.5h10" />',
    maximize: '<rect x="0.5" y="0.5" width="9" height="9" rx="1.5" />',
    restore: '<rect x="0.5" y="2.5" width="7" height="7" rx="1.2" /><path d="M2.5 2.5V1.7A1.2 1.2 0 0 1 3.7.5h4.6a1.2 1.2 0 0 1 1.2 1.2v4.6a1.2 1.2 0 0 1-1.2 1.2h-.8" />',
    close: '<path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />',
  };

  /** Same icons as the shell's title bar; maximize flips to restore. */
  function syncFrameWindowButtons(doc) {
    const maxed = document.documentElement.classList.contains("is-maximized");
    doc.documentElement.classList.toggle("is-max", maxed);
    doc.querySelectorAll(".wc [data-win]").forEach((button) => {
      const kind = button.dataset.win === "maximize" ? (maxed ? "restore" : "maximize") : button.dataset.win;
      const svg = button.querySelector("svg");
      if (svg && svg.dataset.kind !== kind) {
        svg.setAttribute("viewBox", "0 0 10 10");
        svg.innerHTML = FRAME_WIN_ICONS[kind] || "";
        svg.dataset.kind = kind;
      }
      if (button.dataset.win === "maximize") {
        button.title = maxed ? "Restore" : "Maximize";
        button.setAttribute("aria-label", button.title);
      }
    });
  }

  function bindFrame(doc) {
    syncFrameWindowButtons(doc);
    new MutationObserver(() => syncFrameWindowButtons(doc)).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Links in the sign-in screen open in the real browser (a webview would
    // swallow target=_blank). The footer site name is a link too.
    doc.addEventListener("click", (event) => {
      const link = event.target.closest("a[href]");
      const site = event.target.closest(".footer .site");
      if (!link && !site) return;
      event.preventDefault();
      const url = link ? link.href : "https://lithium-exec.com";
      openExternal(url, new URL(url).hostname);
    }, true);
    const site = doc.querySelector(".footer .site");
    if (site) {
      site.setAttribute("role", "link");
      site.tabIndex = 0;
      site.addEventListener("keydown", (event) => {
        if (event.key === "Enter") openExternal("https://lithium-exec.com", "lithium-exec.com");
      });
    }

    const bar = doc.querySelector(".titlebar");
    if (bar && desktopWindow) {
      bar.addEventListener("mousedown", (event) => {
        if (event.button !== 0 || event.target.closest("button")) return;
        void desktopWindow.startDragging().catch(() => {});
      });
      bar.addEventListener("dblclick", (event) => {
        if (event.target.closest("button")) return;
        void desktopWindow.toggleMaximize().catch(() => {});
      });
    }
  }

  /* The delivered page carries its own inline script: the Discord button calls
     `window.__TAURI__.core.invoke('discord_login')` and the window buttons call
     `minimize_window` / `toggle_maximize` / `close_window`. The file is never
     edited, so its bridge is replaced with this one — one click becomes one
     flow, and the window commands land on the real Tauri window. */
  function installBridge(doc) {
    const view = doc.defaultView;
    if (!view) return;

    const windowControl = () => ({
      minimize: () => desktopWindow?.minimize(),
      toggleMaximize: () => desktopWindow?.toggleMaximize(),
      maximize: () => desktopWindow?.toggleMaximize(),
      unmaximize: () => desktopWindow?.toggleMaximize(),
      close: () => desktopWindow?.close(),
      startDragging: () => desktopWindow?.startDragging(),
      isMaximized: async () => false,
      onResized: async () => () => {},
    });

    const bridge = {
      core: { invoke: (command, args) => frameInvoke(command, args) },
      window: {
        getCurrentWindow: windowControl,
        getCurrentWebviewWindow: windowControl,
      },
      event: {
        listen: async () => () => {},
        emit: async () => {},
      },
      webviewWindow: { getCurrentWebviewWindow: windowControl },
    };

    try {
      Object.defineProperty(view, "__TAURI__", {
        value: bridge,
        writable: true,
        configurable: true,
      });
    } catch {
      // Some builds expose `__TAURI__` as a frozen global; the nested invoke is
      // still a plain property, so swap just that.
      try {
        view.__TAURI__.core.invoke = bridge.core.invoke;
      } catch {
        try {
          view.__TAURI__ = bridge;
        } catch {
          /* the frame keeps its own bridge; the parent handlers still work */
        }
      }
    }
  }

  function frameInvoke(command, args) {
    switch (command) {
      case "discord_login":
        return startLogin();
      case "minimize_window":
        return desktopWindow?.minimize();
      case "toggle_maximize":
        return desktopWindow?.toggleMaximize();
      case "close_window":
        return desktopWindow?.close();
      default:
        return invokeCommand(command, args);
    }
  }

  /** Returns the frame's document, binding it and adding the two runtime
      states the delivered stylesheet has no rule for. */
  function frameAccess() {
    if (!loginFrame) return null;

    let doc = null;
    try {
      doc = loginFrame.contentDocument;
    } catch {
      return null;
    }

    if (!doc || !doc.body || !doc.head) return null;
    if (auth.frameDoc === doc) return doc;

    auth.frameDoc = doc;

    const style = doc.createElement("style");
    style.textContent = [
      ".status.is-error{color:#c9484a}",
      ".status.is-error .spin{display:none}",
      ".discord[disabled]{opacity:.55;cursor:default}",
      // Window buttons match the app's own title bar.
      ".titlebar{padding-right:0}",
      ".wc{align-self:stretch;gap:0}",
      ".wc button{width:46px;height:100%;border-radius:0;color:#8a8a95}",
      ".wc button:hover{background:rgba(255,255,255,.06);color:#e9e9e9}",
      ".wc .close:hover{background:#c42b1c;color:#fff}",
      ".wc .close{border-top-right-radius:10px}",
      "html.is-max .wc .close{border-radius:0}",
      ".wc svg{width:10px;height:10px;stroke-width:1;stroke-linecap:square;fill:none;stroke:currentColor}",
      ".plan a,.footer .site{cursor:pointer}",
      ".footer .site:hover{color:#e9e9e9}",
    ].join("");
    doc.head.appendChild(style);

    installBridge(doc);
    bindFrame(doc);
    syncFrameVersion(doc);
    try {
      syncLoginTheme();
    } catch {
      /* appearance not loaded yet; applyAppearance calls it again */
    }
    return doc;
  }

  /** The login screen ships as supplied; the build number is the one value the
      shell keeps in step, so the gate never advertises an older release. */
  const APP_VERSION = "1.0.2";

  function syncFrameVersion(doc) {
    const title = doc.querySelector(".tb-title");
    if (title) {
      for (const node of title.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          node.nodeValue = node.nodeValue.replace(/\b1\.0\.0\b/g, APP_VERSION);
        }
      }
    }

    const footer = doc.querySelector(".footer .ver");
    if (footer) footer.textContent = `v${APP_VERSION}`;
  }

  function showGate() {
    if (isDesktop) syncModeGate(false);
    document.body.classList.add("is-gated");
    if (loginFrame) loginFrame.hidden = false;
    if (hwidBanner) hwidBanner.hidden = true;
    closeUserMenu();
  }

  function hideGate() {
    document.body.classList.remove("is-gated");
    if (loginFrame) loginFrame.hidden = true;
    auth.gateMessage = "";
  }

  /** "Never" beats a blank cell: a lifetime row has no expiry to print. */
  const expiryText = (value) => {
    const text = expiryLabel(value);
    return text ? text.replace(/^·\s*/, "") : "Never";
  };

  /** Discord avatar, with the account's default avatar as the fallback. */
  const avatarUrl = (status) => {
    if (status.avatar) return status.avatar;
    const digits = String(status.discordId || "").replace(/\D/g, "");
    if (!digits) return "";
    // The default-avatar bucket is (id >> 22) % 6, same as Discord's client.
    const bucket = Number(BigInt(digits) >> 22n) % 6;
    return `https://cdn.discordapp.com/embed/avatars/${bucket}.png`;
  };

  function paintAvatar(element, status, name) {
    if (!element) return;

    const url = avatarUrl(status || {});
    const initials = (name || "?").slice(0, 1).toUpperCase();

    if (!url) {
      element.replaceChildren(document.createTextNode(initials));
      return;
    }

    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.src = url;
    // A blocked CDN must leave the letter behind, not an empty circle.
    image.addEventListener(
      "error",
      () => element.replaceChildren(document.createTextNode(initials)),
      { once: true },
    );
    element.replaceChildren(image);
  }

  /** Text colour for the accent button: dark on light accents, white on dark ones. */
  function paintOverviewInk() {
    const root = document.getElementById("homeOverview");
    if (!root) return;
    const probe = document.createElement("span");
    probe.style.color = "var(--accent)";
    root.append(probe);
    const m = getComputedStyle(probe).color.match(/[\d.]+/g);
    probe.remove();
    if (!m) return;
    const lin = (c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const L = 0.2126 * lin(+m[0]) + 0.7152 * lin(+m[1]) + 0.0722 * lin(+m[2]);
    // Pick whichever of white / near-black contrasts more with the accent.
    root.style.setProperty("--ovx-ink", (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? "#141416" : "#ffffff");
  }

  // Overview hero + compatibility rows follow the engine and the session.
  function paintOverviewState() {
    const on = Boolean(state && state.injected);
    const dot = document.getElementById("ovxDot");
    const line = document.getElementById("ovxState");
    const engine = document.getElementById("ovxEngine");
    if (dot) dot.classList.toggle("is-on", on);
    if (line) line.textContent = on ? "Attached to the game" : "Not attached yet";
    const hint = document.getElementById("ovxHint");
    if (hint) hint.textContent = on ? "Scripts you run go to the attached client." : "Open the game, then press Inject in the editor.";
    if (engine) engine.textContent = on ? "Attached" : "Idle";
  }

  function renderSession(status) {
    syncModeGate(Boolean(status && status.authenticated && isProPlan(status.plan)));
    if (ovPlan) ovPlan.textContent = status.plan ? planLabel(status.plan) : "Free";
    const ovxDevice = document.getElementById("ovxDevice");
    if (ovxDevice) {
      ovxDevice.textContent = status.hwid && status.hwid !== "match" ? "Different PC" : "This PC";
      ovxDevice.classList.toggle("is-warn", Boolean(status.hwid && status.hwid !== "match"));
    }
    if (ovExpires) ovExpires.textContent = expiryText(status.expiresAt);

    if (accountName) accountName.textContent = status.username || "Discord account";
    if (accountHandle) accountHandle.textContent = "Signed in with Discord";
    paintAvatar(accountAvatar, status, status.username || "Discord account");
    if (accountDiscord) accountDiscord.textContent = status.discordId || "—";
    if (accountPlan) accountPlan.textContent = planLabel(status.plan);
    if (accountExpires) accountExpires.textContent = expiryText(status.expiresAt);

    const name = status.username || "Discord account";
    if (pageUserName) pageUserName.textContent = name;
    paintAvatar(pageUserAvatar, status, name);
    // Just the plan name under the account; the end date lives on the Overview.
    if (pageUserPlan) pageUserPlan.textContent = planLabel(status.plan);

    if (menuUserName) menuUserName.textContent = name;
    if (menuUserDiscord) menuUserDiscord.textContent = status.discordId || "—";
    if (menuUserPlanValue) menuUserPlanValue.textContent = status.plan ? planLabel(status.plan) : "Free";
    if (menuUserExpires) menuUserExpires.textContent = expiryText(status.expiresAt);

    // The title bar profile chip shows the same account.
    try {
      updateTitleProfile();
    } catch {
      /* boot: the title bar pieces are drawn a moment later */
    }

    const mismatch = Boolean(status.hwid && status.hwid !== "match");
    if (hwidBanner) hwidBanner.hidden = !mismatch;
  }

  function setUserMenu(open) {
    if (!pageUserMenu || !pageUserMenuBtn) return;
    pageUserMenu.hidden = !open;
    pageUserMenuBtn.setAttribute("aria-expanded", String(open));
    pageUserMenuBtn.classList.toggle("is-open", open);
  }

  function closeUserMenu() {
    setUserMenu(false);
  }

  function applyStatus(status) {
    auth.status = status || null;

    if (!auth.status || !auth.status.authenticated) {
      const code = auth.status && auth.status.error;
      const raw = auth.status && auth.status.message;
      const reason = code || raw ? describeAuthError(code, raw) : "";

      showGate();
      setLoginStatus(reason || "Waiting for Discord in your browser…", Boolean(reason));

      // Nothing on the other side of the gate is reachable, so the loading
      // screen has done its job the moment the gate is up.
      document.getElementById("splash")?.remove();
      return;
    }

    hideGate();
    renderSession(auth.status);
  }

  async function startLogin() {
    if (auth.signingIn) return null;
    if (!isDesktop) {
      // Browser preview: walk through the same states, then let the user in.
      const pdoc = frameAccess();
      const pwin = pdoc && pdoc.querySelector(".win");
      auth.signingIn = true;
      if (pwin) pwin.classList.add("waiting");
      setLoginStatus("Waiting for Discord in your browser…");
      await new Promise((resolve) => setTimeout(resolve, 1400));
      auth.signingIn = false;
      if (pwin) pwin.classList.remove("waiting");
      hideGate();
      applyPreviewPlan(previewPlan());
      return { authenticated: true };
    }

    const doc = frameAccess();
    const win = doc && doc.querySelector(".win");

    auth.signingIn = true;
    if (win) win.classList.add("waiting");
    setLoginStatus("Waiting for Discord in your browser…");

    // A browser tab that never comes back leaves this line up forever; after
    // this long it names the most common cause instead of pretending to be
    // still making progress.
    const hint = window.setTimeout(() => {
      if (auth.signingIn) {
        setLoginStatus(
          "Still waiting for the browser - if Discord said it finished, the redirect URL isn't allowed."
        );
      }
    }, 20_000);

    try {
      const status = await invokeCommand("discord_login");
      applyStatus(status);
      return status;
    } catch (error) {
      setLoginStatus(String(error), true);
      return null;
    } finally {
      window.clearTimeout(hint);
      auth.signingIn = false;
      if (win) win.classList.remove("waiting");
    }
  }

  /** UI half of the engine gate. Rust enforces the real rule; this keeps the
      button from pretending it can work. */
  function engineAllowed() {
    const status = auth.status;

    if (!status || !status.authenticated) {
      toast("err", "Sign in with Discord before using the engine.");
      showGate();
      setLoginStatus(
        describeAuthError(status && status.error, status && status.message),
        true
      );
      return false;
    }

    if (status.hwid && status.hwid !== "match") {
      toast(
        "err",
        "This PC isn't your bound device — reset your HWID on lithium-exec.com or in Discord, then sign in again."
      );
      return false;
    }

    return true;
  }

  async function refreshAuth() {
    if (!isDesktop || auth.signingIn) return;
    const status = await invokeCommand("auth_status").catch(() => null);
    if (!status) {
      // The command itself failed. With no previous answer the shell would sit
      // blocked behind an empty gate, so make the gate usable.
      if (!auth.status) showGate();
      return;
    }
    applyStatus(status);
  }

  function bindUserMenu() {
    const signOut = async () => {
      closeUserMenu();
      if (!isDesktop) {
        // Preview: no session to end, just show the sign-in screen.
        frameAccess();
        const doc = auth.frameDoc;
        doc?.querySelector(".win")?.classList.remove("waiting");
        showGate();
        return;
      }
      const status = await invokeCommand("logout").catch(() => null);
      applyStatus(status || { authenticated: false });
    };

    if (accountSignOut) accountSignOut.addEventListener("click", signOut);
    if (menuSignOut) menuSignOut.addEventListener("click", signOut);

    $("#menuAccount")?.addEventListener("click", () => {
      closeUserMenu();
      document.querySelector('.page-item[data-home="account"]')?.click();
    });
    $("#menuSettings")?.addEventListener("click", () => {
      closeUserMenu();
      document.querySelector('[data-view="settings"], .nav-btn[data-nav="settings"]')?.click();
    });

    if (pageUserMenuBtn) {
      pageUserMenuBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        setUserMenu(pageUserMenu?.hidden !== false);
      });
    }

    // Anywhere else closes it; so does Escape. Clicking the menu itself must
    // not, or the sign-out item would vanish before the click lands.
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".page-user-actions")) closeUserMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeUserMenu();
    });
  }

  /* ---- Browser preview only: try the app as each plan ---- */

  const PREVIEW_PLANS = [
    ["Free", "Free"],
    ["Starter", "Starter"],
    ["Pro", "Pro"],
    ["Pro Lifetime", "Pro Lifetime"],
  ];
  const PREVIEW_PLAN_KEY = "lithium.previewplan.v1";

  function previewPlan() {
    try {
      const saved = localStorage.getItem(PREVIEW_PLAN_KEY);
      if (PREVIEW_PLANS.some(([v]) => v === saved)) return saved;
    } catch {
      /* storage off */
    }
    return "Starter";
  }

  function applyPreviewPlan(plan) {
    try {
      localStorage.setItem(PREVIEW_PLAN_KEY, plan);
    } catch {
      /* storage off */
    }
    const lifetime = /lifetime/i.test(plan) || plan === "Free";
    auth.status = {
      authenticated: true,
      username: "local user",
      discordId: "preview",
      plan,
      expiresAt: lifetime ? null : Math.floor(Date.now() / 1000) + 30 * 86400,
      hwid: "match",
    };
    renderSession(auth.status);
    $$("[data-preview-plan]").forEach((b) => b.classList.toggle("is-on", b.dataset.previewPlan === plan));
  }

  function mountPreviewPlanPicker() {
    if (!pageUserMenu || $("#menuPreviewPlan")) return;
    const box = document.createElement("div");
    box.className = "user-menu-preview";
    box.id = "menuPreviewPlan";
    box.innerHTML = `<span>Preview as</span><div>${PREVIEW_PLANS.map(([v, label]) => `<button type="button" data-preview-plan="${v}">${label}</button>`).join("")}</div>`;
    const items = pageUserMenu.querySelector(".user-menu-items");
    pageUserMenu.insertBefore(box, items || pageUserMenu.lastElementChild);
    box.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-preview-plan]");
      if (!pick) return;
      applyPreviewPlan(pick.dataset.previewPlan);
      toast("info", `Previewing the ${pick.dataset.previewPlan} plan.`);
    });
  }

  function initAuth() {
    bindUserMenu();
    if (loginFrame) loginFrame.addEventListener("load", () => frameAccess());

    if (!isDesktop) {
      // Browser preview: start signed in on a pretend plan (picked in the
      // account menu); Sign out shows the real login screen.
      hideGate();
      mountPreviewPlanPicker();
      applyPreviewPlan(previewPlan());
      return;
    }

    if (loginFrame) {
      loginFrame.addEventListener("load", () => {
        frameAccess();
        // `auth.status` is null until the first answer lands. Painting then
        // would flash the gate over a session that is about to restore.
        if (!auth.signingIn && auth.status) applyStatus(auth.status);
      });
      frameAccess();
    }

    // Open on the last verified answer before touching the network. A returning
    // user lands straight in the shell; the gate only appears when the server
    // says the plan is gone or this is a fresh install.
    void (async () => {
      const cached = await invokeCommand("auth_snapshot").catch(() => null);

      if (cached && cached.authenticated) {
        auth.status = cached;
        hideGate();
        renderSession(cached);
      } else if (cached && cached.error) {
        applyStatus(cached);
      } else {
        // Nothing on disk to paint: hold the shell behind an empty gate (no
        // login frame yet) while the server answers, so a returning user never
        // sees the Discord screen flash.
        document.body.classList.add("is-gated");
      }

      void refreshAuth();
    })();

    auth.timer = window.setInterval(() => void refreshAuth(), AUTH_POLL_MS);


    if (hwidHelp) {
      hwidHelp.addEventListener("click", () => {
        void invokeCommand("open_url", { url: "https://lithium-exec.com/dashboard" }).catch(() => {});
      });
    }
  }

  /* ----------------------------------------------------------
     Monaco
     ---------------------------------------------------------- */

  const MONACO_BASE = "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs";
  let editor = null;
  let monaco = null;

  window.MonacoEnvironment = {
    getWorkerUrl() {
      return `${MONACO_BASE}/base/worker/workerMain.js`;
    },
  };

  const monacoReady = new Promise((resolve) => {
    if (typeof window.require !== "function" || !window.require.config) {
      resolve(null);
      return;
    }

    try {
      window.require.config({ paths: { vs: MONACO_BASE } });
      window.require(["vs/editor/editor.main"], () => resolve(window.monaco || null), () => resolve(null));
    } catch {
      resolve(null);
    }
  });

  const LITHIUM_THEME = {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "565662", fontStyle: "italic" },
      { token: "string", foreground: "92d6a4" },
      { token: "number", foreground: "e8b677" },
      { token: "keyword", foreground: "ff7a93" },
      { token: "type", foreground: "c9a4ff" },
      { token: "delimiter", foreground: "9a9aab" },
      { token: "identifier", foreground: "d6d6df" },
    ],
    colors: {
      "editor.background": "#0b0b0d",
      "editor.foreground": "#d6d6df",
      "editor.lineHighlightBackground": "#101015",
      "editorGutter.background": "#0b0b0d",
      "editorLineNumber.foreground": "#64646f",
      "editorLineNumber.activeForeground": "#8a8a95",
      "editorCursor.foreground": "#ff3b5c",
      "editor.selectionBackground": "#2b2b38",
      "editor.inactiveSelectionBackground": "#1d1d26",
      "editorIndentGuide.background1": "#16161b",
      "editorIndentGuide.activeBackground1": "#26262e",
      "editorWidget.background": "#141419",
      "editorWidget.border": "#26262e",
      "scrollbarSlider.background": "#2a2a3355",
      "scrollbarSlider.hoverBackground": "#3a3a4488",
      "scrollbarSlider.activeBackground": "#4a4a5488",
      "minimap.background": "#0b0b0d",
      "minimapSlider.background": "#ffffff0d",
      "minimapSlider.hoverBackground": "#ffffff17",
      "minimapSlider.activeBackground": "#ffffff22",
      "minimap.selectionHighlight": "#ff3b5c66",
    },
  };

  const modelFor = (tab) => {
    if (!tab.model && monaco) {
      tab.model = monaco.editor.createModel(tab.code || "", "lua");
      lintModel(tab.model);
    }
    return tab.model || null;
  };

  function attachModel() {
    const tab = activeTab();
    const usable = tab && tab.kind !== "welcome";

    if (editor) {
      const prevModel = editor.getModel();
      const prevTab = prevModel ? state.tabs.find((entry) => entry.model === prevModel) : null;
      if (prevTab) prevTab.view = editor.saveViewState();
      editor.setModel(usable ? modelFor(tab) : null);
      if (usable && tab.view && pref("behavior", "restoreScroll")) editor.restoreViewState(tab.view);
      // The fallback textarea is painted over the whole editor pane. It goes
      // visible during boot while `editor` is still null (restored tab), so it
      // has to be put back down once Monaco exists or it hides the editor.
      if (els.fallback) els.fallback.hidden = true;
      return;
    }

    if (els.fallback) {
      els.fallback.hidden = !usable;
      els.fallback.value = usable ? (tab.code || "") : "";
    }
  }

  async function bootEditor() {
    monaco = await monacoReady;

    if (!monaco) {
      els.monacoHost.hidden = true;
      if (!els.fallback) return;
      log("warn", "monaco unavailable · falling back to a plain text buffer");
      els.fallback.addEventListener("input", () => {
        const tab = activeTab();
        if (!tab) return;
        tab.code = els.fallback.value;
        persistTabs();
      });
      renderWorkspace();
      return;
    }

    monaco.editor.defineTheme("lithium", LITHIUM_THEME);
    monaco.languages.register({ id: "lua" });

    editor = monaco.editor.create(els.monacoHost, {
      theme: "lithium",
      language: "lua",
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 12.5,
      lineHeight: 21,
      tabSize: 4,
      minimap: { enabled: true, renderCharacters: true, maxColumn: 80, scale: 1, showSlider: "mouseover", side: "right" },
      scrollBeyondLastLine: false,
      padding: { top: 14, bottom: 28 },
      renderLineHighlight: "line",
      smoothScrolling: true,
      // Typing and deleting glide: the caret slides to its new column instead
      // of jumping, and it stays solid while keys are going down.
      cursorSmoothCaretAnimation: "on",
      cursorBlinking: "smooth",
      cursorStyle: "line",
      cursorWidth: 2,
      // Fewer per-keystroke decorations keeps input latency flat on long
      // scripts; none of these carry information a Lua buffer needs.
      occurrencesHighlight: "off",
      selectionHighlight: false,
      renderValidationDecorations: "on",
      stickyScroll: { enabled: false },
      matchBrackets: "near",
      renderWhitespace: "none",
      guides: { indentation: true, highlightActiveIndentation: false },
      disableLayerHinting: false,
      roundedSelection: false,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      contextmenu: true,
      fixedOverflowWidgets: true,
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => execute());
    installTypingMotion(editor, monaco);
    installLint();
    installEditorExtras();

    if (els.fallback) {
      els.fallback.hidden = true;
      els.fallback.value = "";
    }

    // Keep the in-memory tab and the saved copy in step; the debounce lives in
    // persistTabs() so typing does not hit localStorage per keystroke.
    //
    // Capturing `getValue()` on every keystroke copied the entire buffer per
    // character, which is what made long scripts feel like they were typing
    // through mud. The model is the source of truth while it is focused; the
    // tab copy catches up a frame or two later.
    let codeCaptureTimer = 0;
    const captureCode = () => {
      const tab = state.tabs.find((entry) => entry.model && entry.model === editor.getModel());
      if (!tab) return;
      tab.code = editor.getValue();
      persistTabs();
      scheduleAutoSave(tab);
      renderStatusBar();
    };

    editor.onDidChangeModelContent(() => {
      window.clearTimeout(codeCaptureTimer);
      codeCaptureTimer = window.setTimeout(captureCode, 150);
    });

    renderWorkspace();
    log("sys", "monaco editor ready · lua grammar loaded");
  }

  /* ----------------------------------------------------------
     Lua diagnostics

     Every buffer is parsed with luaparse a moment after typing stops.
     A syntax error becomes a Monaco marker, which draws the squiggle,
     the hover message and the red marks in the minimap and scrollbar;
     the Problems tab lists the open buffer's markers.

     the game Luau adds `continue` and compound assignment (+=, ..= …).
     Those are rewritten to same-length Lua before parsing, so line and
     column numbers still point at the real code.
     ---------------------------------------------------------- */

  const LINT_OWNER = "lithium-lua";
  const lintTimers = new WeakMap();

  const luauToLua = (text) =>
    text
      .replace(/\bcontinue\b/g, "break   ")
      .replace(/(\.\.|\/\/|[+\-*\/%^])=/g, (op) => `${" ".repeat(op.length - 1)}=`);

  function lintModel(model) {
    if (!monaco || !model || model.isDisposed()) return;
    lintExecutor(model);
    if (!pref("editor", "luauLsp")) {
      monaco.editor.setModelMarkers(model, LINT_OWNER, []);
      return;
    }
    if (!window.luaparse) return;

    const markers = [];
    try {
      window.luaparse.parse(luauToLua(model.getValue()), {
        luaVersion: "5.3",
        comments: false,
        scope: false,
        locations: false,
      });
    } catch (error) {
      const line = Math.min(Math.max(Number(error.line) || 1, 1), model.getLineCount());
      const column = Math.max((Number(error.column) || 0) + 1, 1);
      const message = String(error.message || "Syntax error").replace(/^\[\d+:\d+\]\s*/, "");
      const end = model.getLineMaxColumn(line);
      markers.push({
        severity: monaco.MarkerSeverity.Error,
        message,
        source: "Lua",
        startLineNumber: line,
        startColumn: Math.min(column, Math.max(end - 1, 1)),
        endLineNumber: line,
        endColumn: end,
      });
    }
    monaco.editor.setModelMarkers(model, LINT_OWNER, markers);
  }

  function scheduleLint(model) {
    if (!model) return;
    window.clearTimeout(lintTimers.get(model));
    lintTimers.set(model, window.setTimeout(() => lintModel(model), 250));
  }

  function activeMarkers() {
    const tab = activeTab();
    if (!monaco || !tab || !tab.model || tab.model.isDisposed()) return [];
    return monaco.editor
      .getModelMarkers({ owner: LINT_OWNER, resource: tab.model.uri })
      .sort((a, b) => a.startLineNumber - b.startLineNumber || a.startColumn - b.startColumn);
  }

  function syncProblems() {
    const count = $('[data-panel="problems"] .panel-count');
    const markers = activeMarkers();
    if (count) {
      count.textContent = String(markers.length);
      count.classList.toggle("has-errors", markers.length > 0);
    }
    if (state.panel === "problems") renderPanel();
  }

  function installLint() {
    if (!monaco || !editor) return;
    editor.onDidChangeModelContent(() => scheduleLint(editor.getModel()));
    editor.onDidChangeModel(() => {
      lintModel(editor.getModel());
      syncProblems();
    });
    monaco.editor.onDidChangeMarkers(() => syncProblems());
    state.tabs.forEach((tab) => {
      if (tab.model) lintModel(tab.model);
    });
    lintModel(editor.getModel());
    syncProblems();
  }

  function revealProblem(line, column) {
    if (!editor) return;
    setView("workspace");
    editor.revealPositionInCenter({ lineNumber: line, column });
    editor.setPosition({ lineNumber: line, column });
    editor.focus();
  }

  /* ----------------------------------------------------------
     Typing motion

     Monaco paints a typed character and removes a deleted one in the same
     frame, which reads as snappy. Two small effects soften that:
     - the character just typed fades in (only the newest one, so a fast
       typist never sees older letters restart their fade);
     - a deleted character leaves a ghost that fades out where it stood.
     Pastes, undo/redo and big edits skip both, and reduced motion turns
     the whole thing off.
     ---------------------------------------------------------- */

  function installTypingMotion(ed, mon) {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let live = [];
    let fadeTimer = 0;

    ed.onDidChangeModelContent((event) => {
      const model = ed.getModel();
      if (!model) return;

      const adds = [];
      if (!event.isFlush && !event.isUndoing && !event.isRedoing) {
        for (const change of event.changes) {
          const text = change.text;
          if (!text || text.length > 4 || /\n/.test(text)) continue;
          const start = model.getPositionAt(change.rangeOffset);
          const end = model.getPositionAt(change.rangeOffset + text.length);
          adds.push({
            range: new mon.Range(start.lineNumber, start.column, end.lineNumber, end.column),
            options: {
              inlineClassName: "li-type-in",
              stickiness: mon.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            },
          });
        }
      }

      live = ed.deltaDecorations(live, adds);
      window.clearTimeout(fadeTimer);
      if (live.length) {
        fadeTimer = window.setTimeout(() => {
          live = ed.deltaDecorations(live, []);
        }, 170);
      }
    });

    // Ghosts live in an overlay widget: Monaco owns its own DOM and drops
    // anything appended to it directly, but it leaves widget nodes alone.
    const host = document.createElement("div");
    host.className = "li-ghost-layer";
    ed.addOverlayWidget({
      getId: () => "lithium.typing-ghosts",
      getDomNode: () => host,
      getPosition: () => null,
    });

    ed.onKeyDown((event) => {
      const back = event.keyCode === mon.KeyCode.Backspace;
      const fwd = event.keyCode === mon.KeyCode.Delete;
      if ((!back && !fwd) || event.ctrlKey || event.metaKey || event.altKey) return;

      const model = ed.getModel();
      const selection = ed.getSelection();
      if (!model || !selection || !host) return;

      let range = selection;
      if (selection.isEmpty()) {
        const p = selection.getStartPosition();
        if (back) {
          if (p.column === 1) return;
          range = new mon.Range(p.lineNumber, p.column - 1, p.lineNumber, p.column);
        } else {
          if (p.column >= model.getLineMaxColumn(p.lineNumber)) return;
          range = new mon.Range(p.lineNumber, p.column, p.lineNumber, p.column + 1);
        }
      }
      if (range.startLineNumber !== range.endLineNumber) return;

      const text = model.getValueInRange(range);
      if (!text || !text.trim() || text.length > 120) return;

      const at = ed.getScrolledVisiblePosition(range.getStartPosition());
      if (!at) return;

      const ghost = document.createElement("span");
      ghost.className = "li-type-out";
      ghost.textContent = text;
      ghost.style.left = `${at.left}px`;
      ghost.style.top = `${at.top}px`;
      ghost.style.height = `${at.height}px`;
      ghost.style.lineHeight = `${at.height}px`;
      host.appendChild(ghost);
      ghost.addEventListener("animationend", () => ghost.remove(), { once: true });
      window.setTimeout(() => ghost.remove(), 400);
    });
  }

  /* ----------------------------------------------------------
     Split editor

     A second Monaco on the right, opened on the tab that was active when
     the split was turned on. Tabs then drive the left side only, so two
     scripts sit side by side. Both sides share each tab's model, so an
     edit on either side is the same edit.
     ---------------------------------------------------------- */

  let splitEditor = null;
  const splitHost = $("#monacoHost2");
  const splitBtn = $("#splitBtn");

  function setSplit(on) {
    if (on) {
      const tab = activeTab();
      if (!editor || !monaco || !splitHost) {
        toast("warn", "Split needs the full editor.");
        return;
      }
      if (!tab || tab.kind === "welcome") {
        toast("info", "Open a script first.");
        return;
      }

      state.split = true;
      state.splitTab = tab.id;
      splitHost.hidden = false;
      els.editor.classList.add("is-split");

      if (!splitEditor) {
        splitEditor = monaco.editor.create(splitHost, {
          theme: "lithium",
          language: "lua",
          automaticLayout: true,
          fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12.5,
          lineHeight: 21,
          tabSize: 4,
          minimap: { enabled: true, renderCharacters: true, maxColumn: 80, scale: 1, showSlider: "mouseover", side: "right" },
          scrollBeyondLastLine: false,
          padding: { top: 14, bottom: 28 },
          smoothScrolling: true,
          cursorSmoothCaretAnimation: "on",
          cursorBlinking: "smooth",
          cursorWidth: 2,
          occurrencesHighlight: "off",
          selectionHighlight: false,
          renderValidationDecorations: "on",
          stickyScroll: { enabled: false },
          scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
          fixedOverflowWidgets: true,
        });
        splitEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => execute());
        splitEditor.onDidChangeModelContent(() => scheduleLint(splitEditor.getModel()));
        applyEditorSettings();
      }
      splitEditor.setModel(modelFor(tab));
    } else {
      state.split = false;
      state.splitTab = null;
      if (splitEditor) splitEditor.setModel(null);
      if (splitHost) splitHost.hidden = true;
      els.editor.classList.remove("is-split");
    }

    if (splitBtn) {
      splitBtn.classList.toggle("is-on", state.split);
      splitBtn.setAttribute("aria-pressed", String(state.split));
      splitBtn.title = state.split ? "Close split" : "Split editor";
    }
    window.requestAnimationFrame(() => {
      if (editor) editor.layout();
      if (splitEditor && state.split) splitEditor.layout();
    });
  }

  splitBtn?.addEventListener("click", () => setSplit(!state.split));

  function currentCode() {
    const tab = activeTab();
    if (!tab || tab.kind === "welcome") return "";

    if (editor && tab.model && editor.getModel() === tab.model) return editor.getValue();
    if (tab.model) return tab.model.getValue();
    if (els.fallback && !els.fallback.hidden) return els.fallback.value;
    return tab.code || "";
  }

  function setCode(tab, value) {
    tab.code = value;
    if (tab.model) tab.model.setValue(value);
    else if (editor && tab === activeTab()) editor.setValue(value);
    else if (els.fallback && !els.fallback.hidden) els.fallback.value = value;
  }

  /* ----------------------------------------------------------
     Tab persistence

     Buffers are written to localStorage on a short debounce, so closing the
     window or a crash does not cost the user their tabs. Only script tabs are
     stored - Welcome is always rebuilt - and models are flattened to text.
     ---------------------------------------------------------- */

  const TABS_KEY = "lithium.tabs.v1";
  const TABS_LIMIT = 40;
  let tabsSaveTimer = 0;
  let tabsQuotaWarned = false;

  const tabCode = (tab) => {
    if (tab.model) return tab.model.getValue();
    if (tab === activeTab()) return currentCode();
    return tab.code || "";
  };

  function persistTabs(immediate = false) {
    window.clearTimeout(tabsSaveTimer);

    if (immediate) {
      writeTabs();
      return;
    }

    tabsSaveTimer = window.setTimeout(writeTabs, 400);
  }

  function writeTabs() {
    try {
      const tabs = state.tabs
        .filter((tab) => tab.kind !== "welcome")
        .slice(0, TABS_LIMIT)
        .map((tab) => ({
          id: tab.id,
          name: tab.name,
          script: tab.script || null,
          hubId: tab.hubId || null,
          code: tabCode(tab),
        }));

      localStorage.setItem(
        TABS_KEY,
        JSON.stringify({
          version: 1,
          active: state.active,
          untitled: state.untitled,
          tabs,
        }),
      );
    } catch {
      // Quota or a blocked store: tabs still work for this session, so this
      // is a warning in the log rather than a toast on every keystroke.
      if (!tabsQuotaWarned) {
        tabsQuotaWarned = true;
        log("warn", "could not persist tabs · storage is full or blocked");
      }
    }
  }

  function restoreTabs() {
    if (!pref("behavior", "saveTabs")) return;
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(TABS_KEY) || "null");
    } catch {
      return;
    }

    if (!saved || !Array.isArray(saved.tabs)) return;

    const tabs = saved.tabs
      .filter((tab) => tab && typeof tab.code === "string" && tab.id !== "welcome")
      .slice(0, TABS_LIMIT)
      .map((tab, index) => ({
        id: String(tab.id || `restored-${index}-${Date.now()}`),
        name: String(tab.name || `Script ${index + 1}`),
        kind: "script",
        script: tab.script || null,
        hubId: tab.hubId || null,
        code: tab.code,
      }));

    // An empty saved list is a real state: the user closed every buffer.
    state.tabs = [{ id: "welcome", name: "Welcome", kind: "welcome" }, ...tabs];
    state.untitled = Number(saved.untitled) || 0;
    state.active = tabs.some((tab) => tab.id === saved.active)
      ? saved.active
      : tabs[0]
        ? tabs[0].id
        : "welcome";
  }

  /* ----------------------------------------------------------
     Tabs
     ---------------------------------------------------------- */

  function renderTabs() {
    // Welcome is a page, not a tab: it shows when no script is open.
    els.tabList.innerHTML = state.tabs.filter((tab) => tab.kind !== "welcome").map((tab) => {
      const isActive = tab.id === state.active;
      const isWelcome = tab.kind === "welcome";

      return `
        <button class="tab${isActive ? " is-active" : ""}${isWelcome ? " is-welcome" : ""}"
                type="button" role="tab" aria-selected="${isActive}"
                data-tab="${tab.id}" title="${escapeHtml(tab.name)}">
          <svg class="icon tab-icon${isWelcome ? "" : " lua-icon"}"><use href="${isWelcome ? "#i-bolt" : "#i-lua"}" /></svg>
          <span class="tab-label">${escapeHtml(tab.name)}</span>
          ${isWelcome ? "" : `
          <span class="tab-close" data-close="${tab.id}" role="button" aria-label="Close ${escapeHtml(tab.name)}" title="Close">
            <svg class="icon"><use href="#i-x" /></svg>
          </span>`}
        </button>`;
    }).join("");

    syncSidebarSelection();
    try {
      renderStatusBar();
    } catch {
      /* boot: helpers it reads are not ready yet; the editor redraws it */
    }
    window.requestAnimationFrame(() => {
      revealActiveTab();
      updateTabEdges();
    });
  }

  /* Tab strip: scrolls sideways when tabs overflow. The wheel scrolls it,
     the open tab is kept in view, and each edge fades only while there
     is more to see on that side. */
  function revealActiveTab() {
    const tab = $(".tab.is-active", els.tabList);
    if (tab) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function updateTabEdges() {
    const list = els.tabList;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    list.classList.toggle("fade-left", list.scrollLeft > 1);
    list.classList.toggle("fade-right", max - list.scrollLeft > 1);
  }

  if (els.tabList) {
    els.tabList.addEventListener(
      "wheel",
      (event) => {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (els.tabList.scrollWidth <= els.tabList.clientWidth) return;
        event.preventDefault();
        els.tabList.scrollLeft += event.deltaY;
      },
      { passive: false },
    );
    els.tabList.addEventListener("scroll", updateTabEdges, { passive: true });
    window.addEventListener("resize", updateTabEdges);
  }

  function renderWorkspace() {
    const tab = activeTab();
    const isWelcome = !tab || tab.kind === "welcome";

    els.welcome.hidden = !isWelcome;
    els.editor.hidden = isWelcome;

    attachModel();
    if (editor && !isWelcome) window.requestAnimationFrame(() => editor.layout());

    if (state.view === "workspace") setNav("editor");
  }

  function setActiveTab(id) {
    state.active = id;
    persistTabs();
    renderTabs();
    renderWorkspace();
    if (monaco) syncProblems();
  }

  function closeTab(id) {
    const index = state.tabs.findIndex((tab) => tab.id === id);
    if (index === -1 || state.tabs[index].kind === "welcome") return;
    if (state.split && state.splitTab === id) setSplit(false);

    const [removed] = state.tabs.splice(index, 1);
    if (removed.model) {
      removed.model.dispose();
      removed.model = null;
    }

    if (state.active === id) {
      const next = state.tabs[index] || state.tabs[index - 1] || state.tabs[0];
      state.active = next ? next.id : "welcome";
    }

    if (!state.tabs.some((tab) => tab.kind === "welcome")) {
      state.tabs.unshift({ id: "welcome", name: "Welcome", kind: "welcome" });
    }

    if (!state.tabs.some((tab) => tab.id === state.active)) {
      state.active = "welcome";
    }

    renderTabs();
    renderWorkspace();
    persistTabs(true);
  }

  function openScript(name) {
    if (!LIBRARY[name]) {
      toast("warn", `No local script named ${name}.`);
      return;
    }

    const existing = state.tabs.find((tab) => tab.script === name);
    if (existing) {
      setView("workspace");
      setActiveTab(existing.id);
      return;
    }

    const tab = {
      id: `script-${name}-${Date.now()}`,
      name,
      kind: "script",
      script: name,
      code: LIBRARY[name],
    };

    state.tabs.push(tab);
    setView("workspace");
    setActiveTab(tab.id);
    log("info", `opened ${name}`);
  }

  function openRecent(id) {
    const existing = state.tabs.find((tab) => tab.id === id);
    if (existing) {
      setActiveTab(existing.id);
      return;
    }

    if (id === "tab-1") {
      state.tabs.push({ id: "tab-1", name: "Tab #1", kind: "script", script: null, code: TAB_ONE });
      setActiveTab("tab-1");
    }
  }

  function newScript() {
    state.untitled += 1;
    const tab = {
      id: `untitled-${Date.now()}`,
      name: `Untitled ${state.untitled}`,
      kind: "script",
      script: null,
      code: pref("editor", "defaultContent"),
    };

    state.tabs.push(tab);
    setView("workspace");
    setActiveTab(tab.id);
    toast("ok", `Created ${tab.name}.`);
  }

  function openImported(name, contents) {
    const tab = {
      id: `imported-${Date.now()}`,
      name,
      kind: "script",
      script: name,
      code: contents,
    };

    state.tabs.push(tab);
    setView("workspace");
    setActiveTab(tab.id);
    log("info", `imported ${name}`);
    toast("ok", `Opened ${name}.`);
  }

  /* ----------------------------------------------------------
     Views / navigation
     ---------------------------------------------------------- */

  function syncNavPills() {
    $$(".page-list, .hub-nav").forEach((list) => {
      const pill = $(".nav-pill", list);
      const active = $(".page-item.is-active, .hub-browse.is-active", list);
      if (!pill) return;

      if (!active || !active.offsetHeight) {
        pill.style.opacity = "0";
        return;
      }

      pill.style.top = `${active.offsetTop}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.style.opacity = "1";
    });
  }

  const appNav = $(".app-nav");
  const navIndicator = $(".nav-indicator");

  /** Slides the titlebar indicator under the active tab. Tabs never change
      width, so this is the only thing in the bar that moves. */
  /* Puts a sliding pill exactly on a button, to the sub-pixel: offsetLeft
     rounds to whole pixels, so text-width buttons would sit a hair off.
     Rects are divided by the page zoom (Interface size) to get CSS px. */
  function placePill(pill, button, host) {
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const b = button.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    // Line style: an accent underline that matches the icon+label content
    // exactly (not the padded button), a hair below it, with rounded ends.
    if (pill.classList.contains("is-line")) {
      const content = button.querySelector(".nav-inner") || button;
      const rc = content.getBoundingClientRect();
      // Exact centre of the icon + label; width rounded to whole pixels.
      const width = Math.round(rc.width / zoom + 9);
      const center = (rc.left - h.left + rc.width / 2) / zoom;
      pill.style.left = `${center - width / 2}px`;
      // On top of the tab, like an active editor tab.
      pill.style.top = `${(b.top - h.top) / zoom - 4}px`;
      pill.style.width = `${width}px`;
      pill.style.height = "2px";
      return;
    }
    pill.style.left = `${(b.left - h.left) / zoom}px`;
    pill.style.top = `${(b.top - h.top) / zoom}px`;
    pill.style.width = `${b.width / zoom}px`;
    pill.style.height = `${b.height / zoom}px`;
  }

  function moveNavIndicator(instant = false) {
    if (!appNav || !navIndicator) return;
    // A layout change (mode switch, resize) moves the tabs at once, so the
    // pill must land with them instead of sliding in from the old spot.
    if (instant) navIndicator.style.transition = "none";
    const active = $(".nav-btn.is-active", appNav);
    if (!active || !active.offsetWidth) {
      navIndicator.style.opacity = "0";
      return;
    }
    placePill(navIndicator, active, appNav);
    navIndicator.style.opacity = "1";
    appNav.classList.add("has-indicator");
    if (instant) {
      void navIndicator.offsetWidth;
      navIndicator.style.transition = "";
    }
  }

  function setNav(name) {
    // Only the titlebar tabs carry the active state; other [data-nav] links
    // (the Welcome page's Script Hub row) are shortcuts, not tabs.
    $$(".app-nav [data-nav]").forEach((button) => {
      const on = button.dataset.nav === name;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-current", on ? "page" : "false");
    });
    moveNavIndicator();
  }

  window.addEventListener("resize", () => moveNavIndicator(true));

  /* ----------------------------------------------------------
     Explorer view switch (Dev mode)

     A full-width two-way switch above the Explorer: Scripts shows the
     Scripts folder, Auto-Execute shows the auto-execute folder. The pill
     slides between the two like the titlebar tabs. User mode hides the
     switch and shows both folders as before.
     ---------------------------------------------------------- */

  const SIDE_KEY = "lithium.side.v1";
  const workspaceSide = $(".sidebar[data-shell=\"workspace\"]");
  const sideSwitch = $(".side-switch");
  const sidePill = $(".side-switch-pill");

  function moveSidePill(instant = false) {
    if (!sideSwitch || !sidePill) return;
    const active = $(".side-tab.is-active", sideSwitch);
    // Hidden (User mode) or not laid out yet: hide the pill instead of
    // leaving it at a stale spot; the observers below place it once visible.
    if (!active || !active.offsetWidth) {
      sidePill.style.opacity = "0";
      return;
    }
    if (instant) sidePill.style.transition = "none";
    sidePill.style.left = `${active.offsetLeft}px`;
    sidePill.style.width = `${active.offsetWidth}px`;
    sidePill.style.opacity = "1";
    if (instant) {
      void sidePill.offsetWidth;
      sidePill.style.transition = "";
    }
  }

  function setSide(view, instant = false) {
    const next = view === "files" ? "files" : "scripts";
    if (workspaceSide) workspaceSide.dataset.side = next;
    $$(".side-tab").forEach((tab) => {
      const on = tab.dataset.sideTab === next;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
    });
    moveSidePill(instant);
    try {
      localStorage.setItem(SIDE_KEY, next);
    } catch {
      /* storage blocked: the view still applies for this session */
    }
  }

  if (sideSwitch) {
    sideSwitch.addEventListener("click", (event) => {
      const tab = event.target.closest(".side-tab");
      if (tab) setSide(tab.dataset.sideTab);
    });
    sideSwitch.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = workspaceSide?.dataset.side === "files" ? "scripts" : "files";
      setSide(next);
      $(`.side-tab[data-side-tab="${next}"]`, sideSwitch)?.focus();
    });
  }

  // Every launch starts on Scripts; the Explorer tab is opened on purpose.
  setSide("scripts", true);
  window.addEventListener("resize", () => moveSidePill(true));

  // Re-place the pill whenever the switch changes size or appears: Dev mode
  // toggled on, the sidebar dragged wider, fonts finishing loading.
  if (sideSwitch && "ResizeObserver" in window) {
    new ResizeObserver(() => moveSidePill(true)).observe(sideSwitch);
  }
  new MutationObserver(() => window.requestAnimationFrame(() => moveSidePill(true))).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mode"],
  });
  document.fonts?.ready?.then(() => moveSidePill(true));

  /* Explorer tab: browse a folder of scripts on this PC. The folder picker
     is the webview's own; only script files are listed, grouped by their
     sub-folder, and a click opens the file in a new editor tab. */
  const SCRIPT_EXT = /\.(lua|luau|txt)$/i;
  const folderInput = $("#folderInput");
  const filesList = $("#filesList");
  const filesEmpty = $("#filesEmpty");
  let folderFiles = [];

  function renderFiles() {
    if (!filesList || !filesEmpty) return;
    const has = folderFiles.length > 0;
    filesEmpty.hidden = has;
    filesList.hidden = !has;
    if (!has) return;

    const root = (folderFiles[0].webkitRelativePath || "").split("/")[0] || "Folder";
    const groups = new Map();
    folderFiles.forEach((file, index) => {
      const parts = (file.webkitRelativePath || file.name).split("/");
      const dir = parts.slice(1, -1).join("/");
      if (!groups.has(dir)) groups.set(dir, []);
      groups.get(dir).push({ file, index });
    });

    const rows = [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dir, items]) => {
        const head = dir
          ? `<div class="tree-row folder files-dir"><svg class="icon type-icon"><use href="#i-folder" /></svg><span class="tree-label">${escapeHtml(dir)}</span></div>`
          : "";
        const files = items
          .sort((a, b) => a.file.name.localeCompare(b.file.name))
          .map(({ file, index }) => `
            <button class="tree-row file${dir ? " is-nested" : ""}" type="button" data-folder-file="${index}" title="${escapeHtml(file.webkitRelativePath || file.name)}">
              <svg class="icon type-icon"><use href="#i-file-code" /></svg>
              <span class="tree-label">${escapeHtml(file.name)}</span>
            </button>`)
          .join("");
        return head + files;
      })
      .join("");

    filesList.innerHTML = `
      <div class="files-head">
        <span class="files-root" title="${escapeHtml(root)}"><svg class="icon"><use href="#i-folder-open" /></svg>${escapeHtml(root)}</span>
        <button class="icon-btn" type="button" id="filesChange" title="Open another folder" aria-label="Open another folder"><svg class="icon"><use href="#i-refresh" /></svg></button>
      </div>
      ${rows}`;
  }

  $("#filesOpen")?.addEventListener("click", () => folderInput?.click());

  folderInput?.addEventListener("change", () => {
    folderFiles = [...(folderInput.files || [])].filter((file) => SCRIPT_EXT.test(file.name));
    folderInput.value = "";
    renderFiles();
    if (!folderFiles.length) toast("warn", "No .lua, .luau or .txt files in that folder.");
  });

  filesList?.addEventListener("click", async (event) => {
    if (event.target.closest("#filesChange")) {
      folderInput?.click();
      return;
    }
    const row = event.target.closest("[data-folder-file]");
    if (!row) return;
    const file = folderFiles[Number(row.dataset.folderFile)];
    if (!file) return;
    try {
      openImported(file.name, await file.text());
    } catch {
      toast("err", "That file could not be read.");
    }
  });

  /* ----------------------------------------------------------
     User / Dev mode

     One switch in the titlebar. The choice is kept across launches and
     written to <html data-mode>, so CSS hides anything marked
     data-dev-only while User mode is on.
     ---------------------------------------------------------- */

  const MODE_KEY = "lithium.mode.v1";
  const modeSwitch = $(".mode-switch");
  const modeIndicator = $(".mode-indicator");

  function moveModeIndicator() {
    if (!modeSwitch || !modeIndicator) return;
    const active = $('.mode-btn[aria-checked="true"]', modeSwitch);
    if (!active || !active.offsetWidth) return;
    placePill(modeIndicator, active, modeSwitch);
    modeIndicator.style.opacity = "1";
  }

  // A mouse click should never leave a focus ring on a title-bar button;
  // keyboard focus still shows one.
  $$(".titlebar .nav-btn, .titlebar .mode-btn").forEach((button) => {
    button.addEventListener("pointerup", () => window.setTimeout(() => button.blur(), 0));
  });

  // Fonts and mode changes move the buttons; keep both pills on them.
  document.fonts?.ready?.then(() => {
    moveNavIndicator(true);
    moveModeIndicator();
  });
  new MutationObserver(() =>
    window.requestAnimationFrame(() => {
      moveNavIndicator(true);
      moveModeIndicator();
    }),
  ).observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode", "class"] });

  /** Dev mode is a Pro feature. Anything else (or no plan yet) is User. */
  // Only a Pro plan unlocks Dev mode. Free and Starter (or anything else)
  // keep the User/Dev switch hidden. Matches "Pro", "pro_monthly",
  // "Pro Lifetime", but not "Producer" or "Starter".
  const isProPlan = (plan) => /(^|[^a-z])pro([^a-z]|$)/i.test(String(plan || ""));

  function devAllowed() {
    return document.documentElement.dataset.pro === "yes";
  }

  /** Dev mode: the four tree buttons sit under the search bar.
      User mode: they stay in the heading next to the "Explorer" title. */
  function placeExplorerActions(mode) {
    const actions = document.querySelector(".sidebar .explorer-actions");
    const head = document.querySelector(".sidebar .explorer-head");
    const search = document.querySelector(".sidebar > .search");
    if (!actions || !head || !search) return;
    if (mode === "dev") {
      if (actions.previousElementSibling !== search) search.after(actions);
    } else if (actions.parentElement !== head) {
      head.append(actions);
    }
  }

  function setMode(mode, announce = false, persist = true) {
    const wanted = mode === "dev" ? "dev" : "user";
    const next = devAllowed() ? wanted : "user";
    document.documentElement.dataset.mode = next;
    placeExplorerActions(next);
    $$(".mode-btn").forEach((button) => {
      button.setAttribute("aria-checked", String(button.dataset.mode === next));
    });
    moveModeIndicator();
    // Dev mode drops the tab labels, so the tab pill has to re-measure.
    moveNavIndicator(true);
    // The explorer switch only exists in Dev mode; measure it once it shows.
    moveSidePill(true);

    if (persist) {
      try {
        localStorage.setItem(MODE_KEY, wanted);
      } catch {
        /* storage blocked: the mode still applies for this session */
      }
    }

    // Leaving Dev mode while a dev-only page is open lands on a page that exists.
    if (next === "user" && state.view === "settings" && state.settingsPage === "mcp") {
      setSettingsPage("client");
    }
    if (next === "user" && (state.view === "badge" || state.view === "http")) setView("workspace");

    if (announce) toast("info", next === "dev" ? "Dev mode on." : "User mode on.");
  }

  if (modeSwitch) {
    modeSwitch.addEventListener("click", (event) => {
      const button = event.target.closest(".mode-btn");
      if (!button) return;
      const current = document.documentElement.dataset.mode;
      if (button.dataset.mode !== current) setMode(button.dataset.mode, true);
    });

    modeSwitch.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = document.documentElement.dataset.mode === "dev" ? "user" : "dev";
      setMode(next, true);
      $(`.mode-btn[data-mode="${next}"]`, modeSwitch)?.focus();
    });
  }

  const savedMode = () => {
    try {
      return localStorage.getItem(MODE_KEY) || "user";
    } catch {
      return "user";
    }
  };

  /** Shows the switch only on a Pro plan. Losing Pro drops back to User mode
      without forgetting the saved choice, so it returns on renewal. The real
      gate for any dev-only feature belongs in Rust, next to the entitlement
      check; this only decides what the UI offers. */
  function syncModeGate(allowed) {
    document.documentElement.dataset.pro = allowed ? "yes" : "no";
    setMode(savedMode(), false, false);
    window.dispatchEvent(new CustomEvent("lithium:plan"));
    window.requestAnimationFrame(moveModeIndicator);
  }

  // Browser preview has no sign-in, so it shows the switch; the desktop
  // build starts hidden and waits for the entitlement answer.
  syncModeGate(!isDesktop);
  window.addEventListener("resize", moveModeIndicator);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(moveModeIndicator).catch(() => {});
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(moveNavIndicator).catch(() => {});
  }

  function setView(view) {
    // Remotes is a Dev mode (Pro) tab: User mode lands in the editor instead.
    if ((view === "badge" || view === "http") && document.documentElement.dataset.mode !== "dev") view = "workspace";
    state.view = view;
    els.shell.dataset.view = view;
    // the game is its own top-bar tab; it reuses the settings page body.
    els.shell.dataset.sub = "";

    if (view === "home") setNav("home");
    else if (view === "roblox") setNav("roblox");
    else if (view === "settings") setNav("settings");
    else if (view === "scripts") setNav("scripts");
    else if (view === "badge") setNav("badge");
    else if (view === "http") setNav("http");
    else setNav("editor");

    if (view === "scripts") ensureFeed();

    window.requestAnimationFrame(syncNavPills);
  }

  const HOME_PAGES = {
    overview: { title: "Overview" },
    account: {
      title: "Account",
      body: "Lithium runs on a free local license. Key-based accounts, script sync and cloud backups arrive in a later build.",
    },
    updates: {
      title: "Update Log",
      body: "v1.0.2 — Script Hub with ScriptBlox and RoScripts catalogs, real client brand marks, and a version-aware Overview. Older entries are published with each release.",
    },
    recent: {
      title: "Recent Scripts",
      body: "Scripts you open are remembered here. Nothing has been opened from disk yet.",
    },
  };

  function setHomePage(name) {
    const page = HOME_PAGES[name] || HOME_PAGES.overview;
    state.homePage = name;

    $$("[data-home]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.home === name);
    });

    els.homeTitle.textContent = page.title;

    const isOverview = name === "overview";
    const isAccount = name === "account";

    els.homeOverview.hidden = !isOverview;
    if (isOverview) paintOverviewInk();
    els.homePlaceholder.hidden = isOverview || isAccount;
    if (homeAccount) homeAccount.hidden = !isAccount;

    if (isAccount) {
      // Draw from the live status so the page is correct even if it was opened
      // before the first auth answer landed.
      if (auth.status) renderSession(auth.status);
    } else if (!isOverview) {
      els.homePlaceholderTitle.textContent = page.title;
      els.homePlaceholderText.textContent = page.body;
    }

    setView("home");
  }

  const SETTINGS_PAGES = {
    client: { title: "Client" },
    appearance: { title: "Appearance", body: "Themes, accent colours and density presets land in the next build." },
    window: { title: "Window", body: "Startup size, always-on-top and tray behaviour land in the next build." },
    editor: { title: "Editor" },
    terminal: { title: "Terminal" },
    behavior: { title: "Behavior" },
    mcp: { title: "Connections" },
  };

  function setSettingsPage(name) {
    if (name === "roblox") {
      // the game is its own view now, not a settings page.
      setView("roblox");
      setRobloxPane(state.robloxPane || "install");
      return;
    }
    const page = SETTINGS_PAGES[name] || SETTINGS_PAGES.client;
    state.settingsPage = name;

    $$("[data-setting]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.setting === name);
    });

    els.settingsTitle.textContent = page.title;

    // Pages that render their own form instead of the placeholder.
    const FORM_PAGES = { appearance: "#settingsAppearance", client: "#settingsClient", window: "#settingsWindow", mcp: "#settingsMcp", behavior: "#settingsBehavior", terminal: "#settingsTerminal", editor: "#settingsEditor" };
    const isAppearance = name in FORM_PAGES;
    Object.entries(FORM_PAGES).forEach(([key, selector]) => {
      const pageEl = $(selector);
      if (pageEl) pageEl.hidden = key !== name;
    });
    els.settingsPlaceholder.hidden = isAppearance;

    if (!isAppearance) {
      els.settingsPlaceholderTitle.textContent = page.title;
      els.settingsPlaceholderText.textContent = page.body;
    }

    if (name === "mcp" && typeof renderConnections === "function") renderConnections();

    setView("settings");
    state.lastSettingsPage = name;
  }

  /* ----------------------------------------------------------
     Script Hub
     ---------------------------------------------------------- */

  const SCRIPTBLOX_SEARCH = "https://scriptblox.com/api/script/search";
  const SCRIPTBLOX_RAW = "https://scriptblox.com/api/script/raw";
  const SCRIPTBLOX_FETCH = "https://scriptblox.com/api/script/fetch";
  const SCRIPTBLOX_TRENDING = "https://scriptblox.com/api/script/trending";
  const ROSCRIPTS_API = "https://robloxscripts.com/api/v1";

  async function hubFetch(url) {
    if (!isDesktop) throw new Error("Live search runs in the desktop build");
    return invokeCommand("hub_fetch", { url });
  }

  function timeAgo(value) {
    const then = Date.parse(value);
    if (!Number.isFinite(then)) return "recently";

    const minutes = Math.max(1, Math.round((Date.now() - then) / 60000));
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;

    const days = Math.round(hours / 24);
    if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;

    const months = Math.round(days / 30);
    return months < 12 ? `${months} mo ago` : `${Math.round(months / 12)} yr ago`;
  }

  function formatViews(views) {
    if (views >= 1000000) return `${(views / 1000000).toFixed(1)}m`;
    if (views >= 1000) return `${(views / 1000).toFixed(1)}k`;
    return String(views);
  }

  function mapLiveScript(raw) {
    const game = raw.game || {};
    const image = raw.image || game.imageUrl || "";
    const views = Number(raw.views) || 0;
    const thumbnail = image
      ? image.startsWith("http")
        ? image
        : `https://scriptblox.com${image.startsWith("/") ? image : `/${image}`}`
      : "assets/scripts/new-horror.jpg";

    return {
      id: `live-${raw._id}`,
      source: "scriptblox",
      title: raw.title || "Untitled script",
      game: game.name || "Universal",
      thumb: thumbnail,
      views: formatViews(views),
      age: timeAgo(raw.createdAt),
      file: `${String(raw.slug || raw._id).toLowerCase()}.lua`,
      desc: raw.keyless
        ? `Keyless ScriptBlox upload for ${game.name || "any game"}.`
        : raw.key
          ? `Key system upload for ${game.name || "any game"}.`
          : `ScriptBlox upload for ${game.name || "any game"}.`,
      code: typeof raw.script === "string" && raw.script.trim() ? raw.script : null,
      rawId: raw._id,
      live: true,
      key: Boolean(raw.key),
      verified: Boolean(raw.verified),
      patched: Boolean(raw.isPatched),
    };
  }

  function mapRoscript(raw) {
    const games = Array.isArray(raw.games) ? raw.games : [];
    const firstGame = games[0];
    const game = raw.game || {};
    const gameName =
      game.name ||
      game.title ||
      (typeof firstGame === "string" ? firstGame : firstGame && firstGame.name) ||
      (raw.isUniversal ? "Universal" : "Unknown");
    const image = game.thumbnailUrl || game.imageUrl || raw.image || "";
    const access = raw.accessType || "free";
    const thumbnail = image
      ? image.startsWith("http")
        ? image
        : `https://robloxscripts.com${image.startsWith("/") ? image : `/${image}`}`
      : "assets/scripts/new-horror.jpg";
    const inline = typeof raw.script === "string" && raw.script.trim() ? raw.script : null;

    return {
      id: `rs-${raw.id || raw.slug}`,
      source: "roscrips",
      title: raw.title || "Untitled script",
      game: gameName,
      thumb: thumbnail,
      views: formatViews(Number(raw.views) || 0),
      age: timeAgo(raw.createdAt || raw.updatedAt),
      file: `${String(raw.slug || raw.id).toLowerCase()}.lua`,
      desc: raw.description
        ? String(raw.description).replace(/\s+/g, " ").trim().slice(0, 180)
        : `${access === "key" ? "Key system" : "Free"} RoScripts upload for ${gameName}.`,
      code: inline,
      rawUrl: raw.rawScriptUrl || "",
      live: true,
      key: access === "key" || Boolean(raw.key),
      verified: Boolean(raw.author && raw.author.verified),
      patched: Boolean(raw.patched),
    };
  }

  const HUB_PROVIDERS = {
    scriptblox: {
      feed: (page) => `${SCRIPTBLOX_FETCH}?page=${page}`,
      trending: () => SCRIPTBLOX_TRENDING,
      search: (query, page) =>
        `${SCRIPTBLOX_SEARCH}?q=${encodeURIComponent(query)}&page=${page}&max=20&strict=false`,
      read: (body) => {
        const result = JSON.parse(body)?.result;
        return {
          list: Array.isArray(result?.scripts) ? result.scripts : [],
          totalPages: Number(result?.totalPages) || 1,
        };
      },
      map: mapLiveScript,
    },
    roscrips: {
      feed: (page) => `${ROSCRIPTS_API}/scripts?page=${page}&limit=24`,
      trending: () => `${ROSCRIPTS_API}/scripts?page=1&limit=24&sort=trending`,
      search: (query, page) =>
        `${ROSCRIPTS_API}/scripts?q=${encodeURIComponent(query)}&page=${page}&limit=24`,
      read: (body) => {
        const payload = JSON.parse(body) || {};
        return {
          list: Array.isArray(payload.data) ? payload.data : [],
          totalPages: Number(payload?.pagination?.pages) || 1,
        };
      },
      map: mapRoscript,
    },
  };

  function appendLiveResults(list, map) {
    const seen = new Set(state.liveResults.map((item) => item.id));
    const added = [];

    list.forEach((raw) => {
      const item = map(raw);
      if (seen.has(item.id)) return;

      seen.add(item.id);
      state.liveIndex[item.id] = item;
      state.liveResults.push(item);
      added.push(item);
    });

    return added;
  }

  function appendFeed(list, map) {
    const seen = new Set(state.browse.items.map((item) => item.id));
    const added = [];

    list.forEach((raw) => {
      const item = map(raw);
      if (seen.has(item.id)) return;

      seen.add(item.id);
      state.feedIndex[item.id] = item;
      state.browse.items.push(item);
      added.push(item);
    });

    return added;
  }

  async function runLiveSearch(query) {
    const provider = HUB_PROVIDERS[state.hubSource];
    if (!provider) return;

    state.hubSearching = true;
    state.liveResults = [];
    state.liveIndex = {};
    state.resultPage = 0;
    renderHub();

    try {
      const result = provider.read(await hubFetch(provider.search(query, 1)));
      if (state.hubQuery.trim() !== query) return;

      state.liveResults = [];
      state.liveIndex = {};
      state.resultPage = 1;
      state.resultTotalPages = result.totalPages;
      appendLiveResults(result.list, provider.map);
    } catch {
      if (state.hubQuery.trim() !== query) return;
      state.liveResults = null;
      state.liveIndex = {};
    } finally {
      state.hubSearching = false;
      if (state.hubQuery.trim() === query) renderHub();
    }
  }

  async function loadMoreResults() {
    const provider = HUB_PROVIDERS[state.hubSource];
    const query = state.hubQuery.trim();
    if (!provider || !query || !state.liveResults || state.moreLoading) return;
    if (state.resultPage >= state.resultTotalPages) return;

    const page = state.resultPage + 1;
    state.moreLoading = true;
    els.hubMore.hidden = false;

    try {
      const result = provider.read(await hubFetch(provider.search(query, page)));
      if (state.hubQuery.trim() !== query) return;

      state.resultPage = page;
      state.resultTotalPages = result.totalPages || state.resultTotalPages;
      const added = appendLiveResults(result.list, provider.map);
      appendCards("results", added);
      // A page with nothing new is the last one, whatever the count says.
      if (!added.length) state.resultTotalPages = page;
    } catch {
      state.resultPage = state.resultTotalPages;
    } finally {
      state.moreLoading = false;
      els.hubMore.hidden = !(state.feedLoading || state.moreLoading);
      checkHubFill();
    }
  }

  async function loadBrowse(page = 1) {
    const provider = HUB_PROVIDERS[state.hubSource];
    if (!isDesktop || !provider || state.feedLoading) return;
    if (page === 1 && state.browse.page === 1) return;
    if (page > 1 && state.browse.exhausted) return;

    state.feedLoading = true;
    els.hubMore.hidden = false;

    try {
      if (page === 1) {
        const [feedBody, trendingBody] = await Promise.all([
          hubFetch(provider.feed(1)),
          hubFetch(provider.trending()),
        ]);
        const feed = provider.read(feedBody);
        const trending = provider.read(trendingBody);

        state.browse.items = [];
        state.browse.page = 1;
        state.browse.totalPages = feed.totalPages;
        state.browse.exhausted = false;
        appendFeed(feed.list, provider.map);

        state.browse.trending = trending.list.map((raw) => {
          const item = provider.map(raw);
          state.feedIndex[item.id] = item;
          return item;
        });
      } else {
        const feed = provider.read(await hubFetch(provider.feed(page)));

        state.browse.page = page;
        state.browse.totalPages = feed.totalPages || state.browse.totalPages;
        const added = appendFeed(feed.list, provider.map);
        appendCards("new", added);

        /* The end of the feed is the page that brings nothing new. The count
           the providers report is unreliable, and a wrong one on the first
           page stopped the feed from ever paging again. */
        if (!added.length) state.browse.exhausted = true;
      }
    } catch {
      /* One failed page ends the crawl instead of retrying it on every scroll. */
      state.browse.exhausted = true;
    } finally {
      state.feedLoading = false;
      if (page === 1) renderHub();
      els.hubMore.hidden = !(state.feedLoading || state.moreLoading);
      checkHubFill();
    }
  }

  function ensureFeed() {
    if (!isDesktop || !HUB_PROVIDERS[state.hubSource]) return;
    if (state.browse.page > 0 || state.feedLoading) return;
    void loadBrowse(1);
  }

  function hubCard(item, panel) {
    const isOpen = state.hubOpen === item.id;
    const badges = [
      item.key ? `<span class="key-pill">Key</span>` : "",
      item.verified ? `<span class="verified-pill">Verified</span>` : "",
    ].join("");

    return `
      <div class="card${isOpen ? " is-open" : ""}" data-hub-script="${item.id}" role="button" tabindex="0" aria-expanded="${isOpen}">
        <span class="card-bg" aria-hidden="true"></span>
        <span class="card-thumb">
          <img class="thumb-img" src="${item.thumb}" alt="" loading="lazy" draggable="false" />
          ${badges ? `<span class="card-badges">${badges}</span>` : ""}
          ${item.patched ? `<span class="patched-chip">Patched</span>` : ""}
        </span>
        <span class="card-body">
          <span class="card-game">${escapeHtml(item.game)}</span>
          <span class="card-title">${escapeHtml(item.title)}</span>
          <span class="card-foot">
            <span class="card-meta">
              <svg class="icon"><use href="#i-eye" /></svg>${escapeHtml(item.views)}<span class="meta-sep">\u00b7</span>
              <svg class="icon"><use href="#i-clock" /></svg>${escapeHtml(item.age)}
            </span>
            <span class="card-btns">
              <button class="hub-exec" type="button" data-hub-run="${item.id}">Execute</button>
              <button class="hub-editor" type="button" data-script-open="${item.id}">Open in Editor</button>
            </span>
          </span>
          <span class="card-detail">
            <span class="card-desc">${escapeHtml(item.desc || "")}</span>
            <span class="card-file"><svg class="icon"><use href="#i-file-code" /></svg>${escapeHtml(item.file)}</span>
          </span>
        </span>
      </div>`;
  }

  function hubGrid(panel) {
    if (panel === "trending") return els.hubTrending;
    if (panel === "results") return els.hubResults;
    return els.hubNew;
  }

  /* Pagination appends cards to the grid instead of repainting it. Rebuilding
     innerHTML wiped every thumb, reset the scroll position and dropped the
     open-card highlight, which read as the hub reloading under the cursor. */
  function appendCards(panel, items) {
    if (!items || !items.length) return;

    const grid = hubGrid(panel);
    if (!grid) return;

    const empty = $(".hub-grid-empty", grid);
    if (empty) empty.remove();

    grid.insertAdjacentHTML(
      "beforeend",
      items.map((item) => hubCard(item, panel)).join(""),
    );
    syncHubOpenState();
  }

  /* Opening a card must not repaint the grid. Rebuilding innerHTML throws away
     every thumb node and the hover state under the cursor, and the collapse /
     reflow that follows reads as the hub reloading. Only two attributes move. */
  function syncHubOpenState() {
    $$("[data-hub-script]").forEach((card) => {
      const open = state.hubOpen !== null && card.dataset.hubScript === state.hubOpen;
      card.classList.toggle("is-open", open);
      card.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function syncHubSections() {
    const browsing = state.hubView === "browse";
    const searching = state.hubQuery.trim().length > 0;

    $$("[data-hub-section]").forEach((section) => {
      const key = section.dataset.hubSection;
      section.hidden = !browsing || (key === "results" ? !searching : searching);
    });

    els.hubEmpty.hidden = browsing;
    els.hubSentinel.hidden = !browsing;
  }

  function renderHub() {
    const source = HUB[state.hubSource] || HUB.scriptblox;
    const needle = state.hubQuery.trim().toLowerCase();
    const match = (item) =>
      !needle ||
      `${item.title} ${item.game} ${item.file} ${item.desc}`.toLowerCase().includes(needle);
    const paint = (list, panel) =>
      list.length
        ? list.map((item) => hubCard(item, panel)).join("")
        : `<p class="hub-grid-empty">No scripts found for \u201c${escapeHtml(state.hubQuery)}\u201d.</p>`;

    const live = state.browse.items.length > 0;
    const results =
      state.liveResults || [...source.new, ...source.trending, ...(source.more || [])].filter(match);

    els.hubNew.innerHTML = paint(live ? state.browse.items : source.new.filter(match), "new");
    els.hubTrending.innerHTML = paint(
      live ? state.browse.trending : source.trending.filter(match),
      "trending",
    );
    els.hubResults.innerHTML = paint(results, "results");
    els.hubResultCount.textContent = state.hubSearching ? "\u2026" : String(results.length);
    els.hubMore.hidden = !(state.feedLoading || state.moreLoading);

    syncHubSections();
    syncHubOpenState();
  }

  /* The details belong to the card that was clicked. A click used to inject
     a second copy of the script into a panel underneath the whole grid, so
     the same script read as two entries. The card grows in place instead,
     and only one copy of it is ever on screen. */
  function closeHubDetails() {
    state.hubOpen = null;
    syncHubOpenState();
  }

  function openHubScript(id) {
    if (!hubItem(id)) return;
    state.hubOpen = state.hubOpen === id ? null : id;
    syncHubOpenState();
  }

  function hubItem(id) {
    return HUB_INDEX[id] || state.liveIndex[id] || state.feedIndex[id] || null;
  }

  /* Most feeds hand the loader over inline; the raw endpoint is only a
     fallback for uploads that arrive without it. */
  async function hubCodeFor(item) {
    if (typeof item.code === "string" && item.code.trim()) return item.code;

    const source = item.rawUrl || (item.rawId ? `${SCRIPTBLOX_RAW}/${item.rawId}` : "");
    if (!source) return null;

    const code = await hubFetch(source);
    if (typeof code !== "string" || !code.trim()) return null;

    item.code = code;
    return code;
  }

  async function showHubInEditor(id) {
    const item = hubItem(id);
    if (!item) return;

    const existing = state.tabs.find((tab) => tab.hubId === id);
    if (existing) {
      setView("workspace");
      setActiveTab(existing.id);
      toast("info", `${item.file} is already open in the editor.`);
      return;
    }

    let code;
    try {
      code = await hubCodeFor(item);
    } catch {
      toast("err", "Could not download that script.");
      return;
    }

    if (!code) {
      toast("warn", "That script has no source attached.");
      return;
    }

    const tab = {
      id: `hub-${id}-${Date.now()}`,
      name: item.file,
      kind: "script",
      script: null,
      hubId: id,
      code,
    };

    state.tabs.push(tab);
    persistTabs();
    setView("workspace");
    setActiveTab(tab.id);
    log("info", `loaded ${item.file} from ${HUB_SOURCES[item.source]}`);
    toast("ok", `Opened ${item.file} in the editor.`);
  }

  /* Runs straight from the card or the detail panel. Deliberately no
     renderHub() and no view change: the grid used to reload under the cursor
     because the click fell through to the card toggle. */
  async function executeHubScript(id) {
    const item = hubItem(id);
    if (!item) {
      toast("warn", "That script is no longer listed.");
      return;
    }

    if (!state.injected) {
      log("err", `cannot run ${item.file} · no client attached`);
      log("warn", "press Inject to attach a client first");
      toast("warn", "Inject a client before running scripts.");
      return;
    }

    if (!isDesktop) {
      toast("warn", "Execution needs the desktop build.");
      return;
    }

    if (!engineAllowed()) return;
    if (!hasTargets()) return;

    let code;
    try {
      code = await hubCodeFor(item);
    } catch {
      log("err", `could not download ${item.file}`);
      toast("err", "Could not download that script.");
      return;
    }

    if (!code) {
      toast("warn", "That script has no source attached.");
      return;
    }

    setPanel("terminal");
    log("info", `executing ${item.file} from ${HUB_SOURCES[item.source]}`);

    try {
      const report = await invokeCommand("execute_script", {
        script: code,
        targets: clientTargets(),
      });

      const count = report.delivered.length;
      log("ok", `sent ${report.bytes} bytes to ${count} client${count === 1 ? "" : "s"}`);
      for (const line of report.failed || []) log("warn", line);
      toast("ok", count === 1 ? `Ran ${item.file}.` : `Ran ${item.file} on ${count} clients.`);
      if (state.panel === "output") void refreshOutput();
    } catch (error) {
      if (String(error).includes("Not injected")) setInjectState(false, false);
      log("err", String(error));
      toast("err", String(error));
    }
  }

  function setHubSource(source) {
    if (!HUB[source]) return;
    state.hubSource = source;
    state.liveResults = null;
    state.liveIndex = {};
    state.browse = { items: [], trending: [], page: 0, totalPages: 1, exhausted: false };
    state.feedIndex = {};
    state.hubQuery = "";
    state.hubSearching = false;
    state.moreLoading = false;
    state.resultPage = 0;
    state.resultTotalPages = 1;
    els.hubSearch.value = "";
    $$("[data-source]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.source === source);
    });
    closeHubDetails();
    renderHub();
    ensureFeed();
  }

  function setHubView(view) {
    state.hubView = view;
    $$("[data-hub-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.hubView === view);
    });

    if (view !== "browse") {
      closeHubDetails();
      const saved = view === "saved";
      els.hubEmptyTitle.textContent = saved ? "Nothing saved yet" : "No recent scripts";
      els.hubEmptyText.textContent = saved
        ? "Save a script from ScriptBlox or RoScripts and it will show up here."
        : "Scripts you open from the hub are listed here for quick access.";
    }

    renderHub();
    setView("scripts");
  }

  function openExternal(url, label) {
    if (isDesktop) {
      invokeCommand("open_url", { url }).catch(() => toast("err", `Could not open ${label}.`));
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  }

  /* ----------------------------------------------------------
     Sidebar
     ---------------------------------------------------------- */

  function syncSidebarSelection() {
    const tab = activeTab();
    $$("[data-script]").forEach((row) => {
      row.classList.toggle("is-selected", Boolean(tab && tab.script === row.dataset.script));
    });
  }

  function filterScripts(query) {
    const needle = query.trim().toLowerCase();
    let visible = 0;

    $$(".sidebar .tree-section .tree-row.file[data-script]").forEach((row) => {
      const match = !needle || row.dataset.script.toLowerCase().includes(needle);
      row.hidden = !match;
      if (match) visible += 1;
    });

    els.scriptEmpty.hidden = visible > 0;
    treeCounts();
  }

  /* ----------------------------------------------------------
     Sidebar drag and drop

     Scripts can be dragged between the Scripts and Auto-Execute folders
     and reordered inside either. A line shows where the row will land,
     the target folder lights up, and the layout is kept across launches.
     The desktop build is told about folder moves through `move_script`
     so the file can follow on disk.
     ---------------------------------------------------------- */

  const TREE_KEY = "lithium.tree.v1";
  const treeScroll = $(".sidebar .tree-scroll");
  const sectionBody = (name) => $(`.tree-section[data-section="${name}"] .tree-children`);
  const sectionLabel = (name) =>
    $(`.tree-section[data-section="${name}"] > .tree-row.folder .tree-label`)?.textContent.trim() || "Scripts";
  const allSections = () => $$(".sidebar .tree-section[data-section]");
  let dragRow = null;

  function treeCounts() {
    allSections().forEach((section) => {
      const body = section.querySelector(".tree-children");
      const chip = section.querySelector(":scope > .tree-row.folder .chip");
      if (body && chip) chip.textContent = String($$(".tree-row.file:not([hidden])", body).length);
    });
  }

  function saveTree() {
    const layout = {};
    allSections().forEach((section) => {
      layout[section.dataset.section] = $$(".tree-row.file", section).map((row) => row.dataset.script);
    });
    const folders = $$(".tree-section.is-custom").map((section) => ({
      id: section.dataset.section,
      name: sectionLabel(section.dataset.section),
    }));

    try {
      localStorage.setItem(TREE_KEY, JSON.stringify({ v: 2, folders, layout, library: LIBRARY }));
    } catch {
      /* storage blocked: the change still holds for this session */
    }
  }

  function makeScriptRow(name) {
    const row = document.createElement("button");
    row.className = "tree-row file";
    row.type = "button";
    row.dataset.script = name;
    row.draggable = true;
    row.innerHTML = `
      <svg class="icon type-icon lua-icon"><use href="#i-lua" /></svg>
      <span class="tree-label">${escapeHtml(name)}</span>`;
    return row;
  }

  function addFolderSection(id, name) {
    const section = document.createElement("section");
    section.className = "tree-section is-custom";
    section.dataset.open = "true";
    section.dataset.section = id;
    section.innerHTML = `
      <button class="tree-row folder" type="button" data-folder>
        <svg class="chev icon"><use href="#i-chevron-down" /></svg>
        <svg class="icon type-icon"><use href="#i-folder" /></svg>
        <span class="tree-label">${escapeHtml(name)}</span>
        <span class="chip">0</span>
      </button>
      <div class="tree-children"></div>`;
    const sections = allSections();
    const last = sections[sections.length - 1];
    if (last) last.after(section);
    else treeScroll?.append(section);
    return section;
  }

  function restoreTree() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(TREE_KEY) || "null");
    } catch {
      return;
    }
    if (!saved) return;

    // v1 only stored the order of the two built-in folders.
    const layout = saved.layout || { scripts: saved.scripts, auto: saved.auto };

    if (saved.library && typeof saved.library === "object") {
      Object.keys(LIBRARY).forEach((key) => delete LIBRARY[key]);
      Object.entries(saved.library).forEach(([key, code]) => {
        if (typeof code === "string") LIBRARY[key] = code;
      });
    }

    (saved.folders || []).forEach((folder) => {
      if (folder && folder.id && !sectionBody(folder.id)) addFolderSection(String(folder.id), String(folder.name || "Folder"));
    });

    const placed = new Set();
    Object.entries(layout).forEach(([id, names]) => {
      const body = sectionBody(id);
      if (!body || !Array.isArray(names)) return;
      $$(".tree-row.file", body).forEach((row) => row.remove());
      names.forEach((name) => {
        if (LIBRARY[name] === undefined || placed.has(name)) return;
        placed.add(name);
        body.insertBefore(makeScriptRow(name), body.querySelector(".tree-empty"));
      });
    });

    // Rows the saved layout did not mention stay where the page put them;
    // rows for scripts that no longer exist go.
    $$(".tree-section .tree-row.file[data-script]").forEach((row) => {
      if (LIBRARY[row.dataset.script] === undefined) row.remove();
    });
    treeCounts();
  }

  let dropKey = "";

  function clearDropMarks() {
    dropKey = "";
    $$(".drop-before, .drop-after, .drop-into").forEach((el) => {
      el.classList.remove("drop-before", "drop-after", "drop-into");
    });
  }

  /* Every drop lands in a gap between rows. Each gap is drawn by exactly one
     row (the one below it, or the last row for the end of a folder), so the
     line never jumps between "bottom of A" and "top of B" for the same spot,
     and dropping next to the dragged row itself is a no-op. */
  function dropTarget(event) {
    if (!dragRow) return null;
    const section = event.target.closest?.(".tree-section[data-section]");
    if (!section) return null;

    const body = section.querySelector(".tree-children");
    const rows = $$(".tree-row.file:not([hidden])", body);
    const overHeader = event.target.closest(".tree-row.folder");
    if (overHeader || section.dataset.open === "false" || !rows.length) {
      return { section, before: null, end: true, into: true };
    }

    // Pick the gap nearest the pointer by row midpoints.
    let before = null;
    for (const row of rows) {
      const box = row.getBoundingClientRect();
      if (event.clientY < box.top + box.height / 2) {
        before = row;
        break;
      }
    }

    // Gaps directly above or below the dragged row would not move it.
    const index = before ? rows.indexOf(before) : rows.length;
    const own = rows.indexOf(dragRow);
    if (own !== -1 && (index === own || index === own + 1)) return { section, noop: true };

    return { section, before, end: !before, into: false };
  }

  function markDrop(target) {
    const key = target.noop
      ? "noop"
      : `${target.section.dataset.section}|${target.before?.dataset.script || ""}|${target.end}|${target.into}`;
    if (key === dropKey) return;
    clearDropMarks();
    dropKey = key;
    if (target.noop) return;
    if (target.into) {
      target.section.classList.add("drop-into");
      return;
    }
    if (target.before) target.before.classList.add("drop-before");
    else {
      const rows = $$(".tree-row.file:not([hidden])", target.section.querySelector(".tree-children"));
      rows[rows.length - 1]?.classList.add("drop-after");
    }
  }

  $$(".tree-section .tree-row.file[data-script]").forEach((row) => {
    row.draggable = true;
  });

  if (treeScroll) {
    treeScroll.addEventListener("dragstart", (event) => {
      const row = event.target.closest?.(".tree-row.file[data-script]");
      if (!row) return;
      dragRow = row;
      row.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", row.dataset.script);
    });

    treeScroll.addEventListener("dragend", () => {
      clearDropMarks();
      dragRow?.classList.remove("is-dragging");
      dragRow = null;
    });

    treeScroll.addEventListener("dragover", (event) => {
      const target = dropTarget(event);
      if (!target) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      markDrop(target);
    });

    treeScroll.addEventListener("dragleave", (event) => {
      if (!event.relatedTarget || !treeScroll.contains(event.relatedTarget)) clearDropMarks();
    });

    treeScroll.addEventListener("drop", (event) => {
      const target = dropTarget(event);
      clearDropMarks();
      if (!target || !dragRow) return;
      event.preventDefault();
      if (target.noop) return;

      const body = target.section.querySelector(".tree-children");
      const from = dragRow.closest(".tree-section")?.dataset.section;
      const to = target.section.dataset.section;
      const name = dragRow.dataset.script;

      if (target.before) body.insertBefore(dragRow, target.before);
      else body.insertBefore(dragRow, body.querySelector(".tree-empty"));

      // Dropping onto a closed folder opens it, so the row is not lost from view.
      if (target.section.dataset.open === "false") target.section.dataset.open = "true";

      treeCounts();
      saveTree();

      if (from !== to) {
        toast("ok", `Moved ${name} to ${sectionLabel(to)}.`);
        if (isDesktop) {
          invokeCommand("move_script", { name, from: sectionLabel(from), to: sectionLabel(to) }).catch((error) =>
            toast("err", String(error)),
          );
        }
      }
    });
  }

  /* ----------------------------------------------------------
     Context menus, rename and folders

     Right-click a script, a folder or an editor tab for its actions.
     Renames happen in place (F2 on a script works too). The desktop build
     is told about every change on disk through small commands:
     create_script, rename_script, delete_script, create_folder,
     rename_folder and delete_folder. They fail quietly until they exist.
     ---------------------------------------------------------- */

  const desk = (command, args) => {
    if (!isDesktop) return;
    invokeCommand(command, args).catch((error) => toast("err", String(error)));
  };

  const ctxMenu = document.createElement("div");
  ctxMenu.className = "ctx-menu";
  ctxMenu.setAttribute("role", "menu");
  ctxMenu.hidden = true;
  document.body.append(ctxMenu);
  let ctxItems = [];

  function closeMenu() {
    ctxMenu.hidden = true;
    ctxItems = [];
    $$(".is-ctx-target").forEach((el) => el.classList.remove("is-ctx-target"));
  }

  function openMenu(event, items, owner) {
    event.preventDefault();
    closeMenu();
    ctxItems = items;
    owner?.classList.add("is-ctx-target");
    ctxMenu.innerHTML = items
      .map((item, index) =>
        item === "-"
          ? `<div class="ctx-sep" role="separator"></div>`
          : `<button class="ctx-item${item.danger ? " is-danger" : ""}" type="button" role="menuitem" data-ctx="${index}"${item.disabled ? " disabled" : ""}>
              <svg class="icon"><use href="${item.icon || ""}" /></svg>
              <span>${escapeHtml(item.label)}</span>${item.hint ? `<kbd>${escapeHtml(item.hint)}</kbd>` : ""}
            </button>`,
      )
      .join("");
    ctxMenu.hidden = false;

    const box = ctxMenu.getBoundingClientRect();
    const x = Math.min(event.clientX, window.innerWidth - box.width - 6);
    const y = Math.min(event.clientY, window.innerHeight - box.height - 6);
    ctxMenu.style.left = `${Math.max(6, x)}px`;
    ctxMenu.style.top = `${Math.max(6, y)}px`;
  }

  ctxMenu.addEventListener("click", (event) => {
    event.stopPropagation();
    const button = event.target.closest("[data-ctx]");
    if (!button) return;
    const item = ctxItems[Number(button.dataset.ctx)];
    if (!item) return;
    // Destructive items ask once more in place instead of a dialog.
    if (item.confirm && !button.classList.contains("is-confirm")) {
      button.classList.add("is-confirm");
      button.querySelector("span").textContent = item.confirm;
      return;
    }
    closeMenu();
    item.run();
  });
  ctxMenu.addEventListener("contextmenu", (event) => event.preventDefault());

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!ctxMenu.hidden && !ctxMenu.contains(event.target)) closeMenu();
    },
    true,
  );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !ctxMenu.hidden) closeMenu();
  });
  window.addEventListener("blur", closeMenu);
  window.addEventListener("resize", closeMenu);
  treeScroll?.addEventListener("scroll", closeMenu, { passive: true });
  els.tabList?.addEventListener("scroll", closeMenu, { passive: true });

  async function copyText(text, done) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    toast("ok", done);
  }

  /* In-place text field over a label. Enter or leaving the field keeps the
     text, Escape cancels. `onDone` gets the text, or null when cancelled. */
  function editLabel(label, initial, onDone, selectBase = false) {
    const host = label.closest(".tree-row, .tab");
    const input = document.createElement("input");
    input.className = "inline-rename";
    input.value = initial;
    input.spellcheck = false;
    input.autocomplete = "off";
    label.hidden = true;
    label.after(input);
    if (host) {
      host.classList.add("is-renaming");
      host.dataset.wasDraggable = String(host.draggable);
      host.draggable = false;
    }
    input.focus();
    const dot = selectBase ? initial.lastIndexOf(".") : -1;
    input.setSelectionRange(0, dot > 0 ? dot : initial.length);

    let finished = false;
    const finish = (keep) => {
      if (finished) return;
      finished = true;
      const value = input.value.trim();
      input.remove();
      label.hidden = false;
      if (host) {
        host.classList.remove("is-renaming");
        host.draggable = host.dataset.wasDraggable === "true";
      }
      onDone(keep ? value : null);
    };

    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        finish(true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      }
    });
    input.addEventListener("keyup", (event) => event.preventDefault());
    input.addEventListener("blur", () => finish(true));
  }

  // Clicks inside a rename field must not open the script or switch tabs.
  [treeScroll, els.tabList].forEach((host) => {
    host?.addEventListener(
      "click",
      (event) => {
        if (event.target.closest(".inline-rename")) event.stopPropagation();
      },
      true,
    );
  });

  const BAD_CHARS = /[\\/:*?"<>|]/g;

  function scriptFileName(value) {
    const name = String(value || "").replace(BAD_CHARS, "").trim();
    if (!name) return "";
    return /\.(lua|luau|txt)$/i.test(name) ? name : `${name}.lua`;
  }

  const scriptRow = (name) => $$(".sidebar .tree-row.file[data-script]").find((row) => row.dataset.script === name);
  const folderOf = (row) => sectionLabel(row.closest(".tree-section")?.dataset.section);

  function scriptCode(name) {
    const tab = state.tabs.find((t) => t.script === name);
    return tab ? tabCode(tab) : LIBRARY[name] || "";
  }

  function renameScript(from, value) {
    const to = scriptFileName(value);
    if (!to || to === from) return false;
    if (LIBRARY[to] !== undefined) {
      toast("warn", `${to} already exists.`);
      return false;
    }

    LIBRARY[to] = LIBRARY[from] ?? "";
    delete LIBRARY[from];

    const row = scriptRow(from);
    const folder = row ? folderOf(row) : "Scripts";
    if (row) {
      row.dataset.script = to;
      row.querySelector(".tree-label").textContent = to;
    }
    state.tabs.forEach((tab) => {
      if (tab.script === from) {
        tab.script = to;
        tab.name = to;
      }
    });

    renderTabs();
    persistTabs(true);
    saveTree();
    desk("rename_script", { folder, from, to });
    toast("ok", `Renamed to ${to}.`);
    return true;
  }

  function startScriptRename(row) {
    const name = row.dataset.script;
    editLabel(row.querySelector(".tree-label"), name, (value) => {
      if (value !== null) renameScript(name, value);
    }, true);
  }

  function uniqueScriptName(name) {
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : ".lua";
    let candidate = `${base}${ext}`;
    for (let n = 1; LIBRARY[candidate] !== undefined; n += 1) {
      candidate = `${base}${n === 1 ? "_copy" : `_copy${n}`}${ext}`;
    }
    return candidate;
  }

  function duplicateScript(row) {
    const from = row.dataset.script;
    const to = uniqueScriptName(from);
    const contents = scriptCode(from);
    LIBRARY[to] = contents;
    const copy = makeScriptRow(to);
    row.after(copy);
    treeCounts();
    saveTree();
    desk("create_script", { name: to, folder: folderOf(row), contents });
    toast("ok", `Created ${to}.`);
  }

  function deleteScript(row) {
    const name = row.dataset.script;
    const folder = folderOf(row);
    row.remove();
    delete LIBRARY[name];
    // Open buffers keep their text; they just stop pointing at the file.
    state.tabs.forEach((tab) => {
      if (tab.script === name) tab.script = null;
    });
    renderTabs();
    persistTabs(true);
    treeCounts();
    saveTree();
    desk("delete_script", { folder, name });
    toast("ok", `Deleted ${name}.`);
  }

  function newScriptIn(section) {
    if (section.dataset.open === "false") section.dataset.open = "true";
    const body = section.querySelector(".tree-children");
    const row = makeScriptRow("");
    body.insertBefore(row, body.querySelector(".tree-empty"));
    row.scrollIntoView({ block: "nearest" });
    editLabel(row.querySelector(".tree-label"), "script.lua", (value) => {
      const name = scriptFileName(value);
      if (!name || LIBRARY[name] !== undefined) {
        if (name) toast("warn", `${name} already exists.`);
        row.remove();
        return;
      }
      const contents = `-- ${name}\n\n`;
      LIBRARY[name] = contents;
      row.dataset.script = name;
      row.querySelector(".tree-label").textContent = name;
      treeCounts();
      saveTree();
      desk("create_script", { name, folder: sectionLabel(section.dataset.section), contents });
      openScript(name);
    }, true);
  }

  const folderNames = (except) =>
    allSections()
      .filter((section) => section !== except)
      .map((section) => sectionLabel(section.dataset.section).toLowerCase());

  function newFolder() {
    const id = `f-${Date.now().toString(36)}`;
    const section = addFolderSection(id, "New Folder");
    const label = section.querySelector(".tree-row.folder .tree-label");
    section.scrollIntoView({ block: "nearest" });
    editLabel(label, "New Folder", (value) => {
      const name = String(value || "").replace(BAD_CHARS, "").trim();
      if (!name || folderNames(section).includes(name.toLowerCase())) {
        if (name) toast("warn", `A folder named ${name} already exists.`);
        section.remove();
        return;
      }
      label.textContent = name;
      saveTree();
      desk("create_folder", { name });
      toast("ok", `Created folder ${name}.`);
    });
  }

  function renameFolder(section) {
    const label = section.querySelector(".tree-row.folder .tree-label");
    const from = label.textContent.trim();
    editLabel(label, from, (value) => {
      const to = String(value || "").replace(BAD_CHARS, "").trim();
      if (!to || to === from) return;
      if (folderNames(section).includes(to.toLowerCase())) {
        toast("warn", `A folder named ${to} already exists.`);
        return;
      }
      label.textContent = to;
      saveTree();
      desk("rename_folder", { from, to });
      toast("ok", `Renamed folder to ${to}.`);
    });
  }

  function deleteFolder(section) {
    const name = sectionLabel(section.dataset.section);
    const target = sectionBody("scripts");
    const rows = $$(".tree-row.file", section);
    rows.forEach((row) => target.insertBefore(row, target.querySelector(".tree-empty")));
    section.remove();
    treeCounts();
    saveTree();
    desk("delete_folder", { name });
    toast("ok", rows.length ? `Deleted ${name}. Its scripts moved to Scripts.` : `Deleted ${name}.`);
  }

  $("[data-new-folder]")?.addEventListener("click", newFolder);

  treeScroll?.addEventListener("contextmenu", (event) => {
    if (event.target.closest(".inline-rename")) return;
    const row = event.target.closest(".tree-row.file[data-script]");
    if (row && row.dataset.script) {
      const name = row.dataset.script;
      openMenu(event, [
        { label: "Open", icon: "#i-lua", run: () => openScript(name) },
        { label: "Execute", icon: "#i-play", run: () => { openScript(name); void execute(); } },
        "-",
        { label: "Rename", icon: "#i-pencil", hint: "F2", run: () => startScriptRename(row) },
        { label: "Duplicate", icon: "#i-layers", run: () => duplicateScript(row) },
        { label: "Copy code", icon: "#i-copy", run: () => copyText(scriptCode(name), `Copied ${name}.`) },
        { label: "Copy name", icon: "#i-file", run: () => copyText(name, "Name copied.") },
        "-",
        { label: "Delete", icon: "#i-trash", danger: true, confirm: pref("behavior", "confirmDelete") ? "Click again to delete" : "", run: () => deleteScript(row) },
      ], row);
      return;
    }

    const header = event.target.closest(".tree-row.folder");
    const section = header?.closest(".tree-section[data-section]");
    if (section) {
      const custom = section.classList.contains("is-custom");
      const open = section.dataset.open !== "false";
      openMenu(event, [
        { label: "New script", icon: "#i-plus", run: () => newScriptIn(section) },
        { label: "New folder", icon: "#i-folder-plus", run: newFolder },
        { label: open ? "Collapse" : "Expand", icon: "#i-chevron-down", run: () => { section.dataset.open = open ? "false" : "true"; } },
        ...(custom
          ? [
              "-",
              { label: "Rename", icon: "#i-pencil", run: () => renameFolder(section) },
              { label: "Delete folder", icon: "#i-trash", danger: true, confirm: pref("behavior", "confirmDelete") ? "Click again to delete" : "", run: () => deleteFolder(section) },
            ]
          : []),
      ], header);
      return;
    }

    if (event.target.closest(".tree-scroll")) {
      openMenu(event, [{ label: "New folder", icon: "#i-folder-plus", run: newFolder }]);
    }
  });

  treeScroll?.addEventListener("keydown", (event) => {
    if (event.key !== "F2") return;
    const row = event.target.closest?.(".tree-row.file[data-script]");
    if (row) {
      event.preventDefault();
      startScriptRename(row);
    }
  });

  /* ---- desktop: the tree mirrors %LOCALAPPDATA%\Lithium on disk ---- */

  async function loadScriptsFromDisk() {
    if (!isDesktop) return;
    let folders;
    try {
      folders = await invokeCommand("list_scripts");
    } catch (error) {
      log("warn", `script folders unavailable · ${error}`);
      return;
    }
    if (!Array.isArray(folders)) return;

    let savedLayout = {};
    try {
      savedLayout = JSON.parse(localStorage.getItem(TREE_KEY) || "null")?.layout || {};
    } catch {
      /* no saved order */
    }

    Object.keys(LIBRARY).forEach((key) => delete LIBRARY[key]);
    $$(".sidebar .tree-section .tree-row.file").forEach((row) => row.remove());
    const keep = new Set(["scripts", "auto"]);

    folders.forEach((folder) => {
      let id = folder.builtin === "auto" ? "auto" : folder.builtin === "scripts" ? "scripts" : null;
      if (!id) {
        const existing = $$(".tree-section.is-custom").find(
          (section) => sectionLabel(section.dataset.section).toLowerCase() === String(folder.name).toLowerCase(),
        );
        id = existing ? existing.dataset.section : `f-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        if (!existing) addFolderSection(id, folder.name);
      }
      keep.add(id);

      const order = Array.isArray(savedLayout[id]) ? savedLayout[id] : [];
      const scripts = (folder.scripts || [])
        .filter((script) => LIBRARY[script.name] === undefined)
        .sort((a, b) => {
          const ia = order.indexOf(a.name);
          const ib = order.indexOf(b.name);
          if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
          return a.name.localeCompare(b.name);
        });

      const body = sectionBody(id);
      scripts.forEach((script) => {
        LIBRARY[script.name] = script.contents;
        body?.insertBefore(makeScriptRow(script.name), body.querySelector(".tree-empty"));
      });
    });

    $$(".tree-section.is-custom").forEach((section) => {
      if (!keep.has(section.dataset.section)) section.remove();
    });

    filterScripts(els.search.value || "");
    saveTree();
    syncSidebarSelection();
  }

  void loadScriptsFromDisk();

  /* ---- explorer header ---- */

  $('.explorer-head [aria-label="Collapse all"]')?.addEventListener("click", (event) => {
    const sections = allSections();
    const anyOpen = sections.some((section) => section.dataset.open !== "false");
    sections.forEach((section) => {
      section.dataset.open = anyOpen ? "false" : "true";
    });
    const button = event.currentTarget;
    button.title = anyOpen ? "Expand all" : "Collapse all";
    button.setAttribute("aria-label", "Collapse all");
  });

  $('.explorer-head [aria-label="Explorer settings"]')?.addEventListener("click", () => {
    setSettingsPage("appearance");
    window.requestAnimationFrame(() => {
      $('#settingsAppearance [data-ap-row="sidebarSide"]')?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  });

  /* ---- page sidebars collapse to an icon rail ---- */

  const RAIL_KEY = "lithium.rails.v1";
  let rails = {};
  try {
    rails = JSON.parse(localStorage.getItem(RAIL_KEY) || "{}") || {};
  } catch {
    rails = {};
  }

  function setRail(side, collapsed) {
    side.classList.toggle("is-rail", collapsed);
    const button = side.querySelector(".page-head .icon-btn");
    if (button) {
      button.title = collapsed ? "Expand sidebar" : "Collapse sidebar";
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-expanded", String(!collapsed));
    }
  }

  $$(".page-side").forEach((side) => {
    const key = side.dataset.shell;
    setRail(side, Boolean(rails[key]));
    side.querySelector(".page-head .icon-btn")?.addEventListener("click", () => {
      rails[key] = !side.classList.contains("is-rail");
      setRail(side, rails[key]);
      try {
        localStorage.setItem(RAIL_KEY, JSON.stringify(rails));
      } catch {
        /* storage blocked */
      }
      window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    });
  });

  /* ---- settings search ---- */

  const settingsSearch = $("#settingsSearch");
  settingsSearch?.addEventListener("input", () => {
    const needle = settingsSearch.value.trim().toLowerCase();

    $$("[data-setting]").forEach((item) => {
      const pageName = item.dataset.setting;
      let match = !needle || item.textContent.toLowerCase().includes(needle);
      // Form pages also match on any of their option names.
      const formPage = $(`#settings${pageName.charAt(0).toUpperCase()}${pageName.slice(1)}`);
      if (!match && formPage) {
        match = $$(".ap-row", formPage).some((row) => row.textContent.toLowerCase().includes(needle));
      }
      item.hidden = !match;
    });

    {
      $$("#settingsAppearance .ap-section, .sf .ap-section").forEach((section) => {
        let visible = 0;
        const title = section.querySelector(".section-label")?.textContent.toLowerCase() || "";
        $$(".ap-row", section).forEach((row) => {
          const show = !needle || title.includes(needle) || row.textContent.toLowerCase().includes(needle);
          row.hidden = !show;
          if (show) visible += 1;
        });
        section.hidden = visible === 0;
      });
    }

    if (needle && !$("[data-setting].is-active:not([hidden])")) {
      const first = $("[data-setting]:not([hidden])");
      if (first) setSettingsPage(first.dataset.setting);
    }
    window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  });

  /* ---- editor tabs ---- */

  function closeTabs(ids) {
    void requestCloseTabs(ids);
  }

  function renameTab(tab) {
    const label = $(`.tab[data-tab="${CSS.escape(tab.id)}"] .tab-label`, els.tabList);
    if (!label) return;
    editLabel(label, tab.name, (value) => {
      if (value === null || !value.trim() || value === tab.name) return;
      if (tab.script && LIBRARY[tab.script] !== undefined) {
        renameScript(tab.script, value);
        return;
      }
      tab.name = value.replace(BAD_CHARS, "").trim() || tab.name;
      renderTabs();
      persistTabs(true);
    }, Boolean(tab.script));
  }

  els.tabList?.addEventListener("contextmenu", (event) => {
    if (event.target.closest(".inline-rename")) return;
    const node = event.target.closest(".tab[data-tab]");
    const tab = node && state.tabs.find((t) => t.id === node.dataset.tab);
    if (!tab || tab.kind === "welcome") {
      event.preventDefault();
      return;
    }

    const scripts = state.tabs.filter((t) => t.kind !== "welcome");
    const index = scripts.indexOf(tab);
    const others = scripts.filter((t) => t !== tab).map((t) => t.id);
    const right = scripts.slice(index + 1).map((t) => t.id);

    openMenu(event, [
      { label: "Save", icon: "#i-save", run: () => { setActiveTab(tab.id); void saveBuffer(); } },
      { label: "Rename", icon: "#i-pencil", run: () => renameTab(tab) },
      { label: "Copy code", icon: "#i-copy", run: () => copyText(tabCode(tab), `Copied ${tab.name}.`) },
      { label: "Split right", icon: "#i-split", run: () => { setActiveTab(tab.id); setSplit(true); } },
      "-",
      { label: "Close", icon: "#i-x", run: () => void requestCloseTabs([tab.id]) },
      { label: "Close others", icon: "", disabled: !others.length, run: () => closeTabs(others) },
      { label: "Close to the right", icon: "", disabled: !right.length, run: () => closeTabs(right) },
      { label: "Close all", icon: "", run: () => closeTabs(scripts.map((t) => t.id)) },
    ], node);
  });

  /* ----------------------------------------------------------
     Appearance

     Everything on the Appearance page is applied live and kept in
     localStorage. Colours, corner radius and density are applied by
     rewriting styles.css in memory (the original sheet is switched off
     while a rewritten copy is active), so every hard-coded shade in the
     stylesheet follows the theme, not only the CSS variables. The editor
     gets the same colours through its Monaco theme.
     ---------------------------------------------------------- */

  const AP_KEY = "lithium.appearance.v1";
  const AP_DEFAULTS = {
    base: "midnight",
    accent: "#ff3b5c",
    radius: "soft",
    density: "default",
    scale: 100,
    uiFont: "inter",
    motion: true,
    sidebarWidth: 240,
    brandName: true,
    fileIcons: true,
    folderCounts: true,
    rowMarker: true,
    tabIcons: true,
    tabMarker: "top",
    tabClose: "hover",
    codeFont: "jetbrains",
    codeSize: 12.5,
    lineSpacing: "normal",
    ligatures: false,
    cursorStyle: "line",
    cursorBlink: "smooth",
    smoothCaret: true,
    minimap: true,
    lineNumbers: true,
    wordWrap: false,
    indentGuides: true,
    logSize: 11.5,
    timestamps: true,
    contrast: "max",
    contrastV: 2,
    navStyle: "both",
    navAlign: "center",
    sidebarSide: "left",
    codeWeight: "normal",
    lineHighlight: true,
    bracketColors: false,
    whitespace: "none",
    scrollbar: "normal",
    toastPos: "br",
    syntax: "lithium",
    syntaxV: 3,
    bgImage: "",
    bgOpacity: 20,
    bgBlur: false,
    // Theme
    theme: "lithium",
    tint: "",
    customBg: "",
    customText: "",
    light: false,
    interfaceGrid: false,
    gridOpacity: 35,
    customFont: "",
    colorfulIcons: false,
    macButtons: false,
    titleVersion: false,
    showIcon: true,
    titleLogo: "lithium",
    showProfile: false,
    navArrows: false,
    winRadius: 11,
    borderWidth: 1,
    borderColor: "",
    rainbowBorder: false,
    // Background
    bgMode: "none",
    bgList: "[]",
    bgActive: "",
    panelOpacity: 85,
    splitOpacity: false,
    opTitle: 85,
    opSidebar: 85,
    opEditor: 85,
    opTerminal: 85,
    opStatus: 85,
    bgStrength: 100,
    bgBlurPx: 0,
    bgSaturation: 100,
    bgBehind: "app",
    bgZoom: 100,
    bgX: 50,
    bgY: 50,
    pauseTyping: false,
    pauseUnfocused: false,
    watermark: false,
    windowOpacity: 100,
    solidFocused: false,
    panelDepth: 0,
    shadowsOff: true,
    // Music
    musicSource: "file",
    musicKind: "",
    musicName: "",
    musicUrl: "",
    musicVolume: 50,
    musicFocusOnly: false,
    visualizer: true,
    musicPlaying: false,
    // Animations
    animSpeed: 1,
    animStyle: "smooth",
    buttonSound: "none",
    snow: false,
    snowAmount: 50,
    // Editor, navigation, saved themes
    syntaxCustom: "",
    startupTab: "editor",
    toolbarPos: "top",
    savedTheme: "",
  };

  // Token colours for the editor's syntax presets (Lua tokens Monaco emits).
  const SYNTAX = {
    lithium: { bg: "0b0b0d", comment: "7b7b88", string: "92d6a4", number: "e8b677", keyword: "ff7a93", type: "c9a4ff", delimiter: "9a9aab", identifier: "d6d6df" },
    vscode: { bg: "1f1f1f", comment: "6a9955", string: "ce9178", number: "b5cea8", keyword: "569cd6", type: "4ec9b0", delimiter: "d4d4d4", identifier: "9cdcfe" },
    github: { bg: "0d1117", comment: "8b949e", string: "a5d6ff", number: "79c0ff", keyword: "ff7b72", type: "ffa657", delimiter: "c9d1d9", identifier: "e6edf3" },
    onedark: { bg: "282c34", comment: "7f848e", string: "98c379", number: "d19a66", keyword: "c678dd", type: "e5c07b", delimiter: "abb2bf", identifier: "e06c75" },
    vivid: { bg: "282a36", comment: "6272a4", string: "f1fa8c", number: "bd93f9", keyword: "ff79c6", type: "8be9fd", delimiter: "f8f8f2", identifier: "f8f8f2" },
    atom: { bg: "21252b", comment: "5c6370", string: "98c379", number: "d19a66", keyword: "c678dd", type: "61afef", delimiter: "abb2bf", identifier: "abb2bf" },
    material: { bg: "263238", comment: "546e7a", string: "c3e88d", number: "f78c6c", keyword: "c792ea", type: "ffcb6b", delimiter: "89ddff", identifier: "eeffff" },
    ayu: { bg: "0b0e14", comment: "626a73", string: "aad94c", number: "d2a6ff", keyword: "ff8f40", type: "59c2ff", delimiter: "bfbdb6", identifier: "bfbdb6" },
    ocean: { bg: "0f1a24", comment: "546e7a", string: "c3e88d", number: "f78c6c", keyword: "82aaff", type: "c792ea", delimiter: "89ddff", identifier: "d6deeb" },
    warm: { bg: "272822", comment: "75715e", string: "e6db74", number: "ae81ff", keyword: "f92672", type: "66d9ef", delimiter: "f8f8f2", identifier: "f8f8f2" },
    frost: { bg: "2e3440", comment: "616e88", string: "a3be8c", number: "b48ead", keyword: "81a1c1", type: "8fbcbb", delimiter: "eceff4", identifier: "d8dee9" },
    mono: { bg: "111114", comment: "55555f", string: "b4b4be", number: "d2d2da", keyword: "ffffff", type: "e2e2e8", delimiter: "84848f", identifier: "c8c8d0" },
  };

  const SYNTAX_LIST = [
    ["lithium", "Lithium"],
    ["vscode", "VS Code Dark Modern"],
    ["github", "GitHub Dark Default"],
    ["onedark", "One Dark Pro"],
    ["vivid", "Dracula Official"],
    ["atom", "Atom One Dark"],
    ["material", "Material Theme"],
    ["ayu", "Ayu Dark"],
    ["ocean", "Night Owl"],
    ["warm", "Monokai"],
    ["frost", "Nord"],
    ["mono", "Mono"],
  ];
  const SYNTAX_TOKENS = ["keyword", "string", "number", "type", "comment", "identifier", "delimiter"];

  // Whole-app colour themes: a base tone, an accent and an optional tint
  // for the dark surfaces. Light themes flip the neutrals.
  // The four parts of a custom theme, in the order the swatches show them.
  const CUSTOM_PARTS = [["bg", "Background"], ["surface", "Surface"], ["accent", "Accent"], ["text", "Text"]];
  function customThemeParts() {
    return {
      bg: ap.customBg || (ap.light ? "#f3f3f6" : "#0b0b0d"),
      surface: ap.tint || "#1d1d24",
      accent: ap.accent,
      text: ap.customText || (ap.light ? "#121214" : "#ffffff"),
    };
  }
  const customOn = () => ap.theme === "custom";
  /** Accent as text: kept unless it nearly disappears on the background. */
  function accentTextColor() {
    const lum = (hex) => {
      const c = hexToRgb(hex);
      const lin = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    };
    const bg = customOn() && ap.customBg ? ap.customBg : ap.light ? "#f3f3f6" : "#0b0b0d";
    const a = lum(ap.accent);
    const b = lum(bg);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio >= 2.2) return ap.accent;
    return customOn() && ap.customText ? ap.customText : ap.light ? "#121214" : "#ffffff";
  }

  /** Custom theme with dark text: the editor switches to its light colours. */
  function darkTextTheme() {
    if (!customOn() || !ap.customText) return false;
    const c = hexToRgb(ap.customText);
    return (c.r + c.g + c.b) / 3 < 110;
  }

  const AP_THEMES = [
    { id: "lithium", name: "Lithium", sw: ["#0b0b0d", "#17171c", "#ff3b5c", "#ececf0"], base: "midnight", accent: "#ff3b5c", tint: "" },
    { id: "dark", name: "Dark", sw: ["#0a0a0a", "#151515", "#2b2b2b", "#ededed"], base: "black", accent: "#d4d4dc", tint: "" },
    { id: "blue", name: "Blue", sw: ["#0c1626", "#1d3557", "#7fb6f0", "#dcebfb"], base: "midnight", accent: "#4c9dff", tint: "#2a5ea8" },
    { id: "purple", name: "Purple", sw: ["#16122a", "#2e2650", "#b9a4ff", "#ece6ff"], base: "midnight", accent: "#9b7bff", tint: "#5a40b0" },
    { id: "red", name: "Red", sw: ["#1c1012", "#3d1a1f", "#f07a7a", "#fbe3e3"], base: "midnight", accent: "#ff5a5a", tint: "#8a2a30" },
    { id: "orange", name: "Orange", sw: ["#1e140c", "#4a3020", "#e8ae7e", "#fbefe2"], base: "midnight", accent: "#ff8a3d", tint: "#8a5020" },
    { id: "pink", name: "Pink", sw: ["#1f121a", "#4a2a3e", "#e0a6c8", "#f9e6f0"], base: "midnight", accent: "#ff6fb0", tint: "#8a3a68" },
    { id: "sakura", name: "Sakura", sw: ["#fdf0f5", "#fff8fb", "#e07ba0", "#2a1820"], base: "midnight", accent: "#e0628f", tint: "#e8a0bc", light: true },
    { id: "green", name: "Green", sw: ["#0c1810", "#1c3a26", "#6fdc98", "#e2f8ea"], base: "midnight", accent: "#3ed598", tint: "#1e6a40" },
    { id: "teal", name: "Teal", sw: ["#0b1a1a", "#173d3c", "#5ad6cc", "#dff7f5"], base: "midnight", accent: "#2ec7c9", tint: "#1a6a68" },
    { id: "cyan", name: "Cyan", sw: ["#0b161c", "#163a48", "#5cc8ea", "#dff3fb"], base: "midnight", accent: "#38bdf8", tint: "#1a5a78" },
    { id: "yellow", name: "Yellow", sw: ["#1a160b", "#3e3418", "#f0cc5c", "#fbf4dc"], base: "midnight", accent: "#f2c14e", tint: "#6a5420" },
    { id: "indigo", name: "Indigo", sw: ["#10112a", "#262a5e", "#9ea6ff", "#e6e8ff"], base: "midnight", accent: "#6f78ff", tint: "#3a40a0" },
    { id: "light", name: "Light", sw: ["#f3f3f6", "#ffffff", "#dcdce4", "#121214"], base: "midnight", accent: "#ff3b5c", tint: "", light: true },
  ];

  const AP_ACCENTS = [
    ["Lithium", "#ff3b5c"],
    ["Ember", "#ff6a3d"],
    ["Amber", "#f2b23c"],
    ["Mint", "#3ed598"],
    ["Teal", "#2ec7c9"],
    ["Sky", "#4c9dff"],
    ["Violet", "#9b7bff"],
    ["Rose", "#ff5fa8"],
    ["Mono", "#e6e6ec"],
  ];

  // App fonts: [id, name, CSS family, Google Fonts family or ""].
  const APP_FONTS = [
    ["inter", "Inter", '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', ""],
    ["system", "System", 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', ""],
    ["manrope", "Manrope", '"Manrope", "Inter", sans-serif', "Manrope"],
    ["dmsans", "DM Sans", '"DM Sans", "Inter", sans-serif', "DM+Sans"],
    ["space", "Space Grotesk", '"Space Grotesk", "Inter", sans-serif', "Space+Grotesk"],
    ["plex", "IBM Plex Sans", '"IBM Plex Sans", "Inter", sans-serif', "IBM+Plex+Sans"],
    ["nunito", "Nunito", '"Nunito", "Inter", sans-serif', "Nunito"],
    ["poppins", "Poppins", '"Poppins", "Inter", sans-serif', "Poppins"],
    ["mono", "JetBrains Mono", '"JetBrains Mono", ui-monospace, Consolas, monospace', ""],
    // Gotham is a paid font: used when it is installed on the PC, otherwise
    // Montserrat (the closest free match) stands in.
    ["gotham", "Gotham", '"Gotham", "Gotham SSm", "GothamSSm", "Gotham Book", "Montserrat", "Inter", sans-serif', "Montserrat"],
    ["montserrat", "Montserrat", '"Montserrat", "Inter", sans-serif', "Montserrat"],
    ["geist", "Geist", '"Geist", "Inter", sans-serif', "Geist"],
    ["outfit", "Outfit", '"Outfit", "Inter", sans-serif', "Outfit"],
    ["jakarta", "Plus Jakarta", '"Plus Jakarta Sans", "Inter", sans-serif', "Plus+Jakarta+Sans"],
    ["sora", "Sora", '"Sora", "Inter", sans-serif', "Sora"],
    ["figtree", "Figtree", '"Figtree", "Inter", sans-serif', "Figtree"],
    ["lexend", "Lexend", '"Lexend", "Inter", sans-serif', "Lexend"],
    ["rubik", "Rubik", '"Rubik", "Inter", sans-serif', "Rubik"],
    ["urbanist", "Urbanist", '"Urbanist", "Inter", sans-serif', "Urbanist"],
    ["worksans", "Work Sans", '"Work Sans", "Inter", sans-serif', "Work+Sans"],
    ["roboto", "Roboto", '"Roboto", "Inter", sans-serif', "Roboto"],
    ["opensans", "Open Sans", '"Open Sans", "Inter", sans-serif', "Open+Sans"],
    ["lato", "Lato", '"Lato", "Inter", sans-serif', "Lato"],
    ["raleway", "Raleway", '"Raleway", "Inter", sans-serif', "Raleway"],
    ["ubuntu", "Ubuntu", '"Ubuntu", "Inter", sans-serif', "Ubuntu"],
    ["quicksand", "Quicksand", '"Quicksand", "Inter", sans-serif', "Quicksand"],
    ["sourcesans", "Source Sans", '"Source Sans 3", "Inter", sans-serif', "Source+Sans+3"],
    ["exo", "Exo 2", '"Exo 2", "Inter", sans-serif', "Exo+2"],
    ["oxanium", "Oxanium", '"Oxanium", "Inter", sans-serif', "Oxanium"],
    ["rajdhani", "Rajdhani", '"Rajdhani", "Inter", sans-serif', "Rajdhani"],
    ["fira", "Fira Sans", '"Fira Sans", "Inter", sans-serif', "Fira+Sans"],
  ];

  function loadGoogleFont(family) {
    if (!family) return;
    const id = `gf-${family.replace(/[^a-z0-9]/gi, "")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;600;700&display=swap`;
    document.head.append(link);
  }

  function uiFontFamily() {
    if (ap.uiFont === "custom" && ap.customFont) {
      loadGoogleFont(ap.customFont.trim().replace(/\s+/g, "+"));
      return `"${ap.customFont.replace(/["\\]/g, "")}", "Inter", ui-sans-serif, sans-serif`;
    }
    const font = APP_FONTS.find(([id]) => id === ap.uiFont) || APP_FONTS[0];
    loadGoogleFont(font[3]);
    return font[2];
  }

  function loadGridFonts() {
    APP_FONTS.forEach((font) => loadGoogleFont(font[3]));
  }

  const CODE_FONTS = {
    jetbrains: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    cascadia: '"Cascadia Code", "Cascadia Mono", Consolas, monospace',
    consolas: 'Consolas, "Courier New", monospace',
    fira: '"Fira Code", "JetBrains Mono", monospace',
  };

  const AP_SECTIONS = [
    {
      title: "Theme",
      rows: [
        { key: "theme", icon: "#i-palette", label: "Theme", hint: "Overall colour scheme applied to the entire application.", type: "themeGrid", full: true },
        { key: "interfaceGrid", icon: "#i-grid", label: "Interface grid", hint: "Show a subtle grid overlay across the entire app.", type: "toggle" },
        { key: "gridOpacity", icon: "#i-sliders", label: "Grid opacity", hint: "How visible the grid lines are.", type: "range", min: 5, max: 100, step: 5, unit: "%", when: "interfaceGrid" },
        { key: "uiFont", icon: "#i-type", label: "App font", hint: "Font used throughout the entire application.", type: "fontGrid", full: true },
        { key: "colorfulIcons", icon: "#i-sparkle", label: "Colourful icons", hint: "Give icons vibrant colours.", type: "toggle" },
        { key: "macButtons", icon: "#i-monitor", label: "macOS button layout", hint: "Use macOS-style window controls on the left.", type: "toggle" },
        { key: "titleVersion", icon: "#i-hash", label: "App version in title bar", hint: "Show the Lithium version next to the app name.", type: "toggle" },
        { key: "showIcon", icon: "#i-bolt", label: "Show Lithium icon", hint: "Show the title bar logo icon.", type: "toggle" },
        { key: "titleLogo", icon: "#i-bolt", label: "Title bar logo", hint: "Which logo is shown in the title bar.", type: "select",
          options: [["lithium", "Lithium"], ["bolt", "Outline bolt"]] },
        { key: "brandName", icon: "#i-type", label: "Show 'Lithium' text", hint: "Show the app name next to the title bar logo.", type: "toggle" },
        { key: "navArrows", icon: "#i-arrow-right", label: "Show navigation arrows", hint: "Show back and forward buttons in the title bar.", type: "toggle" },
        { key: "winRadius", icon: "#i-panel", label: "Window corner radius", hint: "Roundness of the window corners.", type: "range", min: 0, max: 20, step: 1, unit: "px" },
        { key: "borderWidth", icon: "#i-lines", label: "Window border thickness", hint: "Thickness of the window outline.", type: "range", min: 0, max: 4, step: 1, unit: "px" },
        { key: "borderColor", icon: "#i-palette", label: "Window border colour", hint: "Colour of the window outline. Empty uses the theme default.", type: "color" },
        { key: "rainbowBorder", icon: "#i-sparkle", label: "Rainbow border", hint: "Animate the window outline through the colour spectrum.", type: "toggle" },
      ],
    },
    {
      title: "Background",
      rows: [
        { key: "bgMode", icon: "#i-eye", label: "Background", hint: "A picture or Lithium's animated backdrop behind the app.", type: "bgTabs", full: true },
        { key: "panelOpacity", icon: "#i-sliders", label: "Panel opacity", hint: "How solid the panels are over the background. With separate opacity on, this sets the cards and inner panels.", type: "range", min: 30, max: 100, step: 5, unit: "%" },
        { key: "splitOpacity", icon: "#i-layers", label: "Separate panel opacity", hint: "Set how see-through each area is on its own. Needs a background.", type: "toggle" },
        { key: "opTitle", icon: "#i-monitor", label: "Title bar", type: "range", min: 0, max: 100, step: 5, unit: "%", when: "splitOpacity" },
        { key: "opSidebar", icon: "#i-panel", label: "Sidebars", hint: "Explorer and the Settings, Home and Launcher sidebars.", type: "range", min: 0, max: 100, step: 5, unit: "%", when: "splitOpacity" },
        { key: "opEditor", icon: "#i-code", label: "Editor & pages", hint: "Tabs, toolbar, the code editor and every page.", type: "range", min: 0, max: 100, step: 5, unit: "%", when: "splitOpacity" },
        { key: "opTerminal", icon: "#i-terminal", label: "Terminal", type: "range", min: 0, max: 100, step: 5, unit: "%", when: "splitOpacity" },
        { key: "opStatus", icon: "#i-lines", label: "Status bar", type: "range", min: 0, max: 100, step: 5, unit: "%", when: "splitOpacity" },
        { key: "bgStrength", icon: "#i-eye", label: "Background strength", hint: "How visible the background is.", type: "range", min: 0, max: 100, step: 5, unit: "%" },
        { key: "bgBlurPx", icon: "#i-eye-off", label: "Background blur", hint: "Blur the background.", type: "range", min: 0, max: 30, step: 1, unit: "px" },
        { key: "bgSaturation", icon: "#i-palette", label: "Background saturation", hint: "Colour intensity of the background.", type: "range", min: 0, max: 200, step: 10, unit: "%" },
        { key: "bgBehind", icon: "#i-layers", label: "Shows behind", hint: "Behind every panel, or only behind the code editor.", type: "seg",
          options: [["app", "Whole app"], ["editor", "Editor only"]] },
        { key: "bgZoom", icon: "#i-expand", label: "Background zoom", hint: "Zoom into the picture.", type: "range", min: 100, max: 250, step: 5, unit: "%" },
        { key: "bgX", icon: "#i-expand", label: "Horizontal position", hint: "Which part of the picture shows, left to right.", type: "range", min: 0, max: 100, step: 5, unit: "%" },
        { key: "bgY", icon: "#i-expand", label: "Vertical position", hint: "Which part of the picture shows, top to bottom.", type: "range", min: 0, max: 100, step: 5, unit: "%" },
        { key: "pauseTyping", icon: "#i-keyboard", label: "Pause while typing", hint: "Pause the animated background while you edit scripts.", type: "toggle" },
        { key: "pauseUnfocused", icon: "#i-eye-off", label: "Pause when unfocused", hint: "Pause the animated background when the window is not focused.", type: "toggle" },
        { key: "watermark", icon: "#i-bolt", label: "Logo watermark", hint: "A faint tiled Lithium logo behind the app.", type: "toggle" },
        { key: "windowOpacity", icon: "#i-monitor", label: "Window opacity", hint: "Make the whole window see-through.", type: "range", min: 30, max: 100, step: 5, unit: "%" },
        { key: "solidFocused", icon: "#i-monitor", label: "Solid when focused", hint: "Stay fully solid while the window is focused.", type: "toggle" },
        { key: "panelDepth", icon: "#i-layers", label: "Panel depth", hint: "Shadows under panels and the window. Off (0%) by default.", type: "range", min: 0, max: 200, step: 10, unit: "%" },
      ],
    },
    {
      title: "Music",
      rows: [
        { key: "music", icon: "#i-volume", label: "Music", hint: "Play a track while you work. Files stay on this PC.", type: "music", full: true },
        { key: "musicVolume", icon: "#i-volume", label: "Volume", hint: "Adjust the music volume.", type: "range", min: 0, max: 100, step: 5, unit: "%" },
        { key: "musicFocusOnly", icon: "#i-volume", label: "Only when focused", hint: "Pause the music when the window loses focus.", type: "toggle" },
        { key: "visualizer", icon: "#i-chart", label: "Title bar visualizer", hint: "Show bars for the playing track in the title bar.", type: "toggle" },
      ],
    },
    {
      title: "Animations",
      rows: [
        { key: "motion", icon: "#i-sparkle", label: "Enable animations", hint: "Turn UI motion on or off across the app.", type: "toggle" },
        { key: "animSpeed", icon: "#i-gauge", label: "Animation speed", hint: "Shared timing for transitions and animated UI.", type: "range", min: 0.5, max: 2, step: 0.1, unit: "×" },
        { key: "animStyle", icon: "#i-sparkle", label: "Animation style", hint: "Smooth eases, snappy springs, minimal fades.", type: "seg",
          options: [["smooth", "Smooth"], ["snappy", "Snappy"], ["minimal", "Minimal"]] },
        { key: "buttonSound", icon: "#i-volume", label: "Button sound", hint: "Play a short sound when you press a button.", type: "select",
          options: [["none", "None"], ["click", "Click"], ["soft", "Soft"], ["pop", "Pop"], ["tick", "Tick"]] },
        { key: "snow", icon: "#i-sparkle", label: "Snow", hint: "Gentle snowfall over the whole app. Clicks go straight through it.", type: "toggle" },
        { key: "snowAmount", icon: "#i-sliders", label: "Snow amount", hint: "How many snowflakes fall.", type: "range", min: 10, max: 100, step: 5, unit: "%", when: "snow" },
      ],
    },
    {
      title: "Syntax highlight theme",
      rows: [
        { key: "syntax", icon: "#i-code", label: "Syntax theme", hint: "Colour scheme for code tokens in the editor.", type: "syntaxGrid", full: true },
      ],
    },
    {
      title: "Navigation",
      rows: [
        { key: "navStyle", icon: "#i-layers", label: "Navigation style", hint: "Dev mode always uses icons only.", type: "seg",
          options: [["both", "Icon + text"], ["icons", "Icons"], ["text", "Text"]] },
        { key: "navAlign", icon: "#i-layers", label: "Navigation position", type: "seg",
          options: [["left", "Left"], ["center", "Center"]] },
        { key: "startupTab", icon: "#i-play", label: "Startup tab", hint: "Which tab opens when Lithium starts.", type: "select",
          options: [["editor", "Editor"], ["home", "Home"], ["scripts", "Script Hub"], ["roblox", "Launcher"], ["settings", "Settings"]] },
        { key: "toolbarPos", icon: "#i-panel", label: "Toolbar position", hint: "Where the action bar (Execute, Inject …) sits around the editor.", type: "select",
          options: [["top", "Top"], ["bottom", "Bottom"]] },
      ],
    },
    {
      title: "Explorer",
      rows: [
        { key: "sidebarSide", icon: "#i-panel", label: "Explorer side", hint: "Which side the file explorer opens from.", type: "sidePick", full: true },
        { key: "sidebarWidth", icon: "#i-expand", label: "Width", hint: "You can also drag the explorer's edge. Double-click the edge to reset.", type: "range", min: 200, max: 420, step: 10, unit: "px" },
        { key: "fileIcons", icon: "#i-file", label: "File icons", type: "toggle" },
        { key: "folderCounts", icon: "#i-folder", label: "Folder counts", hint: "Number of scripts beside each folder.", type: "toggle" },
        { key: "rowMarker", icon: "#i-panel", label: "Selection bar", hint: "Accent bar on the open script.", type: "toggle" },
      ],
    },
    {
      title: "Customization",
      groups: [
        { id: "colors", title: "Colors", hint: "Base tone, accent and text contrast", rows: [
          { key: "base", label: "Base", hint: "Background tone for every surface.", type: "seg",
            options: [["midnight", "Midnight"], ["graphite", "Graphite"], ["black", "Pure black"]] },
          { key: "accent", label: "Accent colour", hint: "Highlights, active tabs, the caret and buttons.", type: "accent" },
          { key: "contrast", label: "Text contrast", hint: "How bright labels and secondary text are.", type: "seg",
            options: [["soft", "Soft"], ["normal", "Normal"], ["high", "High"], ["max", "Max"]] },
        ] },
        { id: "type", title: "Typography", hint: "Interface size and output text", rows: [
          { key: "scale", label: "Interface size", hint: "Zoom for the whole window.", type: "seg",
            options: [[90, "90%"], [100, "100%"], [110, "110%"], [125, "125%"]] },
          { key: "logSize", label: "Output font size", type: "range", min: 10, max: 15, step: 0.5, unit: "px" },
        ] },
        { id: "layout", title: "Layout", hint: "Corners, density and tabs", rows: [
          { key: "radius", label: "Corners", hint: "Corner rounding on buttons, rows, cards and menus.", type: "seg",
            options: [["square", "Square"], ["soft", "Soft"], ["round", "Round"]] },
          { key: "density", label: "Density", hint: "Row height in the sidebar, lists and menus.", type: "seg",
            options: [["compact", "Compact"], ["default", "Default"], ["comfy", "Roomy"]] },
          { key: "tabMarker", label: "Active tab line", type: "seg",
            options: [["top", "Top"], ["bottom", "Bottom"], ["none", "None"]] },
          { key: "tabClose", label: "Tab close button", type: "seg",
            options: [["hover", "On hover"], ["always", "Always"]] },
          { key: "tabIcons", label: "Tab icons", type: "toggle" },
          { key: "timestamps", label: "Terminal timestamps", type: "toggle" },
        ] },
        { id: "editor", title: "Editor", hint: "Code font, cursor and gutters", rows: [
          { key: "codeFont", label: "Font", hint: "Uses the fonts installed on this PC.", type: "seg",
            options: [["jetbrains", "JetBrains"], ["cascadia", "Cascadia"], ["consolas", "Consolas"], ["fira", "Fira"]] },
          { key: "codeSize", label: "Font size", type: "range", min: 10, max: 20, step: 0.5, unit: "px" },
          { key: "codeWeight", label: "Font weight", type: "seg", options: [["normal", "Regular"], ["medium", "Medium"]] },
          { key: "lineSpacing", label: "Line spacing", type: "seg", options: [["tight", "Tight"], ["normal", "Normal"], ["loose", "Loose"]] },
          { key: "ligatures", label: "Ligatures", hint: "Joined glyphs like ~= and -> where the font has them.", type: "toggle" },
          { key: "cursorStyle", label: "Cursor", type: "seg", options: [["line", "Line"], ["block", "Block"], ["underline", "Underline"]] },
          { key: "cursorBlink", label: "Cursor blink", type: "seg", options: [["smooth", "Smooth"], ["blink", "Blink"], ["phase", "Fade"], ["solid", "Solid"]] },
          { key: "smoothCaret", label: "Smooth caret", hint: "The caret glides while you type.", type: "toggle" },
          { key: "minimap", label: "Minimap", type: "toggle" },
          { key: "lineNumbers", label: "Line numbers", type: "toggle" },
          { key: "indentGuides", label: "Indent guides", type: "toggle" },
          { key: "wordWrap", label: "Word wrap", type: "toggle" },
          { key: "lineHighlight", label: "Current line", hint: "Shade the line the caret is on.", type: "toggle" },
          { key: "bracketColors", label: "Bracket colours", hint: "Matching brackets share a colour.", type: "toggle" },
          { key: "whitespace", label: "Show whitespace", type: "seg", options: [["none", "Off"], ["boundary", "Edges"], ["all", "All"]] },
          { key: "scrollbar", label: "Scrollbars", type: "seg", options: [["thin", "Thin"], ["normal", "Normal"]] },
        ] },
      ],
      footer: `<div class="ap-foot"><button type="button" class="ghost-btn" data-ap-act="docs"><svg class="icon"><use href="#i-info" /></svg>Docs</button><button type="button" class="ghost-btn" data-ap-act="reset"><svg class="icon"><use href="#i-refresh" /></svg>Reset all</button></div>`,
    },
    {
      title: "Saved themes",
      rows: [
        { key: "savedThemes", icon: "#i-save", label: "Manage", hint: "Save, import, export or reset your appearance. Background pictures and music are not included.", type: "savedThemes", full: true },
      ],
    },
  ];

  const apAllRows = () => AP_SECTIONS.flatMap((section) => [...(section.rows || []), ...(section.groups || []).flatMap((group) => group.rows)]);
  const apOpenGroups = new Set();

  let ap = { ...AP_DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(AP_KEY) || "null");
    if (saved && typeof saved === "object") {
      Object.keys(AP_DEFAULTS).forEach((key) => {
        if (saved[key] !== undefined && typeof saved[key] === typeof AP_DEFAULTS[key]) ap[key] = saved[key];
      });
      // The accent-tinted code colours were removed: back to the clean default.
      if (saved.syntax === "auto") ap.syntax = "lithium";
      // Text contrast now starts at the maximum; it can be turned down after.
      if (saved.contrastV !== 2) ap.contrast = "max";
      // Shadows are off across the app: an older saved depth starts at 0.
      if (saved.shadowsOff === undefined) ap.panelDepth = 0;
      // Older builds kept a picture behind the editor only.
      if (saved.bgImage && saved.bgMode === undefined) {
        ap.bgMode = "image";
        ap.bgBehind = "editor";
      }
    }
  } catch {
    /* corrupt or blocked storage: defaults */
  }

  const saveAppearance = () => {
    try {
      // A gallery picture is kept in IndexedDB; only its id goes here, so
      // large pictures and animated GIFs survive a restart.
      localStorage.setItem(AP_KEY, JSON.stringify(ap.bgActive ? { ...ap, bgImage: "" } : ap));
    } catch {
      try {
        localStorage.setItem(AP_KEY, JSON.stringify({ ...ap, bgImage: "" }));
        toast("warn", "That image is too large to keep after a restart.");
      } catch {
        /* storage blocked */
      }
    }
  };

  /* ---- colour maths ---- */

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function hexToRgb(hex) {
    let h = hex.replace("#", "");
    if (h.length === 3 || h.length === 4) h = h.split("").map((ch) => ch + ch).join("");
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? h.slice(6, 8) : "",
    };
  }

  const toHex2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: h * 60, s, l };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return { r: f(h + 1 / 3) * 255, g: f(h) * 255, b: f(h - 1 / 3) * 255 };
  }

  const BASE_SHIFT = { midnight: 0, graphite: 11, black: -11 };
  /** Custom theme: the background colour sets how light the dark surfaces are. */
  function apBaseShift() {
    if (customOn() && ap.customBg && !ap.light) {
      const c = hexToRgb(ap.customBg);
      return clamp(Math.round((c.r + c.g + c.b) / 3 - 11), -11, 210);
    }
    return BASE_SHIFT[ap.base] || 0;
  }
  const DEFAULT_ACCENT_L = rgbToHsl(255, 59, 92).l;

  // One colour through the theme: neutral darks shift with the base,
  // the red accent family takes the chosen accent's hue.
  // Errors, destructive actions and the window close button stay red
  // whatever the accent is, so a green accent never makes errors green.
  const KEEP_RED = /err|danger|win-close|lint|problem|hx-m-delete|is-bad/i;
  let apKeepRed = false;

  /** True when dark text reads better than white on the accent colour. */
  function accentIsLight() {
    const c = hexToRgb(ap.accent);
    const lin = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const L = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    return (L + 0.05) / 0.056 > 1.05 / (L + 0.05);
  }

  // What the colour being rewritten is used for: "text", "border", "bg" or "".
  let apPropKind = "";

  function propKind(prop) {
    if (/^--/.test(prop)) return /text|muted|faint|ink|fg|dim/.test(prop) ? "text" : /line|hair|border|stroke/.test(prop) ? "border" : "bg";
    if (/^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|column-rule-color)$/.test(prop)) return "text";
    if (/^(border|outline)/.test(prop) || prop === "box-shadow") return "border";
    if (/^background/.test(prop)) return "bg";
    return "";
  }

  function bgActive() {
    return ap.bgMode === "lithium" || (ap.bgMode === "image" && Boolean(ap.bgImage));
  }

  function bgAppActive() {
    return bgActive() && ap.bgBehind === "app";
  }

  // Maps one colour from the stylesheet into the current theme.
  // Neutral greys carry the theme: light themes flip their lightness,
  // tinted themes take the tint's hue, and with a background behind the
  // whole app the dark surfaces become see-through (panel opacity).
  // The red accent family takes the chosen accent's hue.
  function themeRgb(r, g, b, hasAlpha = false) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const shift = apBaseShift();
    const neutral = max - min <= 16;
    const panelA = bgAppActive() && !hasAlpha ? ap.panelOpacity / 100 : undefined;

    if (neutral && ap.light) {
      // Shadows stay dark.
      if (hasAlpha && max < 24) return null;
      const l0 = (max + min) / 510;
      const kind = apPropKind;
      let l;
      let sat;
      if (kind === "text") {
        // Light text becomes properly dark; secondary greys stay readable.
        // Dark text (on light fills) turns light.
        // Only near-black text (dark labels on light fills) flips to light;
        // dim greys such as line numbers stay visible as dim greys.
        l = l0 >= 0.12 ? clamp((1 - l0) * 0.72, 0.04, 0.6) : clamp(0.97 - l0 * 0.3, 0.85, 0.97);
        sat = 0.14;
      } else if (kind === "border") {
        l = l0 < 0.5 ? clamp(0.84 - (l0 - 0.1) * 0.6, 0.62, 0.9) : clamp((1 - l0) * 0.9, 0.2, 0.6);
        sat = 0.2;
      } else if (kind === "bg") {
        // Raised surfaces stay lighter than the base, like in the dark theme,
        // and the base is soft rather than paper-white.
        l = l0 < 0.35 ? clamp(0.915 + (l0 - 0.04) * 0.55, 0.9, 0.995) : clamp((1 - l0) * 0.72, 0.04, 0.5);
        sat = 0.24;
      } else {
        l = clamp(1 - l0, 0.03, 0.985);
        sat = 0.2;
      }
      let out;
      if (ap.tint) {
        const t = hexToRgb(ap.tint);
        const th = rgbToHsl(t.r, t.g, t.b);
        out = hslToRgb(th.h, sat, l);
      } else {
        out = { r: l * 255, g: l * 255, b: l * 255 };
      }
      if (panelA !== undefined && kind !== "text" && kind !== "border" && l > 0.75) out.a = panelA;
      return out;
    }

    // Text contrast: lift grey text toward white. Dark text (labels on light
    // fills) is left alone so it stays readable on its fill.
    const customText = customOn() && ap.customText && !ap.light ? hexToRgb(ap.customText) : null;
    if (neutral && apPropKind === "text" && !ap.light && (customText || ap.contrast === "max" || ap.contrast === "high")) {
      const l0 = max / 255;
      if (l0 >= 0.3) {
        const lift = ap.contrast === "max" ? 0.6 : ap.contrast === "high" ? 0.35 : 0;
        const l = l0 >= 0.98 ? 1 : l0 + (1 - l0) * lift;
        if (customText) {
          // Main text is exactly the chosen colour; dimmer text keeps its hue.
          if (l0 >= 0.9) return { r: customText.r, g: customText.g, b: customText.b };
          const t = rgbToHsl(customText.r, customText.g, customText.b);
          // Dark text: dimmer greys get lighter (toward the background).
          if (t.l < 0.45) return hslToRgb(t.h, t.s * 0.6, clamp(t.l + (1 - l0) * 0.75, t.l, 0.62));
          return hslToRgb(t.h, t.s * 0.6, clamp(l * t.l, 0.25, 0.97));
        }
        if (l0 < 0.98) return { r: l * 255, g: l * 255, b: l * 255 };
      }
    }

    if (neutral && max <= 72 && (shift || ap.tint || panelA !== undefined)) {
      let out = { r: r + shift, g: g + shift, b: b + shift };
      if (ap.tint) {
        const t = hexToRgb(ap.tint);
        const th = rgbToHsl(t.r, t.g, t.b);
        const l = rgbToHsl(clamp(out.r, 0, 255), clamp(out.g, 0, 255), clamp(out.b, 0, 255)).l;
        out = hslToRgb(th.h, Math.min(0.42, th.s * 0.55 + 0.12), l);
      }
      // Only surfaces go see-through; dark text and borders stay solid.
      if (panelA !== undefined && apPropKind !== "text" && apPropKind !== "border") out.a = panelA;
      return out;
    }

    if (!apKeepRed && ap.accent.toLowerCase() !== AP_DEFAULTS.accent) {
      const hsl = rgbToHsl(r, g, b);
      const reddish = hsl.h >= 335 || hsl.h <= 8;
      if (reddish && hsl.s > 0.55 && hsl.l > 0.28 && hsl.l < 0.8) {
        const target = hexToRgb(ap.accent);
        const t = rgbToHsl(target.r, target.g, target.b);
        return hslToRgb(t.h, t.s * Math.min(1, hsl.s / 0.9), clamp(t.l + (hsl.l - DEFAULT_ACCENT_L), 0.08, 0.95));
      }
    }
    return null;
  }

  function themeColorText(text) {
    return text.replace(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)/gi, (match, hex, r, g, b, a) => {
      if (hex) {
        const c = hexToRgb(hex);
        const out = themeRgb(c.r, c.g, c.b, Boolean(c.a));
        if (!out) return match;
        const alpha = c.a || (out.a !== undefined ? toHex2(out.a * 255) : "");
        return `#${toHex2(out.r)}${toHex2(out.g)}${toHex2(out.b)}${alpha}`;
      }
      const out = themeRgb(Number(r), Number(g), Number(b), a !== undefined);
      if (!out) return match;
      const rgb = `${Math.round(clamp(out.r, 0, 255))}, ${Math.round(clamp(out.g, 0, 255))}, ${Math.round(clamp(out.b, 0, 255))}`;
      if (a !== undefined) return `rgba(${rgb}, ${a})`;
      return out.a !== undefined ? `rgba(${rgb}, ${+out.a.toFixed(3)})` : `rgb(${rgb})`;
    });
  }

  /* ---- stylesheet rewrite ---- */

  const DENSITY = { compact: 0.86, default: 1, comfy: 1.14 };
  const DENSE_SELECTOR = /\.(tree-row|page-item|ctx-item|wl-row)\b/;
  let apSheet = null;
  const apOverride = document.createElement("style");
  apOverride.id = "appearanceOverride";
  const apVars = document.createElement("style");
  apVars.id = "appearanceVars";
  document.head.append(apOverride, apVars);

  function findMainSheet() {
    if (apSheet) return apSheet;
    apSheet = [...document.styleSheets].find((sheet) => /(^|\/)styles\.css(\?|$)/.test(sheet.href || "")) || null;
    return apSheet;
  }

  function transformDecls(cssText, selector) {
    apKeepRed = Boolean(selector && KEEP_RED.test(selector));
    let text = cssText;
    if (apKeepRed) text = text.replace(/var\(--accent\)/g, "#ff4d5e");
    let out = transformDeclsInner(text, selector);
    apKeepRed = false;
    // Light themes: white text on an accent fill stays white.
    if (ap.light && !accentIsLight() && /background(?:-color)?:\s*var\(--accent\)/.test(cssText)
      && /(^|;)\s*color:\s*(?:#fff(?:fff)?|white|rgb\(255, 255, 255\))/i.test(cssText)) {
      out = out.replace(/(^|;)\s*color:\s*[^;]+/i, "$1 color: #ffffff");
    }
    // Light accents (amber, mono) need dark text on accent fills.
    if (accentIsLight() && /background(?:-color)?:\s*var\(--accent\)/.test(out)) {
      out = out.replace(/(^|;)\s*color:\s*(?:#fff(?:fff)?|white|rgb\(255, 255, 255\))/gi, "$1 color: #111114");
    }
    return out;
  }

  function transformDeclsInner(cssText, selector) {
    const dense = DENSITY[ap.density] || 1;
    return cssText.replace(/(^|;)\s*([-\w]+)\s*:\s*([^;]*)/g, (match, lead, prop, value) => {
      apPropKind = propKind(prop);
      // Accent used as a text colour goes through --accent-text, which falls
      // back to the text colour when the accent wouldn't be readable.
      if (apPropKind === "text") value = value.replace(/var\(--accent\)/g, "var(--accent-text, var(--accent))");
      let next = themeColorText(value);
      apPropKind = "";
      if (/radius/.test(prop) || /^--r-(sm|md|lg)$/.test(prop)) {
        if (ap.radius !== "soft" && !/%/.test(next)) {
          next = next.replace(/([\d.]+)px/g, (m, n) => {
            const px = Number(n);
            if (px >= 100) return m;
            return ap.radius === "square" ? "0px" : `${Math.round(px * 1.7)}px`;
          });
        }
      }
      if (dense !== 1 && (prop === "height" || prop === "min-height") && selector && DENSE_SELECTOR.test(selector)) {
        next = next.replace(/([\d.]+)px/g, (m, n) => `${Math.round(Number(n) * dense)}px`);
      }
      if (/^(transition|animation)(-duration|-delay|-timing-function)?$/.test(prop) && (ap.animSpeed !== 1 || ap.animStyle !== "smooth")) {
        const factor = (ap.animStyle === "minimal" ? 0.6 : 1) / (ap.animSpeed || 1);
        next = next.replace(/(\d*\.?\d+)(ms|s)\b/g, (m, n, unit) => `${+(Number(n) * factor).toFixed(3)}${unit}`);
        if (ap.animStyle === "snappy") next = next.replace(/cubic-bezier\([^)]*\)|\bease(-in-out|-in|-out)?\b/g, "cubic-bezier(0.34, 1.45, 0.64, 1)");
        if (ap.animStyle === "minimal") next = next.replace(/cubic-bezier\([^)]*\)|\bease(-in-out|-in|-out)?\b/g, "ease-out");
      }
      return `${lead} ${prop}: ${next}`;
    });
  }

  function rewriteRules(rules) {
    let out = "";
    for (const rule of rules) {
      if (rule.selectorText !== undefined && rule.style) {
        out += `${rule.selectorText}{${transformDecls(rule.style.cssText, rule.selectorText)}}\n`;
      } else if (rule.media && rule.cssRules) {
        out += `@media ${rule.media.mediaText}{${rewriteRules(rule.cssRules)}}\n`;
      } else if (rule.conditionText !== undefined && rule.cssRules) {
        out += `@supports ${rule.conditionText}{${rewriteRules(rule.cssRules)}}\n`;
      } else {
        out += `${themeColorText(rule.cssText)}\n`;
      }
    }
    return out;
  }

  function needsRewrite() {
    return ap.base !== "midnight" || ap.accent.toLowerCase() !== AP_DEFAULTS.accent || ap.radius !== "soft" || ap.density !== "default"
      || ap.light || Boolean(ap.tint) || bgAppActive() || ap.animSpeed !== 1 || ap.animStyle !== "smooth"
      || (!ap.light && (ap.contrast === "max" || ap.contrast === "high"))
      || (customOn() && Boolean(ap.customBg || ap.customText));
  }

  let apRewriteKey = "";

  function applyStyleRewrite() {
    const sheet = findMainSheet();
    if (!sheet) return;
    const key = `${ap.theme === "custom" ? `${ap.customBg}|${ap.customText}` : "-"}|${ap.contrast}|${ap.base}|${ap.accent}|${ap.radius}|${ap.density}|${ap.light}|${ap.tint}|${bgAppActive() ? ap.panelOpacity : "-"}|${ap.animSpeed}|${ap.animStyle}`;
    if (key === apRewriteKey) return;
    apRewriteKey = key;
    if (!needsRewrite()) {
      sheet.disabled = false;
      apOverride.textContent = "";
      return;
    }
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      return;
    }
    const wasDisabled = sheet.disabled;
    apOverride.textContent = rewriteRules(rules);
    if (!wasDisabled) sheet.disabled = true;
  }

  /* ---- editor ---- */

  const BASE_THEME = JSON.parse(JSON.stringify(LITHIUM_THEME));

  function editorOptions() {
    const height = { tight: 1.45, normal: 1.68, loose: 1.95 }[ap.lineSpacing] || 1.68;
    return {
      fontFamily: CODE_FONTS[ap.codeFont] || CODE_FONTS.jetbrains,
      fontSize: ap.codeSize,
      lineHeight: Math.round(ap.codeSize * height),
      fontLigatures: ap.ligatures,
      cursorStyle: ap.cursorStyle,
      cursorBlinking: ap.cursorBlink,
      cursorSmoothCaretAnimation: ap.smoothCaret && ap.motion ? "on" : "off",
      smoothScrolling: ap.motion,
      minimap: { enabled: ap.minimap },
      lineNumbers: ap.lineNumbers ? "on" : "off",
      wordWrap: ap.wordWrap ? "on" : "off",
      guides: { indentation: ap.indentGuides, highlightActiveIndentation: false, bracketPairs: false },
      fontWeight: ap.codeWeight === "medium" ? "500" : "400",
      renderLineHighlight: ap.lineHighlight ? "line" : "none",
      bracketPairColorization: { enabled: ap.bracketColors },
      renderWhitespace: ap.whitespace,
      scrollbar: {
        verticalScrollbarSize: ap.scrollbar === "thin" ? 6 : 10,
        horizontalScrollbarSize: ap.scrollbar === "thin" ? 6 : 10,
      },
    };
  }

  function applyEditorAppearance() {
    if (!monaco) return;
    const theme = JSON.parse(JSON.stringify(BASE_THEME));
    Object.keys(theme.colors).forEach((key) => {
      apKeepRed = /error|invalid|deleted|removed/i.test(key);
      apPropKind = /foreground/i.test(key) ? "text" : /border|indentguide|ruler|guide|outline/i.test(key) ? "border" : "bg";
      theme.colors[key] = themeColorText(theme.colors[key]);
      apPropKind = "";
    });
    apKeepRed = false;
    const tokens = syntaxTokens();
    theme.rules = theme.rules.map((rule) => {
      const base = rule.token.split(".")[0];
      return tokens[base] ? { ...rule, foreground: tokens[base], fontStyle: base === "keyword" && ap.syntax === "mono" ? "bold" : rule.fontStyle } : rule;
    });
    theme.colors["editor.foreground"] = `#${tokens.identifier}`;
    // A custom text colour also sets the editor's plain text.
    if (customOn() && ap.customText) {
      const t = ap.customText.replace("#", "").toLowerCase();
      theme.colors["editor.foreground"] = `#${t}`;
      theme.rules = theme.rules.map((rule) => (rule.token === "" || /^identifier|^delimiter/.test(rule.token) ? { ...rule, foreground: t } : rule));
      theme.rules.push({ token: "", foreground: t }, { token: "identifier", foreground: t });
    }
    if (bgActive()) {
      ["editor.background", "editorGutter.background", "minimap.background"].forEach((key) => {
        theme.colors[key] = "#00000000";
      });
    }
    theme.base = ap.light || darkTextTheme() ? "vs" : "vs-dark";
    // Current line and selection are see-through tints, never solid bars,
    // so they stay clean over a background and in every theme.
    const acc = ap.accent.replace("#", "").slice(0, 6);
    theme.colors["editor.lineHighlightBackground"] = ap.light || darkTextTheme() ? "#0000000b" : "#ffffff0b";
    theme.colors["editor.lineHighlightBorder"] = "#00000000";
    theme.colors["editor.selectionBackground"] = `#${acc}4d`;
    theme.colors["editor.inactiveSelectionBackground"] = `#${acc}2e`;
    theme.colors["editor.selectionHighlightBackground"] = `#${acc}24`;
    // Suggestion list follows the theme accent instead of the stock blue.
    const fg = ap.light || darkTextTheme() ? "#151518" : "#f2f2f5";
    theme.colors["editorSuggestWidget.selectedBackground"] = `#${acc}33`;
    theme.colors["list.activeSelectionBackground"] = `#${acc}33`;
    theme.colors["list.focusBackground"] = `#${acc}33`;
    theme.colors["editorSuggestWidget.selectedForeground"] = fg;
    theme.colors["list.activeSelectionForeground"] = fg;
    theme.colors["editorSuggestWidget.highlightForeground"] = `#${acc}`;
    theme.colors["editorSuggestWidget.focusHighlightForeground"] = `#${acc}`;
    theme.colors["list.highlightForeground"] = `#${acc}`;
    theme.colors["list.hoverBackground"] = ap.light ? "#0000000d" : "#ffffff0d";
    theme.colors["editorSuggestWidget.selectedIconForeground"] = fg;
    // No shadows in the editor either (popups, scrollbars).
    theme.colors["widget.shadow"] = "#00000000";
    theme.colors["scrollbar.shadow"] = "#00000000";
    monaco.editor.defineTheme("lithium", theme);
    monaco.editor.setTheme("lithium");
    const options = editorOptions();
    monaco.editor.getEditors?.().forEach((ed) => ed.updateOptions(options));
    monaco.editor.remeasureFonts?.();
  }

  // Monaco loads after this code runs; pick it up once it exists.
  let apEditorHooked = false;
  const apEditorWait = window.setInterval(() => {
    if (!monaco || apEditorHooked) return;
    apEditorHooked = true;
    window.clearInterval(apEditorWait);
    monaco.editor.onDidCreateEditor((ed) => {
      window.setTimeout(() => ed.updateOptions(editorOptions()), 0);
    });
    applyEditorAppearance();
  }, 250);
  window.setTimeout(() => window.clearInterval(apEditorWait), 60000);

  /* ---- everything else ---- */

  function applyZoom() {
    const factor = ap.scale / 100;
    const webview = window.__TAURI__?.webview?.getCurrentWebview?.();
    if (isDesktop && webview?.setZoom) {
      document.documentElement.style.zoom = "";
      webview.setZoom(factor).catch(() => {
        document.documentElement.style.zoom = factor === 1 ? "" : String(factor);
      });
    } else {
      document.documentElement.style.zoom = factor === 1 ? "" : String(factor);
    }
  }

  const CONTRAST = {
    soft: "--text: #d2d2d9; --text-dim: #9e9ea9; --muted: #6c6c78; --faint: #4c4c56;",
    max: "--text: #ffffff; --text-dim: #ececf1; --muted: #b8b8c3; --faint: #8a8a96;",
    normal: "",
    high: "--text: #ffffff; --text-dim: #d4d4dc; --muted: #9c9ca8; --faint: #72727e;",
  };

  const apBgLayer = document.createElement("div");
  apBgLayer.className = "ap-editor-bg";
  apBgLayer.setAttribute("aria-hidden", "true");
  $("#editorView")?.prepend(apBgLayer);

  // Background layers: one behind the whole window, one behind the editor.
  const apAppBg = document.createElement("div");
  apAppBg.className = "ap-app-bg";
  apAppBg.setAttribute("aria-hidden", "true");
  apAppBg.hidden = true;
  const apWatermark = document.createElement("div");
  apWatermark.className = "ap-watermark-layer";
  apWatermark.setAttribute("aria-hidden", "true");
  const apGridOverlay = document.createElement("div");
  apGridOverlay.className = "ap-grid-overlay";
  apGridOverlay.setAttribute("aria-hidden", "true");
  const apRainbow = document.createElement("div");
  apRainbow.className = "ap-rainbow-ring";
  apRainbow.setAttribute("aria-hidden", "true");
  // The edge-only mask lives inline: the theme rewrite re-serialises the
  // stylesheet and loses the mask's "exclude", which filled the window.
  apRainbow.style.setProperty("-webkit-mask", "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)");
  apRainbow.style.setProperty("-webkit-mask-composite", "xor");
  apRainbow.style.setProperty("mask", "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)");
  document.querySelector(".app")?.prepend(apAppBg, apWatermark);
  document.querySelector(".app")?.append(apGridOverlay, apRainbow);

  function applyEditorBackground() {
    const appBg = bgAppActive();
    const editorBg = bgActive() && ap.bgBehind === "editor";
    [apAppBg, apBgLayer].forEach((layer) => {
      layer.hidden = true;
      layer.classList.remove("is-lithium");
      layer.style.backgroundImage = "";
      layer.style.opacity = "";
      layer.style.filter = "";
    });
    const layer = appBg ? apAppBg : editorBg ? apBgLayer : null;
    if (layer) {
      layer.hidden = false;
      if (ap.bgMode === "lithium") layer.classList.add("is-lithium");
      else layer.style.backgroundImage = `url("${ap.bgImage}")`;
    }
    // ap-has-bg makes the editor see-through so a background shows behind code.
    document.documentElement.classList.toggle("ap-has-bg", Boolean(layer));
  }

  /* ---- syntax: custom tokens and VS Code theme import ---- */

  function customSyntax() {
    try {
      const data = JSON.parse(ap.syntaxCustom || "{}");
      const out = { ...SYNTAX.lithium };
      SYNTAX_TOKENS.forEach((tok) => {
        if (/^[0-9a-f]{6}$/i.test(data[tok] || "")) out[tok] = data[tok].toLowerCase();
      });
      return out;
    } catch {
      return { ...SYNTAX.lithium };
    }
  }

  // "Match app theme": code colours built from the theme's accent, so a
  // blue theme gets blue-led highlighting. Lithium keeps its own palette.
  function autoSyntax() {
    const a = hexToRgb(ap.accent);
    const acc = rgbToHsl(a.r, a.g, a.b);
    if (ap.theme === "lithium" || acc.s < 0.2 || ap.accent.toLowerCase() === AP_DEFAULTS.accent) return SYNTAX.lithium;
    const h = acc.h;
    const hex = (hh, ss, ll) => {
      const o = hslToRgb(hh, ss, ll);
      return `${toHex2(o.r)}${toHex2(o.g)}${toHex2(o.b)}`;
    };
    return {
      bg: hex(h, 0.3, 0.06),
      keyword: hex(h, Math.min(0.9, Math.max(0.6, acc.s)), 0.72),
      type: hex(h + 45, 0.75, 0.76),
      number: hex(h - 35, 0.8, 0.74),
      string: hex(h + 150, 0.45, 0.72),
      identifier: hex(h, 0.18, 0.88),
      delimiter: hex(h, 0.12, 0.68),
      comment: hex(h, 0.1, 0.52),
    };
  }

  function syntaxTokens() {
    const tokens = ap.syntax === "custom" ? customSyntax() : ap.syntax === "auto" ? autoSyntax() : SYNTAX[ap.syntax] || SYNTAX.lithium;
    if (!ap.light && !darkTextTheme()) return tokens;
    // On a light background (or with dark custom text), light token colours are darkened, hue kept.
    const out = {};
    Object.entries(tokens).forEach(([key, hex]) => {
      const c = hexToRgb(hex);
      const hsl = rgbToHsl(c.r, c.g, c.b);
      const l = hsl.l > 0.45 ? clamp(1 - hsl.l, 0.14, 0.36) : Math.min(hsl.l, 0.4);
      const o = hslToRgb(hsl.h, hsl.s, l);
      out[key] = `${toHex2(o.r)}${toHex2(o.g)}${toHex2(o.b)}`;
    });
    return out;
  }

  function parseLooseJson(text) {
    try {
      return JSON.parse(text);
    } catch {
      // VS Code themes are JSON with comments and trailing commas.
      const cleaned = String(text)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(cleaned);
    }
  }

  const hex6 = (value) => {
    const m = /^#?([0-9a-f]{6})/i.exec(String(value || "").trim());
    return m ? m[1].toLowerCase() : null;
  };

  // Accepts a VS Code colour theme (tokenColors) or Lithium's own
  // { keyword: "ff7a93", … } and returns token colours, or null.
  function syntaxFromJson(data) {
    if (!data || typeof data !== "object") return null;
    if (Array.isArray(data.tokenColors)) {
      const find = (...wanted) => {
        for (const rule of data.tokenColors) {
          const scopes = [].concat(rule.scope || []).join(",").split(/\s*,\s*/);
          if (scopes.some((s) => wanted.some((w) => s === w || s.startsWith(`${w}.`))) && rule.settings?.foreground) return hex6(rule.settings.foreground);
        }
        return null;
      };
      const out = {
        comment: find("comment"),
        string: find("string"),
        number: find("constant.numeric", "constant"),
        keyword: find("keyword.control", "keyword", "storage"),
        type: find("entity.name.type", "support.type", "support.class", "entity.name.class", "entity.name.function"),
        delimiter: find("punctuation", "keyword.operator"),
        identifier: find("variable") || hex6(data.colors?.["editor.foreground"]),
      };
      const fallback = SYNTAX.lithium;
      SYNTAX_TOKENS.forEach((tok) => { if (!out[tok]) out[tok] = fallback[tok]; });
      return out;
    }
    const flat = {};
    let found = 0;
    SYNTAX_TOKENS.forEach((tok) => {
      const h = hex6(data[tok]);
      if (h) { flat[tok] = h; found += 1; }
    });
    return found >= 3 ? { ...SYNTAX.lithium, ...flat } : null;
  }

  /* ---- saved themes ---- */

  const SAVED_KEY = "lithium.themes.v1";
  // Not part of a theme: the picture, the music and which theme is loaded.
  const NOT_IN_THEME = ["bgImage", "bgList", "bgActive", "musicSource", "musicKind", "musicName", "musicUrl", "musicPlaying", "savedTheme"];

  function savedThemes() {
    try {
      const list = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      return Array.isArray(list) ? list.filter((t) => t && typeof t.name === "string" && t.appearance) : [];
    } catch {
      return [];
    }
  }

  function writeSavedThemes(list) {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(list));
      return true;
    } catch {
      toast("err", "Could not save the theme: storage is full or blocked.");
      return false;
    }
  }

  function themeSnapshot() {
    const out = {};
    Object.keys(AP_DEFAULTS).forEach((key) => {
      if (!NOT_IN_THEME.includes(key)) out[key] = ap[key];
    });
    return out;
  }

  function applyThemeData(data) {
    let applied = 0;
    Object.keys(AP_DEFAULTS).forEach((key) => {
      if (NOT_IN_THEME.includes(key)) return;
      if (data[key] !== undefined && typeof data[key] === typeof AP_DEFAULTS[key]) {
        ap[key] = data[key];
        applied += 1;
      }
    });
    // A theme that wants a picture it doesn't carry falls back to none.
    if (ap.bgMode === "image" && !ap.bgImage) ap.bgMode = "none";
    return applied;
  }

  function applyThemePreset(id) {
    const t = AP_THEMES.find((theme) => theme.id === id);
    if (!t) return;
    ap.theme = t.id;
    ap.base = t.base;
    ap.accent = t.accent;
    ap.tint = t.tint || "";
    ap.light = Boolean(t.light);
    saveAppearance();
    applyAppearance();
    renderAppearance();
  }

  function downloadText(name, text) {
    try {
      const blob = new Blob([text], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      /* downloads blocked: the clipboard copy still has it */
    }
  }

  /* ---- music ---- */

  // Files live in IndexedDB (too big for localStorage), links are just URLs.
  function mediaStore(mode, run) {
    return new Promise((resolve, reject) => {
      let request;
      try {
        request = indexedDB.open("lithium-media", 1);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => request.result.createObjectStore("files");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("files", mode);
        const result = run(tx.objectStore("files"));
        tx.oncomplete = () => { db.close(); resolve(result && "result" in result ? result.result : undefined); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  }
  const mediaPut = (key, blob) => mediaStore("readwrite", (store) => store.put(blob, key));
  const mediaGet = (key) => mediaStore("readonly", (store) => store.get(key));
  const mediaDel = (key) => mediaStore("readwrite", (store) => store.delete(key));

  var apMusic = null;

  function apMusicEl() {
    if (!apMusic) return null;
    if (ap.musicKind === "youtube" || ap.musicKind === "spotify") return apMusic.yt;
    return ap.musicKind === "url" ? apMusic.url : apMusic.file;
  }

  // YouTube and YouTube Music: a video id and/or a playlist id.
  function youtubeRef(url) {
    const text = String(url);
    if (!/(?:youtube\.com|youtu\.be)\//i.test(text)) return null;
    const v = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/i.exec(text);
    const list = /[?&]list=([\w-]+)/i.exec(text);
    if (!v && !list) return null;
    return { id: v ? v[1] : "", list: list ? list[1] : "" };
  }

  function youtubeId(url) {
    return youtubeRef(url)?.id || "";
  }

  // Spotify: open.spotify.com/(intl-xx/)track|album|playlist|episode|show/ID, or spotify:type:ID.
  function spotifyRef(url) {
    const m = /open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})/i.exec(String(url))
      || /spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]{22})/i.exec(String(url));
    return m ? { type: m[1].toLowerCase(), id: m[2] } : null;
  }

  // Real titles for links, when the service answers.
  async function linkTitle(url) {
    const endpoint = spotifyRef(url)
      ? `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`
      : youtubeRef(url)
        ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
        : "";
    if (!endpoint) return "";
    try {
      const response = await fetch(endpoint);
      if (!response.ok) return "";
      const data = await response.json();
      return String(data.title || "").slice(0, 120);
    } catch {
      return "";
    }
  }

  // A hidden YouTube player with the same calls Lithium uses on <audio>.
  function makeYouTubePlayer(ref) {
    const { id, list } = ref;
    const frame = document.createElement("iframe");
    frame.className = "ap-yt";
    frame.title = "Music";
    frame.allow = "autoplay; encrypted-media";
    const common = "enablejsapi=1&autoplay=1&loop=1&controls=0&playsinline=1";
    frame.src = list
      ? `https://www.youtube.com/embed/${id || "videoseries"}?list=${list}&${common}`
      : `https://www.youtube.com/embed/${id}?playlist=${id}&${common}`;
    document.body.append(frame);
    const send = (func, args = []) => {
      try {
        frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
      } catch {
        /* frame not ready yet */
      }
    };
    let volume = 0.5;
    const player = {
      paused: true,
      frame,
      getAttribute: (name) => (name === "src" ? id || list : null),
      removeAttribute: () => { frame.remove(); player.paused = true; },
      play() {
        player.paused = false;
        send("setVolume", [Math.round(volume * 100)]);
        send("playVideo");
        onMusicState();
        return Promise.resolve();
      },
      pause() {
        player.paused = true;
        send("pauseVideo");
        onMusicState();
      },
      set volume(v) { volume = v; send("setVolume", [Math.round(v * 100)]); },
      get volume() { return volume; },
    };
    // The player takes a moment to load; send the current state once it has.
    frame.addEventListener("load", () => {
      window.setTimeout(() => {
        send("setVolume", [Math.round(volume * 100)]);
        send(player.paused ? "pauseVideo" : "playVideo");
      }, 600);
    });
    return player;
  }

  var spotifyApi = null;
  function loadSpotifyApi() {
    if (spotifyApi) return spotifyApi;
    spotifyApi = new Promise((resolve) => {
      const done = (api) => resolve(api || null);
      window.onSpotifyIframeApiReady = done;
      const script = document.createElement("script");
      script.src = "https://open.spotify.com/embed/iframe-api/v1";
      script.async = true;
      script.onerror = () => done(null);
      document.head.append(script);
      window.setTimeout(() => done(null), 15000);
    });
    return spotifyApi;
  }

  // A hidden Spotify embed with the same calls Lithium uses on <audio>.
  // Spotify plays full tracks when signed in, 30-second previews otherwise,
  // and keeps its own volume (the embed has no volume control).
  function makeSpotifyPlayer(ref) {
    const host = document.createElement("div");
    host.className = "ap-yt";
    const inner = document.createElement("div");
    host.append(inner);
    document.body.append(host);
    let controller = null;
    let wantPlay = false;
    const player = {
      paused: true,
      volume: 0.5,
      getAttribute: (name) => (name === "src" ? ref.id : null),
      removeAttribute() {
        try { controller?.destroy(); } catch { /* already gone */ }
        host.remove();
        player.paused = true;
      },
      play() {
        wantPlay = true;
        player.paused = false;
        try { controller?.resume ? controller.resume() : controller?.play(); } catch { /* not ready */ }
        onMusicState();
        return Promise.resolve();
      },
      pause() {
        wantPlay = false;
        player.paused = true;
        try { controller?.pause(); } catch { /* not ready */ }
        onMusicState();
      },
    };
    loadSpotifyApi().then((api) => {
      if (!api) {
        toast("err", "Spotify could not be loaded.");
        return;
      }
      api.createController(inner, { uri: `spotify:${ref.type}:${ref.id}`, width: 300, height: 80 }, (ctrl) => {
        controller = ctrl;
        ctrl.addListener("ready", () => { if (wantPlay) ctrl.play(); });
        ctrl.addListener("playback_update", (event) => {
          const paused = Boolean(event?.data?.isPaused);
          if (paused !== player.paused) {
            player.paused = paused;
            onMusicState();
          }
        });
      });
    });
    return player;
  }

  function ensureMusic() {
    if (apMusic) return apMusic;
    apMusic = { file: new Audio(), url: new Audio(), yt: null, ctx: null, analyser: null, data: null, wasPlaying: false, objectUrl: "" };
    apMusic.file.loop = true;
    apMusic.url.loop = true;
    [apMusic.file, apMusic.url].forEach((el) => {
      el.addEventListener("play", onMusicState);
      el.addEventListener("pause", onMusicState);
      el.addEventListener("error", () => {
        if (el === apMusicEl() && el.getAttribute("src")) toast("err", "That track could not be played.");
      });
    });
    return apMusic;
  }

  function onMusicState() {
    refreshApRow("music");
    updateVisualizer();
  }

  function applyMusicVolume() {
    if (!apMusic) return;
    const v = clamp(ap.musicVolume / 100, 0, 1);
    apMusic.file.volume = v;
    apMusic.url.volume = v;
    if (apMusic.yt) apMusic.yt.volume = v;
  }

  // Routes file playback through an analyser for the title bar bars.
  // Links are not routed: a cross-origin track would play silent.
  function ensureAnalyser() {
    if (!apMusic || apMusic.ctx) {
      if (apMusic?.ctx?.state === "suspended") apMusic.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      apMusic.ctx = new Ctx();
      const source = apMusic.ctx.createMediaElementSource(apMusic.file);
      apMusic.analyser = apMusic.ctx.createAnalyser();
      apMusic.analyser.fftSize = 64;
      apMusic.data = new Uint8Array(apMusic.analyser.frequencyBinCount);
      source.connect(apMusic.analyser);
      apMusic.analyser.connect(apMusic.ctx.destination);
    } catch {
      apMusic.ctx = null;
    }
  }

  async function loadMusic(autoplay) {
    ensureMusic();
    apMusic.file.pause();
    apMusic.url.pause();
    if (apMusic.yt) {
      apMusic.yt.removeAttribute("src");
      apMusic.yt = null;
    }
    if (ap.musicKind === "spotify") {
      const ref = spotifyRef(ap.musicUrl);
      if (!ref) return;
      apMusic.yt = makeSpotifyPlayer(ref);
      refreshApRow("music");
      if (autoplay) playMusic();
      return;
    }
    if (ap.musicKind === "youtube") {
      const ref = youtubeRef(ap.musicUrl);
      if (!ref) return;
      apMusic.yt = makeYouTubePlayer(ref);
      applyMusicVolume();
      refreshApRow("music");
      if (autoplay) playMusic();
      return;
    }
    if (ap.musicKind === "file") {
      let blob = null;
      try {
        blob = await mediaGet("music");
      } catch {
        blob = null;
      }
      if (!blob) {
        ap.musicKind = "";
        ap.musicName = "";
        saveAppearance();
        refreshApRow("music");
        return;
      }
      if (apMusic.objectUrl) URL.revokeObjectURL(apMusic.objectUrl);
      apMusic.objectUrl = URL.createObjectURL(blob);
      apMusic.file.src = apMusic.objectUrl;
    } else if (ap.musicKind === "url" && ap.musicUrl) {
      apMusic.url.src = ap.musicUrl;
    } else {
      return;
    }
    applyMusicVolume();
    refreshApRow("music");
    if (autoplay) playMusic();
  }

  function playMusic() {
    const el = apMusicEl();
    if (!el || !el.getAttribute("src")) return;
    if (el === apMusic.file) ensureAnalyser();
    el.play().then(() => {
      ap.musicPlaying = true;
      saveAppearance();
    }).catch(() => {
      // Autoplay needs a click first: start on the next one.
      document.addEventListener("pointerdown", () => playMusic(), { once: true, capture: true });
    });
  }

  function pauseMusic(byUser = true) {
    const el = apMusicEl();
    if (!el) return;
    el.pause();
    if (byUser) {
      ap.musicPlaying = false;
      saveAppearance();
    }
  }

  let visFrame = 0;
  function updateVisualizer() {
    const vis = document.getElementById("tbVis");
    if (!vis) return;
    const el = apMusicEl();
    const playing = Boolean(el && !el.paused);
    vis.hidden = !(playing && ap.visualizer);
    if (vis.hidden) {
      window.cancelAnimationFrame(visFrame);
      visFrame = 0;
      return;
    }
    if (visFrame) return;
    const bars = [...vis.children];
    const tick = () => {
      const now = performance.now();
      const routed = apMusic?.analyser && apMusicEl() === apMusic.file;
      if (routed) apMusic.analyser.getByteFrequencyData(apMusic.data);
      bars.forEach((bar, i) => {
        const level = routed
          ? apMusic.data[2 + i * 4] / 255
          : 0.35 + 0.3 * Math.sin(now / (180 + i * 37) + i) + 0.2 * Math.sin(now / 97 + i * 2);
        bar.style.transform = `scaleY(${clamp(level, 0.12, 1).toFixed(3)})`;
      });
      visFrame = window.requestAnimationFrame(tick);
    };
    visFrame = window.requestAnimationFrame(tick);
  }

  /* ---- button sound ---- */

  var apClickCtx = null;
  function playButtonSound(kind) {
    try {
      apClickCtx = apClickCtx || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = apClickCtx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const spec = {
        click: { type: "square", f0: 1400, f1: 900, len: 0.03, vol: 0.035 },
        soft: { type: "sine", f0: 620, f1: 520, len: 0.07, vol: 0.07 },
        pop: { type: "sine", f0: 380, f1: 900, len: 0.08, vol: 0.08 },
        tick: { type: "triangle", f0: 2200, f1: 1800, len: 0.02, vol: 0.05 },
      }[kind];
      if (!spec) return;
      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.f0, t);
      osc.frequency.exponentialRampToValueAtTime(spec.f1, t + spec.len);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(spec.vol, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + spec.len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + spec.len + 0.02);
    } catch {
      /* audio blocked */
    }
  }

  /* ---- title bar pieces ---- */

  function updateTitleProfile() {
    const chip = document.getElementById("tbProfile");
    if (!chip) return;
    const status = auth.status || {};
    const name = status.username || "";
    chip.hidden = !name;
    const label = document.getElementById("tbName");
    if (label) label.textContent = name;
    if (name) paintAvatar(document.getElementById("tbAvatar"), status, name);
  }

  function apExtraCss() {
    const d = ap.panelDepth / 100;
    const shadow = (y, blur, alpha) => `0 ${Math.round(y * d)}px ${Math.round(blur * d)}px rgba(0, 0, 0, ${(alpha * d).toFixed(3)})`;
    return `
      html:not(.is-maximized) .app { border-radius: ${ap.winRadius}px; border-width: ${ap.borderWidth}px; border-style: ${ap.borderWidth ? "solid" : "none"}; ${ap.borderColor ? `border-color: ${ap.borderColor};` : ""} }
      .app { opacity: ${(ap.windowOpacity / 100).toFixed(2)}; box-shadow: ${shadow(26, 70, 0.68)}; }
      .ap-solid-focus:not(.ap-blurred) .app { opacity: 1; }
      .mc-card, .rbx-card, .lc-dialog, .tab-preview, .toast, .hub-card, .ver-card { box-shadow: ${shadow(8, 24, 0.24)}; }
      :root { --rb-w: ${Math.max(1, ap.borderWidth)}px; ${ap.light ? "color-scheme: light;" : ""} }
      .ap-app-bg, .ap-editor-bg { opacity: ${(ap.bgStrength / 100).toFixed(2)}; filter: blur(${ap.bgBlurPx}px) saturate(${ap.bgSaturation}%); background-position: ${ap.bgX}% ${ap.bgY}%; transform: scale(${(ap.bgZoom / 100).toFixed(2)}); }
      .ap-editor-bg::after { opacity: ${(ap.panelOpacity / 100).toFixed(2)}; }
      .ap-grid-overlay { opacity: ${(ap.gridOpacity / 100).toFixed(2)}; }
      /* Toggles follow the Corners setting and keep a solid black knob when on, in every theme. */
      .ap-toggle { border-radius: ${{ square: 2, soft: 6, round: 10 }[ap.radius] ?? 6}px !important; }
      .ap-toggle span { border-radius: ${{ square: 1, soft: 3, round: 7 }[ap.radius] ?? 3}px !important; }
      .ap-toggle.is-on span { background: #0b0b0d !important; }`;
  }

  /* ---- snow ---- */

  var apSnow = null;

  function applySnow() {
    const on = ap.snow && ap.motion;
    if (!on) {
      if (apSnow) {
        window.cancelAnimationFrame(apSnow.frame);
        apSnow.canvas.remove();
        apSnow = null;
      }
      return;
    }
    if (!apSnow) {
      const canvas = document.createElement("canvas");
      canvas.className = "ap-snow";
      canvas.setAttribute("aria-hidden", "true");
      document.querySelector(".app")?.append(canvas);
      apSnow = { canvas, ctx: canvas.getContext("2d"), flakes: [], frame: 0, last: 0, w: 0, h: 0 };
      const tick = (now) => {
        if (!apSnow) return;
        apSnow.frame = window.requestAnimationFrame(tick);
        if (document.hidden) { apSnow.last = now; return; }
        const dt = Math.min(0.05, (now - (apSnow.last || now)) / 1000);
        apSnow.last = now;
        snowStep(dt, now / 1000);
      };
      apSnow.frame = window.requestAnimationFrame(tick);
    }
    snowFit();
  }

  function snowFlake(w, h, anywhere) {
    const r = 0.8 + Math.random() * 2;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -6,
      r,
      vy: 14 + r * 14 + Math.random() * 10,
      sway: 8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      a: 0.35 + Math.random() * 0.5,
    };
  }

  function snowFit() {
    if (!apSnow) return;
    const host = apSnow.canvas.parentElement;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w !== apSnow.w || h !== apSnow.h) {
      apSnow.w = w;
      apSnow.h = h;
      apSnow.canvas.width = Math.round(w * dpr);
      apSnow.canvas.height = Math.round(h * dpr);
      apSnow.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const target = Math.min(420, Math.round(((w * h) / 9000) * (ap.snowAmount / 50)));
    while (apSnow.flakes.length < target) apSnow.flakes.push(snowFlake(w, h, true));
    apSnow.flakes.length = target;
  }

  function snowStep(dt, t) {
    const { ctx, w, h, flakes } = apSnow;
    ctx.clearRect(0, 0, w, h);
    const tone = ap.light ? "120, 130, 155" : "255, 255, 255";
    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      f.y += f.vy * dt;
      const x = f.x + Math.sin(t * 0.8 + f.phase) * f.sway;
      if (f.y - f.r > h) flakes[i] = snowFlake(w, h, false);
      ctx.beginPath();
      ctx.fillStyle = `rgba(${tone}, ${f.a})`;
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  window.addEventListener("resize", () => snowFit());

  /* ---- background gallery: thumbnails in settings, full pictures in IndexedDB ---- */

  function bgListGet() {
    try {
      const list = JSON.parse(ap.bgList || "[]");
      return Array.isArray(list) ? list.filter((pic) => pic && pic.id && pic.thumb) : [];
    } catch {
      return [];
    }
  }

  function makeThumb(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = 160 / Math.max(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => resolve("");
      img.src = dataUrl;
    });
  }

  async function storeBackground(data, name) {
    const thumb = await makeThumb(data);
    if (!thumb) throw new Error("not an image");
    const id = `bg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await mediaPut(`bg:${id}`, data);
    const list = bgListGet();
    list.push({ id, name: String(name || "Picture").slice(0, 80), thumb });
    ap.bgList = JSON.stringify(list);
    return id;
  }

  async function selectBackground(id, data) {
    let picture = data;
    if (!picture) {
      try {
        picture = await mediaGet(`bg:${id}`);
      } catch {
        picture = null;
      }
    }
    if (!picture) {
      toast("err", "That picture is no longer stored.");
      await deleteBackground(id);
      return;
    }
    ap.bgImage = picture;
    ap.bgActive = id;
    ap.bgMode = "image";
    saveAppearance();
    applyAppearance();
    refreshApRow("bgMode");
  }

  async function deleteBackground(id) {
    try { await mediaDel(`bg:${id}`); } catch { /* already gone */ }
    ap.bgList = JSON.stringify(bgListGet().filter((pic) => pic.id !== id));
    if (ap.bgActive === id) {
      ap.bgActive = "";
      ap.bgImage = "";
      if (ap.bgMode === "image") ap.bgMode = "none";
    }
    saveAppearance();
    applyAppearance();
    refreshApRow("bgMode");
  }

  // Per-area opacity: each area's own background keeps its colour and takes
  // its own alpha. Set inline so it wins over the themed stylesheet.
  const AP_AREAS = [
    ["opTitle", ".titlebar"],
    ["opSidebar", ".sidebar, .page-side"],
    ["opEditor", ".tabbar, .toolbar, .workspace, main.page, main[data-shell='scripts']"],
    ["opTerminal", "#bottomPanel"],
    ["opStatus", ".statusbar"],
  ];

  function applyAreaOpacity() {
    const on = ap.splitOpacity && bgAppActive();
    AP_AREAS.forEach(([key, selector]) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.style.removeProperty("background-color");
        if (!on) return;
        const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor);
        if (!m) return;
        const [r, g, b, a = 1] = m[1].split(",").map((part) => Number(part.trim()));
        if (!(a > 0)) return;
        el.style.setProperty("background-color", `rgba(${r}, ${g}, ${b}, ${(ap[key] / 100).toFixed(2)})`, "important");
      });
    });
  }

  function applyTitlebar() {
    const version = document.getElementById("brandVersion");
    if (version && !version.dataset.loaded) {
      version.dataset.loaded = "1";
      window.__TAURI__?.app?.getVersion?.().then((v) => { version.textContent = `v${v}`; }).catch(() => {});
    }
    updateTitleProfile();
    syncHistArrows();
    updateVisualizer();
  }

  /* ---- back / forward through views ---- */

  const VIEW_NAV = { workspace: "editor", home: "home", scripts: "scripts", roblox: "roblox", settings: "settings", badge: "badge", http: "http" };
  const apHist = { list: [], index: -1, moving: false };

  function syncHistArrows() {
    const back = document.querySelector('[data-hist="-1"]');
    const fwd = document.querySelector('[data-hist="1"]');
    if (back) back.disabled = apHist.index <= 0;
    if (fwd) fwd.disabled = apHist.index >= apHist.list.length - 1;
  }

  function goHistory(step) {
    const next = apHist.index + step;
    if (next < 0 || next >= apHist.list.length) return;
    const view = apHist.list[next];
    const button = document.querySelector(`.app-nav [data-nav="${VIEW_NAV[view] || "editor"}"]`);
    if (!button || button.offsetParent === null) return;
    apHist.index = next;
    apHist.moving = true;
    button.click();
    queueMicrotask(() => {
      apHist.moving = false;
      syncHistArrows();
    });
  }

  // Shrinks a picked picture to at most 1920px so it fits in local storage.
  function readImage(file) {
    // Animated GIFs are kept as they are: re-encoding keeps only one frame.
    if (file.type === "image/gif" || /\.gif$/i.test(file.name || "")) {
      return new Promise((resolve, reject) => {
        if (file.size > 25 * 1024 * 1024) {
          reject(new Error("too large"));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("read failed"));
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("not an image"));
        img.onload = () => {
          const scale = Math.min(1, 1920 / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  /** The sign-in screen follows the app's theme: colours, font and picture. */
  function syncLoginTheme() {
    const doc = auth && auth.frameDoc;
    if (!doc || !doc.head) return;
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
    const bg = v("--bg", "#0b0b0d");
    const panel = v("--raise", v("--panel", bg));
    const text = v("--text", "#ececf0");
    const dim = v("--text-dim", "#b6b6c0");
    const muted = v("--muted", "#878793");
    const line = v("--line", "#1e1e24");
    const soft = v("--line-soft", "#17171c");
    const font = v("--sans", '"Inter", sans-serif');
    const bar = getComputedStyle(document.querySelector(".titlebar") || document.body).backgroundColor;
    let picture = "";
    try {
      if (bgAppActive()) {
        const layer = getComputedStyle(apAppBg);
        picture = `body::before { content: ""; position: fixed; inset: -24px; background: ${layer.backgroundImage} ${ap.bgX}% ${ap.bgY}% / cover no-repeat; opacity: ${layer.opacity}; filter: ${layer.filter}; pointer-events: none; z-index: 0; }
          .win { position: relative; z-index: 1; background: transparent !important; } .titlebar, .footer { background: transparent !important; }`;
      }
    } catch {
      /* no picture */
    }
    // Same web font as the app, when it comes from Google Fonts.
    const gf = ap.uiFont === "custom" && ap.customFont ? ap.customFont.trim().replace(/\s+/g, "+") : (APP_FONTS.find(([id]) => id === ap.uiFont) || [])[3];
    if (gf && !doc.getElementById(`gf-${gf}`)) {
      const link = doc.createElement("link");
      link.id = `gf-${gf}`;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${gf}:wght@400;500;600;700&display=swap`;
      doc.head.append(link);
    }
    let style = doc.getElementById("lithiumTheme");
    if (!style) {
      style = doc.createElement("style");
      style.id = "lithiumTheme";
      doc.head.append(style);
    }
    style.textContent = `
      :root { --bg: ${bg}; --panel: ${panel}; --titlebar: ${bar}; --border: ${line}; --border-soft: ${soft}; --border-strong: ${line};
        --text: ${text}; --text-dim: ${dim}; --text-mute: ${muted}; --font-ui: ${font}; --accent: ${text}; --accent-line: ${muted}; }
      html, body, .win { background: ${bg}; }
      .discord { background: ${text}; color: ${bg}; box-shadow: none; }
      .discord svg { fill: ${bg}; }
      .discord:hover { background: ${text}; filter: brightness(0.92); box-shadow: none; }
      .win.waiting .discord { background: ${panel}; color: ${muted}; }
      .win.waiting .discord svg { fill: ${muted}; }
      ${picture}`;
    if (loginFrame) loginFrame.style.background = bg;
  }

  function applyAppearance() {
    applyStyleRewrite();

    const root = document.documentElement;
    const flags = {
      "ap-no-motion": !ap.motion,
      "ap-no-brand": !ap.brandName,
      "ap-no-file-icons": !ap.fileIcons,
      "ap-no-counts": !ap.folderCounts,
      "ap-no-row-marker": !ap.rowMarker,
      "ap-no-tab-icons": !ap.tabIcons,
      "ap-tab-bottom": ap.tabMarker === "bottom",
      "ap-tab-none": ap.tabMarker === "none",
      "ap-tab-close": ap.tabClose === "always",
      "ap-no-time": !ap.timestamps,
      "ap-nav-icons": ap.navStyle === "icons",
      "ap-nav-text": ap.navStyle === "text",
      "ap-nav-left": ap.navAlign === "left",
      "ap-side-right": ap.sidebarSide === "right",
      "ap-toast-tr": ap.toastPos === "tr",
      "ap-toast-bc": ap.toastPos === "bc",
    };
    Object.entries(flags).forEach(([name, on]) => root.classList.toggle(name, on));
    const extra = {
      "ap-grid": ap.interfaceGrid,
      "ap-colorful-icons": ap.colorfulIcons,
      "ap-mac-buttons": ap.macButtons,
      "ap-show-version": ap.titleVersion,
      "ap-no-logo": !ap.showIcon,
      "ap-logo-bolt": ap.titleLogo === "bolt",
      "ap-show-profile": false, // the title bar profile chip is retired
      "ap-nav-arrows": ap.navArrows,
      "ap-rainbow": ap.rainbowBorder,
      "ap-watermark": ap.watermark,
      "ap-solid-focus": ap.solidFocused,
      "ap-toolbar-bottom": ap.toolbarPos === "bottom",
      "ap-light": ap.light,
      "ap-bg-app": bgAppActive(),
    };
    Object.entries(extra).forEach(([name, on]) => root.classList.toggle(name, on));
    // Rows that only matter while another setting is on.
    apPage?.querySelectorAll("[data-ap-when]").forEach((row) => {
      row.hidden = !ap[row.dataset.apWhen];
    });

    const codeFont = CODE_FONTS[ap.codeFont] || CODE_FONTS.jetbrains;
    apVars.textContent = `
      :root { --sans: ${uiFontFamily()}; --explorer-w: ${ap.sidebarWidth}px; --accent-text: ${accentTextColor()}; ${ap.light ? transformDeclsInner(CONTRAST[ap.contrast] || "", ":root") : CONTRAST[ap.contrast] || ""}${customOn() && ap.customText ? ` --text: ${ap.customText}; --text-dim: color-mix(in srgb, ${ap.customText} 84%, ${customThemeParts().bg}); --muted: color-mix(in srgb, ${ap.customText} 64%, ${customThemeParts().bg}); --faint: color-mix(in srgb, ${ap.customText} 44%, ${customThemeParts().bg}); color: ${ap.customText};` : ""}${customOn() && ap.customBg ? ` --bg: ${ap.customBg};` : ""} }
      .sidebar { width: var(--explorer-w); flex: 0 0 var(--explorer-w); }
      body { font-family: var(--sans); }
      .li-type-out { font-family: ${codeFont}; font-size: ${ap.codeSize}px; }
      .log-line { font-size: ${ap.logSize}px; }
      ${accentIsLight() ? ".ap-toggle.is-on span { background: #111114; } .ap-range::-webkit-slider-thumb { box-shadow: 0 0 0 3px rgba(255,255,255,0.25); }" : ""}`;

    apVars.textContent += apExtraCss();
    window.requestAnimationFrame(() => {
      try {
        syncLoginTheme();
      } catch {
        /* sign-in frame not ready */
      }
    });
    applyEditorBackground();
    applyAreaOpacity();
    applyTitlebar();
    applySnow();
    applyMusicVolume();
    applyZoom();
    applyEditorAppearance();
    window.requestAnimationFrame(() => {
      if (typeof moveNavIndicator === "function") moveNavIndicator(true);
      window.dispatchEvent(new Event("resize"));
    });
  }

  /* ---- the page ---- */

  const apPage = $("#settingsAppearance");

  function apControl(row) {
    const value = ap[row.key];
    switch (row.type) {
      case "seg":
        return `<div class="ap-seg" role="radiogroup">${row.options
          .map(([val, label]) => `<button type="button" role="radio" aria-checked="${val === value}" class="${val === value ? "is-on" : ""}" data-ap="${row.key}" data-ap-val="${escapeHtml(String(val))}">${escapeHtml(label)}</button>`)
          .join("")}</div>`;
      case "toggle":
        return `<button type="button" class="ap-toggle${value ? " is-on" : ""}" role="switch" aria-checked="${value}" data-ap="${row.key}" aria-label="${escapeHtml(row.label)}"><span></span></button>`;
      case "range":
        return `<div class="ap-range-wrap"><input class="ap-range" type="range" min="${row.min}" max="${row.max}" step="${row.step}" value="${value}" data-ap="${row.key}" aria-label="${escapeHtml(row.label)}" /><span class="ap-val">${value}${row.unit || ""}</span></div>`;
      case "image":
        return `<div class="ap-actions">
          ${value ? `<span class="ap-thumb" style="background-image:url('${value}')"></span>` : ""}
          <label class="ap-btn"><svg class="icon"><use href="#i-folder" /></svg>${value ? "Change" : "Choose image"}<input type="file" accept="image/*" data-ap-image hidden /></label>
          ${value ? `<button type="button" class="ap-btn" data-ap-act="clear-image"><svg class="icon"><use href="#i-x" /></svg>Remove</button>` : ""}
        </div>`;
      case "accent": {
        const known = AP_ACCENTS.some(([, hex]) => hex === value.toLowerCase());
        return `<div class="ap-swatches">${AP_ACCENTS.map(([name, hex]) => `<button type="button" class="ap-swatch${hex === value.toLowerCase() ? " is-on" : ""}" style="--sw:${hex}" data-ap="accent" data-ap-val="${hex}" title="${name}" aria-label="${name}"></button>`).join("")}<label class="ap-swatch ap-swatch--custom${known ? "" : " is-on"}" title="Custom colour" style="--sw:${known ? "transparent" : value}"><input type="color" value="${value}" data-ap="accent" aria-label="Custom accent colour" /><svg class="icon"><use href="#i-plus" /></svg></label></div>`;
      }
      case "themeGrid": {
        const custom = ap.theme === "custom";
        const parts = customThemeParts();
        const addCard = custom
          ? `<div class="ap-theme ap-theme--add is-on" title="Click a colour to change it">
              <span class="ap-theme-sw">${CUSTOM_PARTS.map(([k, label]) => `<label class="ap-theme-part" style="background:${parts[k]}" title="${label}"><input type="color" class="ap-theme-input" value="${parts[k]}" data-ap-custom="${k}" aria-label="${label} colour" /></label>`).join("")}</span>
              <span class="ap-theme-name">Custom theme</span>
            </div>`
          : `<button type="button" class="ap-theme ap-theme--add" data-ap-act="custom-theme" title="Build your own theme">
              <span class="ap-theme-sw"><b><svg class="icon"><use href="#i-plus" /></svg></b></span>
              <span class="ap-theme-name">Add custom theme</span>
            </button>`;
        const editor = custom
          ? `<div class="ap-custom-edit">${CUSTOM_PARTS.map(([k, label]) => `<label class="ap-custom-part"><span class="ap-custom-chip" style="background:${parts[k]}"><input type="color" value="${parts[k]}" data-ap-custom="${k}" aria-label="${label} colour" /></span><span class="ap-custom-text"><b>${label}</b><small>${parts[k].toUpperCase()}</small></span></label>`).join("")}</div>`
          : "";
        return `${editor}<div class="ap-themes">${addCard}${AP_THEMES.map((t) => `
          <button type="button" class="ap-theme${ap.theme === t.id ? " is-on" : ""}" data-ap-theme="${t.id}" aria-pressed="${ap.theme === t.id}">
            <span class="ap-theme-sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span>
            <span class="ap-theme-name">${escapeHtml(t.name)}</span>
          </button>`).join("")}</div>`;
      }
      case "fontGrid": {
        const cards = APP_FONTS.map(([id, name, family]) => `
          <button type="button" class="ap-font${value === id ? " is-on" : ""}" data-ap="uiFont" data-ap-val="${id}" title="${escapeHtml(id === "gotham" ? "Gotham (uses Montserrat if Gotham isn't installed)" : name)}" aria-label="${escapeHtml(name)}" aria-pressed="${value === id}">
            ${value === id ? '<span class="ap-font-check"><svg class="icon"><use href="#i-check" /></svg></span>' : ""}<b style="font-family:${escapeHtml(family)}">Aa</b><small style="font-family:${escapeHtml(family)}">${escapeHtml(name)}</small>
          </button>`).join("");
        const customCard = ap.customFont
          ? `<button type="button" class="ap-font${value === "custom" ? " is-on" : ""}" data-ap="uiFont" data-ap-val="custom" title="${escapeHtml(ap.customFont)}" aria-label="${escapeHtml(ap.customFont)}">${value === "custom" ? '<span class="ap-font-check"><svg class="icon"><use href="#i-check" /></svg></span>' : ""}<b style="font-family:'${escapeHtml(ap.customFont.replace(/'/g, ""))}', Inter">Aa</b></button>`
          : "";
        return `<div class="ap-fonts"><button type="button" class="ap-font ap-font--add" data-ap-act="custom-font" title="Use another font" aria-label="Use another font"><svg class="icon"><use href="#i-plus" /></svg></button>${cards}${customCard}</div>`;
      }
      case "select": {
        const label = (row.options.find(([v]) => v === value) || row.options[0])[1];
        return `<button type="button" class="ap-select" data-ap-select="${row.key}" aria-haspopup="listbox" aria-expanded="false"><span>${escapeHtml(label)}</span><svg class="icon"><use href="#i-chevron-down" /></svg></button>`;
      }
      case "color":
        return `<div class="ap-actions">
          <label class="ap-color" title="Pick a colour"><input type="color" value="${escapeHtml(value || "#2c2c35")}" data-ap="${row.key}" aria-label="${escapeHtml(row.label)}" /><span class="ap-color-chip${value ? "" : " is-empty"}" style="background:${value ? escapeHtml(value) : "transparent"}"></span></label>
          ${value ? `<button type="button" class="ap-btn" data-ap-act="clear-color" data-key="${row.key}"><svg class="icon"><use href="#i-x" /></svg>Default</button>` : ""}
        </div>`;
      case "bgTabs": {
        const tile = (mode, inner, label) => `<button type="button" class="ap-bgtile${ap.bgMode === mode ? " is-on" : ""}" data-ap="bgMode" data-ap-val="${mode}" aria-pressed="${ap.bgMode === mode}"><span class="ap-bgtile-box">${inner}</span><span>${label}</span></button>`;
        const pics = bgListGet().map((pic, i) => {
          const on = ap.bgMode === "image" && ap.bgActive === pic.id;
          return `<div class="ap-bgpic">
            <button type="button" class="ap-bgtile${on ? " is-on" : ""}" data-ap-act="bg-pick" data-id="${pic.id}" title="${escapeHtml(pic.name)}" aria-pressed="${on}"><span class="ap-bgtile-box"><span class="ap-bgtile-thumb" style="background-image:url('${pic.thumb}')"></span></span><span>Picture ${i + 1}</span></button>
            <button type="button" class="ap-bgpic-x" data-ap-act="bg-del" data-id="${pic.id}" title="Remove this picture" aria-label="Remove picture ${i + 1}"><svg class="icon"><use href="#i-x" /></svg></button>
          </div>`;
        }).join("");
        return `<div class="ap-bgtiles">
          ${tile("none", '<svg class="icon"><use href="#i-x" /></svg>', "None")}
          ${tile("lithium", '<img src="assets/lithium-logo.png" alt="" />', "Lithium")}
          ${pics}
          <label class="ap-bgtile" title="Add one or more pictures"><span class="ap-bgtile-box"><svg class="icon"><use href="#i-plus" /></svg></span><span>Add</span><input type="file" accept="image/*" multiple data-ap-image hidden /></label>
        </div>`;
      }
      case "music": {
        const playing = Boolean(apMusicEl() && !apMusicEl().paused);
        const add = ap.musicSource === "url"
          ? `<button type="button" class="ap-btn" data-ap-act="music-url"><svg class="icon"><use href="#i-plus" /></svg>Add link</button>`
          : `<label class="ap-btn"><svg class="icon"><use href="#i-plus" /></svg>Choose file<input type="file" accept="audio/*" data-ap-music hidden /></label>`;
        const track = ap.musicName
          ? `<div class="ap-track">
               <button type="button" class="icon-btn ap-track-play" data-ap-act="music-toggle" title="${playing ? "Pause" : "Play"}" aria-label="${playing ? "Pause" : "Play"}"><svg class="icon"><use href="${playing ? "#i-pause" : "#i-play"}" /></svg></button>
               <span class="ap-track-name">${escapeHtml(ap.musicName)}</span>
               <button type="button" class="icon-btn" data-ap-act="music-remove" title="Remove" aria-label="Remove track"><svg class="icon"><use href="#i-x" /></svg></button>
             </div>`
          : `<p class="ap-hint ap-track-empty">No music added yet.</p>`;
        return `<div class="ap-music">
          <div class="ap-music-bar">
            <div class="ap-seg" role="radiogroup">${[["file", "File"], ["url", "Link"]].map(([v, l]) => `<button type="button" role="radio" aria-checked="${ap.musicSource === v}" class="${ap.musicSource === v ? "is-on" : ""}" data-ap="musicSource" data-ap-val="${v}">${l}</button>`).join("")}</div>
            ${add}
          </div>
          ${track}
        </div>`;
      }
      case "syntaxGrid": {
        const card = (id, name) => {
          const t = id === "auto" ? autoSyntax() : SYNTAX[id];
          const line = (a, b, c) => `<span class="ap-syn-line"><i style="background:#${t[a]};width:34%"></i><i style="background:#${t[b]};width:42%"></i>${c ? `<i style="background:#${t[c]};width:14%"></i>` : ""}</span>`;
          return `<button type="button" class="ap-syn${value === id ? " is-on" : ""}" data-ap="syntax" data-ap-val="${id}" aria-pressed="${value === id}">
            <span class="ap-syn-prev" style="background:#${t.bg}">${line("keyword", "string")}${line("type", "identifier", "number")}${line("comment", "delimiter")}</span>
            <span class="ap-syn-name">${escapeHtml(name)}${value === id ? '<svg class="icon"><use href="#i-check" /></svg>' : ""}</span>
          </button>`;
        };
        let custom = "";
        if (value === "custom") {
          const tokens = customSyntax();
          custom = `<div class="ap-syn-custom">${SYNTAX_TOKENS.map((tok) => `
            <label class="ap-syn-tok"><input type="color" value="#${tokens[tok]}" data-ap-tok="${tok}" /><span>${tok}</span></label>`).join("")}</div>`;
        }
        return `<div class="ap-syns">
            <button type="button" class="ap-syn ap-syn--act${value === "custom" ? " is-on" : ""}" data-ap-act="syntax-build"><span class="ap-syn-prev"><svg class="icon"><use href="#i-plus" /></svg></span><span class="ap-syn-name">${value === "custom" ? "Custom (editing)" : "Build"}</span></button>
            <button type="button" class="ap-syn ap-syn--act" data-ap-act="syntax-import"><span class="ap-syn-prev"><svg class="icon"><use href="#i-upload" /></svg></span><span class="ap-syn-name">Import</span></button>
            ${SYNTAX_LIST.map(([id, name]) => card(id, name)).join("")}
          </div>${custom}`;
      }
      case "sidePick":
        return `<div class="ap-sides">${[["left", "Left"], ["right", "Right"]].map(([v, l]) => `
          <button type="button" class="ap-side${ap.sidebarSide === v ? " is-on" : ""}" data-ap="sidebarSide" data-ap-val="${v}" aria-pressed="${ap.sidebarSide === v}">
            <span class="ap-side-prev is-${v}"><i class="ap-side-panel"></i><i class="ap-side-lines"><b></b><b></b><b></b></i></span>
            <span>${l}</span>
          </button>`).join("")}</div>`;
      case "savedThemes": {
        const list = savedThemes();
        const chips = list.length
          ? `<div class="ap-saved-list">${list.map((t) => `<span class="ap-saved${ap.savedTheme === t.name ? " is-on" : ""}"><button type="button" data-ap-act="theme-load" data-name="${escapeHtml(t.name)}">${escapeHtml(t.name)}</button><button type="button" class="ap-saved-x" data-ap-act="theme-del" data-name="${escapeHtml(t.name)}" aria-label="Delete ${escapeHtml(t.name)}"><svg class="icon"><use href="#i-x" /></svg></button></span>`).join("")}</div>`
          : `<p class="ap-hint">No saved themes yet. Save one to switch back to it later.</p>`;
        const canUpdate = Boolean(ap.savedTheme && list.some((t) => t.name === ap.savedTheme));
        return `${chips}<div class="ap-tiles">
          <button type="button" class="ap-tile" data-ap-act="theme-save"><svg class="icon"><use href="#i-save" /></svg>Save</button>
          <button type="button" class="ap-tile" data-ap-act="theme-update"${canUpdate ? "" : " disabled"} title="${canUpdate ? `Overwrite ${escapeHtml(ap.savedTheme)}` : "Load a saved theme first"}"><svg class="icon"><use href="#i-refresh" /></svg>Update</button>
          <label class="ap-tile"><svg class="icon"><use href="#i-download" /></svg>Import<input type="file" accept=".json,application/json" data-ap-theme-file hidden /></label>
          <button type="button" class="ap-tile" data-ap-act="theme-export"><svg class="icon"><use href="#i-upload" /></svg>Export</button>
          <button type="button" class="ap-tile" data-ap-act="reset"><svg class="icon"><use href="#i-refresh" /></svg>Reset</button>
        </div>`;
      }
      default:
        return "";
    }
  }

  function apRowHtml(row) {
    return `<div class="ap-row${row.full ? " ap-row--full" : ""}" data-ap-row="${row.key}"${row.when ? ` data-ap-when="${row.when}"${ap[row.when] ? "" : " hidden"}` : ""}>
      ${row.icon ? `<svg class="icon sf-icon"><use href="${row.icon}" /></svg>` : ""}
      <div class="ap-text"><span class="ap-label">${escapeHtml(row.label)}</span>${row.hint ? `<span class="ap-hint">${escapeHtml(row.hint)}</span>` : ""}</div>
      <div class="ap-control">${apControl(row)}</div>
    </div>`;
  }

  function renderAppearance() {
    if (!apPage) return;
    apPage.innerHTML = AP_SECTIONS.map((section) => `
      <section class="ap-section">
        <p class="section-label">${escapeHtml(section.title)}</p>
        <div class="ap-list">
          ${(section.rows || []).map(apRowHtml).join("")}
          ${(section.groups || []).map((group) => `
            <details class="ap-group" data-ap-group="${group.id}"${apOpenGroups.has(group.id) ? " open" : ""}>
              <summary><svg class="icon ap-group-chev"><use href="#i-chevron-right" /></svg><strong>${escapeHtml(group.title)}</strong><span class="ap-hint">${escapeHtml(group.hint)}</span><span class="mc-count">${group.rows.length}</span></summary>
              <div class="ap-group-body">${group.rows.map(apRowHtml).join("")}</div>
            </details>`).join("")}
          ${section.footer || ""}
        </div>
      </section>`).join("");
    loadGridFonts();
  }

  function refreshApRow(key) {
    const host = apPage?.querySelector(`[data-ap-row="${key}"] .ap-control`);
    const spec = apAllRows().find((r) => r.key === key);
    if (host && spec) host.innerHTML = apControl(spec);
  }

  function setAppearance(key, raw, rerender = true) {
    if (!(key in AP_DEFAULTS)) return;
    const kind = typeof AP_DEFAULTS[key];
    let value = raw;
    if (kind === "number") value = Number(raw);
    if (kind === "boolean") value = Boolean(raw);
    if (kind === "number" && !Number.isFinite(value)) return;
    ap[key] = value;
    // Hand-picking colours turns the chosen preset into a custom theme.
    if ((key === "accent" || key === "base") && ap.theme !== "custom") ap.theme = "custom";
    saveAppearance();
    applyAppearance();
    if (rerender) {
      refreshApRow(key);
      if (key === "musicSource") refreshApRow("music");
      if (key === "accent" || key === "base") refreshApRow("theme");
    }
  }

  // Apply when the debounced range/colour input settles, so dragging stays smooth.
  let apInputTimer = 0;

  apPage?.addEventListener("toggle", (event) => {
    const group = event.target.closest?.("[data-ap-group]");
    if (!group) return;
    if (group.open) apOpenGroups.add(group.dataset.apGroup);
    else apOpenGroups.delete(group.dataset.apGroup);
  }, true);

  apPage?.addEventListener("click", async (event) => {
    const themeCard = event.target.closest("[data-ap-theme]");
    if (themeCard) {
      applyThemePreset(themeCard.dataset.apTheme);
      return;
    }

    const select = event.target.closest("[data-ap-select]");
    if (select) {
      if (ddOwner === select) {
        closeDropdown();
        return;
      }
      const key = select.dataset.apSelect;
      const spec = apAllRows().find((r) => r.key === key);
      if (!spec) return;
      openDropdown(select, spec.options, ap[key], (val) => {
        if (val === ap[key]) return;
        setAppearance(key, val);
        if (key === "buttonSound" && val !== "none") playButtonSound(val);
      });
      return;
    }

    const act = event.target.closest("[data-ap-act]");
    if (act) {
      const name = act.dataset.apAct;
      if (name === "reset") {
        if (!act.classList.contains("is-confirm")) {
          act.classList.add("is-confirm");
          act.lastChild.textContent = "Click again";
          return;
        }
        pauseMusic();
        for (const pic of bgListGet()) {
          try { await mediaDel(`bg:${pic.id}`); } catch { /* already gone */ }
        }
        ap = { ...AP_DEFAULTS };
        try { await mediaDel("music"); } catch { /* nothing stored */ }
        saveAppearance();
        applyAppearance();
        renderAppearance();
        toast("ok", "Appearance reset.");
      } else if (name === "bg-pick") {
        await selectBackground(act.dataset.id);
      } else if (name === "bg-del") {
        await deleteBackground(act.dataset.id);
        toast("ok", "Picture removed.");
      } else if (name === "clear-image") {
        ap.bgImage = "";
        if (ap.bgMode === "image") ap.bgMode = "none";
        saveAppearance();
        applyAppearance();
        refreshApRow("bgMode");
      } else if (name === "clear-color") {
        setAppearance(act.dataset.key, "");
      } else if (name === "docs") {
        await openDialog({
          title: "Appearance",
          body: "Themes recolour the whole app; light themes flip every surface. A background sits behind every panel, so lower Panel opacity to see more of it. Saved themes keep everything except your background picture and music. Customization holds the finer controls for colours, type, layout and the editor.",
          ok: "Got it",
        });
      } else if (name === "custom-font") {
        const value = await openDialog({ title: "Use another font", body: "Type the name of a font installed on this PC, or any Google Font (for example Outfit or Rubik).", ok: "Use font", textarea: ap.customFont || "" });
        if (value !== false && String(value).trim()) {
          ap.customFont = String(value).trim().slice(0, 60);
          setAppearance("uiFont", "custom");
          refreshApRow("uiFont");
        }
      } else if (name === "music-url") {
        const value = await openDialog({ title: "Add a music link", body: "Paste a Spotify, YouTube or YouTube Music link (song, album or playlist), or a direct https link to an audio file (mp3, ogg, wav).", ok: "Add", textarea: ap.musicKind && ap.musicKind !== "file" ? ap.musicUrl : "" });
        const url = String(value || "").trim();
        if (value === false || !url) return;
        if (!/^https:\/\//i.test(url) && !spotifyRef(url)) {
          toast("warn", "Use an https:// link.");
          return;
        }
        pauseMusic(false);
        const yt = youtubeRef(url);
        const sp = spotifyRef(url);
        ap.musicKind = sp ? "spotify" : yt ? "youtube" : "url";
        ap.musicUrl = url;
        let fileName = "";
        try {
          fileName = decodeURIComponent(url.split(/[?#]/)[0].split("/").pop() || "");
        } catch {
          fileName = "";
        }
        const service = sp ? "Spotify" : yt ? (/music\.youtube\.com/i.test(url) ? "YouTube Music" : "YouTube") : "";
        ap.musicName = service ? `${service} · ${sp ? sp.type : yt.list && !yt.id ? "playlist" : "video"}` : fileName || "Music link";
        // Swap in the real title once the service answers.
        if (service) {
          linkTitle(url).then((title) => {
            if (!title || ap.musicUrl !== url) return;
            ap.musicName = `${service} · ${title}`;
            saveAppearance();
            refreshApRow("music");
          });
        }
        saveAppearance();
        await loadMusic(true);
      } else if (name === "music-toggle") {
        const el = apMusicEl();
        if (el && !el.paused) pauseMusic();
        else playMusic();
      } else if (name === "music-remove") {
        pauseMusic();
        if (apMusic) {
          apMusic.file.removeAttribute("src");
          apMusic.url.removeAttribute("src");
          if (apMusic.yt) {
            apMusic.yt.removeAttribute("src");
            apMusic.yt = null;
          }
        }
        if (ap.musicKind === "file") {
          try { await mediaDel("music"); } catch { /* already gone */ }
        }
        ap.musicKind = "";
        ap.musicName = "";
        ap.musicUrl = "";
        saveAppearance();
        refreshApRow("music");
        updateVisualizer();
      } else if (name === "syntax-build") {
        if (ap.syntax !== "custom") {
          const base = ap.syntax === "auto" ? autoSyntax() : SYNTAX[ap.syntax] || SYNTAX.lithium;
          const seed = {};
          SYNTAX_TOKENS.forEach((tok) => { seed[tok] = base[tok]; });
          ap.syntaxCustom = JSON.stringify(seed);
        }
        setAppearance("syntax", "custom");
      } else if (name === "syntax-import") {
        const value = await openDialog({ title: "Import a syntax theme", body: "Paste a VS Code colour theme (.json), or Lithium token colours like {\"keyword\": \"#ff7a93\"}.", ok: "Import", textarea: "" });
        if (value === false || !String(value).trim()) return;
        try {
          const tokens = syntaxFromJson(parseLooseJson(value));
          if (!tokens) throw new Error("no tokens");
          ap.syntaxCustom = JSON.stringify(tokens);
          setAppearance("syntax", "custom");
          toast("ok", "Syntax theme imported.");
        } catch {
          toast("err", "That isn't a theme Lithium can read.");
        }
      } else if (name === "custom-theme") {
        // Start from the current look so nothing jumps.
        const parts = customThemeParts();
        ap.theme = "custom";
        ap.customBg = parts.bg;
        ap.tint = parts.surface;
        ap.customText = parts.text;
        saveAppearance();
        applyAppearance();
        refreshApRow("theme");
        toast("info", "Click any of the four colours to change it.");
      } else if (name === "theme-save") {
        const value = await openDialog({ title: "Save theme", body: "Give this look a name. Saving with an existing name replaces it.", ok: "Save", textarea: ap.savedTheme || "My theme" });
        const themeName = String(value || "").trim().slice(0, 40);
        if (value === false || !themeName) return;
        const list = savedThemes().filter((t) => t.name !== themeName);
        list.push({ name: themeName, appearance: themeSnapshot() });
        if (writeSavedThemes(list)) {
          ap.savedTheme = themeName;
          saveAppearance();
          refreshApRow("savedThemes");
          toast("ok", `Saved ${themeName}.`);
        }
      } else if (name === "theme-update") {
        const list = savedThemes();
        const entry = list.find((t) => t.name === ap.savedTheme);
        if (!entry) return;
        entry.appearance = themeSnapshot();
        if (writeSavedThemes(list)) {
          refreshApRow("savedThemes");
          toast("ok", `Updated ${entry.name}.`);
        }
      } else if (name === "theme-load") {
        const entry = savedThemes().find((t) => t.name === act.dataset.name);
        if (!entry) return;
        applyThemeData(entry.appearance);
        ap.savedTheme = entry.name;
        saveAppearance();
        applyAppearance();
        renderAppearance();
        toast("ok", `Loaded ${entry.name}.`);
      } else if (name === "theme-del") {
        const list = savedThemes().filter((t) => t.name !== act.dataset.name);
        if (writeSavedThemes(list)) {
          if (ap.savedTheme === act.dataset.name) ap.savedTheme = "";
          saveAppearance();
          refreshApRow("savedThemes");
        }
      } else if (name === "theme-export") {
        const payload = JSON.stringify({ lithiumTheme: 1, name: ap.savedTheme || "Lithium theme", appearance: themeSnapshot() }, null, 2);
        const fileName = `${(ap.savedTheme || "lithium-theme").replace(/[^\w -]+/g, "").trim() || "lithium-theme"}.json`;
        downloadText(fileName, payload);
        void copyText(payload, "Theme exported · also copied to the clipboard.");
      }
      return;
    }

    const control = event.target.closest("button[data-ap]");
    if (!control) return;
    const key = control.dataset.ap;
    if (control.classList.contains("ap-toggle")) {
      setAppearance(key, !ap[key]);
      return;
    }
    const raw = control.dataset.apVal;
    setAppearance(key, typeof AP_DEFAULTS[key] === "number" ? Number(raw) : raw);
  });

  apPage?.addEventListener("change", async (event) => {
    const image = event.target.closest("input[data-ap-image]");
    if (image?.files?.length) {
      const files = [...image.files];
      let lastId = "";
      let lastData = "";
      let added = 0;
      for (const file of files) {
        try {
          const data = await readImage(file);
          lastId = await storeBackground(data, file.name);
          lastData = data;
          added += 1;
        } catch {
          toast("err", file.size > 25 * 1024 * 1024 ? `${file.name} is over 25 MB.` : `${file.name} is not an image Lithium can read.`);
        }
      }
      if (added) {
        await selectBackground(lastId, lastData);
        toast("ok", added === 1 ? "Picture added." : `${added} pictures added.`);
      }
      return;
    }

    const music = event.target.closest("input[data-ap-music]");
    if (music?.files?.[0]) {
      const file = music.files[0];
      if (file.size > 60 * 1024 * 1024) {
        toast("warn", "That track is over 60 MB. Pick a smaller file.");
        return;
      }
      try {
        pauseMusic(false);
        await mediaPut("music", file);
        ap.musicKind = "file";
        ap.musicName = file.name;
        saveAppearance();
        await loadMusic(true);
        toast("ok", `Playing ${file.name}.`);
      } catch {
        toast("err", "Could not keep that track. Storage may be blocked.");
      }
      return;
    }

    const themeFile = event.target.closest("input[data-ap-theme-file]");
    if (themeFile?.files?.[0]) {
      try {
        const data = parseLooseJson(await themeFile.files[0].text());
        if (data && data.appearance && typeof data.appearance === "object") {
          applyThemeData(data.appearance);
          const themeName = String(data.name || "").trim().slice(0, 40);
          if (themeName) {
            const list = savedThemes().filter((t) => t.name !== themeName);
            list.push({ name: themeName, appearance: themeSnapshot() });
            writeSavedThemes(list);
            ap.savedTheme = themeName;
          }
          saveAppearance();
          applyAppearance();
          renderAppearance();
          toast("ok", themeName ? `Imported ${themeName}.` : "Theme imported.");
        } else {
          const tokens = syntaxFromJson(data);
          if (!tokens) throw new Error("unknown");
          ap.syntaxCustom = JSON.stringify(tokens);
          setAppearance("syntax", "custom");
          toast("ok", "Imported as a syntax theme.");
        }
      } catch {
        toast("err", "That file isn't a theme Lithium can read.");
      }
      themeFile.value = "";
      return;
    }

    // The custom theme colour is re-drawn once the picker closes.
    if (event.target.closest("input[data-ap-custom]")) refreshApRow("theme");
  });

  apPage?.addEventListener("input", (event) => {
    const part = event.target.closest("input[data-ap-custom]");
    if (part) {
      // Live preview while dragging; the swatches redraw once the picker closes.
      $$(`input[data-ap-custom="${part.dataset.apCustom}"]`, apPage).forEach((i) => {
        if (i !== part) i.value = part.value;
        const chip = i.closest(".ap-custom-chip, .ap-theme-part");
        if (chip) chip.style.background = part.value;
      });
      ap.theme = "custom";
      const v = part.value;
      if (part.dataset.apCustom === "bg") ap.customBg = v;
      else if (part.dataset.apCustom === "surface") ap.tint = v;
      else if (part.dataset.apCustom === "accent") ap.accent = v;
      else ap.customText = v;
      $$(`[data-ap-custom="${part.dataset.apCustom}"]`, apPage).forEach((i) => {
        const hex = i.closest(".ap-custom-part")?.querySelector("small");
        if (hex) hex.textContent = v.toUpperCase();
      });
      window.clearTimeout(apInputTimer);
      apInputTimer = window.setTimeout(() => {
        saveAppearance();
        applyAppearance();
      }, 60);
      return;
    }

    const tok = event.target.closest("input[data-ap-tok]");
    if (tok) {
      window.clearTimeout(apInputTimer);
      apInputTimer = window.setTimeout(() => {
        const tokens = customSyntax();
        tokens[tok.dataset.apTok] = tok.value.replace("#", "").toLowerCase();
        const keep = {};
        SYNTAX_TOKENS.forEach((t) => { keep[t] = tokens[t]; });
        setAppearance("syntaxCustom", JSON.stringify(keep), false);
      }, 60);
      return;
    }

    const input = event.target.closest("input[data-ap]");
    if (!input) return;
    const key = input.dataset.ap;
    if (input.type === "range") {
      const spec = apAllRows().find((r) => r.key === key);
      const label = input.parentElement.querySelector(".ap-val");
      if (label) label.textContent = `${input.value}${spec?.unit || ""}`;
    }
    window.clearTimeout(apInputTimer);
    // Never re-render while a colour picker is open: replacing the input
    // closes the picker. Only the swatches are updated in place.
    apInputTimer = window.setTimeout(() => {
      setAppearance(key, input.value, false);
      if (input.type === "color") {
        const custom = input.closest(".ap-swatch--custom");
        if (custom) {
          apPage.querySelectorAll(".ap-swatch").forEach((sw) => sw.classList.toggle("is-on", sw === custom));
          custom.style.setProperty("--sw", input.value);
        }
        const chip = input.closest(".ap-color")?.querySelector(".ap-color-chip");
        if (chip) {
          chip.style.background = input.value;
          chip.classList.remove("is-empty");
        }
      }
    }, input.type === "color" ? 40 : 30);
  });

  /* ---- title bar chrome, created once ---- */

  {
    const bar = document.querySelector(".titlebar");
    const brand = bar?.querySelector(".brand");
    brand?.querySelector(".brand-mark")?.insertAdjacentHTML("beforeend", '<svg class="brand-bolt" aria-hidden="true"><use href="#i-bolt" /></svg>');
    brand?.insertAdjacentHTML("beforeend", '<span class="brand-version" id="brandVersion">v1.0.2</span>');
    brand?.insertAdjacentHTML("afterend", `<div class="tb-arrows" id="tbArrows">
      <button type="button" class="icon-btn" data-hist="-1" title="Back" aria-label="Back"><svg class="icon"><use href="#i-chevron-left" /></svg></button>
      <button type="button" class="icon-btn" data-hist="1" title="Forward" aria-label="Forward"><svg class="icon"><use href="#i-chevron-right" /></svg></button>
    </div>`);
    bar?.querySelector(".mode-switch")?.insertAdjacentHTML("beforebegin", `<div class="tb-vis" id="tbVis" hidden aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <button type="button" class="tb-profile" id="tbProfile" title="Account" hidden><span class="avatar tb-avatar" id="tbAvatar"></span><span class="tb-name" id="tbName"></span></button>`);
    document.getElementById("tbArrows")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-hist]");
      if (button) goHistory(Number(button.dataset.hist));
    });
    document.getElementById("tbProfile")?.addEventListener("click", () => setHomePage("account"));

    // Back / forward history follows every view change.
    new MutationObserver(() => {
      const view = els.shell.dataset.view;
      if (apHist.moving) return;
      if (apHist.list[apHist.index] === view) return;
      apHist.list = apHist.list.slice(0, apHist.index + 1);
      apHist.list.push(view);
      if (apHist.list.length > 50) apHist.list.shift();
      apHist.index = apHist.list.length - 1;
      syncHistArrows();
    }).observe(els.shell, { attributes: true, attributeFilter: ["data-view"] });
    apHist.list = [els.shell.dataset.view || "workspace"];
    apHist.index = 0;
  }

  // Focus drives "solid when focused", "pause when unfocused" and music.
  {
    const root = document.documentElement;
    const holdBg = () => root.classList.toggle("ap-bg-hold", (ap.pauseUnfocused && root.classList.contains("ap-blurred")) || (ap.pauseTyping && root.classList.contains("ap-typing")));
    root.classList.toggle("ap-blurred", !document.hasFocus());
    window.addEventListener("blur", () => {
      root.classList.add("ap-blurred");
      holdBg();
      const el = apMusicEl();
      if (ap.musicFocusOnly && el && !el.paused) {
        apMusic.wasPlaying = true;
        pauseMusic(false);
      }
    });
    window.addEventListener("focus", () => {
      root.classList.remove("ap-blurred");
      holdBg();
      if (ap.musicFocusOnly && apMusic?.wasPlaying) {
        apMusic.wasPlaying = false;
        playMusic();
      }
    });
    let typingTimer = 0;
    document.addEventListener("keydown", (event) => {
      if (!ap.pauseTyping || !event.target.closest?.("#editorView")) return;
      root.classList.add("ap-typing");
      holdBg();
      window.clearTimeout(typingTimer);
      typingTimer = window.setTimeout(() => {
        root.classList.remove("ap-typing");
        holdBg();
      }, 1200);
    }, true);
    document.addEventListener("pointerdown", (event) => {
      if (ap.buttonSound === "none") return;
      if (event.target.closest("button, [role='button'], [role='switch'], [role='radio'], .page-item, label.ap-btn, label.ap-tile")) playButtonSound(ap.buttonSound);
    }, true);
  }

  renderAppearance();
  applyAppearance();

  // The active gallery picture comes back from IndexedDB.
  if (ap.bgActive && !ap.bgImage) void selectBackground(ap.bgActive);

  // A picture from an older build becomes the first gallery entry.
  if (ap.bgImage && !bgListGet().length) {
    storeBackground(ap.bgImage, "Picture").then((id) => {
      ap.bgActive = id;
      saveAppearance();
      refreshApRow("bgMode");
    }).catch(() => {});
  }

  // Music picks up where it left off; the startup tab opens once.
  if (ap.musicKind) void loadMusic(ap.musicPlaying);
  window.setTimeout(() => {
    if (ap.startupTab && ap.startupTab !== "editor") {
      document.querySelector(`.app-nav [data-nav="${ap.startupTab}"]`)?.click();
    }
  }, 0);

  /* ---- Explorer sidebar: drag its edge to resize ----
     Same idea as the panel above the terminal: a thin handle with a small
     grip that lights up on hover. The width is the Appearance setting, so
     the slider and the handle always agree. */

  const explorer = $(".sidebar");
  const SIDEBAR_MIN = 200;
  const SIDEBAR_MAX = 420;
  if (explorer) {
    const handle = document.createElement("div");
    handle.className = "sidebar-resizer";
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-orientation", "vertical");
    handle.setAttribute("aria-label", "Resize sidebar");
    handle.tabIndex = 0;
    handle.title = "Drag to resize · double-click to reset";
    handle.innerHTML = `<span class="sidebar-grip" aria-hidden="true"></span>`;
    explorer.append(handle);

    const root = document.documentElement;
    let dragging = false;
    let frame = 0;
    let pending = ap.sidebarWidth;

    const clampWidth = (value) => Math.round(Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, value)));
    const showWidth = (value) => {
      pending = clampWidth(value);
      root.style.setProperty("--explorer-w", `${pending}px`);
      if (!frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          window.dispatchEvent(new Event("resize"));
        });
      }
    };
    const commit = () => {
      root.style.removeProperty("--explorer-w");
      setAppearance("sidebarWidth", pending);
    };

    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragging = true;
      handle.setPointerCapture(event.pointerId);
      handle.classList.add("is-dragging");
      document.body.classList.add("is-resizing-sidebar");
    });

    handle.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const box = explorer.getBoundingClientRect();
      const onRight = root.classList.contains("ap-side-right");
      showWidth(onRight ? box.right - event.clientX : event.clientX - box.left);
    });

    const stop = () => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove("is-dragging");
      document.body.classList.remove("is-resizing-sidebar");
      commit();
    };
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
    handle.addEventListener("lostpointercapture", stop);

    handle.addEventListener("dblclick", () => {
      pending = AP_DEFAULTS.sidebarWidth;
      commit();
    });

    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const onRight = root.classList.contains("ap-side-right");
      const grow = (event.key === "ArrowRight") !== onRight;
      pending = clampWidth(ap.sidebarWidth + (grow ? 10 : -10));
      commit();
    });
  }

  /* ----------------------------------------------------------
     Settings forms: Client and Window

     Both pages are drawn from the specs below and saved to localStorage.
     The desktop build also writes them to %LOCALAPPDATA%\Lithium\settings.json
     (save_settings) so the injector and module can read the client options.
     The UI itself handles: launch on start, auto inject, inject timeout,
     multi instance, client labels, console redirection and clearing output,
     and every Window option.
     ---------------------------------------------------------- */

  const CLIENT_KEY = "lithium.client.v1";
  const WINDOW_KEY = "lithium.window.v1";

  const CLIENT_SPEC = [
    {
      title: "Injection",
      rows: [
        { key: "launchOnStart", icon: "#i-play", label: "Launch the game on start", hint: "Open the game when Lithium starts.", type: "toggle", def: false },
        { key: "autoInject", icon: "#i-syringe", label: "Auto inject", hint: "Inject as soon as a game client has loaded.", type: "toggle", def: false },
        { key: "skipVersionCheck", icon: "#i-arrow-right", label: "Skip version check", hint: "Inject even when this client version is not the supported one.", type: "toggle", def: false },
        { key: "injectTimeout", icon: "#i-clock", label: "Inject timeout", hint: "How long to wait for the module before giving up.", type: "range", min: 10, max: 180, step: 5, unit: "s", def: 60 },
        { key: "autoExecute", icon: "#i-folder-open", label: "Auto execute", hint: "Run the Auto-Execute folder after every inject.", type: "toggle", def: true },
        { key: "internalUi", icon: "#i-eye", label: "In-game UI", hint: "Lithium's overlay inside the game.", type: "toggle", def: true, keybind: "internalUiKey" },
        { key: "antiAfk", icon: "#i-clock", label: "Anti-AFK", hint: "Stop the game from disconnecting you for being idle.", type: "toggle", def: true },
      ],
    },
    {
      title: "Clients",
      rows: [
        { key: "multiInstance", icon: "#i-layers", label: "Multi Instance", hint: "Inject into more than one game client at once.", type: "toggle", def: true },
        { key: "instanceLabel", icon: "#i-users", label: "Client names", hint: "How clients are labelled in the clients list.", type: "select", def: "username",
          options: [["username", "Username"], ["display", "Display name"], ["pid", "Process ID"]] },
        { key: "trimRam", icon: "#i-memory", label: "Auto trim RAM", hint: "Free each client's memory on a timer. Best for idle clients; the one you play in may hitch.", type: "toggle", def: false },
      ],
    },
    {
      title: "Console",
      rows: [
        { key: "consoleRedirect", icon: "#i-terminal", label: "Console redirection", hint: "Show the game client's console in the Game Output panel.", type: "toggle", def: true },
        { key: "clearOutput", icon: "#i-eraser", label: "Clear output when", hint: "Empty the Game Output panel when you leave a game, or only when the client closes.", type: "select", def: "close",
          options: [["leave", "Leaving a game"], ["close", "Client closes"], ["never", "Never"]] },
        { key: "streams", icon: "#i-terminal", label: "Captured streams", hint: "Which console messages are captured.", type: "select", def: "all",
          options: [["all", "All streams"], ["output", "Output only"], ["warn", "Warnings and errors"], ["error", "Errors only"]] },
      ],
    },
    {
      title: "Security",
      rows: [
        { key: "promptPurchases", icon: "#i-cart", label: "Ask before purchases", hint: "Confirm before a script can open a Robux purchase prompt.", type: "toggle", def: true },
        { key: "blockVulns", icon: "#i-shield", label: "Block dangerous functions", hint: "Stop scripts from calling functions that can harm your account or PC.", type: "select", def: "all",
          options: [["all", "All blocked"], ["off", "Off"]] },
      ],
    },
  ];

  const WINDOW_SPEC = [
    {
      title: "Window",
      rows: [
        { key: "alwaysOnTop", icon: "#i-arrow-up", label: "Always on top", hint: "Keep Lithium above other windows.", type: "toggle", def: false },
        { key: "captureProtect", icon: "#i-eye-off", label: "Hide from screen capture", hint: "Lithium shows up black in screenshots, recordings and streams.", type: "toggle", def: false },
        { key: "saveSize", icon: "#i-save", label: "Remember window size", hint: "Reopen at the size you left it.", type: "toggle", def: false },
        { key: "resizable", icon: "#i-expand", label: "Window resizing", hint: "Allow the window to be resized.", type: "toggle", def: true },
        { key: "trayOnClose", icon: "#i-tray", label: "Close to tray", hint: "Closing hides Lithium in the system tray instead of quitting.", type: "toggle", def: false },
      ],
    },
    {
      title: "Startup",
      rows: [
        { key: "startOnBoot", icon: "#i-power", label: "Start with Windows", hint: "Open Lithium when you sign in to Windows.", type: "toggle", def: false },
      ],
    },
  ];

  function specDefaults(spec, extra = {}) {
    const out = { ...extra };
    spec.forEach((section) => section.rows.forEach((row) => {
      out[row.key] = row.def;
    }));
    return out;
  }

  function loadForm(key, defaults) {
    const values = { ...defaults };
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && typeof saved === "object") {
        Object.keys(defaults).forEach((name) => {
          if (saved[name] !== undefined && typeof saved[name] === typeof defaults[name]) values[name] = saved[name];
        });
      }
    } catch {
      /* corrupt or blocked storage */
    }
    return values;
  }

  const CLIENT_DEFAULTS = specDefaults(CLIENT_SPEC, { internalUiKey: "Insert" });
  const WINDOW_DEFAULTS = specDefaults(WINDOW_SPEC, { width: 0, height: 0 });
  const cs = loadForm(CLIENT_KEY, CLIENT_DEFAULTS);
  const ws = loadForm(WINDOW_KEY, WINDOW_DEFAULTS);

  function clientSetting(key) {
    return key in cs ? cs[key] : CLIENT_DEFAULTS[key];
  }

  function clientNameFor(client) {
    const mode = clientSetting("instanceLabel");
    if (mode === "pid" && client.pid) return `PID ${client.pid}`;
    if (mode === "display") return client.displayName || client.username || "game client";
    return client.username || client.displayName || "game client";
  }

  let outputMark = "";
  function clearOutputPanel() {
    outputMark = state.outputLines?.[state.outputLines.length - 1] || "";
    state.outputLines = [];
    if (state.panel === "output") renderPanel();
  }

  function persistForm(name, key, values) {
    try {
      localStorage.setItem(key, JSON.stringify(values));
    } catch {
      /* storage blocked */
    }
    if (isDesktop) {
      invokeCommand("save_settings", { section: name, settings: values }).catch(() => {});
    }
  }

  /* ---- dropdown for select rows ----
     Anchored under its field and at least as wide, opens upward when there
     is no room below, closes on a second click, outside click, Escape,
     scroll or resize, and works from the keyboard (arrows, Enter, Escape). */

  const ddMenu = document.createElement("div");
  ddMenu.className = "ap-dropdown";
  ddMenu.setAttribute("role", "listbox");
  ddMenu.hidden = true;
  document.body.append(ddMenu);
  let ddOwner = null;
  let ddPick = null;
  let ddIndex = 0;
  let ddOptions = [];

  function closeDropdown(focusOwner = false) {
    if (!ddOwner) return;
    const owner = ddOwner;
    owner.setAttribute("aria-expanded", "false");
    owner.classList.remove("is-open");
    ddOwner = null;
    ddPick = null;
    ddMenu.hidden = true;
    if (focusOwner) owner.focus();
  }

  function highlightOption(index) {
    const items = $$(".ap-option", ddMenu);
    if (!items.length) return;
    ddIndex = (index + items.length) % items.length;
    items.forEach((item, n) => item.classList.toggle("is-hover", n === ddIndex));
  }

  function openDropdown(button, options, current, onPick) {
    closeDropdown();
    closeMenu();
    ddOwner = button;
    ddPick = onPick;
    ddOptions = options;
    button.setAttribute("aria-expanded", "true");
    button.classList.add("is-open");

    ddMenu.innerHTML = options
      .map(([val, label], index) => `
        <button type="button" role="option" class="ap-option${val === current ? " is-selected" : ""}" aria-selected="${val === current}" data-dd="${index}">
          <span>${escapeHtml(label)}</span><svg class="icon"><use href="#i-check" /></svg>
        </button>`)
      .join("");
    ddMenu.hidden = false;

    const box = button.getBoundingClientRect();
    const width = Math.max(box.width, 170);
    ddMenu.style.minWidth = `${width}px`;
    const height = ddMenu.offsetHeight;
    let top = box.bottom + 6;
    let fromBelow = true;
    if (top + height > window.innerHeight - 8) {
      top = box.top - height - 6;
      fromBelow = false;
    }
    ddMenu.classList.toggle("is-above", !fromBelow);
    ddMenu.style.top = `${Math.max(8, top)}px`;
    ddMenu.style.left = `${Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8))}px`;
    highlightOption(Math.max(0, options.findIndex(([val]) => val === current)));
  }

  ddMenu.addEventListener("click", (event) => {
    const item = event.target.closest("[data-dd]");
    if (!item) return;
    const option = ddOptions[Number(item.dataset.dd)];
    const pick = ddPick;
    closeDropdown(true);
    if (option) pick?.(option[0]);
  });
  ddMenu.addEventListener("mousemove", (event) => {
    const item = event.target.closest("[data-dd]");
    if (item) highlightOption(Number(item.dataset.dd));
  });

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (ddOwner && !ddMenu.contains(event.target) && !ddOwner.contains(event.target)) closeDropdown();
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (!ddOwner) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeDropdown(true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        highlightOption(ddIndex + (event.key === "ArrowDown" ? 1 : -1));
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        $$(".ap-option", ddMenu)[ddIndex]?.click();
      } else if (event.key === "Tab") {
        closeDropdown();
      }
    },
    true,
  );
  window.addEventListener("resize", () => closeDropdown());
  window.addEventListener("blur", () => closeDropdown());
  document.addEventListener("scroll", (event) => {
    if (!ddMenu.contains(event.target)) closeDropdown();
  }, true);

  /* ---- rendering ---- */

  const optionLabel = (row, value) => (row.options.find(([val]) => val === value) || row.options[0])[1];

  function formControl(row, values) {
    const value = values[row.key];
    if (row.type === "toggle") {
      const key = row.keybind
        ? `<button type="button" class="ap-key" data-sf-key="${row.keybind}" title="Change the key">${escapeHtml(values[row.keybind])}</button>`
        : "";
      return `${key}<button type="button" class="ap-toggle${value ? " is-on" : ""}" role="switch" aria-checked="${value}" data-sf="${row.key}" aria-label="${escapeHtml(row.label)}"><span></span></button>`;
    }
    if (row.type === "range") {
      return `<div class="ap-range-wrap"><input class="ap-range" type="range" min="${row.min}" max="${row.max}" step="${row.step}" value="${value}" data-sf="${row.key}" aria-label="${escapeHtml(row.label)}" /><span class="ap-val">${value}${row.unit || ""}</span></div>`;
    }
    if (row.type === "action") {
      return `<button type="button" class="sf-action${row.danger ? " is-danger" : ""}" data-sf-action="${row.key}">${escapeHtml(row.button)}</button>`;
    }
    if (row.type === "position") {
      return `<div class="sf-pos" role="radiogroup" aria-label="${escapeHtml(row.label)}">${row.options
        .map(([val, label]) => `<button type="button" class="sf-pos-opt${value === val ? " is-on" : ""}" role="radio" aria-checked="${value === val}" data-sf-pick="${row.key}" data-val="${val}"><span class="sf-pos-screen"><i class="sf-pos-toast is-${val}"></i></span><span>${escapeHtml(label)}</span></button>`)
        .join("")}</div>`;
    }
    if (row.type === "fonts") {
      return `<div class="sf-fonts" role="radiogroup" aria-label="${escapeHtml(row.label)}">${row.options
        .map(([val, label, family]) => `<button type="button" class="sf-font${value === val ? " is-on" : ""}" role="radio" aria-checked="${value === val}" title="${escapeHtml(label)}" data-sf-pick="${row.key}" data-val="${val}">${value === val ? '<span class="sf-font-check"><svg class="icon"><use href="#i-check" /></svg></span>' : ""}<b style="font-family:${escapeHtml(family)}">Aa</b><small>${escapeHtml(label)}</small></button>`)
        .join("")}</div>`;
    }
    if (row.type === "select") {
      return `<button type="button" class="ap-select" data-sf-select="${row.key}" aria-haspopup="listbox" aria-expanded="false"><span>${escapeHtml(optionLabel(row, value))}</span><svg class="icon"><use href="#i-chevron-down" /></svg></button>`;
    }
    return "";
  }

  function renderForm(page, spec, values) {
    if (!page) return;
    page.innerHTML = spec
      .map((section) => `
        <section class="ap-section">
          <p class="section-label">${escapeHtml(section.title)}</p>
          <div class="ap-list">${section.rows
            .map((row) => `
              <div class="ap-row" data-sf-row="${row.key}" data-sf-type="${row.type}">
                <svg class="icon sf-icon"><use href="${row.icon}" /></svg>
                <div class="ap-text"><span class="ap-label">${escapeHtml(row.label)}</span>${row.hint ? `<span class="ap-hint">${escapeHtml(row.hint)}</span>` : ""}</div>
                <div class="ap-control">${formControl(row, values)}</div>
              </div>`)
            .join("")}</div>
        </section>`)
      .join("");
  }

  function bindForm(page, spec, values, name, storageKey, onChange) {
    if (!page) return;
    const rowFor = (key) => spec.flatMap((section) => section.rows).find((row) => row.key === key);
    const refresh = (key) => {
      const row = rowFor(key);
      const host = page.querySelector(`[data-sf-row="${key}"] .ap-control`);
      if (row && host) host.innerHTML = formControl(row, values);
    };
    const set = (key, value) => {
      values[key] = value;
      persistForm(name, storageKey, values);
      onChange(key, value);
    };

    page.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-sf-pick]");
      if (pick) {
        set(pick.dataset.sfPick, pick.dataset.val);
        refresh(pick.dataset.sfPick);
        return;
      }

      const action = event.target.closest("[data-sf-action]");
      if (action) {
        onChange("__action", action.dataset.sfAction);
        return;
      }

      const toggle = event.target.closest(".ap-toggle[data-sf]");
      if (toggle) {
        set(toggle.dataset.sf, !values[toggle.dataset.sf]);
        refresh(toggle.dataset.sf);
        return;
      }

      const select = event.target.closest("[data-sf-select]");
      if (select) {
        // A second click on the same field closes it.
        if (ddOwner === select) {
          closeDropdown();
          return;
        }
        const row = rowFor(select.dataset.sfSelect);
        openDropdown(select, row.options, values[row.key], (val) => {
          if (val === values[row.key]) return;
          set(row.key, val);
          const label = select.querySelector("span");
          if (label) label.textContent = optionLabel(row, val);
        });
        return;
      }

      const keyButton = event.target.closest("[data-sf-key]");
      if (keyButton) {
        keyButton.textContent = "Press a key…";
        keyButton.classList.add("is-listening");
        const capture = (keyEvent) => {
          keyEvent.preventDefault();
          keyEvent.stopPropagation();
          document.removeEventListener("keydown", capture, true);
          if (keyEvent.key !== "Escape") {
            const label = keyEvent.key.length === 1 ? keyEvent.key.toUpperCase() : keyEvent.key === " " ? "Space" : keyEvent.key;
            set(keyButton.dataset.sfKey, label);
          }
          refresh(rowFor("internalUi") ? "internalUi" : keyButton.dataset.sfKey);
        };
        document.addEventListener("keydown", capture, true);
      }
    });

    page.addEventListener("input", (event) => {
      const input = event.target.closest("input[data-sf]");
      if (!input) return;
      const row = rowFor(input.dataset.sf);
      const label = input.parentElement.querySelector(".ap-val");
      if (label) label.textContent = `${input.value}${row?.unit || ""}`;
    });
    page.addEventListener("change", (event) => {
      const input = event.target.closest("input[data-sf]");
      if (input) set(input.dataset.sf, Number(input.value));
    });
  }

  /* ---- client behaviour handled by the UI ---- */

  function onClientChange(key, value) {
    if (key === "instanceLabel") {
      renderClients(true);
      syncStatusMenu();
    }
    if (key === "consoleRedirect" || key === "streams") void refreshOutput();
    if (key === "autoInject" && value) toast("info", "Lithium will inject when a game client has loaded.");
  }

  let autoSeenAt = 0;
  let autoTried = false;
  function autoInjectCheck(status) {
    if (!clientSetting("autoInject") || !isDesktop) return;
    if (!status.robloxOpen) {
      autoSeenAt = 0;
      autoTried = false;
      return;
    }
    if (status.injected || autoTried || injecting) return;
    if (!autoSeenAt) autoSeenAt = Date.now();
    // Give the game a few seconds to load before attaching.
    if (Date.now() - autoSeenAt < 8000) return;
    autoTried = true;
    log("info", "auto inject · game client detected");
    void toggleInject();
  }

  if (isDesktop && clientSetting("launchOnStart")) {
    window.setTimeout(async () => {
      try {
        const status = await invokeCommand("injection_status");
        if (!status.robloxOpen) {
          log("info", "launch on start · opening the game");
          await invokeCommand("launch_client", { slug: "roblox" });
        }
      } catch (error) {
        log("warn", `could not launch the game · ${error}`);
      }
    }, 1500);
  }

  /* ---- window behaviour ---- */

  async function applyWindowSetting(key) {
    if (!isDesktop) return;
    try {
      if (key === "alwaysOnTop") await desktopWindow.setAlwaysOnTop(ws.alwaysOnTop);
      if (key === "captureProtect") await desktopWindow.setContentProtected(ws.captureProtect);
      if (key === "resizable") await desktopWindow.setResizable(ws.resizable);
      if (key === "trayOnClose") await appCommand("set_tray", { enabled: ws.trayOnClose }, "Close to tray");
      if (key === "startOnBoot") await appCommand("set_start_on_boot", { enabled: ws.startOnBoot }, "Start with Windows");
    } catch (error) {
      toast("err", `Could not apply that setting: ${error}`);
    }
  }

  function onWindowChange(key, value) {
    if (!isDesktop) {
      toast("info", "Window settings apply in the desktop app.");
      return;
    }
    if (key === "saveSize" && value) rememberSize();
    void applyWindowSetting(key);
  }

  let sizeTimer = 0;
  async function rememberSize() {
    if (!isDesktop || !ws.saveSize) return;
    try {
      if (await desktopWindow.isMaximized()) return;
    } catch {
      /* keep going */
    }
    ws.width = Math.round(window.innerWidth);
    ws.height = Math.round(window.innerHeight);
    persistForm("window", WINDOW_KEY, ws);
  }
  window.addEventListener("resize", () => {
    window.clearTimeout(sizeTimer);
    sizeTimer = window.setTimeout(rememberSize, 400);
  });

  if (isDesktop) {
    ["alwaysOnTop", "captureProtect", "resizable", "trayOnClose"].forEach((key) => {
      // Only settings changed from their default need pushing to the window.
      if (ws[key] !== WINDOW_DEFAULTS[key]) void applyWindowSetting(key);
    });
    if (ws.saveSize && ws.width >= 960 && ws.height >= 600 && tauri?.dpi?.LogicalSize) {
      desktopWindow.setSize(new tauri.dpi.LogicalSize(ws.width, ws.height)).catch(() => {});
    }
    // The registry is the truth for start-on-boot.
    invokeCommand("start_on_boot_enabled")
      .then((enabled) => {
        if (typeof enabled === "boolean" && enabled !== ws.startOnBoot) {
          ws.startOnBoot = enabled;
          persistForm("window", WINDOW_KEY, ws);
          renderForm(windowPage, WINDOW_SPEC, ws);
        }
      })
      .catch(() => {});
  }

  const clientPage = $("#settingsClient");
  const windowPage = $("#settingsWindow");
  renderForm(clientPage, CLIENT_SPEC, cs);
  renderForm(windowPage, WINDOW_SPEC, ws);
  bindForm(clientPage, CLIENT_SPEC, cs, "client", CLIENT_KEY, onClientChange);
  bindForm(windowPage, WINDOW_SPEC, ws, "window", WINDOW_KEY, onWindowChange);
  if (isDesktop) persistForm("client", CLIENT_KEY, cs);

  /* ----------------------------------------------------------
     Settings: Behavior, Terminal and Editor

     Values live in localStorage (one key per page) and, through
     persistForm → save_settings, in the desktop settings file.
     pref() can be read from anywhere, even during boot before these
     pages are drawn, so it goes straight to storage until they are.
     ---------------------------------------------------------- */

  var prefLive = {};
  var prefStored = {};

  function prefDefaults(store) {
    if (store === "behavior") {
      return {
        streamerMode: false, streamerBanner: true, streamerAuto: true, autoSave: false,
        confirmClose: false, saveTabs: true, restoreScroll: true, confirmClear: true, confirmDelete: true,
        expiryWarn: true, expiryWarnMins: 10,
        notify: true, winNotify: "off", notifyDuration: 3, notifySound: false, notifyTypes: "all",
        notifySize: 2, notifyPos: "br", uninstallOnClose: false,
      };
    }
    if (store === "terminal") {
      return { hideTerminal: false, autoOpen: false, pinTerminal: false, terminalOpacity: 100, clearOnDisconnect: false, maxLines: 1000 };
    }
    return {
      minimap: true, executorWarnings: true, folding: true, smoothScrolling: true, stickyScroll: false,
      scrollPastEnd: false, tabPreview: false, welcomeTab: true,
      defaultContent: "-- Untitled buffer\n-- Press Ctrl+Enter to execute\n\n",
      renderWhitespace: "none", autoIndent: "full", luauIndent: true, statusBar: true, fullPath: true, dynamicTabs: true,
      intellisense: true, luauLsp: true, autoRuntime: true, runtimeNodeLimit: 250000, diagnosticPopups: true, hoverPopups: true,
      formatOnPaste: false, insertSpaces: true, wordWrap: "off", minimapSide: "right", cursorStyle: "line",
      cursorBlinking: "smooth", matchBrackets: "always", bracketColors: true,
      fontFamily: "jetbrains", fontSize: 13, lineHeight: 21, ligatures: true, letterSpacing: 0, zoomMin: 10, zoomMax: 24,
    };
  }

  const PREF_KEYS = { behavior: "lithium.behavior.v1", terminal: "lithium.terminal.v1", editor: "lithium.editor.v1" };

  function pref(store, key) {
    const live = prefLive[store];
    if (live && key in live) return live[key];
    if (!prefStored[store]) {
      try {
        prefStored[store] = JSON.parse(localStorage.getItem(`lithium.${store}.v1`) || "null") || {};
      } catch {
        prefStored[store] = {};
      }
    }
    const def = prefDefaults(store)[key];
    const saved = prefStored[store][key];
    return saved !== undefined && typeof saved === typeof def ? saved : def;
  }

  const BD = prefDefaults("behavior");
  const TD = prefDefaults("terminal");
  const ED = prefDefaults("editor");

  const BEHAVIOR_SPEC = [
    {
      title: "Windows",
      rows: [
        { key: "defender", icon: "#i-shield", label: "Exclude from Windows Defender", hint: "Exclude Lithium's own folders from Defender so its files don't get deleted automatically.", type: "action", button: "Exclude" },
      ],
    },
    {
      title: "Application",
      rows: [
        { key: "streamerMode", icon: "#i-eye-off", label: "Streamer Mode", hint: "Blur usernames, IDs, avatars and keys until hovered.", type: "toggle", def: BD.streamerMode },
        { key: "streamerBanner", icon: "#i-eye-off", label: "Show Streamer Mode banner", hint: "Display a banner while Streamer Mode is active.", type: "toggle", def: BD.streamerBanner },
        { key: "streamerAuto", icon: "#i-monitor", label: "Auto-enable while recording", hint: "Turn Streamer Mode on automatically when OBS or other capture software is running.", type: "toggle", def: BD.streamerAuto },
        { key: "autoSave", icon: "#i-save", label: "Auto Save", hint: "Save scripts from your library back to disk while you type.", type: "toggle", def: BD.autoSave },
        { key: "confirmClose", icon: "#i-alert", label: "Confirm on close", hint: "Ask before closing a tab with Ctrl+W or the tab menu. The × always closes straight away.", type: "toggle", def: BD.confirmClose },
        { key: "saveTabs", icon: "#i-save", label: "Save tabs on exit", hint: "Restore open tabs when you reopen Lithium.", type: "toggle", def: BD.saveTabs },
        { key: "restoreScroll", icon: "#i-file", label: "Restore scroll position", hint: "Remember the scroll and cursor position when switching tabs.", type: "toggle", def: BD.restoreScroll },
        { key: "confirmClear", icon: "#i-eraser", label: "Confirm clear", hint: "Ask before clearing the editor content.", type: "toggle", def: BD.confirmClear },
        { key: "confirmDelete", icon: "#i-trash", label: "Confirm file delete", hint: "Ask before deleting a script or folder in the explorer.", type: "toggle", def: BD.confirmDelete },
      ],
    },
    {
      title: "Account",
      rows: [
        { key: "expiryWarn", icon: "#i-alert", label: "Plan expiry warning", hint: "Show a reminder before your plan runs out.", type: "toggle", def: BD.expiryWarn },
        { key: "expiryWarnMins", icon: "#i-clock", label: "Warn before", hint: "How many minutes before expiry to warn you.", type: "range", min: 5, max: 120, step: 5, unit: " min", def: BD.expiryWarnMins },
      ],
    },
    {
      title: "Notifications",
      rows: [
        { key: "notify", icon: "#i-bell", label: "Notifications", hint: "Show success and error notifications.", type: "toggle", def: BD.notify },
        { key: "winNotify", icon: "#i-monitor", label: "Windows notifications", hint: "Also show notifications in the Windows notification centre.", type: "select", def: BD.winNotify,
          options: [["off", "Off"], ["errors", "Warnings & errors"], ["all", "All"]] },
        { key: "notifyDuration", icon: "#i-clock", label: "Notification duration", hint: "How long notifications stay visible.", type: "range", min: 1, max: 10, step: 1, unit: "s", def: BD.notifyDuration },
        { key: "notifySound", icon: "#i-volume", label: "Notification sound", hint: "Play a sound when a notification appears.", type: "toggle", def: BD.notifySound },
        { key: "notifyTypes", icon: "#i-bell", label: "Notification types", hint: "Choose which notifications you receive.", type: "select", def: BD.notifyTypes,
          options: [["all", "All types"], ["results", "Success, warnings & errors"], ["problems", "Warnings & errors"], ["errors", "Errors only"]] },
        { key: "notifySize", icon: "#i-expand", label: "Notification size", hint: "Adjust the size of notifications.", type: "range", min: 1, max: 3, step: 1, unit: "", def: BD.notifySize },
        { key: "notifyPos", icon: "#i-grid", label: "Notification position", hint: "Choose where notifications appear on screen.", type: "position", def: BD.notifyPos,
          options: [["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]] },
      ],
    },
    {
      title: "Help",
      rows: [
        { key: "welcome", icon: "#i-launch", label: "Welcome page", hint: "Open the Welcome page again.", type: "action", button: "Open" },
      ],
    },
    {
      title: "Data & cache",
      rows: [
        { key: "uninstallOnClose", icon: "#i-power", label: "Uninstall Lithium files on close", hint: "Delete the app files on exit so the next launch downloads them again.", type: "toggle", def: BD.uninstallOnClose },
        { key: "repair", icon: "#i-wrench", label: "Repair Lithium", hint: "Download Lithium's files again to fix a broken install.", type: "action", button: "Repair" },
        { key: "reset", icon: "#i-refresh", label: "Reset & clear data", hint: "Reset every setting to its default and clear saved app data.", type: "action", button: "Reset", danger: true },
        { key: "clearCache", icon: "#i-trash", label: "Clear cache", hint: "Delete Lithium's temporary files from %TEMP%.", type: "action", button: "Clear cache" },
      ],
    },
  ];

  const TERMINAL_SPEC = [
    {
      title: "Display",
      rows: [
        { key: "hideTerminal", icon: "#i-eye-off", label: "Hide terminal", hint: "Hide the terminal panel under the editor.", type: "toggle", def: TD.hideTerminal },
        { key: "autoOpen", icon: "#i-terminal", label: "Auto-open console", hint: "Switch to Game Output automatically when new output arrives.", type: "toggle", def: TD.autoOpen },
        { key: "pinTerminal", icon: "#i-pin", label: "Pin terminal", hint: "Lock the panel's height so it can't be dragged smaller or bigger.", type: "toggle", def: TD.pinTerminal },
        { key: "terminalOpacity", icon: "#i-sliders", label: "Terminal opacity", hint: "Adjust the transparency of the terminal panel.", type: "range", min: 20, max: 100, step: 5, unit: "%", def: TD.terminalOpacity },
      ],
    },
    {
      title: "Output",
      rows: [
        { key: "clearOnDisconnect", icon: "#i-eraser", label: "Clear terminal on disconnect", hint: "Clear the terminal and output when a game client goes away.", type: "toggle", def: TD.clearOnDisconnect },
        { key: "maxLines", icon: "#i-layers", label: "Max output lines", hint: "How many lines the terminal and output keep before trimming the oldest.", type: "range", min: 100, max: 5000, step: 100, unit: "", def: TD.maxLines },
      ],
    },
  ];

  const FONT_OPTIONS = [
    ["jetbrains", "JetBrains Mono", '"JetBrains Mono", ui-monospace, monospace'],
    ["fira", "Fira Code", '"Fira Code", ui-monospace, monospace'],
    ["source", "Source Code Pro", '"Source Code Pro", ui-monospace, monospace'],
    ["cascadia", "Cascadia Code", '"Cascadia Code", "Cascadia Mono", Consolas, monospace'],
    ["consolas", "Consolas", 'Consolas, "Courier New", monospace'],
  ];

  const EDITOR_SPEC = [
    {
      title: "Features",
      rows: [
        { key: "minimap", icon: "#i-map", label: "Minimap", hint: "Show a miniature code overview beside the editor.", type: "toggle", def: ED.minimap },
        { key: "executorWarnings", icon: "#i-alert", label: "Executor warnings", hint: "Flag other executors' APIs and invalid crypt algorithms.", type: "toggle", def: ED.executorWarnings },
        { key: "folding", icon: "#i-code", label: "Code folding", hint: "Enable collapsible code blocks in the editor.", type: "toggle", def: ED.folding },
        { key: "smoothScrolling", icon: "#i-updown", label: "Smooth scrolling", hint: "Animate scrolling inside the editor.", type: "toggle", def: ED.smoothScrolling },
        { key: "stickyScroll", icon: "#i-panel", label: "Sticky scroll", hint: "Pin the current function and block headers at the top while scrolling.", type: "toggle", def: ED.stickyScroll },
        { key: "scrollPastEnd", icon: "#i-updown", label: "Scroll past end", hint: "Allow scrolling beyond the last line of the file.", type: "toggle", def: ED.scrollPastEnd },
        { key: "welcomeTab", icon: "#i-bolt", label: "Welcome page on start", hint: "Show the Welcome page when Lithium starts with no scripts open.", type: "toggle", def: ED.welcomeTab },
        { key: "defaultContent", icon: "#i-code", label: "Default tab content", hint: "Code pre-filled into every new blank tab.", type: "action", button: "Configure" },
        { key: "renderWhitespace", icon: "#i-eye", label: "Render whitespace", hint: "Show invisible whitespace characters.", type: "select", def: ED.renderWhitespace,
          options: [["none", "None"], ["boundary", "Boundary"], ["selection", "Selection"], ["trailing", "Trailing"], ["all", "All"]] },
        { key: "autoIndent", icon: "#i-lines", label: "Auto indentation", hint: "Control automatic indentation when typing and pasting.", type: "select", def: ED.autoIndent,
          options: [["none", "None"], ["keep", "Keep"], ["brackets", "Brackets"], ["advanced", "Advanced"], ["full", "Full"]] },
        { key: "luauIndent", icon: "#i-indent", label: "Luau block indentation", hint: "Indent after then, do and function, and dedent on end, else and until.", type: "toggle", def: ED.luauIndent },
        { key: "statusBar", icon: "#i-info", label: "Status bar", hint: "Show the file, line and column in the bar along the bottom of the window.", type: "toggle", def: ED.statusBar },
        { key: "fullPath", icon: "#i-folder", label: "Full path in status bar", hint: "Show the folder and file name in the status bar instead of just the name.", type: "toggle", def: ED.fullPath },
        { key: "dynamicTabs", icon: "#i-panel", label: "Dynamic tabs", hint: "Shrink script tabs to fit the bar. Off keeps tabs full width and scrolls with the wheel.", type: "toggle", def: ED.dynamicTabs },
      ],
    },
    {
      title: "LSP",
      rows: [
        { key: "intellisense", icon: "#i-sparkle", label: "IntelliSense", hint: "Show code suggestions and completions while typing.", type: "toggle", def: ED.intellisense },
        { key: "luauLsp", icon: "#i-braces", label: "Luau syntax checking", hint: "Show syntax errors directly in the editor and the Problems tab.", type: "toggle", def: ED.luauLsp },
        { key: "autoRuntime", icon: "#i-memory", label: "Auto runtime", hint: "Enable Runtime DataModel completions when the game is injected and in-game.", type: "toggle", def: ED.autoRuntime },
        { key: "runtimeNodeLimit", icon: "#i-memory", label: "Runtime node limit", hint: "Maximum DataModel nodes loaded into a runtime snapshot.", type: "range", min: 10000, max: 1000000, step: 10000, unit: "", def: ED.runtimeNodeLimit },
        { key: "diagnosticPopups", icon: "#i-alert", label: "Diagnostic popups", hint: "Show popups when hovering editor errors and warnings.", type: "toggle", def: ED.diagnosticPopups },
        { key: "hoverPopups", icon: "#i-chat", label: "Hover popups", hint: "Show documentation for Luau and executor functions on hover.", type: "toggle", def: ED.hoverPopups },
      ],
    },
    {
      title: "Code",
      rows: [
        { key: "formatOnPaste", icon: "#i-lines", label: "Format on paste", hint: "Tidy pasted Luau code with StyLua (desktop app).", type: "toggle", def: ED.formatOnPaste },
        { key: "insertSpaces", icon: "#i-lines", label: "Insert spaces", hint: "Insert spaces instead of a tab character when pressing Tab.", type: "toggle", def: ED.insertSpaces },
        { key: "wordWrap", icon: "#i-wrap", label: "Word wrap", hint: "Control how long lines wrap.", type: "select", def: ED.wordWrap,
          options: [["off", "Off"], ["on", "On"], ["bounded", "Bounded"]] },
        { key: "minimapSide", icon: "#i-map", label: "Minimap side", hint: "Which side the minimap sits on.", type: "select", def: ED.minimapSide,
          options: [["right", "Right"], ["left", "Left"]] },
        { key: "cursorStyle", icon: "#i-cursor", label: "Cursor style", hint: "Shape of the text cursor.", type: "select", def: ED.cursorStyle,
          options: [["line", "Line"], ["line-thin", "Thin line"], ["block", "Block"], ["block-outline", "Block outline"], ["underline", "Underline"], ["underline-thin", "Thin underline"]] },
        { key: "cursorBlinking", icon: "#i-cursor", label: "Cursor blinking", hint: "How the text cursor animates.", type: "select", def: ED.cursorBlinking,
          options: [["smooth", "Smooth"], ["blink", "Blink"], ["phase", "Phase"], ["expand", "Expand"], ["solid", "Solid"]] },
        { key: "matchBrackets", icon: "#i-braces", label: "Match brackets", hint: "Highlight matching brackets.", type: "select", def: ED.matchBrackets,
          options: [["always", "Always"], ["near", "Near"], ["never", "Never"]] },
        { key: "bracketColors", icon: "#i-braces", label: "Bracket pair colorization", hint: "Color matching bracket pairs so nesting is easier to read.", type: "toggle", def: ED.bracketColors },
      ],
    },
    {
      title: "Font",
      rows: [
        { key: "fontFamily", icon: "#i-type", label: "Font family", hint: "Typeface used inside the code editor.", type: "fonts", def: ED.fontFamily, options: FONT_OPTIONS },
        { key: "fontSize", icon: "#i-type", label: "Font size", hint: "Editor font size.", type: "range", min: 10, max: 24, step: 1, unit: "", def: ED.fontSize },
        { key: "lineHeight", icon: "#i-lines", label: "Line height", hint: "Vertical spacing between lines.", type: "range", min: 14, max: 32, step: 1, unit: "", def: ED.lineHeight },
        { key: "ligatures", icon: "#i-type", label: "Font ligatures", hint: "Join character pairs like == and -> in fonts that support it.", type: "toggle", def: ED.ligatures },
        { key: "letterSpacing", icon: "#i-type", label: "Letter spacing", hint: "Horizontal spacing between characters.", type: "range", min: -2, max: 4, step: 0.5, unit: "", def: ED.letterSpacing },
        { key: "zoomMin", icon: "#i-type", label: "Zoom minimum", hint: "Smallest font size when zooming with Ctrl and scroll.", type: "range", min: 6, max: 20, step: 1, unit: "", def: ED.zoomMin },
        { key: "zoomMax", icon: "#i-type", label: "Zoom maximum", hint: "Largest font size when zooming with Ctrl and scroll.", type: "range", min: 14, max: 48, step: 1, unit: "", def: ED.zoomMax },
      ],
    },
  ];

  const pageDefaults = (spec) => {
    const out = {};
    spec.forEach((section) => section.rows.forEach((row) => {
      if (row.def !== undefined) out[row.key] = row.def;
    }));
    return out;
  };

  const bs = loadForm(PREF_KEYS.behavior, pageDefaults(BEHAVIOR_SPEC));
  const tsv = loadForm(PREF_KEYS.terminal, pageDefaults(TERMINAL_SPEC));
  const es = loadForm(PREF_KEYS.editor, { ...pageDefaults(EDITOR_SPEC), defaultContent: ED.defaultContent });
  prefLive = { behavior: bs, terminal: tsv, editor: es };

  /* ---- in-app dialog (confirm, or a text box) ---- */

  function openDialog({ title, body = "", ok = "Confirm", danger = false, textarea = null }) {
    return new Promise((resolve) => {
      const wrap = document.createElement("div");
      wrap.className = "lc-backdrop";
      wrap.innerHTML = `
        <div class="lc-dialog${textarea !== null ? " lc-dialog--wide" : ""}" role="alertdialog" aria-modal="true" aria-labelledby="lcTitle">
          <h3 id="lcTitle">${escapeHtml(title)}</h3>
          ${body ? `<p>${escapeHtml(body)}</p>` : ""}
          ${textarea !== null ? `<textarea class="lc-text" spellcheck="false">${escapeHtml(textarea)}</textarea>` : ""}
          <div class="lc-actions">
            <button type="button" class="ghost-btn" data-lc="no">Cancel</button>
            <button type="button" class="lc-ok${danger ? " is-danger" : ""}" data-lc="yes">${escapeHtml(ok)}</button>
          </div>
        </div>`;
      const area = wrap.querySelector(".lc-text");
      const done = (yes) => {
        document.removeEventListener("keydown", onKey, true);
        wrap.remove();
        resolve(yes ? (area ? area.value : true) : false);
      };
      const onKey = (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          done(false);
        } else if (event.key === "Enter" && !area) {
          event.preventDefault();
          event.stopPropagation();
          done(true);
        } else if (event.key === "Enter" && area && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          done(true);
        }
      };
      wrap.addEventListener("click", (event) => {
        const button = event.target.closest("[data-lc]");
        if (button) done(button.dataset.lc === "yes");
        else if (event.target === wrap) done(false);
      });
      document.addEventListener("keydown", onKey, true);
      document.body.append(wrap);
      (area || wrap.querySelector('[data-lc="yes"]')).focus();
    });
  }

  // A desktop command that is optional in this build: a missing one says so.
  async function appCommand(command, args, label) {
    if (!isDesktop) {
      toast("info", `${label} works in the desktop app.`);
      return undefined;
    }
    try {
      const result = await invokeCommand(command, args || {});
      // Commands that return () come back as null: that is a success.
      return result === undefined || result === null ? true : result;
    } catch (error) {
      const text = String(error && (error.message || error)) || "";
      if (/not found|unknown command|did not find/i.test(text)) toast("warn", `${label} needs the next desktop build.`);
      else toast("err", `${label} failed${text ? `: ${text}` : "."}`);
      return undefined;
    }
  }

  /* ---- Behavior: streamer mode ---- */

  var recordingDetected = false;

  function applyStreamer() {
    const manual = pref("behavior", "streamerMode");
    const on = manual || (pref("behavior", "streamerAuto") && recordingDetected);
    document.documentElement.dataset.streamer = on ? "on" : "off";
    let banner = document.getElementById("streamerBanner");
    const show = on && pref("behavior", "streamerBanner");
    if (show && !banner) {
      banner = document.createElement("div");
      banner.id = "streamerBanner";
      banner.className = "streamer-banner";
      banner.innerHTML = '<svg class="icon"><use href="#i-eye-off" /></svg><span></span>';
      document.body.append(banner);
    }
    if (banner) {
      banner.hidden = !show;
      banner.querySelector("span").textContent = manual ? "Streamer Mode is on" : "Streamer Mode is on · recording detected";
    }
  }

  async function pollRecording() {
    if (!isDesktop || !pref("behavior", "streamerAuto")) {
      if (recordingDetected) {
        recordingDetected = false;
        applyStreamer();
      }
      return;
    }
    try {
      const running = Boolean(await invokeCommand("capture_software_running"));
      if (running !== recordingDetected) {
        recordingDetected = running;
        applyStreamer();
        if (running && !pref("behavior", "streamerMode")) toast("info", "Recording software found · Streamer Mode is on.");
      }
    } catch {
      /* older build: no detection */
    }
  }

  /* ---- Behavior: notifications ---- */

  var toastAudio = null;

  function playToastSound(kind) {
    try {
      toastAudio = toastAudio || new (window.AudioContext || window.webkitAudioContext)();
      const t = toastAudio.currentTime;
      const osc = toastAudio.createOscillator();
      const gain = toastAudio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind === "err" ? 330 : kind === "warn" ? 440 : 660, t);
      if (kind === "ok") osc.frequency.exponentialRampToValueAtTime(880, t + 0.12);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(toastAudio.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    } catch {
      /* audio blocked */
    }
  }

  /* ---- Behavior: plan expiry ---- */

  var expiryWarnedFor = "";

  function checkExpiry() {
    if (!pref("behavior", "expiryWarn")) return;
    const raw = auth.status && auth.status.expiresAt;
    if (raw === null || raw === undefined || raw === "") return;
    const num = Number(raw);
    const at = Number.isFinite(num) ? (num < 1e12 ? num * 1000 : num) : Date.parse(raw);
    if (!Number.isFinite(at)) return;
    const left = at - Date.now();
    const windowMs = Number(pref("behavior", "expiryWarnMins")) * 60000;
    if (left > 0 && left <= windowMs && expiryWarnedFor !== String(raw)) {
      expiryWarnedFor = String(raw);
      const mins = Math.max(1, Math.round(left / 60000));
      toast("warn", `Your Lithium plan runs out in ${mins} minute${mins === 1 ? "" : "s"}.`);
    }
  }

  /* ---- Behavior: tabs, clearing, auto save ---- */

  async function requestCloseTabs(ids) {
    const tabs = ids.map((id) => state.tabs.find((tab) => tab.id === id)).filter((tab) => tab && tab.kind !== "welcome");
    if (!tabs.length) return;
    const withCode = tabs.filter((tab) => String(tabCode(tab) || "").trim());
    if (pref("behavior", "confirmClose") && withCode.length) {
      const yes = await openDialog({
        title: tabs.length === 1 ? `Close ${tabs[0].name}?` : `Close ${tabs.length} tabs?`,
        body: "Code that isn't saved to a script file is lost when the tab closes.",
        ok: tabs.length === 1 ? "Close tab" : "Close tabs",
      });
      if (!yes) return;
    }
    tabs.forEach((tab) => closeTab(tab.id));
  }

  async function requestClear() {
    const tab = activeTab();
    if (tab && tab.kind !== "welcome" && pref("behavior", "confirmClear") && String(currentCode() || "").trim()) {
      const yes = await openDialog({ title: `Clear ${tab.name}?`, body: "This empties the editor. Ctrl+Z brings it back.", ok: "Clear", danger: true });
      if (!yes) return;
    }
    clearBuffer();
  }

  var autoSaveTimer = 0;

  function scheduleAutoSave(tab) {
    if (!pref("behavior", "autoSave") || !tab || !tab.script) return;
    window.clearTimeout(autoSaveTimer);
    autoSaveTimer = window.setTimeout(() => void autoSaveTab(tab), 900);
  }

  async function autoSaveTab(tab) {
    if (!tab.script || LIBRARY[tab.script] === undefined) return;
    const row = $$(".sidebar .tree-row.file[data-script]").find((r) => r.dataset.script === tab.script);
    if (!row) return;
    const contents = tabCode(tab);
    if (LIBRARY[tab.script] === contents) return;
    if (isDesktop) {
      try {
        await invokeCommand("write_script", {
          folder: sectionLabel(row.closest(".tree-section").dataset.section),
          name: tab.script,
          contents,
        });
      } catch (error) {
        toast("err", `Auto save failed: ${error}`);
        return;
      }
    }
    LIBRARY[tab.script] = contents;
    saveTree();
    log("info", `auto saved ${tab.script}`);
  }

  function openWelcomePage() {
    state.active = "welcome";
    setView("workspace");
    renderTabs();
    renderWorkspace();
    persistTabs(true);
  }

  async function runBehaviorAction(key) {
    if (key === "defender") {
      const ok = await appCommand("defender_exclude", {}, "Excluding from Windows Defender");
      if (ok) toast("ok", "Lithium's folders are excluded from Windows Defender.");
    } else if (key === "welcome") {
      openWelcomePage();
    } else if (key === "repair") {
      if (!isDesktop) return void toast("info", "Repairing works in the desktop app.");
      const yes = await openDialog({ title: "Repair Lithium?", body: "Lithium downloads its files again and restarts. Your scripts and settings stay.", ok: "Repair" });
      if (yes) {
        const ok = await appCommand("repair_app", {}, "Repair");
        if (ok) toast("ok", "Repair started.");
      }
    } else if (key === "reset") {
      const yes = await openDialog({
        title: "Reset Lithium?",
        body: "Every setting goes back to its default and saved app data (open tabs, layout, cache) is cleared. Scripts in your library folders are kept.",
        ok: "Reset everything",
        danger: true,
      });
      if (!yes) return;
      try {
        Object.keys(localStorage).filter((k) => k.startsWith("lithium.")).forEach((k) => localStorage.removeItem(k));
      } catch {}
      if (isDesktop) await invokeCommand("reset_app").catch(() => {});
      window.location.reload();
    } else if (key === "clearCache") {
      const freed = await appCommand("clear_cache", {}, "Clearing the cache");
      if (freed !== undefined) {
        const bytes = Number(freed);
        toast("ok", Number.isFinite(bytes) && bytes > 0 ? `Cache cleared · ${(bytes / 1048576).toFixed(1)} MB freed.` : "Cache cleared.");
      }
    }
  }

  function onBehaviorChange(key, value) {
    if (key === "__action") return void runBehaviorAction(value);
    if (key.startsWith("streamer")) {
      applyStreamer();
      if (key === "streamerAuto") void pollRecording();
    }
    if (key === "notifyPos" || key === "notifySize") toast("info", "Notifications show up here.");
    if (key === "notifySound" && value) playToastSound("ok");
    if (key === "expiryWarn" || key === "expiryWarnMins") {
      expiryWarnedFor = "";
      checkExpiry();
    }
  }

  /* ---- Terminal ---- */

  function applyTerminal() {
    const root = document.documentElement;
    root.dataset.terminal = pref("terminal", "hideTerminal") ? "hidden" : "shown";
    root.dataset.terminalPin = pref("terminal", "pinTerminal") ? "on" : "off";
    const panel = $("#bottomPanel");
    if (panel) panel.style.opacity = String(Number(pref("terminal", "terminalOpacity")) / 100);
    trimLogs();
  }

  function trimLogs() {
    const max = Number(pref("terminal", "maxLines")) || 1000;
    if (state.logs.length > max) state.logs.splice(0, state.logs.length - max);
    if (state.outputLines.length > max) state.outputLines.splice(0, state.outputLines.length - max);
  }

  var autoOpenSeen = "";
  var autoOpenPrimed = false;

  async function pollAutoOpen() {
    if (!isDesktop || !pref("terminal", "autoOpen") || pref("terminal", "hideTerminal")) {
      autoOpenPrimed = false;
      return;
    }
    if (state.panel === "output" || !clientSetting("consoleRedirect")) return;
    try {
      const lines = await invokeCommand("read_output", { limit: 5 });
      const last = Array.isArray(lines) && lines.length ? String(lines[lines.length - 1]) : "";
      if (autoOpenPrimed && last && last !== autoOpenSeen) setPanel("output");
      autoOpenSeen = last;
      autoOpenPrimed = true;
    } catch {
      /* no output yet */
    }
  }

  function onTerminalChange() {
    applyTerminal();
    if (state.panel === "terminal" || state.panel === "output") renderPanel();
  }

  /* ---- Editor ---- */

  const EXEC_OWNER = "lithium-exec";
  const CRYPT_ALGOS = ["md5", "sha1", "sha224", "sha256", "sha384", "sha512", "sha3-224", "sha3-256", "sha3-384", "sha3-512"];
  const FOREIGN_APIS = /\b(syn|fluxus|krnl|KRNL|Krnl|sentinel|SENTINEL_V2)\.([A-Za-z_][\w]*)/g;

  function lintExecutor(model) {
    if (!monaco || !model || model.isDisposed()) return;
    if (!pref("editor", "executorWarnings")) {
      monaco.editor.setModelMarkers(model, EXEC_OWNER, []);
      return;
    }
    const markers = [];
    const lines = model.getLinesContent();
    lines.forEach((text, index) => {
      const line = index + 1;
      const code = text.replace(/--.*$/, "");
      let match;
      FOREIGN_APIS.lastIndex = 0;
      while ((match = FOREIGN_APIS.exec(code))) {
        markers.push({
          severity: monaco.MarkerSeverity.Warning,
          message: `${match[0]} is another executor's API. Lithium uses the standard name: ${match[2]}.`,
          source: "Lithium",
          startLineNumber: line,
          startColumn: match.index + 1,
          endLineNumber: line,
          endColumn: match.index + match[0].length + 1,
        });
      }
      const crypt = /\bcrypt\.hash\s*\(\s*[^,]+,\s*(["'])([^"']*)\1/g;
      while ((match = crypt.exec(code))) {
        if (!CRYPT_ALGOS.includes(match[2].toLowerCase())) {
          const start = match.index + match[0].lastIndexOf(match[1] + match[2]) + 1;
          markers.push({
            severity: monaco.MarkerSeverity.Warning,
            message: `"${match[2]}" is not a crypt.hash algorithm. Use one of: ${CRYPT_ALGOS.join(", ")}.`,
            source: "Lithium",
            startLineNumber: line,
            startColumn: start,
            endLineNumber: line,
            endColumn: start + match[2].length + 2,
          });
        }
      }
    });
    monaco.editor.setModelMarkers(model, EXEC_OWNER, markers);
  }

  const LUAU_DOCS = {
    game: ["game: DataModel", "The root of the place. Use game:GetService(name) to reach services."],
    workspace: ["workspace: Workspace", "The 3D world: parts, models and characters."],
    print: ["print(...: any)", "Writes values to the output."],
    warn: ["warn(...: any)", "Writes values to the output as a warning."],
    error: ["error(message: any, level: number?)", "Throws an error."],
    pcall: ["pcall(f, ...): (boolean, ...any)", "Calls f in protected mode and returns whether it succeeded."],
    task: ["task", "Scheduler library: task.wait, task.spawn, task.defer, task.delay, task.cancel."],
    wait: ["wait(seconds: number?) [deprecated]", "Use task.wait instead."],
    spawn: ["spawn(f) [deprecated]", "Use task.spawn instead."],
    loadstring: ["loadstring(source: string, chunkname: string?)", "Compiles a string of Luau into a function."],
    getgenv: ["getgenv(): table", "The executor's global environment, shared between scripts."],
    getrenv: ["getrenv(): table", "Launcher's global environment."],
    getgc: ["getgc(includeTables: boolean?): table", "Every function (and optionally table) held by the garbage collector."],
    hookfunction: ["hookfunction(target, hook): function", "Replaces target with hook and returns the original."],
    hookmetamethod: ["hookmetamethod(object, method: string, hook): function", "Hooks a metamethod such as __namecall or __index."],
    getnamecallmethod: ["getnamecallmethod(): string", "The method name of the current __namecall call."],
    request: ["request(options: { Url: string, Method: string?, Headers: table?, Body: string? }): table", "Sends an HTTP request and returns { StatusCode, Body, Headers, Success }."],
    queue_on_teleport: ["queue_on_teleport(source: string)", "Runs the code after the next teleport."],
    setclipboard: ["setclipboard(text: string)", "Copies text to the clipboard."],
    readfile: ["readfile(path: string): string", "Reads a file from the executor's workspace folder."],
    writefile: ["writefile(path: string, contents: string)", "Writes a file to the executor's workspace folder."],
    isfile: ["isfile(path: string): boolean", "Whether a file exists in the workspace folder."],
    makefolder: ["makefolder(path: string)", "Creates a folder in the workspace folder."],
    identifyexecutor: ["identifyexecutor(): (string, string)", "The executor's name and version."],
    crypt: ["crypt", "Crypto library: crypt.base64encode, crypt.base64decode, crypt.hash, crypt.encrypt, crypt.decrypt, crypt.generatekey."],
    Instance: ["Instance", "Instance.new(className, parent?) creates a game object."],
    Vector3: ["Vector3", "Vector3.new(x, y, z): a 3D vector."],
    CFrame: ["CFrame", "CFrame.new(...): position and rotation."],
    Color3: ["Color3", "Color3.fromRGB(r, g, b) or Color3.new(r, g, b)."],
    UDim2: ["UDim2", "UDim2.new(xScale, xOffset, yScale, yOffset) or UDim2.fromScale / fromOffset."],
    Enum: ["Enum", "Game enums, such as Enum.KeyCode.E."],
  };

  const LUAU_KEYWORDS = ["and", "break", "continue", "do", "else", "elseif", "end", "false", "for", "function", "if", "in", "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while"];

  function luaLanguageConfig(withIndent) {
    const conf = {
      comments: { lineComment: "--", blockComment: ["--[[", "]]"] },
      brackets: [["{", "}"], ["[", "]"], ["(", ")"]],
      autoClosingPairs: [
        { open: "{", close: "}" }, { open: "[", close: "]" }, { open: "(", close: ")" },
        { open: '"', close: '"', notIn: ["string"] }, { open: "'", close: "'", notIn: ["string"] },
      ],
      surroundingPairs: [{ open: "{", close: "}" }, { open: "[", close: "]" }, { open: "(", close: ")" }, { open: '"', close: '"' }, { open: "'", close: "'" }],
    };
    if (withIndent) {
      conf.indentationRules = {
        increaseIndentPattern: /^\s*((\b(else|function|then|do|repeat)\b((?!\b(end|until)\b).)*)|(\{\s*)|(\(\s*))$/,
        decreaseIndentPattern: /^\s*((\b(elseif|else|end|until)\b)|(\})|(\)))/,
      };
      conf.onEnterRules = [
        { beforeText: /^\s*\b(local\s+)?function\b.*\)\s*$/, action: { indentAction: monaco.languages.IndentAction.Indent } },
      ];
    }
    return conf;
  }

  var editorExtrasInstalled = false;
  var zoomFont = 0;

  function editorOptions() {
    const font = FONT_OPTIONS.find(([id]) => id === pref("editor", "fontFamily")) || FONT_OPTIONS[0];
    const intelli = pref("editor", "intellisense");
    const size = zoomFont || Number(pref("editor", "fontSize"));
    return {
      minimap: { enabled: pref("editor", "minimap"), side: pref("editor", "minimapSide"), renderCharacters: true, maxColumn: 80, scale: 1, showSlider: "mouseover" },
      folding: pref("editor", "folding"),
      smoothScrolling: pref("editor", "smoothScrolling"),
      stickyScroll: { enabled: pref("editor", "stickyScroll") },
      scrollBeyondLastLine: pref("editor", "scrollPastEnd"),
      renderWhitespace: pref("editor", "renderWhitespace"),
      autoIndent: pref("editor", "autoIndent"),
      quickSuggestions: intelli ? { other: true, comments: false, strings: false } : false,
      suggestOnTriggerCharacters: intelli,
      wordBasedSuggestions: intelli ? "currentDocument" : "off",
      parameterHints: { enabled: intelli },
      hover: { enabled: pref("editor", "diagnosticPopups") || pref("editor", "hoverPopups"), delay: 350 },
      formatOnPaste: pref("editor", "formatOnPaste"),
      insertSpaces: pref("editor", "insertSpaces"),
      wordWrap: pref("editor", "wordWrap") === "bounded" ? "bounded" : pref("editor", "wordWrap"),
      wordWrapColumn: 120,
      cursorStyle: pref("editor", "cursorStyle"),
      cursorBlinking: pref("editor", "cursorBlinking"),
      matchBrackets: pref("editor", "matchBrackets"),
      bracketPairColorization: { enabled: pref("editor", "bracketColors") },
      fontFamily: font[2],
      fontSize: size,
      lineHeight: Math.max(Number(pref("editor", "lineHeight")), Math.round(size * 1.15)),
      fontLigatures: pref("editor", "ligatures"),
      letterSpacing: Number(pref("editor", "letterSpacing")),
    };
  }

  function applyEditorSettings() {
    document.documentElement.dataset.tabs = pref("editor", "dynamicTabs") ? "dynamic" : "fixed";
    if (!monaco) return;
    const options = editorOptions();
    [editor, splitEditor].forEach((ed) => {
      if (!ed) return;
      ed.updateOptions(options);
      const model = ed.getModel();
      if (model) model.updateOptions({ insertSpaces: options.insertSpaces, tabSize: 4 });
    });
    monaco.languages.setLanguageConfiguration("lua", luaLanguageConfig(pref("editor", "luauIndent")));
    state.tabs.forEach((tab) => {
      if (tab.model && !tab.model.isDisposed()) {
        lintModel(tab.model);
      }
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => monaco.editor.remeasureFonts());
    renderStatusBar();
  }

  function installEditorExtras() {
    if (!monaco || !editor || editorExtrasInstalled) return;
    editorExtrasInstalled = true;

    monaco.languages.registerCompletionItemProvider("lua", {
      triggerCharacters: ["."],
      provideCompletionItems(model, position) {
        if (!pref("editor", "intellisense")) return { suggestions: [] };
        const word = model.getWordUntilPosition(position);
        const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
        const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
        if (/[.:]$/.test(before)) return { suggestions: [] };
        const K = monaco.languages.CompletionItemKind;
        const suggestions = [
          ...Object.entries(LUAU_DOCS).map(([name, [sig, doc]]) => ({ label: name, kind: /^[A-Z]/.test(name) ? K.Class : K.Function, insertText: name, detail: sig, documentation: doc, range })),
          ...LUAU_KEYWORDS.map((kw) => ({ label: kw, kind: K.Keyword, insertText: kw, range })),
        ];
        return { suggestions };
      },
    });

    monaco.languages.registerHoverProvider("lua", {
      provideHover(model, position) {
        if (!pref("editor", "hoverPopups")) return null;
        const word = model.getWordAtPosition(position);
        if (!word || !LUAU_DOCS[word.word]) return null;
        const [sig, doc] = LUAU_DOCS[word.word];
        return {
          range: new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn),
          contents: [{ value: "```lua\n" + sig + "\n```" }, { value: doc }],
        };
      },
    });

    monaco.languages.registerDocumentRangeFormattingEditProvider("lua", {
      async provideDocumentRangeFormattingEdits(model, range) {
        if (!isDesktop) return [];
        try {
          const text = model.getValueInRange(range);
          const formatted = await invokeCommand("format_lua", { code: text });
          if (typeof formatted !== "string" || formatted === text) return [];
          return [{ range, text: formatted }];
        } catch {
          return [];
        }
      },
    });

    // Ctrl + wheel zoom, kept between Zoom minimum and Zoom maximum.
    els.monacoHost.addEventListener("wheel", (event) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      const min = Number(pref("editor", "zoomMin"));
      const max = Math.max(min, Number(pref("editor", "zoomMax")));
      const current = zoomFont || Number(pref("editor", "fontSize"));
      zoomFont = Math.min(max, Math.max(min, current + (event.deltaY < 0 ? 1 : -1)));
      const options = editorOptions();
      [editor, splitEditor].forEach((ed) => ed && ed.updateOptions({ fontSize: options.fontSize, lineHeight: options.lineHeight }));
    }, { capture: true, passive: false });

    editor.onDidChangeCursorPosition(() => renderStatusBar());
    editor.onDidChangeModel(() => renderStatusBar());

    applyEditorSettings();
    // Monaco's own Lua support loads lazily and sets its language config when
    // it does; apply ours again after that so indentation rules stick.
    window.setTimeout(() => monaco.languages.setLanguageConfiguration("lua", luaLanguageConfig(pref("editor", "luauIndent"))), 1200);
  }

  // The slim bar along the bottom of the window: file on the left; line,
  // column, indentation, encoding, language and MCP on the right.
  function renderStatusBar() {
    const bar = document.getElementById("statusBar");
    if (!bar) return;
    document.documentElement.dataset.statusbar = pref("editor", "statusBar") ? "on" : "off";
    const tab = activeTab();
    const isScript = Boolean(tab && tab.kind !== "welcome");
    let name = isScript ? tab.name : "Welcome";
    if (isScript && tab.script && pref("editor", "fullPath")) {
      const row = $$(".sidebar .tree-row.file[data-script]").find((r) => r.dataset.script === tab.script);
      const section = row && row.closest(".tree-section");
      if (section) name = `${sectionLabel(section.dataset.section)} / ${tab.script}`;
    }
    const pos = isScript && editor ? editor.getPosition() || { lineNumber: 1, column: 1 } : null;
    $("#sbName").textContent = name;
    const posEl = $("#sbPos");
    posEl.hidden = !pos;
    if (pos) posEl.textContent = `Ln ${pos.lineNumber}, Col ${pos.column}`;
    $("#sbIndent").textContent = pref("editor", "insertSpaces") ? "Spaces: 4" : "Tab Size: 4";
  }

  $("#sbMcp")?.addEventListener("click", () => setSettingsPage("mcp"));

  // Hover preview for script tabs.
  var tabPreviewTimer = 0;
  var tabPreviewEl = null;

  function hideTabPreview() {
    window.clearTimeout(tabPreviewTimer);
    if (tabPreviewEl) tabPreviewEl.hidden = true;
  }

  function showTabPreview(button) {
    const tab = state.tabs.find((t) => t.id === button.dataset.tab);
    if (!tab || tab.kind === "welcome") return;
    const code = String(tabCode(tab) || "");
    if (!tabPreviewEl) {
      tabPreviewEl = document.createElement("div");
      tabPreviewEl.className = "tab-preview";
      document.body.append(tabPreviewEl);
    }
    const lines = code.split("\n").slice(0, 10);
    tabPreviewEl.innerHTML = `<strong>${escapeHtml(tab.name)}</strong><pre>${escapeHtml(lines.join("\n")) || '<span class="tab-preview-empty">Empty</span>'}</pre>`;
    const rect = button.getBoundingClientRect();
    tabPreviewEl.hidden = false;
    const width = tabPreviewEl.offsetWidth;
    tabPreviewEl.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
    tabPreviewEl.style.top = `${rect.bottom + 6}px`;
  }

  // Hover previews on tabs are switched off.
  els.tabList.addEventListener("mouseout", (event) => {
    if (!event.relatedTarget || !els.tabList.contains(event.relatedTarget)) hideTabPreview();
  });
  els.tabList.addEventListener("pointerdown", hideTabPreview);

  // Fixed tabs scroll sideways with the mouse wheel.
  els.tabList.addEventListener("wheel", (event) => {
    if (pref("editor", "dynamicTabs") || event.ctrlKey) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      els.tabList.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }, { passive: false });

  async function onEditorChange(key) {
    if (key === "__action") {
      const value = await openDialog({ title: "Default tab content", body: "This code is put into every new blank tab.", ok: "Save", textarea: pref("editor", "defaultContent") });
      if (value !== false) {
        es.defaultContent = value;
        persistForm("editor", PREF_KEYS.editor, es);
        toast("ok", "Default tab content saved.");
      }
      return;
    }
    if (key === "fontSize") zoomFont = 0;
    applyEditorSettings();
  }

  /* ---- draw and bind the three pages ---- */

  const behaviorPage = $("#settingsBehavior");
  const terminalPage = $("#settingsTerminal");
  const editorPage = $("#settingsEditor");
  renderForm(behaviorPage, BEHAVIOR_SPEC, bs);
  renderForm(terminalPage, TERMINAL_SPEC, tsv);
  renderForm(editorPage, EDITOR_SPEC, es);
  bindForm(behaviorPage, BEHAVIOR_SPEC, bs, "behavior", PREF_KEYS.behavior, onBehaviorChange);
  bindForm(terminalPage, TERMINAL_SPEC, tsv, "terminal", PREF_KEYS.terminal, onTerminalChange);
  bindForm(editorPage, EDITOR_SPEC, es, "editor", PREF_KEYS.editor, onEditorChange);
  if (isDesktop) {
    persistForm("behavior", PREF_KEYS.behavior, bs);
    persistForm("terminal", PREF_KEYS.terminal, tsv);
    persistForm("editor", PREF_KEYS.editor, es);
  }

  applyStreamer();
  applyTerminal();
  applyEditorSettings();
  window.setInterval(checkExpiry, 30000);
  window.setTimeout(checkExpiry, 4000);
  window.setInterval(pollRecording, 5000);
  void pollRecording();
  window.setInterval(pollAutoOpen, 2500);

  // Welcome page off: start in a blank tab when nothing else is open.
  if (!pref("editor", "welcomeTab") && state.active === "welcome") {
    const firstScript = state.tabs.find((tab) => tab.kind !== "welcome");
    if (firstScript) setActiveTab(firstScript.id);
    else {
      state.untitled += 1;
      const tab = { id: `untitled-${Date.now()}`, name: `Untitled ${state.untitled}`, kind: "script", script: null, code: pref("editor", "defaultContent") };
      state.tabs.push(tab);
      setActiveTab(tab.id);
    }
  }


  /* ----------------------------------------------------------
     Connections (Settings → MCP)

     Lithium MCP lets AI clients (Claude Code, Claude Desktop, Codex) talk to
     Lithium. The page also holds GitHub Gists, the linked Discord account and
     the editor extensions. Every action goes through a desktop command; the
     browser preview simulates the answers so the page can be clicked through.

     Desktop commands this page calls (all optional, each fails soft):
       mcp_state            -> { running, clients: { claudeCode, claudeDesktop, codex }, config }
       mcp_start / mcp_stop
       mcp_client_set       { client, enabled } -> { connected }
       mcp_client_reconnect { client }
       mcp_set_permissions  { permissions }
       gist_connect         -> { login } ; gist_disconnect
       discord_rich_presence { enabled }
       ide_state            -> { vscode, cursor, antigravity: "missing" | "ready" | "installed" }
       ide_install_extension / ide_uninstall_extension { editor }
     ---------------------------------------------------------- */

  const MCP_KEY = "lithium.connections.v1";

  const MCP_CLIENTS = [
    { id: "claudeCode", name: "Claude Code", icon: "#i-terminal", brand: "claude" },
    { id: "claudeDesktop", name: "Claude Desktop", icon: "#i-monitor", brand: "claude" },
    { id: "codex", name: "Codex", icon: "#i-code", brand: "codex" },
  ];

  // Brand icons come from assets/brand/<name>.svg when that file exists
  // (like discord.svg and roblox.svg); otherwise a matching plain icon shows.
  const brandMissing = new Set();
  function brandGlyph(brand, fallback, large = false) {
    const img = brand && !brandMissing.has(brand)
      ? `<img class="mc-brand-img" data-brand="${brand}" src="assets/brand/${brand}.svg" alt="" />`
      : "";
    return `<span class="mc-glyph${large ? " mc-glyph--lg" : ""}">${img}${ico(fallback)}</span>`;
  }
  function wireBrandIcons(root) {
    root.querySelectorAll("img[data-brand]").forEach((img) => {
      const drop = () => {
        brandMissing.add(img.dataset.brand);
        img.remove();
      };
      if (img.complete && !img.naturalWidth) drop();
      else img.addEventListener("error", drop, { once: true });
    });
  }

  const MCP_PERMISSIONS = [
    { id: "execute", label: "Execute scripts", hint: "Run Lua in the attached game clients" },
    { id: "executeAll", label: "Execute in every client", hint: "Send one script to all attached clients at once" },
    { id: "inject", label: "Inject and attach", hint: "Attach Lithium to a running game process" },
    { id: "clients", label: "List clients", hint: "See attached processes, accounts and games" },
    { id: "console", label: "Read console output", hint: "Read prints, warnings and errors from the terminal" },
    { id: "gameInfo", label: "Read game info", hint: "Place name, place ID and server details" },
    { id: "explorer", label: "Read the game tree", hint: "Browse instances and their properties" },
    { id: "tabsRead", label: "Read editor tabs", hint: "See the scripts open in the editor" },
    { id: "tabsWrite", label: "Edit editor tabs", hint: "Change the text of open scripts" },
    { id: "tabsCreate", label: "Open new tabs", hint: "Create tabs with generated scripts" },
    { id: "libraryRead", label: "Read the script library", hint: "List and read saved scripts" },
    { id: "libraryWrite", label: "Save to the script library", hint: "Create and overwrite saved scripts" },
    { id: "hub", label: "Search Script Hub", hint: "Search ScriptBlox and RoScripts" },
  ];

  const MCP_SAFE_OFF = new Set(["executeAll", "libraryWrite"]);

  const IDE_EDITORS = [
    { id: "vscode", name: "Visual Studio Code Extension", icon: "#i-code", brand: "vscode" },
    { id: "cursor", name: "Cursor Extension", icon: "#i-cursor", brand: "cursor" },
    { id: "antigravity", name: "Antigravity Extension", icon: "#i-arrow-up", brand: "antigravity" },
  ];

  const AI_LIST = ["Claude Code", "Claude Desktop", "Codex CLI", "Cursor", "Any client that speaks MCP over stdio"];

  function loadConnections() {
    const base = {
      running: false,
      autoStart: true,
      clients: { claudeCode: false, claudeDesktop: false, codex: false },
      permissions: Object.fromEntries(MCP_PERMISSIONS.map((p) => [p.id, !MCP_SAFE_OFF.has(p.id)])),
      permsOpen: false,
      gist: null,
      richPresence: false,
      ide: { vscode: "ready", cursor: "missing", antigravity: "missing" },
    };
    try {
      const saved = JSON.parse(localStorage.getItem(MCP_KEY) || "null");
      if (saved && typeof saved === "object") {
        return {
          ...base,
          ...saved,
          clients: { ...base.clients, ...(saved.clients || {}) },
          permissions: { ...base.permissions, ...(saved.permissions || {}) },
          ide: { ...base.ide, ...(saved.ide || {}) },
        };
      }
    } catch {}
    return base;
  }

  const conn = loadConnections();
  conn.panel = null; // "docs" | "ais" | null, never saved
  conn.busy = new Set();
  conn.config = "";
  // The server is a desktop process; the preview starts it on load when auto-start is on.
  if (!isDesktop) conn.running = conn.autoStart;

  function saveConnections() {
    const { panel, busy, config, ...keep } = conn;
    try {
      localStorage.setItem(MCP_KEY, JSON.stringify(keep));
    } catch {}
  }

  const mcpConnected = () => conn.running && MCP_CLIENTS.some((c) => conn.clients[c.id]);

  // A desktop command that might not exist yet in this build.
  async function connCall(command, args, simulate) {
    if (!isDesktop) {
      await new Promise((resolve) => window.setTimeout(resolve, 380));
      return typeof simulate === "function" ? simulate() : simulate;
    }
    return invokeCommand(command, args);
  }

  function connFail(what, error) {
    const text = String(error && (error.message || error)) || "";
    if (/not found|unknown command|did not find/i.test(text)) {
      toast("warn", `${what} needs the next desktop build.`);
    } else {
      toast("err", `${what} failed${text ? `: ${text}` : "."}`);
    }
  }

  const btn = (cls, attrs, inner) => `<button type="button" class="${cls}" ${attrs}>${inner}</button>`;
  const ico = (id) => `<svg class="icon"><use href="${id}" /></svg>`;
  const toggleHtml = (on, attrs, label, disabled = false) =>
    `<button type="button" class="ap-toggle${on ? " is-on" : ""}" role="switch" aria-checked="${on}" aria-label="${escapeHtml(label)}" ${attrs}${disabled ? " disabled" : ""}><span></span></button>`;

  function mcpConfigText() {
    if (conn.config) return conn.config;
    return JSON.stringify(
      { mcpServers: { lithium: { command: "C:\\Path\\To\\Lithium.exe", args: ["--mcp"] } } },
      null,
      2,
    );
  }

  function renderConnections() {
    const page = $("#settingsMcp");
    if (!page) return;

    const running = conn.running;
    const busy = (key) => conn.busy.has(key);
    const permCount = MCP_PERMISSIONS.length;
    const permOn = MCP_PERMISSIONS.filter((p) => conn.permissions[p.id]).length;

    const clientRows = MCP_CLIENTS.map((c) => {
      const on = Boolean(conn.clients[c.id]);
      const status = busy(`client:${c.id}`)
        ? `<span class="mc-status">${on ? "Disconnecting…" : "Connecting…"}</span>`
        : on
          ? `<span class="mc-status is-ok">${running ? "Connected" : "Set up · server stopped"}</span>`
          : `<span class="mc-status">Not set up</span>`;
      const reconnect = on && running
        ? btn("icon-btn mc-mini", `data-mc="reconnect" data-client="${c.id}" title="Reconnect ${escapeHtml(c.name)}" aria-label="Reconnect ${escapeHtml(c.name)}"`, ico("#i-refresh"))
        : "";
      return `
        <div class="mc-row">
          ${brandGlyph(c.brand, c.icon)}
          <div class="ap-text"><span class="ap-label">${escapeHtml(c.name)}</span>${status}</div>
          <div class="ap-control mc-ctl">${reconnect}${toggleHtml(on, `data-mc="client" data-client="${c.id}"`, c.name, busy(`client:${c.id}`))}</div>
        </div>`;
    }).join("");

    const panel = conn.panel === "docs"
      ? `<div class="mc-panel">
          <p class="mc-panel-title">Connect a client by hand</p>
          <p class="mc-panel-text">Turning a client on above writes this entry into its config for you. For any other MCP client, add it to that client's MCP config and restart the client.</p>
          <pre class="mc-code">${escapeHtml(mcpConfigText())}</pre>
          <div class="mc-panel-actions">${btn("ghost-btn", 'data-mc="copy-config"', `${ico("#i-copy")}Copy`)}</div>
          ${isDesktop ? "" : '<p class="mc-note">Preview: the path is an example. The desktop build fills in where Lithium is installed.</p>'}
        </div>`
      : conn.panel === "ais"
        ? `<div class="mc-panel">
            <p class="mc-panel-title">Supported AIs</p>
            <ul class="mc-ais">${AI_LIST.map((a) => `<li>${ico("#i-check")}<span>${escapeHtml(a)}</span></li>`).join("")}</ul>
          </div>`
        : "";

    const permRows = conn.permsOpen
      ? `<div class="mc-perms">${MCP_PERMISSIONS.map((p) => `
          <div class="mc-perm">
            <div class="ap-text"><span class="ap-label">${escapeHtml(p.label)}</span><span class="ap-hint">${escapeHtml(p.hint)}</span></div>
            <div class="ap-control">${toggleHtml(Boolean(conn.permissions[p.id]), `data-mc="perm" data-perm="${p.id}"`, p.label)}</div>
          </div>`).join("")}</div>`
      : "";

    const gist = conn.gist
      ? `<div class="mc-row mc-row--first">
          ${brandGlyph("github", "#i-git", true)}
          <div class="ap-text"><span class="ap-label mc-strong">GitHub Gists</span><span class="mc-status is-ok">Connected as ${escapeHtml(conn.gist.login)}</span></div>
          <div class="ap-control">${btn("ghost-btn", `data-mc="gist-off"${busy("gist") ? " disabled" : ""}`, "Disconnect")}</div>
        </div>`
      : `<div class="mc-row mc-row--first">
          ${brandGlyph("github", "#i-git", true)}
          <div class="ap-text"><span class="ap-label mc-strong">Connect GitHub Gists</span><span class="ap-hint">Connect with GitHub to browse and save gist scripts from Lithium.</span></div>
          <div class="ap-control">${btn("mc-btn mc-btn--light", `data-mc="gist-on"${busy("gist") ? " disabled" : ""}`, busy("gist") ? "Connecting…" : "Connect GitHub")}</div>
        </div>`;

    const s = auth.status || {};
    const signedIn = Boolean(s.authenticated || s.username);
    const discordName = s.username || (isDesktop ? "Discord account" : "Discord account (preview)");

    const ideRows = IDE_EDITORS.map((e) => {
      const st = conn.ide[e.id] || "missing";
      const b = busy(`ide:${e.id}`);
      const sub = st === "installed"
        ? `<span class="ap-hint">Lithium · <span class="mc-ok">Installed</span></span>`
        : st === "ready"
          ? `<span class="ap-hint">Lithium · Ready to install</span>`
          : `<span class="ap-hint">Lithium · Editor not found</span>`;
      const action = st === "installed"
        ? btn("ghost-btn", `data-mc="ide-remove" data-editor="${e.id}"${b ? " disabled" : ""}`, b ? "Removing…" : "Uninstall")
        : st === "ready"
          ? btn("mc-btn mc-btn--light", `data-mc="ide-install" data-editor="${e.id}"${b ? " disabled" : ""}`, b ? "Installing…" : "Install")
          : btn("mc-btn mc-btn--off", 'disabled title="Install the editor first"', "Not installed");
      return `
        <div class="mc-row">
          ${brandGlyph(e.brand, e.icon)}
          <div class="ap-text"><span class="ap-label">${escapeHtml(e.name)}</span>${sub}</div>
          <div class="ap-control">${action}</div>
        </div>`;
    }).join("");

    page.innerHTML = `
      <section class="ap-section">
        <p class="section-label">Lithium MCP</p>
        <div class="mc-card">
          <div class="mc-head">
            <span class="mc-logo"><img src="assets/lithium-logo.png" alt="" /></span>
            <div class="mc-head-text">
              <div class="mc-title"><strong>Lithium MCP</strong><span class="mc-pill${running ? " is-on" : ""}">${busy("server") ? (running ? "Stopping" : "Starting") : running ? "Running" : "Stopped"}</span></div>
              <p>Connect your AI client to Lithium and let AI write and run scripts for the game.</p>
            </div>
            <div class="mc-head-actions">
              ${btn("icon-btn", `data-mc="refresh" title="Refresh status" aria-label="Refresh status"`, ico("#i-refresh"))}
              ${btn(`ghost-btn${conn.panel === "docs" ? " is-on" : ""}`, 'data-mc="docs" aria-expanded="' + (conn.panel === "docs") + '"', `${ico("#i-file")}Docs`)}
              ${btn(`ghost-btn${conn.panel === "ais" ? " is-on" : ""}`, 'data-mc="ais" aria-expanded="' + (conn.panel === "ais") + '"', `${ico("#i-bolt")}Supported AIs`)}
              ${btn("ghost-btn mc-power", `data-mc="power"${busy("server") ? " disabled" : ""}`, `${ico("#i-power")}${running ? "Stop" : "Start"}`)}
            </div>
          </div>
          ${panel}
          <div class="mc-list">${clientRows}</div>
          <button type="button" class="mc-expander" data-mc="perms" aria-expanded="${conn.permsOpen}">
            <svg class="icon mc-chev${conn.permsOpen ? " is-open" : ""}"><use href="#i-chevron-right" /></svg>
            <span>Permissions</span>
            <span class="mc-count" title="${permOn} of ${permCount} allowed">${permOn === permCount ? permCount : `${permOn}/${permCount}`}</span>
          </button>
          ${permRows}
          <div class="mc-row mc-row--foot">
            <div class="ap-text"><span class="ap-label mc-strong">Start MCP automatically</span><span class="ap-hint">Start Lithium MCP when Lithium opens</span></div>
            <div class="ap-control">${toggleHtml(conn.autoStart, 'data-mc="autostart"', "Start MCP automatically")}</div>
          </div>
        </div>
      </section>

      <section class="ap-section">
        <p class="section-label">GitHub Gists</p>
        <div class="mc-card">${gist}</div>
      </section>

      <section class="ap-section">
        <p class="section-label">Discord account</p>
        <div class="mc-card">
          <div class="mc-row mc-row--first">
            <span class="mc-avatar" id="mcAvatar"></span>
            <div class="ap-text"><span class="ap-label mc-strong mc-name">${escapeHtml(discordName)}</span><span class="ap-hint">${signedIn ? "Discord linked to your Lithium account." : "Sign in with Discord to link your account."}</span></div>
            <div class="ap-control">${btn("ghost-btn", 'data-mc="manage"', `${ico("#i-external")}Manage`)}</div>
          </div>
          <div class="mc-row">
            <span class="mc-glyph"><img class="mc-brand-img" src="assets/brand/discord.svg" alt="" /></span>
            <div class="ap-text"><span class="ap-label">Discord Rich Presence</span><span class="ap-hint">Show what you're doing in Lithium on your Discord profile.</span></div>
            <div class="ap-control">${toggleHtml(conn.richPresence, 'data-mc="presence"', "Discord Rich Presence", busy("presence"))}</div>
          </div>
        </div>
      </section>

      <section class="ap-section">
        <p class="section-label">IDE integrations</p>
        <div class="mc-card">
          <div class="mc-intro">
            <strong>Lithium editor extension</strong>
            <p>Adds Lithium actions to VS Code compatible editors: attach the game, execute the active script, open files as Lithium tabs, and keep shared files synced through disk.</p>
          </div>
          <div class="mc-list">${ideRows}</div>
        </div>
      </section>
      ${isDesktop ? "" : '<p class="mc-note">Preview: actions here are simulated. In the desktop app they change your AI clients, GitHub link and editors for real.</p>'}`;

    paintAvatar($("#mcAvatar"), s, discordName);
    wireBrandIcons(page);
    setMcpStatus(mcpConnected());
  }

  async function connRefresh(announce) {
    if (!isDesktop) {
      renderConnections();
      if (announce) toast("ok", "Status refreshed.");
      return;
    }
    try {
      const st = await invokeCommand("mcp_state");
      if (st) {
        conn.running = Boolean(st.running);
        if (st.clients) Object.assign(conn.clients, st.clients);
        if (st.config) conn.config = typeof st.config === "string" ? st.config : JSON.stringify(st.config, null, 2);
      }
      const ide = await invokeCommand("ide_state").catch(() => null);
      if (ide) Object.assign(conn.ide, ide);
      saveConnections();
      if (announce) toast("ok", "Status refreshed.");
    } catch (error) {
      if (announce) connFail("Refreshing MCP status", error);
    }
    renderConnections();
  }

  async function withBusy(key, work) {
    if (conn.busy.has(key)) return;
    conn.busy.add(key);
    renderConnections();
    try {
      await work();
    } finally {
      conn.busy.delete(key);
      saveConnections();
      renderConnections();
    }
  }

  $("#settingsMcp")?.addEventListener("click", (event) => {
    const el = event.target.closest("[data-mc]");
    if (!el || el.disabled) return;
    const act = el.dataset.mc;

    if (act === "refresh") return void connRefresh(true);
    if (act === "docs" || act === "ais") {
      conn.panel = conn.panel === act ? null : act;
      return renderConnections();
    }
    if (act === "copy-config") {
      navigator.clipboard?.writeText(mcpConfigText()).then(
        () => toast("ok", "MCP config copied."),
        () => toast("err", "Could not copy."),
      );
      return;
    }
    if (act === "perms") {
      conn.permsOpen = !conn.permsOpen;
      saveConnections();
      return renderConnections();
    }
    if (act === "power") {
      const start = !conn.running;
      return void withBusy("server", async () => {
        try {
          await connCall(start ? "mcp_start" : "mcp_stop", {}, true);
          conn.running = start;
          toast("ok", start ? "Lithium MCP started." : "Lithium MCP stopped.");
        } catch (error) {
          connFail(start ? "Starting MCP" : "Stopping MCP", error);
        }
      });
    }
    if (act === "client") {
      const id = el.dataset.client;
      const enabled = !conn.clients[id];
      const name = MCP_CLIENTS.find((c) => c.id === id)?.name || id;
      return void withBusy(`client:${id}`, async () => {
        try {
          const res = await connCall("mcp_client_set", { client: id, enabled }, () => ({ connected: enabled }));
          conn.clients[id] = Boolean(res && "connected" in res ? res.connected : enabled);
          toast("ok", enabled ? `${name} connected. Restart ${name} if it is open.` : `${name} disconnected.`);
        } catch (error) {
          connFail(`${enabled ? "Connecting" : "Disconnecting"} ${name}`, error);
        }
      });
    }
    if (act === "reconnect") {
      const id = el.dataset.client;
      const name = MCP_CLIENTS.find((c) => c.id === id)?.name || id;
      return void withBusy(`client:${id}`, async () => {
        try {
          await connCall("mcp_client_reconnect", { client: id }, true);
          toast("ok", `${name} reconnected.`);
        } catch (error) {
          connFail(`Reconnecting ${name}`, error);
        }
      });
    }
    if (act === "perm") {
      const id = el.dataset.perm;
      conn.permissions[id] = !conn.permissions[id];
      saveConnections();
      renderConnections();
      if (isDesktop) invokeCommand("mcp_set_permissions", { permissions: conn.permissions }).catch((e) => connFail("Saving permissions", e));
      return;
    }
    if (act === "autostart") {
      conn.autoStart = !conn.autoStart;
      saveConnections();
      return renderConnections();
    }
    if (act === "gist-on") {
      return void withBusy("gist", async () => {
        try {
          const res = await connCall("gist_connect", {}, () => ({ login: "github-user" }));
          if (res && res.login) {
            conn.gist = { login: res.login };
            toast("ok", `GitHub connected as ${res.login}.`);
          }
        } catch (error) {
          connFail("Connecting GitHub", error);
        }
      });
    }
    if (act === "gist-off") {
      return void withBusy("gist", async () => {
        try {
          await connCall("gist_disconnect", {}, true);
          conn.gist = null;
          toast("ok", "GitHub disconnected.");
        } catch (error) {
          connFail("Disconnecting GitHub", error);
        }
      });
    }
    if (act === "manage") return void openExternal("https://lithium-exec.com/dashboard", "your dashboard");
    if (act === "presence") {
      const enabled = !conn.richPresence;
      return void withBusy("presence", async () => {
        try {
          await connCall("discord_rich_presence", { enabled }, true);
          conn.richPresence = enabled;
        } catch (error) {
          connFail("Discord Rich Presence", error);
        }
      });
    }
    if (act === "ide-install" || act === "ide-remove") {
      const id = el.dataset.editor;
      const install = act === "ide-install";
      const name = IDE_EDITORS.find((e) => e.id === id)?.name || id;
      return void withBusy(`ide:${id}`, async () => {
        try {
          await connCall(install ? "ide_install_extension" : "ide_uninstall_extension", { editor: id }, true);
          conn.ide[id] = install ? "installed" : "ready";
          toast("ok", install ? `${name} installed.` : `${name} removed.`);
        } catch (error) {
          connFail(install ? `Installing ${name}` : `Removing ${name}`, error);
        }
      });
    }
  });

  if (isDesktop && conn.autoStart) {
    invokeCommand("mcp_start")
      .then(() => { conn.running = true; })
      .catch(() => {})
      .finally(() => void connRefresh(false));
  }

  /* ----------------------------------------------------------
     the game view

     Its own top-bar tab with a left sidebar: Installation, Accounts,
     Groups, Games, HWID Spoofer, Generator, Options. Installation is the
     old Versions page, moved here unchanged. Options is a settings form
     saved to settings.json ("roblox"); the rest talk to desktop commands
     that fail soft in the preview.
     ---------------------------------------------------------- */

  const RBX_PANES = [
    { id: "install", icon: "#i-download", label: "Installation", title: "Installation" },
    { id: "accounts", icon: "#i-user", label: "Accounts", title: "Accounts" },
    { id: "groups", icon: "#i-users", label: "Groups", title: "Groups" },
    { id: "games", icon: "#i-grid", label: "Games", title: "Games" },
    { id: "hwid", icon: "#i-monitor", label: "HWID Spoofer", title: "HWID Spoofer" },
    { id: "generator", icon: "#i-sparkle", label: "Generator", title: "Generator" },
    { id: "options", icon: "#i-sliders", label: "Options", title: "Options" },
  ];

  const ROPT_KEY = "lithium.roblox.v1";

  const ROPT_SPEC = [
    {
      title: "Installation",
      rows: [
        { key: "autoDownload", icon: "#i-download", label: "Download Supported Client on Startup", hint: "Automatically install the supported version when it is missing.", type: "toggle", def: false },
      ],
    },
    {
      title: "Display",
      rows: [
        { key: "unlockResize", icon: "#i-expand", label: "Unlock game window resize", hint: "Allow smaller game windows while Lithium is running.", type: "toggle", def: false },
        { key: "hideDetails", icon: "#i-eye-off", label: "Hide details", hint: "Hide account info from view.", type: "toggle", def: false },
      ],
    },
    {
      title: "Multi-launch",
      rows: [
        { key: "multiRoblox", icon: "#i-layers", label: "Multi instance", hint: "Run more than one game instance at the same time.", type: "toggle", def: true },
        { key: "joinDelay", icon: "#i-clock", label: "Join delay", hint: "Seconds between each account joining.", type: "range", min: 0, max: 30, step: 1, unit: "s", def: 1 },
        { key: "autoCookieRefresh", icon: "#i-refresh", label: "Auto cookie refresh", hint: "Refresh cookies periodically to prevent expiration.", type: "toggle", def: true },
        { key: "recoverCrashed", icon: "#i-refresh", label: "Recover crashed instances", hint: "Bring a game window back after a crash, forced update, or external kill.", type: "toggle", def: false },
      ],
    },
    {
      title: "Security",
      rows: [
        { key: "encryption", icon: "#i-lock", label: "Encryption", hint: "Encrypt saved accounts and cookies with a password.", type: "toggle", def: false },
      ],
    },
    {
      title: "game client",
      rows: [
        { key: "autoGraphics", icon: "#i-chart", label: "Auto graphics", hint: "Let the game pick the render quality.", type: "toggle", def: true },
        { key: "unlimitedFps", icon: "#i-infinity", label: "Unlimited FPS", hint: "Don't write any FPS cap to the game's settings.", type: "toggle", def: true },
        { key: "limitMemory", icon: "#i-memory", label: "Limit client memory", hint: "Cap the physical RAM each client may hold.", type: "toggle", def: false },
        { key: "lowerBackground", icon: "#i-gauge", label: "Lower background clients", hint: "Drop the CPU priority of game clients while several run, so the one you're looking at keeps up.", type: "toggle", def: false },
        { key: "robloxTray", icon: "#i-tray", label: "Game system tray", hint: "Let the game minimize to the tray when its window is closed. Applies to the game and supported bootstrappers.", type: "toggle", def: true },
        { key: "robloxVolume", icon: "#i-volume", label: "Game volume", hint: "OS-level volume of every running game window. Applies instantly.", type: "range", min: 0, max: 100, step: 5, unit: "", def: 100 },
      ],
    },
    {
      title: "Backup",
      rows: [
        { key: "exportAccounts", icon: "#i-download", label: "Export all accounts", hint: "Password-encrypted .lithiumbackup file.", type: "action", button: "Export" },
        { key: "importAccounts", icon: "#i-upload", label: "Import from backup", hint: "Restore accounts from a .lithiumbackup file.", type: "action", button: "Import" },
      ],
    },
  ];

  const ropts = loadForm(ROPT_KEY, pageDefaults(ROPT_SPEC));

  const HWID_MODULES = [
    { id: "mac", icon: "#i-hash", label: "Spoof MAC address", hint: "Randomize the network adapter identifier.", def: true },
    { id: "driver", icon: "#i-bolt", label: "Load kernel driver", hint: "Map the vulnerable driver to reset WMI ids.", def: true },
    { id: "cleaner", icon: "#i-trash", label: "Run smart cleaner", hint: "Clear game residue from disk before the run.", def: false },
  ];

  const hwid = (() => {
    const base = { mac: true, driver: true, cleaner: false, lastRun: "", restart: false };
    try {
      const saved = JSON.parse(localStorage.getItem("lithium.hwid.v1") || "null");
      if (saved && typeof saved === "object") return { ...base, ...saved };
    } catch {}
    return base;
  })();
  hwid.state = "idle"; // idle | running | done
  hwid.activity = [];

  function saveHwid() {
    try {
      const { state, activity, ...keep } = hwid;
      localStorage.setItem("lithium.hwid.v1", JSON.stringify(keep));
    } catch {}
  }

  const rbxBusy = new Set();

  function setRobloxPane(name) {
    const pane = RBX_PANES.find((p) => p.id === name) ? name : "install";
    state.robloxPane = pane;
    $$("#robloxSide [data-rbx]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.rbx === pane);
    });
    $$("#robloxPanes [data-rbx-pane]").forEach((el) => {
      el.hidden = el.dataset.rbxPane !== pane;
    });
    const titleEl = $("#robloxPaneTitle");
    if (titleEl) titleEl.textContent = (RBX_PANES.find((p) => p.id === pane) || {}).title || "Launcher";
    try {
      localStorage.setItem("lithium.robloxpane.v1", pane);
    } catch {}
    if (pane === "install") void detectRoblox();
    if (pane === "hwid") renderHwid();
    if (pane === "accounts" || pane === "groups" || pane === "games" || pane === "generator") renderRbxSimple(pane);
    window.requestAnimationFrame(syncNavPills);
  }

  /* ---- Options form ---- */

  async function onRobloxOption(key, value) {
    if (key === "__action") {
      if (value === "exportAccounts") {
        const pass = await openDialog({ title: "Export all accounts", body: "Set a password for the encrypted .lithiumbackup file. You'll need it to import.", ok: "Export", textarea: null });
        if (pass !== false) {
          const ok = await appCommand("export_accounts", {}, "Exporting accounts");
          if (ok) toast("ok", "Accounts exported.");
        }
      } else if (value === "importAccounts") {
        const ok = await appCommand("import_accounts", {}, "Importing accounts");
        if (ok) {
          toast("ok", "Accounts imported.");
          renderRbxSimple("accounts");
        }
      }
      return;
    }
    // Volume applies live; everything else is read by the launcher on next run.
    if (key === "robloxVolume") {
      await appCommand("set_roblox_volume", { volume: Number(value) }, "Game volume");
    } else if (key === "robloxTray") {
      await appCommand("set_roblox_tray", { enabled: Boolean(value) }, "Game system tray");
    } else if (key === "encryption" && value) {
      const pass = await openDialog({ title: "Enable encryption", body: "Saved accounts and cookies will be encrypted with this password. There's no way to recover them if you forget it.", ok: "Enable", textarea: null });
      if (pass === false) {
        ropts.encryption = false;
        renderForm($("#robloxOptions"), ROPT_SPEC, ropts);
        persistForm("roblox", ROPT_KEY, ropts);
        return;
      }
      await appCommand("set_encryption", { enabled: true }, "Encryption");
    } else if (key === "encryption" && !value) {
      await appCommand("set_encryption", { enabled: false }, "Encryption");
    }
  }

  /* ---- HWID Spoofer ---- */

  function renderHwid() {
    const pane = $('[data-rbx-pane="hwid"]');
    if (!pane) return;
    // HWID Spoofer comes with Pro (monthly or lifetime) only.
    if (!devAllowed()) {
      pane.innerHTML = `<div class="rbx-empty is-locked"><svg class="rbx-empty-ico"><use href="#i-lock" /></svg><strong>HWID Spoofer is part of Pro</strong><p>Pro and Pro Lifetime include the HWID spoofer. Free and Starter plans don't.</p><div class="rbx-empty-actions"><button type="button" class="mc-btn mc-btn--light" data-rbx-act="get-pro">Get Pro</button></div></div>`;
      return;
    }
    const selected = HWID_MODULES.filter((m) => hwid[m.id]).length;
    const running = hwid.state === "running";
    const stateLabel = running ? "Spoofing…" : hwid.state === "done" ? "Done" : "Idle";
    const rows = HWID_MODULES.map((m) => `
      <div class="mc-row">
        <span class="mc-glyph">${ico(m.icon)}</span>
        <div class="ap-text"><span class="ap-label">${escapeHtml(m.label)}</span><span class="ap-hint">${escapeHtml(m.hint)}</span></div>
        <div class="ap-control">${toggleHtml(Boolean(hwid[m.id]), `data-hwid="${m.id}"`, m.label, running)}</div>
      </div>`).join("");
    const activity = hwid.activity.length
      ? hwid.activity.map((line) => `<div class="hw-log-row">${ico("#i-check")}<span>${escapeHtml(line)}</span></div>`).join("")
      : `<div class="hw-empty">${ico("#i-clock")}<span>No runs in this session</span></div>`;
    pane.innerHTML = `
      <div class="hw-grid">
        <div class="hw-main">
          <div class="mc-card">${rows}</div>
          <button type="button" class="hw-start${running ? " is-running" : ""}" data-hwid-start aria-label="Hold to start spoof">
            <span class="hw-start-fill"></span>
            <span class="hw-start-label">${running ? "Spoofing…" : "Hold to start spoof"}</span>
          </button>
        </div>
        <aside class="hw-side">
          <p class="section-label">Overview</p>
          <div class="hw-state"><svg class="icon"><use href="#i-monitor" /></svg><strong>${escapeHtml(stateLabel)}</strong></div>
          <div class="hw-stat"><span>Selected modules</span><b>${selected} of ${HWID_MODULES.length}</b></div>
          <div class="hw-stat"><span>Last run</span><b>${escapeHtml(hwid.lastRun || "Not run this session")}</b></div>
          <div class="hw-stat"><span>Restart</span><b>${hwid.restart ? "Requested" : "Not requested"}</b></div>
        </aside>
      </div>
      <div class="hw-activity">
        <div class="hw-activity-head"><p class="section-label">Recent activity</p><span class="hw-activity-when">This session</span></div>
        ${activity}
      </div>
      ${isDesktop ? "" : '<p class="mc-note">Preview: the spoofer needs the desktop app with administrator rights.</p>'}`;
  }

  async function runSpoof() {
    if (hwid.state === "running") return;
    if (!devAllowed()) {
      toast("err", "HWID Spoofer needs a Pro plan.");
      renderHwid();
      return;
    }
    const modules = HWID_MODULES.filter((m) => hwid[m.id]).map((m) => m.id);
    if (!modules.length) {
      toast("warn", "Turn on at least one module first.");
      return;
    }
    hwid.state = "running";
    renderHwid();
    const ok = await appCommand("hwid_spoof", { modules }, "HWID spoof");
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (ok) {
      hwid.state = "done";
      hwid.lastRun = now;
      hwid.restart = modules.includes("driver");
      hwid.activity.unshift(`${now} · spoofed ${modules.join(", ")}`);
      toast("ok", hwid.restart ? "HWID spoofed · restart to finish." : "HWID spoofed.");
    } else {
      hwid.state = "idle";
    }
    saveHwid();
    renderHwid();
  }

  // Press-and-hold: the fill sweeps over ~1.1s, then the spoof runs.
  let holdTimer = 0;
  let holdRaf = 0;
  function bindHold(button) {
    const fill = button.querySelector(".hw-start-fill");
    let start = 0;
    const DURATION = 1100;
    const cancel = () => {
      window.clearTimeout(holdTimer);
      window.cancelAnimationFrame(holdRaf);
      holdTimer = 0;
      if (fill) fill.style.width = "0%";
      button.classList.remove("is-holding");
    };
    const tick = () => {
      const pct = Math.min(100, ((performance.now() - start) / DURATION) * 100);
      if (fill) fill.style.width = `${pct}%`;
      if (pct < 100) holdRaf = window.requestAnimationFrame(tick);
    };
    button.addEventListener("pointerdown", (event) => {
      if (hwid.state === "running") return;
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      start = performance.now();
      button.classList.add("is-holding");
      holdRaf = window.requestAnimationFrame(tick);
      holdTimer = window.setTimeout(() => {
        cancel();
        void runSpoof();
      }, DURATION);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => button.addEventListener(type, cancel));
  }

  /* ---- Accounts / Groups / Games / Generator ---- */

  const RBX_SIMPLE = {
    accounts: {
      icon: "#i-user", empty: "No game accounts saved yet.",
      sub: "Add a game account to launch, multi-run and manage it from Lithium.",
      actions: [{ act: "add-account", label: "Add account", primary: true }, { act: "import-accounts", label: "Import" }],
      command: "list_accounts",
    },
    groups: {
      soon: true,
      icon: "#i-users", empty: "Groups aren't available yet.",
      sub: "It will show the groups your saved accounts are in. It arrives in a later update.",
      actions: [{ act: "go-accounts", label: "Add an account", primary: true }],
      command: "list_groups",
    },
    games: {
      soon: true,
      icon: "#i-grid", empty: "Games aren't available yet.",
      sub: "It will let you pin games and launch straight into them. It arrives in a later update.",
      actions: [{ act: "add-game", label: "Add game", primary: true }],
      command: "list_games",
    },
    generator: {
      soon: true,
      icon: "#i-sparkle", empty: "The account generator isn't available yet.",
      sub: "It will create game accounts and save them to Accounts. It arrives in a later update.",
      actions: [{ act: "generate", label: "Generate account", primary: true }],
      command: "list_generated",
    },
  };

  const rbxData = { accounts: null, groups: null, games: null, generator: null };

  async function renderRbxSimple(name) {
    const pane = $(`[data-rbx-pane="${name}"]`);
    const spec = RBX_SIMPLE[name];
    if (!pane || !spec) return;
    if (spec.soon) {
      pane.innerHTML = `<div class="rbx-empty is-soon"><svg class="rbx-empty-ico"><use href="${spec.icon}" /></svg><strong>${escapeHtml(spec.empty)}</strong><p>${escapeHtml(spec.sub)}</p></div>`;
      return;
    }
    if (rbxData[name] === null && isDesktop) {
      rbxData[name] = (await appCommand(spec.command, {}, spec.title)) || [];
    }
    const items = Array.isArray(rbxData[name]) ? rbxData[name] : [];
    const actions = spec.actions.map((a) => `<button type="button" class="${a.primary ? "mc-btn mc-btn--light" : "ghost-btn"}" data-rbx-act="${a.act}">${escapeHtml(a.label)}</button>`).join("");
    const body = items.length
      ? `<div class="mc-card">${items.map((it) => `
          <div class="mc-row">
            <span class="mc-avatar" data-sensitive>${escapeHtml(String(it.name || it.username || "?").slice(0, 1).toUpperCase())}</span>
            <div class="ap-text"><span class="ap-label" data-sensitive>${escapeHtml(String(it.name || it.username || "Account"))}</span><span class="ap-hint">${escapeHtml(String(it.detail || it.id || ""))}</span></div>
          </div>`).join("")}</div>`
      : `<div class="rbx-empty"><svg class="rbx-empty-ico"><use href="${spec.icon}" /></svg><strong>${escapeHtml(spec.empty)}</strong><p>${escapeHtml(spec.sub)}</p><div class="rbx-empty-actions">${actions}</div></div>`;
    pane.innerHTML = `${items.length ? `<div class="rbx-pane-actions">${actions}</div>` : ""}${body}${isDesktop ? "" : '<p class="mc-note">Preview: this talks to the desktop app.</p>'}`;
  }

  /* ---- wiring ---- */

  // Plan changed (sign in, sign out, upgrade): redraw the HWID pane.
  window.addEventListener("lithium:plan", () => {
    if (state.robloxPane === "hwid") renderHwid();
  });

  renderForm($("#robloxOptions"), ROPT_SPEC, ropts);
  bindForm($("#robloxOptions"), ROPT_SPEC, ropts, "roblox", ROPT_KEY, onRobloxOption);
  if (isDesktop) persistForm("roblox", ROPT_KEY, ropts);
  // Apply & relaunch button under the Options form.
  $("#robloxApply")?.addEventListener("click", async () => {
    const ok = await appCommand("apply_roblox_options", { options: ropts }, "Apply options");
    if (ok) toast("ok", "Options applied to running clients.");
  });

  $("#robloxSide")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-rbx]");
    if (button) setRobloxPane(button.dataset.rbx);
  });

  $("#robloxPanes")?.addEventListener("click", (event) => {
    const toggle = event.target.closest(".ap-toggle[data-hwid]");
    if (toggle) {
      if (hwid.state === "running") return;
      hwid[toggle.dataset.hwid] = !hwid[toggle.dataset.hwid];
      saveHwid();
      renderHwid();
      return;
    }
    const act = event.target.closest("[data-rbx-act]");
    if (act) {
      const name = act.dataset.rbxAct;
      if (name === "go-accounts") return setRobloxPane("accounts");
      if (name === "get-pro") return openExternal("https://lithium-exec.com", "lithium-exec.com");
      if (name === "add-account") return void (async () => { if (await appCommand("add_account", {}, "Add account")) { rbxData.accounts = null; renderRbxSimple("accounts"); } })();
      if (name === "import-accounts") return void (async () => { if (await appCommand("import_accounts", {}, "Import accounts")) { rbxData.accounts = null; renderRbxSimple("accounts"); } })();
      if (name === "add-game") return void (async () => { const id = await openDialog({ title: "Pin a game", body: "Enter the game place ID to pin.", ok: "Pin", textarea: "" }); if (id) { await appCommand("add_game", { placeId: String(id).trim() }, "Pin game"); rbxData.games = null; renderRbxSimple("games"); } })();
      if (name === "generate") return void (async () => { if (await appCommand("generate_account", {}, "Generate account")) { rbxData.generator = null; renderRbxSimple("generator"); } })();
    }
  });

  const hwStart = $("[data-hwid-start]");
  // The start button is re-rendered, so bind on the pane via delegation instead.
  $("#robloxPanes")?.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-hwid-start]");
    if (button && !button.dataset.bound) {
      button.dataset.bound = "1";
      bindHold(button);
      // Re-dispatch so this first press also counts.
      button.dispatchEvent(new PointerEvent("pointerdown", event));
    }
  }, true);

  /* ---- Explorer: hide and show (button next to the gear, Ctrl+B) ---- */

  const EXPLORER_KEY = "lithium.explorer.v1";

  function setExplorerHidden(hidden, persist = true) {
    document.documentElement.classList.toggle("explorer-hidden", hidden);
    const hide = $("#explorerHide");
    const show = $("#explorerShow");
    if (hide) hide.setAttribute("aria-expanded", String(!hidden));
    if (show) {
      show.setAttribute("aria-expanded", String(!hidden));
      show.title = hidden ? "Show sidebar (Ctrl+B)" : "Hide sidebar (Ctrl+B)";
      show.setAttribute("aria-label", hidden ? "Show sidebar" : "Hide sidebar");
      show.classList.toggle("is-on", !hidden);
    }
    if (persist) {
      try {
        localStorage.setItem(EXPLORER_KEY, hidden ? "hidden" : "shown");
      } catch {
        /* storage blocked */
      }
    }
    // The editor and the tab strip re-measure to the new width.
    window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }

  $("#explorerHide")?.addEventListener("click", () => setExplorerHidden(true));
  // One toggle at the start of the editor toolbar, in the same spot whether
  // the sidebar is open or closed.
  $("#explorerShow")?.addEventListener("click", () =>
    setExplorerHidden(!document.documentElement.classList.contains("explorer-hidden")));
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== "b") return;
    if (state.view !== "workspace") return;
    event.preventDefault();
    event.stopPropagation();
    setExplorerHidden(!document.documentElement.classList.contains("explorer-hidden"));
  }, true);
  try {
    setExplorerHidden(localStorage.getItem(EXPLORER_KEY) === "hidden", false);
  } catch {
    /* storage blocked */
  }

  /* ---- MCP status light ----
     The dot on the Dev button is the MCP sign: red while no MCP client is
     connected, green once one is. The desktop build answers `mcp_status`
     with { connected: bool }; until that command exists it stays red. */

  function setMcpStatus(connected) {
    const on = Boolean(connected);
    document.documentElement.dataset.mcp = on ? "on" : "off";
    const devBtn = $('.mode-btn[data-mode="dev"]');
    if (devBtn) devBtn.title = on ? "Dev mode · MCP connected" : "Dev mode · MCP not connected";
    const sbMcp = document.getElementById("sbMcp");
    if (sbMcp) sbMcp.title = on ? "MCP connected · open Connections" : "MCP not connected · open Connections";
  }

  async function refreshMcp() {
    if (!isDesktop) {
      setMcpStatus(mcpConnected());
      return;
    }
    try {
      const status = await invokeCommand("mcp_status");
      setMcpStatus(Boolean(status && (status.connected ?? status)));
    } catch {
      setMcpStatus(false);
    }
  }

  renderConnections();
  void refreshMcp();
  window.setInterval(refreshMcp, 4000);
  window.lithiumSetMcp = setMcpStatus;

  restoreTree();

  /* ----------------------------------------------------------
     Injection
     ---------------------------------------------------------- */

  function setInjectState(on, announce = true) {
    const changed = state.injected !== on;
    state.injected = on;
    paintOverviewState();
    const clients = state.clients.length;

    els.injectBtn.classList.toggle("is-on", on);
    els.injectBtn.setAttribute("aria-pressed", String(on));
    els.injectBtn.title = on ? "Injection active · click to refresh" : "Inject Lithium into the game";
    els.injectLabel.textContent = on ? "Injected" : "Inject";
    els.statusDot.classList.toggle("is-on", on);
    els.statusText.textContent = on
      ? `Injected · ${clients === 1 ? "1 client" : `${clients} clients`}`
      : "Not Injected";
    syncStatusMenu();

    if (!announce || !changed) return;

    if (on) {
      log("ok", "attached to the gamePlayerBeta.exe");
      log("info", "executor ready · press Execute or Ctrl+Enter");
      toast("ok", "Injected · module attached.");
    } else {
      log("warn", "module is not running");
      toast("info", "Not injected.");
    }
  }

  /* ----------------------------------------------------------
     Status dropdown

     When injected, the status line in the panel header opens a list of
     every attached client with its PID. "All clients" runs the next
     Execute everywhere; picking one client runs it on that one only.
     Both write the same targets the Clients popover uses.
     ---------------------------------------------------------- */

  const statusBtn = $("#statusBtn");
  const statusMenu = $("#statusMenu");

  const clientLabel = (client) => clientNameFor(client);

  /** "all" when every attached client will receive the next Execute,
      otherwise the id of the single picked client (or "some"). */
  function targetMode() {
    const targets = clientTargets().map(String);
    if (!state.clientTargetsTouched || targets.length === state.clients.length) return "all";
    if (targets.length === 1) {
      const pick = state.clients.find((client) => String(client.port) === targets[0]);
      return pick ? pick.id : "some";
    }
    return "some";
  }

  function syncStatusMenu() {
    if (!statusBtn || !els.statusText) return;

    const count = state.clients.length;
    const on = state.injected;
    statusBtn.disabled = !on;
    statusBtn.classList.toggle("is-on", on);

    if (!on) {
      els.statusText.textContent = "Not Injected";
      closeStatusMenu();
      return;
    }

    const mode = targetMode();
    const picked = state.clients.find((client) => client.id === mode);
    els.statusText.textContent = picked
      ? `Injected · ${clientLabel(picked)}`
      : mode === "all"
        ? `Injected · ${count <= 1 ? "1 client" : `All ${count} clients`}`
        : `Injected · ${clientTargets().length} of ${count}`;

    if (statusMenu && !statusMenu.hidden) renderStatusMenu();
  }

  function renderStatusMenu() {
    if (!statusMenu) return;
    const mode = targetMode();
    const check = '<svg class="icon status-check" aria-hidden="true"><use href="#i-check" /></svg>';

    const rows = state.clients.map((client) => {
      const picked = mode === client.id;
      return `
        <button class="status-opt${picked ? " is-picked" : ""}" type="button" role="option"
                aria-selected="${picked}" data-target="${escapeHtml(client.id)}">
          <span class="status-opt-main">${escapeHtml(clientLabel(client))}</span>
          <span class="status-opt-pid">PID ${escapeHtml(client.pid ?? "—")}</span>
          ${picked ? check : '<span class="status-check"></span>'}
        </button>`;
    }).join("");

    statusMenu.innerHTML = `
      <button class="status-opt${mode === "all" ? " is-picked" : ""}" type="button" role="option"
              aria-selected="${mode === "all"}" data-target="all">
        <span class="status-opt-main">All clients</span>
        <span class="status-opt-pid">${state.clients.length}</span>
        ${mode === "all" ? check : '<span class="status-check"></span>'}
      </button>
      ${rows ? `<div class="status-sep" aria-hidden="true"></div>${rows}` : ""}`;
  }

  function openStatusMenu() {
    if (!statusMenu || !statusBtn || statusBtn.disabled) return;
    renderStatusMenu();
    statusMenu.hidden = false;
    statusBtn.setAttribute("aria-expanded", "true");
    void refreshClients();
  }

  function closeStatusMenu() {
    if (!statusMenu || !statusBtn) return;
    statusMenu.hidden = true;
    statusBtn.setAttribute("aria-expanded", "false");
  }

  function pickTarget(target) {
    if (target === "all") {
      state.clientTargets = new Set(state.clients.map((client) => client.id));
      state.clientTargetsTouched = false;
    } else {
      state.clientTargets = new Set([target]);
      state.clientTargetsTouched = true;
    }
    saveClientTargets();
    renderClients();
    syncStatusMenu();
    closeStatusMenu();

    const picked = state.clients.find((client) => client.id === target);
    toast("info", picked ? `Executing on ${clientLabel(picked)} only.` : "Executing on all clients.");
  }

  if (statusBtn && statusMenu) {
    statusBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (statusMenu.hidden) openStatusMenu();
      else closeStatusMenu();
    });

    statusMenu.addEventListener("click", (event) => {
      const option = event.target.closest("[data-target]");
      if (option) pickTarget(option.dataset.target);
    });

    document.addEventListener("pointerdown", (event) => {
      if (statusMenu.hidden) return;
      if (event.target.closest("#panelStatus")) return;
      closeStatusMenu();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeStatusMenu();
    });
  }

  /* ----------------------------------------------------------
     Clients

     Every game process gets its own listener plate from the module, so the
     roster is just "which plates answer" joined with "who the client says it
     is". Toggles pick the targets for the next Execute; with nothing toggled a
     single client still runs, which keeps the one-account flow untouched.
     ---------------------------------------------------------- */

  const CLIENTS_KEY = "lithium.clients.v1";

  function loadClientTargets() {
    try {
      const saved = JSON.parse(localStorage.getItem(CLIENTS_KEY) || "null");
      if (!saved || !Array.isArray(saved.targets)) return;
      state.clientTargets = new Set(saved.targets.map(String));
      state.clientTargetsTouched = Boolean(saved.touched);
    } catch {
      /* corrupt payload: fall back to auto-targeting every client */
    }
  }

  function saveClientTargets() {
    try {
      localStorage.setItem(
        CLIENTS_KEY,
        JSON.stringify({
          targets: [...state.clientTargets],
          touched: state.clientTargetsTouched,
        }),
      );
    } catch {
      /* storage blocked: targeting still works for this session */
    }
  }

  function toggleClientTarget(id) {
    if (state.clientTargets.has(id)) state.clientTargets.delete(id);
    else state.clientTargets.add(id);
    state.clientTargetsTouched = true;
    saveClientTargets();
    renderClients();
    syncStatusMenu();
  }

  /// Ports to send the next script to. An untouched roster targets everything.
  function clientTargets() {
    const known = new Set(state.clients.map((client) => client.id));
    const picked = [...state.clientTargets].filter((id) => known.has(id));
    if (picked.length || state.clientTargetsTouched) {
      return picked.map(Number).filter((port) => Number.isFinite(port));
    }
    return state.clients.map((client) => client.port);
  }

  /// Guards the Execute paths: an emptied roster means the user turned every
  /// client off in the drawer, which is a deliberate "run nowhere".
  function hasTargets() {
    if (clientTargets().length) return true;
    log("warn", "no clients selected in the Clients panel");
    toast("warn", "Turn on a client in the Clients panel first.");
    return false;
  }

  function clientSummaryText() {
    const count = state.clients.length;
    if (!count) return "No clients attached";
    const targets = clientTargets().length;
    return `${count} attached · ${targets} ${targets === 1 ? "target" : "targets"}`;
  }

  /// Cheap fingerprint of everything the roster draws. Polling rewrites the
  /// list only when one of these values actually changed, so the avatars are
  /// not re-fetched and hover/focus survive the 5 s refresh.
  function clientsSignature() {
    const targets = [...clientTargets()].sort().join(",");
    return `${targets}|${state.clients
      .map((client) =>
        [client.id, client.pid, client.username, client.displayName, client.gameName, client.placeId].join("~"),
      )
      .join("|")}`;
  }

  let clientsPainted = "";

  function renderClients(force = false) {
    if (!els.clientList) return;

    // The drawer is the only place the roster is visible. Polling while it is
    // closed used to rebuild the whole list every 5 s for nothing.
    if (els.clientDrawer && els.clientDrawer.hidden) return;

    const signature = clientsSignature();
    if (!force && signature === clientsPainted) return;
    clientsPainted = signature;

    const targets = new Set(clientTargets().map(String));

    els.clientsSummary.textContent = clientSummaryText();
    els.clientsTargets.textContent = targets.size
      ? `${targets.size} ${targets.size === 1 ? "target" : "targets"}`
      : "no targets";

    if (!state.clients.length) {
      els.clientList.innerHTML = `
        <div class="client-empty">
          <span>Press Inject, or open a new instance with +.</span>
        </div>`;
      return;
    }

    els.clientList.innerHTML = state.clients
      .map((client) => {
        const selected = targets.has(client.id);
        const sub = [
          client.username ? `@${client.username}` : "",
          client.gameName || (client.placeId ? `place ${client.placeId}` : "unknown place"),
          `port ${client.port}`,
        ]
          .filter(Boolean)
          .join(" · ");
        const initial = (client.displayName || client.username || "?").slice(0, 1).toUpperCase();
        const avatar = client.avatarUrl
          ? `<img class="client-avatar" src="${escapeHtml(client.avatarUrl)}" alt="" loading="lazy" />`
          : `<span class="client-avatar client-avatar--blank">${escapeHtml(initial)}</span>`;

        return `
          <article class="client-card${selected ? " is-target" : ""}" data-client="${escapeHtml(client.id)}">
            ${avatar}
            <div class="client-meta">
              <span class="client-name">${escapeHtml(clientNameFor(client))}</span>
              <span class="client-sub">${escapeHtml(sub)}</span>
            </div>
            <div class="client-card-actions">
              <button class="client-inject" type="button" data-client-inject="${escapeHtml(client.id)}">Inject</button>
              <button class="client-toggle" type="button" data-client-toggle="${escapeHtml(client.id)}"
                aria-pressed="${selected}" title="${selected ? "Included in Execute" : "Excluded from Execute"}"></button>
            </div>
          </article>`;
      })
      .join("");
  }

  async function refreshClients() {
    if (!isDesktop || !invokeCommand) return;

    const list = await invokeCommand("list_clients").catch(() => null);
    if (!list) return;

    if (clientSetting("clearOutput") === "leave") {
      const changed = list.some((client) => {
        const before = state.clients.find((old) => old.id === client.id);
        return before && before.placeId && client.placeId && String(before.placeId) !== String(client.placeId);
      });
      if (changed) clearOutputPanel();
    }

    if (pref("terminal", "clearOnDisconnect") && state.clients.some((old) => !list.some((client) => client.id === old.id))) {
      clearOutputPanel();
      state.logs = [];
      if (state.panel === "terminal") renderPanel();
    }

    state.clients = list;
    const live = new Set(list.map((client) => client.id));

    if (!state.clientTargetsTouched) {
      // First sighting: every attached client is a target, so a single account
      // behaves exactly like before and two accounts run together by default.
      state.clientTargets = new Set(live);
    } else {
      for (const id of [...state.clientTargets]) {
        if (!live.has(id)) state.clientTargets.delete(id);
      }
    }

    renderClients();
    syncStatusMenu();

    if (state.injected !== list.length > 0) {
      setInjectState(list.length > 0, false);
    } else if (list.length) {
      syncStatusMenu();
    }
  }

  /** The Clients popover hangs under the toolbar button that opened it and
      stays inside the window. */
  function positionClients() {
    const anchor = $('.toolbar [data-act="clients"]');
    const panel = els.clientDrawer;
    if (!anchor || !panel) return;

    const rect = anchor.getBoundingClientRect();
    const width = panel.offsetWidth || 320;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    panel.style.left = `${left}px`;
    panel.style.top = `${rect.bottom + 6}px`;
  }

  function openClients(open = true) {
    state.clientsOpen = open;
    els.clientDrawer.hidden = !open;
    $('.toolbar [data-act="clients"]')?.classList.toggle("is-open", open);
    if (open) {
      positionClients();
      renderClients(true);
      void refreshClients();
    }
  }

  window.addEventListener("resize", () => {
    if (state.clientsOpen) positionClients();
  });

  // A click anywhere outside the popover (other than its own button) closes it.
  document.addEventListener("pointerdown", (event) => {
    if (!state.clientsOpen) return;
    if (event.target.closest("#clientsDrawer, .toolbar [data-act=\"clients\"]")) return;
    openClients(false);
  });

  async function injectClient(id) {
    if (!isDesktop) {
      toast("info", "Injection runs in the desktop build.");
      return;
    }
    if (!engineAllowed()) return;

    const client = state.clients.find((entry) => entry.id === id);
    if (!client) {
      toast("warn", "That client is gone.");
      return;
    }

    if (state.clientsBusy) return;
    state.clientsBusy = true;
    els.clientList.querySelectorAll("[data-client-inject]").forEach((btn) => {
      btn.disabled = true;
    });
    setPanel("terminal");
    log("info", `injecting port ${client.port}`);

    try {
      // The roster knows the pid behind the plate; the injector takes it as
      // argv[1] so the other clients are left alone.
      const result = await invokeCommand("launch_injector", { pid: client.pid || null });

      if (result.injected) {
        log("ok", `module attached on port ${client.port}`);
        toast("ok", `Injected into ${client.displayName || client.username}.`);
        await refreshClients();
        return;
      }

      if (result.code === 2) throw new Error("The game is not running.");
      if (result.code === 3) throw new Error("injector could not load Module.dll.");
      throw new Error(`injector exited with code ${result.code}.`);
    } catch (error) {
      log("err", String(error));
      toast("err", `Inject failed: ${error}`);
    } finally {
      state.clientsBusy = false;
      renderClients();
    }
  }

  async function openInstance() {
    if (!isDesktop) {
      toast("info", "Launching clients needs the desktop build.");
      return;
    }

    try {
      log("info", "clearing the singleton guard and opening a new client");
      const result = await invokeCommand("new_instance", { slug: "roblox" });
      log(
        "ok",
        `guard released in ${result.processes} client${result.processes === 1 ? "" : "s"} · new window launching`,
      );
      toast("info", "Opening another game window.");

      // Give the client time to boot before the roster asks who is there.
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await sleep(1500);
        await refreshClients();
        if (state.clients.length) break;
      }
    } catch (error) {
      log("err", String(error));
      toast("err", `New instance failed: ${error}`);
    }
  }

  const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  let injecting = false;

  async function toggleInject() {
    if (injecting) return;

    if (!isDesktop) {
      toast("info", "Injection runs in the desktop build.");
      return;
    }

    // No detach path in the module; the button attaches whichever game window
    // is still empty, and says so when every client already carries Lithium.
    injecting = true;
    els.injectBtn.disabled = true;
    setPanel("terminal");

    if (!engineAllowed()) {
      injecting = false;
      els.injectBtn.disabled = false;
      return;
    }

    try {
      let status = await invokeCommand("injection_status");

      if (status.injected && !clientSetting("multiInstance")) {
        toast("info", "Already injected · turn on Multi Instance in Settings → Client to add more clients.");
        return;
      }

      if (!status.robloxOpen) {
        log("info", "The game is not running · launching it first");
        await invokeCommand("launch_client", { slug: "roblox" });
        toast("info", "Launching the game · waiting for the client");

        // The injector needs RobloxPlayerBeta.exe alive before it can attach.
        for (let attempt = 0; attempt < 30; attempt += 1) {
          await sleep(1500);
          status = await invokeCommand("injection_status");
          if (status.robloxOpen) break;
        }

        if (!status.robloxOpen) {
          throw new Error("The game did not start. Open the game, then press Inject.");
        }
        log("ok", "game client detected");
      }

      log("info", "running injector.exe");
      const result = await invokeCommand("inject_next", {});

      if (result.injected) {
        setInjectState(true);
        await refreshClients();
        void showDecompilerOutput();
        return;
      }

      if (result.code === 4) {
        toast("info", "Every open client already has Lithium · open another instance to add one.");
        return;
      }

      if (result.code === 2) {
        throw new Error("The game is not running. Launch the game, then press Inject.");
      }
      if (result.code === 3) {
        throw new Error("injector could not load Module.dll into the game.");
      }
      if (result.finished) {
        throw new Error(`injector exited with code ${result.code}.`);
      }

      log("warn", "injector is still running · watching for the module");

      for (let attempt = 0; attempt < clientSetting("injectTimeout"); attempt += 1) {
        await sleep(1000);
        const next = await invokeCommand("injection_status");
        if (next.injected) {
          setInjectState(true);
          void showDecompilerOutput();
          return;
        }
      }

      throw new Error("Timed out waiting for the Lithium module.");
    } catch (error) {
      setInjectState(false, false);
      log("err", String(error));
      toast("err", `Inject failed: ${error}`);
    } finally {
      injecting = false;
      els.injectBtn.disabled = false;
    }
  }

  let statusPolling = false;

  async function refreshInjection() {
    if (!isDesktop || statusPolling) return;
    statusPolling = true;

    try {
      const status = await invokeCommand("injection_status");
      const wasInjected = state.injected;
      setInjectState(Boolean(status.injected), false);
      autoInjectCheck(status);
      if (wasInjected && !status.injected && clientSetting("clearOutput") === "close") clearOutputPanel();

      // Client closed or the module went away: the decompiler has nothing left
      // to serve, so it is taken down instead of idling on port 3000.
      if (wasInjected && !status.injected) {
        void invokeCommand("stop_decompiler").catch(() => {});
        void refreshClients();
      } else if (wasInjected !== Boolean(status.injected)) {
        void refreshClients();
      }
    } catch {
      /* the window may be closing */
    } finally {
      statusPolling = false;
    }
  }

  /* ----------------------------------------------------------
     Panel / logs
     ---------------------------------------------------------- */

  function log(kind, text) {
    state.logs.push({ kind, text, time: clock() });
    const maxLogs = Number(pref("terminal", "maxLines")) || 1000;
    if (state.logs.length > maxLogs) state.logs.splice(0, state.logs.length - maxLogs);
    if (state.panel === "terminal") schedulePanelPaint();
  }

  // Log lines arrive in bursts during an inject. Painting each one re-rendered
  // up to 200 rows of HTML; one paint per frame is the same result and stops
  // the window from choking while the injector talks.
  let panelPaintQueued = false;

  function schedulePanelPaint() {
    if (panelPaintQueued) return;
    panelPaintQueued = true;
    window.requestAnimationFrame(() => {
      panelPaintQueued = false;
      if (state.panel === "terminal") renderPanel();
    });
  }

  function renderPanel() {
    if (state.panel === "terminal") {
      els.panelBody.innerHTML = state.logs.length
        ? state.logs.map((entry) => `
            <div class="log-line log-${entry.kind}">
              <span class="log-time">${entry.time}</span>
              <span class="log-tag">${entry.kind}</span>
              <span class="log-text">${escapeHtml(entry.text)}</span>
            </div>`).join("")
        : emptyPanel("Nothing logged yet.", "#i-terminal");
      els.panelBody.scrollTop = els.panelBody.scrollHeight;
      return;
    }

    if (state.panel === "output") {
      const lines = state.outputLines.length
        ? state.outputLines
        : [
            state.injected
              ? "No execution output yet."
              : "game output stream idle.",
            state.injected
              ? "Press Execute or Ctrl+Enter to send a script."
              : "Inject a client to see live output.",
          ];

      els.panelBody.innerHTML = lines
        .map((line) => `<div class="log-line"><span class="log-text log-output">${escapeHtml(line)}</span></div>`)
        .join("");
      return;
    }

    const markers = activeMarkers();
    if (!markers.length) {
      els.panelBody.innerHTML = emptyPanel("No problems in this script.", "#i-check");
      return;
    }

    const file = escapeHtml(activeTab()?.name || "script");
    els.panelBody.innerHTML = markers
      .map((marker) => `
        <button class="problem-row" type="button" data-problem-line="${marker.startLineNumber}" data-problem-col="${marker.startColumn}">
          <svg class="icon problem-icon"><use href="#i-alert" /></svg>
          <span class="problem-msg">${escapeHtml(marker.message)}</span>
          <span class="problem-where">${file} · Ln ${marker.startLineNumber}, Col ${marker.startColumn}</span>
        </button>`)
      .join("");
  }

  els.panelBody?.addEventListener("click", (event) => {
    const row = event.target.closest("[data-problem-line]");
    if (row) revealProblem(Number(row.dataset.problemLine), Number(row.dataset.problemCol));
  });

  function emptyPanel(message, icon) {
    return `
      <div class="panel-empty">
        <svg class="icon"><use href="${icon}" /></svg>
        <span>${escapeHtml(message)}</span>
      </div>`;
  }

  /** Plain text of whatever the bottom panel shows, for the Copy button. */
  function panelText() {
    if (state.panel === "terminal") {
      return state.logs.map((entry) => `${entry.time}  ${entry.kind.padEnd(4)}  ${entry.text}`).join("\n");
    }
    if (state.panel === "output") return state.outputLines.join("\n");
    return "";
  }

  async function copyPanel() {
    const text = panelText();
    if (!text) {
      toast("info", "Nothing to copy.");
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      const copied = document.execCommand("copy");
      helper.remove();
      if (!copied) {
        toast("err", "Clipboard access was blocked.");
        return;
      }
    }
    toast("ok", state.panel === "terminal" ? "Terminal copied." : "Output copied.");
  }

  function clearPanel() {
    if (state.panel === "terminal") {
      state.logs = [];
    } else if (state.panel === "output") {
      state.outputLines = [];
    } else {
      return;
    }
    renderPanel();
  }

  $("#panelCopy")?.addEventListener("click", () => void copyPanel());
  $("#panelClear")?.addEventListener("click", clearPanel);

  function setPanel(name) {
    state.panel = name;
    $$("[data-panel]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.panel === name);
    });
    renderPanel();
    if (name === "output") void refreshOutput();
  }

  async function refreshOutput() {
    if (!isDesktop) {
      state.outputLines = ["game output needs the desktop build."];
      if (state.panel === "output") renderPanel();
      return;
    }

    if (!clientSetting("consoleRedirect")) {
      state.outputLines = ["Console redirection is off · turn it on in Settings → Client."];
      if (state.panel === "output") renderPanel();
      return;
    }

    try {
      const lines = await invokeCommand("read_output", { limit: Math.min(Number(pref("terminal", "maxLines")) || 1000, 5000) });
      state.outputLines = Array.isArray(lines) ? lines : [];
      // After a clear, only lines written since are shown.
      if (outputMark) {
        const at = state.outputLines.lastIndexOf(outputMark);
        if (at !== -1) state.outputLines = state.outputLines.slice(at + 1);
      }
    } catch (error) {
      state.outputLines = [`Could not read the module log: ${error}`];
    }

    if (state.panel === "output") renderPanel();
  }

  /* The decompiler runs windowless, so the panel is the only place its
     startup lines and per-script timings ever appear. Two reads: one right
     away, one after the sidecars have had time to bind and log. */
  async function showDecompilerOutput() {
    setPanel("output");
    await refreshOutput();
    await sleep(1200);
    await refreshOutput();
  }

  /* ----------------------------------------------------------
     Actions
     ---------------------------------------------------------- */

  async function execute() {
    const tab = activeTab();

    if (!tab || tab.kind === "welcome") {
      toast("warn", "Open a script buffer before executing.");
      return;
    }

    setPanel("terminal");

    if (!state.injected) {
      log("err", `cannot run ${tab.name} · no client attached`);
      log("warn", "press Inject to attach a client first");
      toast("warn", "Inject a client before running scripts.");
      return;
    }

    if (!currentCode().trim()) {
      log("warn", `${tab.name} is empty`);
      toast("warn", "That buffer is empty.");
      return;
    }

    if (!isDesktop) {
      log("warn", "execution runs in the desktop build");
      toast("warn", "Execution needs the desktop build.");
      return;
    }

    if (!engineAllowed()) return;
    if (!hasTargets()) return;

    log("info", `executing ${tab.name}`);

    try {
      const report = await invokeCommand("execute_script", {
        script: currentCode(),
        targets: clientTargets(),
      });

      const count = report.delivered.length;
      log("ok", `sent ${report.bytes} bytes to ${count} client${count === 1 ? "" : "s"}`);
      for (const line of report.failed || []) log("warn", line);
      toast("ok", count === 1 ? `Sent ${tab.name} to the game.` : `Sent ${tab.name} to ${count} clients.`);
      if (state.panel === "output") void refreshOutput();
    } catch (error) {
      if (String(error).includes("Not injected")) setInjectState(false, false);
      log("err", String(error));
      toast("err", String(error));
    }
  }

  function clearBuffer() {
    const tab = activeTab();
    if (!tab || tab.kind === "welcome") {
      toast("warn", "Nothing to clear on the welcome screen.");
      return;
    }

    setCode(tab, "");
    if (editor) editor.focus();
    toast("ok", `Cleared ${tab.name}.`);
  }

  async function saveBuffer() {
    const tab = activeTab();
    if (!tab || tab.kind === "welcome") {
      toast("warn", "Open a script buffer before saving.");
      return;
    }

    const baseName = tab.script || `${tab.name.toLowerCase().replace(/\s+/g, "_")}.lua`;
    const contents = currentCode();

    // A script from the sidebar saves straight back to its file.
    const treeRow = tab.script
      ? $$(".sidebar .tree-row.file[data-script]").find((row) => row.dataset.script === tab.script)
      : null;
    if (treeRow && LIBRARY[tab.script] !== undefined) {
      if (isDesktop) {
        try {
          await invokeCommand("write_script", {
            folder: sectionLabel(treeRow.closest(".tree-section").dataset.section),
            name: tab.script,
            contents,
          });
        } catch (error) {
          toast("err", `Could not save the script: ${error}`);
          return;
        }
      }
      LIBRARY[tab.script] = contents;
      saveTree();
      toast("ok", `Saved ${tab.script}.`);
      log("info", `saved ${tab.script}`);
      return;
    }

    if (isDesktop) {
      try {
        const savedPath = await invokeCommand("save_script", {
          defaultName: baseName,
          contents,
        });
        if (!savedPath) return;

        const savedName = savedPath.split(/[\\/]/).pop() || baseName;
        tab.name = savedName;
        tab.script = savedName;
        renderTabs();
        syncSidebarSelection();
        persistTabs(true);
        toast("ok", `Saved ${savedName}.`);
        log("info", `saved ${savedName}`);
      } catch (error) {
        toast("err", `Could not save the script: ${error}`);
      }
      return;
    }

    const blob = new Blob([contents], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = baseName;
    link.click();
    URL.revokeObjectURL(url);

    toast("ok", `Saved ${baseName}.`);
    log("info", `saved ${baseName}`);
  }

  async function copyBuffer() {
    const tab = activeTab();
    if (!tab || tab.kind === "welcome") {
      toast("warn", "Nothing to copy yet.");
      return;
    }

    const text = currentCode();

    const fallback = () => {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      const copied = document.execCommand("copy");
      helper.remove();
      return copied;
    };

    try {
      await navigator.clipboard.writeText(text);
      toast("ok", "Buffer copied to clipboard.");
      log("info", `copied ${tab.name} to clipboard`);
    } catch {
      if (fallback()) {
        toast("ok", "Buffer copied to clipboard.");
        log("info", `copied ${tab.name} to clipboard`);
      } else {
        toast("err", "Clipboard access was blocked.");
      }
    }
  }

  async function openFile() {
    if (!isDesktop) {
      els.fileInput.click();
      return;
    }

    try {
      const picked = await invokeCommand("pick_script");
      if (!picked) return;
      openImported(picked.name, picked.contents);
    } catch (error) {
      toast("err", `Could not open that file: ${error}`);
    }
  }

  /* ----------------------------------------------------------
     client versions
     ---------------------------------------------------------- */

  function renderVersions(note) {
    const installs = state.installs;

    if (note) {
      els.versionList.innerHTML = `
        <div class="empty-state">
          <svg class="icon"><use href="#i-alert" /></svg>
          <span>${escapeHtml(note)}</span>
        </div>`;
      return;
    }

    if (!installs || !installs.length) {
      els.versionList.innerHTML = `
        <div class="empty-state">
          <svg class="icon"><use href="#i-folder" /></svg>
          <span>No the game installations found. Install the game, Bloxstrap, Fishstrap or Voidstrap to see it here.</span>
        </div>`;
      return;
    }

    els.versionList.innerHTML = installs.map((install) => {
      const slug = escapeHtml(install.slug);
      const name = escapeHtml(install.name);
      const hasVersion = Boolean(install.version);
      const version = escapeHtml(install.version || "");
      const logo =
        install.slug === "roblox"
          ? `<span class="ver-icon-box"><span class="brand-icon brand-icon--roblox" role="img" aria-label="${name}"></span></span>`
          : `<span class="ver-icon-box"><img class="ver-icon-img" src="assets/brand/${slug}.webp" alt="${name} logo" draggable="false" /></span>`;
      const badge = install.supported
        ? `<span class="ver-badge ver-badge-ok">Supported</span>`
        : `<span class="ver-badge ver-badge-old">Unsupported</span>`;
      const versionRow = hasVersion
        ? `<span class="ver-string ver-string-link" role="button" tabindex="0" data-reveal="${escapeHtml(`${install.path}\\Versions\\${version}`)}" title="Open version folder">${version}</span>`
        : `<span class="ver-string">No version installed</span>`;

      return `
        <div class="ver-group">
          <div class="ver-group-title">${name}</div>
          <div class="ver-row">
            ${logo}
            <div class="ver-info">
              <div class="ver-name-row"><span class="ver-name">${name}</span>${badge}</div>
              ${versionRow}
            </div>
            <div class="ver-actions">
              <button class="launch-btn" type="button" data-launch="${slug}"><svg class="ver-play"><use href="#i-play" /></svg>Launch</button>
              <button class="uninstall-btn" type="button" data-uninstall="${slug}" data-version="${version}"${hasVersion ? "" : " disabled"}><svg class="icon"><use href="#i-trash" /></svg>Uninstall</button>
            </div>
          </div>
        </div>`;
    }).join("");
  }

  // The updater drops the game payload in the Lithium folder; this copies it
  // into each detected client's newest version, Fishstrap included.
  async function installClientDll() {
    if (!isDesktop) return;

    try {
      const report = await invokeCommand("install_client_dll");
      const swaps = report && Array.isArray(report.swaps) ? report.swaps : [];

      for (const swap of swaps) {
        log(swap.ok ? "ok" : "err", `${swap.client}: ${swap.message}`);
      }

      if (swaps.length === 0) {
        log("info", "no client version folder to install RobloxPlayerBeta.dll into yet");
      }
    } catch (error) {
      // Until the updater has run once the payload is simply not there.
      if (!String(error).includes("not in the Lithium folder")) {
        log("err", `client DLL install failed: ${error}`);
      }
    }
  }

  async function detectRoblox() {
    els.refreshVersions.classList.add("is-spinning");
    if (!isDesktop) {
      state.installs = null;
      renderVersions("Version detection runs in the desktop build. This preview cannot read your client installs.");
      els.refreshVersions.classList.remove("is-spinning");
      return;
    }

    try {
      const report = await invokeCommand("detect_roblox");
      state.installs = report && Array.isArray(report.installs) ? report.installs : [];
      renderVersions();
      void installClientDll();
    } catch (error) {
      state.installs = null;
      renderVersions(`Could not detect installed clients: ${error}`);
    } finally {
      els.refreshVersions.classList.remove("is-spinning");
    }
  }

  async function uninstallVersion(slug, version) {
    if (!version) return;

    if (!isDesktop) {
      toast("info", "Uninstalling versions needs the desktop build.");
      return;
    }

    const confirmed = window.confirm(
      `Remove ${version} from disk?\n\nThis deletes the version folder and cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await invokeCommand("uninstall_version", { slug, version });
      toast("ok", `Removed ${version.replace(/^version-/, "")}`);
      log("info", `uninstalled ${slug} ${version}`);
      void detectRoblox();
    } catch (error) {
      toast("err", `Could not uninstall: ${error}`);
    }
  }

  async function launchClient(slug) {
    if (!isDesktop) {
      toast("info", "Launching clients needs the desktop build.");
      return;
    }

    try {
      await invokeCommand("launch_client", { slug });
      toast("ok", `Launching ${slug === "roblox" ? "Launcher" : slug}…`);
      log("info", `launching ${slug}`);
    } catch (error) {
      toast("err", `Could not launch: ${error}`);
    }
  }

  async function revealPath(path) {
    if (!isDesktop) {
      toast("info", "Revealing folders needs the desktop build.");
      return;
    }

    try {
      await invokeCommand("reveal_path", { path });
    } catch (error) {
      toast("err", `Could not open that folder: ${error}`);
    }
  }

  async function downloadRoblox() {
    if (!isDesktop) {
      toast("info", "Client downloads open from the desktop build.");
      return;
    }

    try {
      await invokeCommand("open_url", { url: "https://www.roblox.com/download" });
      log("info", "opened roblox.com/download");
    } catch (error) {
      toast("err", `Could not open the download page: ${error}`);
    }
  }

  /* ----------------------------------------------------------
     Toasts
     ---------------------------------------------------------- */

  const TOAST_ICONS = {
    ok: "#i-check",
    info: "#i-terminal",
    warn: "#i-alert",
    err: "#i-alert",
  };

  function toast(kind, message) {
    const winMode = pref("behavior", "winNotify");
    if (isDesktop && (winMode === "all" || (winMode === "errors" && (kind === "err" || kind === "warn")))) {
      invokeCommand("notify", { title: "Lithium", body: String(message) }).catch(() => {});
    }
    if (!pref("behavior", "notify")) return;
    const rank = { info: 0, ok: 1, warn: 2, err: 3 };
    const min = { all: 0, results: 1, problems: 2, errors: 3 }[pref("behavior", "notifyTypes")] || 0;
    if ((rank[kind] || 0) < min) return;
    els.toastStack.dataset.pos = pref("behavior", "notifyPos");
    els.toastStack.dataset.size = String(pref("behavior", "notifySize"));
    if (pref("behavior", "notifySound")) playToastSound(kind);

    const node = document.createElement("div");
    node.className = `toast is-${kind}`;
    node.innerHTML = `
      <svg class="icon"><use href="${TOAST_ICONS[kind] || "#i-terminal"}" /></svg>
      <span>${escapeHtml(message)}</span>`;
    els.toastStack.append(node);

    window.setTimeout(() => {
      node.classList.add("is-out");
      node.addEventListener("animationend", () => node.remove(), { once: true });
    }, Math.max(1, Number(pref("behavior", "notifyDuration")) || 3) * 1000);
  }

  /* ----------------------------------------------------------
     Wiring
     ---------------------------------------------------------- */

  els.injectBtn.addEventListener("click", toggleInject);

  els.tabList.addEventListener("click", (event) => {
    const close = event.target.closest("[data-close]");
    if (close) {
      event.stopPropagation();
      // The × closes straight away: pressing it is the decision.
      closeTab(close.dataset.close);
      return;
    }

    const tab = event.target.closest("[data-tab]");
    if (tab) {
      setView("workspace");
      setActiveTab(tab.dataset.tab);
    }
  });

  $("#newTab").addEventListener("click", () => newScript());

  $$("[data-panel]").forEach((button) => {
    button.addEventListener("click", () => setPanel(button.dataset.panel));
  });

  $$("[data-window]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!isDesktop) {
        toast("info", "Window controls are handled by the desktop shell.");
        return;
      }

      try {
        if (button.dataset.window === "minimize") await desktopWindow.minimize();
        else if (button.dataset.window === "maximize") {
          await desktopWindow.toggleMaximize();
          document.documentElement.classList.toggle("is-maximized", await desktopWindow.isMaximized());
        }
        else if (button.dataset.window === "close") await desktopWindow.close();
      } catch (error) {
        toast("err", `Window action failed: ${error}`);
      }
    });
  });

  $$("[data-resize]").forEach((grip) => {
    grip.addEventListener("pointerdown", (event) => {
      if (!isDesktop) return;
      event.preventDefault();
      desktopWindow.startResizeDragging(grip.dataset.resize).catch(() => {});
    });
  });

  els.refreshVersions.addEventListener("click", () => void detectRoblox());

  /* Clients drawer wiring. It lives outside `#shell`, so it gets its own
     listeners rather than riding the workspace delegate. */
  if (els.clientsClose) {
    els.clientsClose.addEventListener("click", () => openClients(false));
  }
  if (els.clientsRefresh) {
    els.clientsRefresh.addEventListener("click", () => void refreshClients());
  }
  if (els.newInstanceBtn) {
    els.newInstanceBtn.addEventListener("click", () => void openInstance());
  }
  if (els.clientList) {
    els.clientList.addEventListener("click", (event) => {
      const inject = event.target.closest("[data-client-inject]");
      if (inject) {
        void injectClient(inject.dataset.clientInject);
        return;
      }

      const toggle = event.target.closest("[data-client-toggle]");
      if (toggle) toggleClientTarget(toggle.dataset.clientToggle);
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.clientDrawer.hidden) openClients(false);
  });

  document.addEventListener("click", (event) => {
    const launch = event.target.closest("[data-launch]");
    if (launch) {
      void launchClient(launch.dataset.launch);
      return;
    }

    const reveal = event.target.closest("[data-reveal]");
    if (reveal) {
      void revealPath(reveal.dataset.reveal);
      return;
    }

    const uninstall = event.target.closest("[data-uninstall]");
    if (uninstall) {
      void uninstallVersion(uninstall.dataset.uninstall, uninstall.dataset.version);
      return;
    }

    const home = event.target.closest("[data-home]");
    if (home) {
      setHomePage(home.dataset.home);
      return;
    }

    const setting = event.target.closest("[data-setting]");
    if (setting) {
      setSettingsPage(setting.dataset.setting);
      return;
    }

    const hubRunBtn = event.target.closest("[data-hub-run]");
    if (hubRunBtn) {
      event.preventDefault();
      event.stopPropagation();
      void executeHubScript(hubRunBtn.dataset.hubRun);
      return;
    }

    const hubEditorBtn = event.target.closest("[data-script-open]");
    if (hubEditorBtn) {
      event.preventDefault();
      event.stopPropagation();
      void showHubInEditor(hubEditorBtn.dataset.scriptOpen);
      return;
    }

    const hubCardEl = event.target.closest("[data-hub-script]");
    if (hubCardEl) {
      openHubScript(hubCardEl.dataset.hubScript, hubCardEl.dataset.hubPanel);
      return;
    }

    const hubSourceBtn = event.target.closest("[data-source]");
    if (hubSourceBtn) {
      setHubSource(hubSourceBtn.dataset.source);
      return;
    }

    const hubViewBtn = event.target.closest("[data-hub-view]");
    if (hubViewBtn) {
      setHubView(hubViewBtn.dataset.hubView);
      return;
    }

    const scriptRow = event.target.closest("[data-script]");
    if (scriptRow) {
      openScript(scriptRow.dataset.script);
      return;
    }

    const recent = event.target.closest("[data-open-tab]");
    if (recent) {
      openRecent(recent.dataset.openTab);
      return;
    }

    const folder = event.target.closest("[data-folder]");
    if (folder) {
      const section = folder.closest(".tree-section");
      const open = section.dataset.open !== "false";
      // One down-chevron; CSS turns it sideways while the folder is closed.
      section.dataset.open = open ? "false" : "true";
      return;
    }

    const nav = event.target.closest("[data-nav]");
    if (nav) {
      if (nav.dataset.nav === "home") {
        setHomePage(state.homePage);
      } else if (nav.dataset.nav === "settings") {
        setSettingsPage(state.lastSettingsPage || "client");
      } else if (nav.dataset.nav === "roblox") {
        setView("roblox");
        setRobloxPane(state.robloxPane || "install");
      } else if (nav.dataset.nav === "badge") {
        setView("badge");
      } else if (nav.dataset.nav === "http") {
        setView("http");
      } else if (nav.dataset.nav === "scripts") {
        setView("scripts");
      } else {
        setView("workspace");
        const scriptTab = state.tabs.find((tab) => tab.kind === "script");
        if (scriptTab) setActiveTab(scriptTab.id);
        else newScript();
      }
      return;
    }

    const action = event.target.closest("[data-act]");
    if (!action) return;

    switch (action.dataset.act) {
      case "execute":
        execute();
        break;
      case "clear":
        void requestClear();
        break;
      case "open":
        void openFile();
        break;
      case "save":
        void saveBuffer();
        break;
      case "copy":
        void copyBuffer();
        break;
      case "clients":
        openClients(els.clientDrawer.hidden);
        break;
      case "new-script":
        newScript();
        break;
      case "browse":
        setView("workspace");
        els.search.focus();
        els.search.select();
        break;
      case "discord":
        openExternal("https://discord.gg/projectlithium", "the Discord invite");
        break;
      case "website":
        openExternal("https://lithium-exec.com/", "lithium-exec.com");
        break;
      case "themes":
        setSettingsPage("appearance");
        break;
      case "license":
        toast("info", "Free license · never expires.");
        break;
      case "compat":
        openExternal(
          "https://sunc.rubis.app/?scrap=wutbTrQDdC62CYNw&key=1rgVxIBlIQtYfFkVh43qo7Q81JfPoIi2",
          "the sUNC test results",
        );
        break;
      case "accounts":
      case "games":
        toast("info", "Only client versions are available for now.");
        break;
      case "download-roblox":
        void downloadRoblox();
        break;
      case "launch":
        void launchClient("roblox");
        break;
      default:
        break;
    }
  });

  window.addEventListener("resize", syncNavPills);

  els.search.addEventListener("input", () => filterScripts(els.search.value));

  let hubSearchTimer = 0;

  const hubScroller = $(".page.hub");

  /* Pagination appends cards, so it is safe to page while a card is expanded;
     the old guard on the open card is what kept the feed from loading more. */
  const loadNextHubPage = () => {
    if (state.view !== "scripts" || state.hubView !== "browse") return;
    if (state.feedLoading || state.moreLoading) return;

    if (state.hubQuery.trim()) void loadMoreResults();
    else void loadBrowse(state.browse.page + 1);
  };

  /* An observer only reports a change. When a page finishes while the sentinel
     is still in view, nothing moves and nothing fires again, so the feed sat
     there with more pages available. Re-checking after every page keeps it
     filling until the sentinel is pushed out of sight. */
  function checkHubFill() {
    window.requestAnimationFrame(() => {
      if (!hubScroller || state.feedLoading || state.moreLoading) return;

      const remaining =
        hubScroller.scrollHeight - hubScroller.scrollTop - hubScroller.clientHeight;
      if (remaining < 360) loadNextHubPage();
    });
  }

  if (hubScroller) {
    if ("IntersectionObserver" in window) {
      const hubObserver = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          loadNextHubPage();
        },
        { root: hubScroller, rootMargin: "0px 0px 240px 0px" },
      );

      hubObserver.observe(els.hubSentinel);
    }

    /* The observer only reports a change, so a page that is already taller
       than the window never asks for page two. Reading the scroll position
       covers that (and an expanded card growing the page) as well. */
    hubScroller.addEventListener(
      "scroll",
      () => {
        const remaining =
          hubScroller.scrollHeight - hubScroller.scrollTop - hubScroller.clientHeight;
        if (remaining < 360) loadNextHubPage();
      },
      { passive: true },
    );
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;

    const card = event.target.closest?.(".card[data-hub-script]");
    if (!card) return;

    /* Enter on the card's own Execute / Open in Editor button is that button's
       job; treating it as a card activation toggled the detail panel too. */
    if (event.target.closest("button")) return;

    event.preventDefault();
    openHubScript(card.dataset.hubScript, card.dataset.hubPanel);
  });

  els.hubSearch.addEventListener("input", () => {
    state.hubQuery = els.hubSearch.value;
    state.liveResults = null;
    state.liveIndex = {};
    state.hubSearching = false;
    state.moreLoading = false;
    state.resultPage = 0;
    state.resultTotalPages = 1;
    closeHubDetails();
    renderHub();

    window.clearTimeout(hubSearchTimer);

    const query = state.hubQuery.trim();
    if (!query || !isDesktop || !HUB_PROVIDERS[state.hubSource]) return;

    hubSearchTimer = window.setTimeout(() => void runLiveSearch(query), 280);
  });

  els.fileInput.addEventListener("change", async () => {
    const file = els.fileInput.files && els.fileInput.files[0];
    if (!file) return;

    try {
      const contents = await file.text();
      openImported(file.name, contents);
    } catch {
      toast("err", "That file could not be read.");
    } finally {
      els.fileInput.value = "";
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;

    const mod = event.ctrlKey || event.metaKey;
    if (!mod) return;

    const key = event.key.toLowerCase();

    if (event.key === "Enter") {
      event.preventDefault();
      execute();
    } else if (key === "t") {
      event.preventDefault();
      newScript();
    } else if (key === "s") {
      event.preventDefault();
      void saveBuffer();
    } else if (key === "w") {
      event.preventDefault();
      if (state.active && state.active !== "welcome") void requestCloseTabs([state.active]);
    } else if (key === "k" && state.view !== "badge") {
      // In Remotes, Ctrl+K opens the log search instead (handled there).
      event.preventDefault();
      setView("workspace");
      els.search.focus();
      els.search.select();
    }
  });

  // A closing window still gets the last keystrokes: debounce is bypassed.
  window.addEventListener("beforeunload", () => {
    window.clearTimeout(tabsSaveTimer);
    writeTabs();
  });

  /* ----------------------------------------------------------
     Panel resize
     ---------------------------------------------------------- */

  const resizer = $("#panelResizer");
  let dragStartY = 0;
  let dragStartH = 0;
  let dragging = false;

  resizer.addEventListener("pointerdown", (event) => {
    dragging = true;
    dragStartY = event.clientY;
    dragStartH = els.bottom.getBoundingClientRect().height;
    resizer.classList.add("is-dragging");
    document.body.classList.add("is-resizing-panel");
    document.body.style.userSelect = "none";
    resizer.setPointerCapture(event.pointerId);
  });

  // One resize per frame: pointermove can fire several times a frame, and
  // laying the editor out on each one is what made the drag stutter.
  let resizeFrame = 0;
  let pendingHeight = 0;

  resizer.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    pendingHeight = Math.min(440, Math.max(96, dragStartH - (event.clientY - dragStartY)));
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      els.bottom.style.height = `${pendingHeight}px`;
      els.bottom.style.flexBasis = `${pendingHeight}px`;
      if (editor) editor.layout();
    });
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    resizer.classList.remove("is-dragging");
    document.body.classList.remove("is-resizing-panel");
    document.body.style.userSelect = "";
    if (editor) editor.layout();
  };

  resizer.addEventListener("pointerup", endDrag);
  resizer.addEventListener("pointercancel", endDrag);

  /* ----------------------------------------------------------
     Boot
     ---------------------------------------------------------- */

  state.logs = [
    { kind: "sys", text: "Lithium 1.0.2 · LuaJIT sandbox initialized", time: clock() },
    { kind: "info", text: "no clients attached · press Inject to begin", time: clock() },
  ];

  els.scriptCount.textContent = String($$("[data-script]", els.scriptList).length);
  restoreTabs();
  // Open on a script when there is one; Welcome only fills an empty editor.
  if (state.active === "welcome") {
    const firstScript = state.tabs.find((tab) => tab.kind === "script");
    if (firstScript) state.active = firstScript.id;
  }
  setView("workspace");
  renderTabs();
  renderWorkspace();
  renderPanel();
  renderVersions("Detecting installed clients…");
  renderHub();

  void refreshInjection();
  window.setInterval(refreshInjection, 3000);

  loadClientTargets();
  renderClients();
  void refreshClients();
  window.setInterval(refreshClients, 5000);

  /* ----------------------------------------------------------
     Remotes (Dev mode): remote spy modelled on Cobalt's layout.
     Remote list on the left, call cards on the right, a call opens
     an info window (Arguments / Code / Function Info) with Code,
     Origin and Event menus. Search (Ctrl+F / Ctrl+K), Plugins and
     Settings open as popups over the page.
     ---------------------------------------------------------- */

  const RS_TYPES = ["RemoteEvent", "UnreliableRemoteEvent", "RemoteFunction", "BindableEvent", "BindableFunction"];
  const RS_KEY = "lithium.remotes.v1";
  const RS_DEFAULTS = {
    pathChain: "index",
    fallback: "getnil",
    preferBuffer: false,
    cachePaths: false,
    watermark: true,
    dpi: "100",
    perPage: 20,
    teleport: false,
    altHook: false,
    acBypass: false,
    ignoreTypes: ["BindableEvent", "BindableFunction"],
    autoSpam: false,
    logActors: true,
    ignorePlayerModule: true,
    showExecutor: true,
    logBlocked: true,
    fileLogs: false,
    listW: 230,
  };
  const RS_FILTER_KEYS = ["ignoreTypes", "autoSpam", "logActors", "ignorePlayerModule", "showExecutor", "logBlocked"];
  const rsOpt = { ...RS_DEFAULTS, ignoreTypes: [...RS_DEFAULTS.ignoreTypes] };
  try {
    Object.assign(rsOpt, JSON.parse(localStorage.getItem(RS_KEY) || "{}"));
  } catch {
    /* defaults */
  }
  if (!["50", "75", "100", "125", "150"].includes(String(rsOpt.dpi))) rsOpt.dpi = "100";
  const rsSave = () => {
    try {
      localStorage.setItem(RS_KEY, JSON.stringify(rsOpt));
    } catch {
      /* storage off */
    }
  };

  const rs = { logs: [], dir: "out", sel: { out: null, in: null }, page: {}, seq: 0, info: null, infoTab: "args", session: null, sessionLines: [] };
  const rsRoot = $("#remoteSpy");

  function rsIcon(type) {
    const fn = /Function$/.test(type);
    const badge = type === "UnreliableRemoteEvent" ? '<i class="rs-badge is-q">?</i>' : /^(Remote|Unreliable)/.test(type) ? '<i class="rs-badge"></i>' : "";
    return `<span class="rs-ico ${fn ? "is-fn" : "is-ev"}" aria-hidden="true"><svg><use href="#${fn ? "i-rs-fn" : "i-rs-bolt"}" /></svg>${badge}</span>`;
  }
  const rsSvg = (id) => `<svg class="icon"><use href="#${id}" /></svg>`;
  const rsDotted = (entry) => (entry.path ? [...entry.path, entry.name].join(".") : entry.name);
  const rsVisibleCalls = (entry) => (rsOpt.showExecutor ? entry.calls : entry.calls.filter((c) => !c.executor));

  /** The engine (or the preview seed) hands each call here. */
  function rsPush(raw = {}) {
    const { name, path = null, type = "RemoteEvent", dir = "out", args = [] } = raw;
    if (!name) return;
    if (rsOpt.ignoreTypes.includes(type)) return;
    if (raw.actor && !rsOpt.logActors) return;
    const originPath = raw.origin && raw.origin.path ? raw.origin.path.join(".") : "";
    if (rsOpt.ignorePlayerModule && /(^|\.)PlayerModule(\.|$)/.test(originPath)) return;

    const key = `${dir}|${type}|${(path || []).join(".")}|${name}`;
    let entry = rs.logs.find((l) => l.key === key);
    if (!entry) {
      entry = { id: ++rs.seq, key, name, path, type, dir, calls: [], blocked: false, ignored: false, burst: [] };
      rs.logs.push(entry);
    }
    if (entry.ignored) return;
    if (entry.blocked && !rsOpt.logBlocked) return;

    const now = Date.now();
    if (rsOpt.autoSpam) {
      entry.burst = entry.burst.filter((t) => now - t < 1000);
      entry.burst.push(now);
      if (entry.burst.length > 25) {
        entry.ignored = true;
        toast("info", `${entry.name} fires too often, so it is ignored now.`);
        rsQueue();
        return;
      }
    }

    const call = {
      t: now,
      args,
      origin: raw.origin || null,
      executor: Boolean(raw.executor),
      actor: Boolean(raw.actor),
      blocked: entry.blocked,
      fn: raw.fn || null,
    };
    entry.calls.push(call);
    if (rsOpt.fileLogs) rsSessionLine(entry, call);
    rsQueue();
  }
  window.lithiumRemotes = { push: rsPush };

  let rsQueued = false;
  function rsQueue() {
    if (rsQueued) return;
    rsQueued = true;
    requestAnimationFrame(() => {
      rsQueued = false;
      rsRenderList();
      rsRenderCalls();
    });
  }

  /* ---- code generation ---- */

  const rsIdent = (s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);
  const rsStr = (s) =>
    `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, (c) => `\\${c.charCodeAt(0)}`)}"`;

  function rsPathCode(path) {
    const [service, ...rest] = path;
    let out = service === "Workspace" ? "workspace" : service === "Players" && rest[0] === "LocalPlayer" ? (rest.shift(), 'game:GetService("Players").LocalPlayer') : `game:GetService(${rsStr(service)})`;
    for (const part of rest) {
      if (rsOpt.pathChain === "ffc") out += `:FindFirstChild(${rsStr(part)})`;
      else if (rsOpt.pathChain === "wfc") out += `:WaitForChild(${rsStr(part)})`;
      else out += rsIdent(part) ? `.${part}` : `[${rsStr(part)}]`;
    }
    return out;
  }

  function rsValue(arg, depth = 1) {
    if (!arg || typeof arg !== "object") return rsValue({ t: arg === null || arg === undefined ? "nil" : typeof arg, v: arg }, depth);
    const pad = "    ".repeat(depth);
    switch (arg.t) {
      case "string":
        return rsStr(arg.v);
      case "number":
      case "boolean":
        return String(arg.v);
      case "nil":
        return "nil";
      case "Instance":
        return arg.path ? rsPathCode(arg.path) : "nil --[[ instance outside the game tree ]]";
      case "Vector3":
      case "Vector2":
      case "CFrame":
      case "UDim2":
        return `${arg.t}.new(${arg.v.join(", ")})`;
      case "Color3":
        return `Color3.fromRGB(${arg.v.join(", ")})`;
      case "EnumItem":
        return `Enum.${arg.v}`;
      case "buffer":
        return rsOpt.preferBuffer
          ? `buffer.fromstring(${rsStr(arg.v)})`
          : `(function() local b = buffer.create(${arg.v.length}) buffer.writestring(b, 0, ${rsStr(arg.v)}) return b end)()`;
      case "table": {
        const entries = Array.isArray(arg.v)
          ? arg.v.map((item) => `${pad}${rsValue(item, depth + 1)}`)
          : Object.entries(arg.v).map(([k, item]) => `${pad}${rsIdent(k) ? k : `[${rsStr(k)}]`} = ${rsValue(item, depth + 1)}`);
        if (!entries.length) return "{}";
        return `{\n${entries.join(",\n")}\n${"    ".repeat(depth - 1)}}`;
      }
      default:
        return `nil --[[ ${arg.t} ]]`;
    }
  }

  /** Short one-line text for an argument row. */
  function rsPreview(arg) {
    if (!arg || typeof arg !== "object") arg = { t: arg === null || arg === undefined ? "nil" : typeof arg, v: arg };
    if (arg.t === "table") {
      const n = Array.isArray(arg.v) ? arg.v.length : Object.keys(arg.v).length;
      const inner = Array.isArray(arg.v)
        ? arg.v.slice(0, 4).map(rsPreview).join(", ")
        : Object.entries(arg.v).slice(0, 4).map(([k, v]) => `${k} = ${rsPreview(v)}`).join(", ");
      return `{${inner}${n > 4 ? ", …" : ""}}`;
    }
    if (arg.t === "Instance") return arg.path ? arg.path.join(".") : "nil instance";
    if (arg.t === "buffer") return `buffer (${arg.v.length} bytes)`;
    return rsValue(arg);
  }
  const rsTypeOf = (arg) => (!arg || typeof arg !== "object" ? (arg === null || arg === undefined ? "nil" : typeof arg) : arg.t);

  const rsHeader = () => (rsOpt.watermark ? "-- Generated by Lithium Remotes\n\n" : "");

  /** `local Event = …` for the remote, with the chosen fallback when it is outside the game tree. */
  function rsEventRef(entry, call) {
    if (entry.path) {
      const lines = [];
      if (rsOpt.cachePaths) lines.push(`-- Cached event path: ${rsDotted(entry)}`);
      lines.push(`local Event = ${rsPathCode([...entry.path, entry.name])}`);
      return lines.join("\n");
    }
    const scriptPath = call && call.origin && call.origin.path;
    if (rsOpt.fallback === "upvalue" && scriptPath) {
      return [
        `-- ${entry.name} is outside the game tree: find it in the upvalues of the script that used it`,
        `local Script = ${rsPathCode(scriptPath)}`,
        "local Event",
        "for _, fn in getgc() do",
        "    if type(fn) == \"function\" and islclosure(fn) and getfenv(fn).script == Script then",
        "        for _, value in debug.getupvalues(fn) do",
        `            if typeof(value) == "Instance" and value.Name == ${rsStr(entry.name)} and value.ClassName == ${rsStr(entry.type)} then`,
        "                Event = value",
        "                break",
        "            end",
        "        end",
        "    end",
        "    if Event then break end",
        "end",
      ].join("\n");
    }
    return [
      "local function GetNil(Name, ClassName)",
      "    for _, Object in getnilinstances() do",
      "        if Object.Name == Name and Object.ClassName == ClassName then",
      "            return Object",
      "        end",
      "    end",
      "end",
      "",
      `local Event = GetNil(${rsStr(entry.name)}, ${rsStr(entry.type)})`,
    ].join("\n");
  }

  const RS_OUT_METHOD = { RemoteEvent: "FireServer", UnreliableRemoteEvent: "FireServer", RemoteFunction: "InvokeServer", BindableEvent: "Fire", BindableFunction: "Invoke" };
  const RS_IN_SIGNAL = { RemoteEvent: "OnClientEvent", UnreliableRemoteEvent: "OnClientEvent", RemoteFunction: "OnClientInvoke", BindableEvent: "Event", BindableFunction: "OnInvoke" };

  function rsCallCode(entry, call) {
    const args = (call ? call.args : []).map((a) => rsValue(a, 2));
    const lines = [rsEventRef(entry, call), ""];
    let unpacked = "";
    if (args.length) {
      lines.push(`local Args = {\n    ${args.join(",\n    ")}\n}`, "");
      unpacked = `table.unpack(Args, 1, ${args.length})`;
    }
    const signal = RS_IN_SIGNAL[entry.type];
    if (entry.dir === "in" && /^(Remote|Unreliable)/.test(entry.type)) {
      if (entry.type === "RemoteFunction") lines.push(`getcallbackvalue(Event, "${signal}")(${unpacked})`);
      else lines.push(`firesignal(Event.${signal}${unpacked ? ", " + unpacked : ""})`);
    } else {
      lines.push(`Event:${RS_OUT_METHOD[entry.type]}(${unpacked})`);
    }
    return rsHeader() + lines.join("\n");
  }

  function rsHookCode(entry, call) {
    const ref = rsEventRef(entry, call);
    const method = RS_OUT_METHOD[entry.type];
    const signal = RS_IN_SIGNAL[entry.type];
    let body;
    if (entry.dir === "out") {
      body = [
        "local OldNamecall",
        "OldNamecall = hookmetamethod(game, \"__namecall\", function(...)",
        "    local self = ...",
        `    if rawequal(self, Event) and getnamecallmethod() == "${method}" and not checkcaller() then`,
        "        local Args = table.pack(select(2, ...))",
        "        -- Change Args here, or return without calling to stop the call",
        "        return OldNamecall(self, table.unpack(Args, 1, Args.n))",
        "    end",
        "    return OldNamecall(...)",
        "end)",
      ];
    } else if (/Function$/.test(entry.type)) {
      body = [
        `local Callback = getcallbackvalue(Event, "${signal}")`,
        `Event.${signal} = function(...)`,
        "    local Args = table.pack(...)",
        "    -- Change Args here before the game's callback sees them",
        "    return Callback(table.unpack(Args, 1, Args.n))",
        "end",
      ];
    } else {
      body = [
        `for _, Connection in getconnections(Event.${signal}) do`,
        "    local Handler = Connection.Function",
        "    if Handler then",
        "        local OldHandler",
        "        OldHandler = hookfunction(Handler, function(...)",
        "            local Args = table.pack(...)",
        "            -- Change Args here, or return without calling to drop the event",
        "            return OldHandler(table.unpack(Args, 1, Args.n))",
        "        end)",
        "    end",
        "end",
      ];
    }
    return rsHeader() + ref + "\n\n" + body.join("\n");
  }

  function rsFunctionInfo(entry, call) {
    if (!call) return "";
    const o = call.origin;
    const f = call.fn || {};
    const lines = [
      `-- ${entry.name} (${entry.type}), call ${entry.calls.indexOf(call) + 1}`,
      `Caller: ${call.executor ? "Lithium (your script)" : o ? (o.path || [o.name]).join(".") : "Unknown"}`,
      `Line: ${f.line ?? "Unknown"}`,
      `Function: ${f.name || "Unknown"}`,
      `Source: ${f.source || (o && o.path ? o.path.join(".") : "Unknown")}`,
      `Type: ${f.kind || (call.executor ? "Luau function" : "Unknown")}`,
      `Actor: ${call.actor ? "Yes" : "No"}`,
      `Time: ${new Date(call.t).toLocaleTimeString([], { hour12: false })}`,
    ];
    return lines.join("\n");
  }

  /* ---- rendering: list ---- */

  const rsSelected = () => rs.logs.find((l) => l.id === rs.sel[rs.dir]) || null;
  const rsTime = (t) => new Date(t).toLocaleTimeString([], { hour12: false });

  function rsRenderList() {
    if (!rsRoot) return;
    $$(".rs-seg-btn", rsRoot).forEach((b) => {
      const on = b.dataset.dir === rs.dir;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", String(on));
    });
    const list = $(".rs-list", rsRoot);
    const items = rs.logs.filter((l) => l.dir === rs.dir && l.calls.length);
    if (!items.length) {
      list.innerHTML = `<p class="rs-empty-list">No ${rs.dir === "out" ? "outgoing" : "incoming"} calls yet. They show up here while Lithium is attached.</p>`;
      return;
    }
    list.innerHTML = items
      .map(
        (l) => `<button type="button" class="rs-item${l.id === rs.sel[rs.dir] ? " is-on" : ""}${l.blocked ? " is-blocked" : ""}${l.ignored ? " is-ignored" : ""}" data-rs-id="${l.id}" title="${escapeHtml(rsDotted(l))}">
          ${rsIcon(l.type)}<span class="rs-name">${escapeHtml(l.name)}</span>${l.blocked ? rsSvg("i-lock") : ""}<span class="rs-count">x${l.calls.length}</span>
        </button>`,
      )
      .join("");
  }

  /* ---- rendering: call cards + pages ---- */

  const RS_ARG_CLASS = { string: "is-str", number: "is-num", boolean: "is-bool", nil: "is-nil", Instance: "is-inst", table: "is-tbl", buffer: "is-buf" };

  function rsArgRows(args) {
    return args
      .map((arg, i) => {
        const t = rsTypeOf(arg);
        return `<div class="rs-arg"><span class="rs-arg-i">${i + 1}</span><span class="rs-arg-v ${RS_ARG_CLASS[t] || "is-misc"}">${escapeHtml(rsPreview(arg))}</span><span class="rs-arg-t">${escapeHtml(t)}</span></div>`;
      })
      .join("");
  }

  function rsPages(total, cur) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const out = [1];
    const lo = Math.max(2, Math.min(cur - 1, total - 4));
    const hi = Math.min(total - 1, Math.max(cur + 1, 5));
    if (lo > 2) out.push("…");
    for (let p = lo; p <= hi; p++) out.push(p);
    if (hi < total - 1) out.push("…");
    out.push(total);
    return out;
  }

  function rsRenderCalls() {
    if (!rsRoot) return;
    const pane = $(".rs-detail", rsRoot);
    const title = $(".rs-bar-title", rsRoot);
    const entry = rsSelected();
    if (!entry || !entry.calls.length) {
      title.innerHTML = "";
      pane.innerHTML = `<div class="rs-empty"><svg class="icon"><use href="#i-rs-bolt" /></svg><strong>Pick a remote</strong><p>Choose one on the left to see its calls. Click a call to open its arguments and code, or right-click it for quick copies.</p></div>`;
      return;
    }
    const calls = rsVisibleCalls(entry);
    title.innerHTML = `${rsIcon(entry.type)}<span class="rs-bar-name">${escapeHtml(entry.name)}</span><span class="rs-bar-type">${entry.type}${entry.blocked ? ", blocked" : ""}${entry.ignored ? ", ignored" : ""}</span>`;

    const per = Math.max(1, Number(rsOpt.perPage) || 20);
    const pages = Math.max(1, Math.ceil(calls.length / per));
    const page = Math.min(Math.max(1, rs.page[entry.id] || 1), pages);
    rs.page[entry.id] = page;
    const shown = calls.slice((page - 1) * per, page * per);
    const scroller = $(".rs-cards", pane);
    const keepScroll = scroller && scroller.dataset.entry === String(entry.id) && scroller.dataset.page === String(page) ? scroller.scrollTop : null;
    const atBottom = scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 24;

    pane.innerHTML = `
      <div class="rs-cards" data-entry="${entry.id}" data-page="${page}">${
        shown.length
          ? shown
              .map((c) => {
                const n = entry.calls.indexOf(c) + 1;
                const who = c.executor ? "Lithium" : c.origin ? c.origin.name : "Unknown";
                const icon = c.blocked ? "i-ban" : c.executor ? "i-terminal" : "i-gamepad";
                return `<button type="button" class="rs-card${c.blocked ? " is-blocked" : ""}" data-rs-call="${n}" title="Open call ${n}">
                  ${c.args.length ? `<div class="rs-args">${rsArgRows(c.args)}</div>` : ""}
                  <div class="rs-card-foot">${rsSvg(icon)}<span class="rs-card-who">${escapeHtml(who)}${c.blocked ? " (blocked)" : ""}</span><span class="rs-card-time">${rsTime(c.t)}</span></div>
                </button>`;
              })
              .join("")
          : `<p class="rs-empty-list">Calls made by your own scripts are hidden. Turn on “Show Lithium remote logs” in settings to see them.</p>`
      }</div>
      ${pages > 1 ? `<nav class="rs-pages" aria-label="Pages">${rsPages(pages, page)
        .map((p) => (p === "…" ? `<input class="rs-page-jump" type="text" inputmode="numeric" placeholder="…" aria-label="Go to page" />` : `<button type="button" class="rs-page${p === page ? " is-on" : ""}" data-rs-page="${p}">${p}</button>`))
        .join("")}</nav>` : ""}`;
    const cards = $(".rs-cards", pane);
    if (keepScroll !== null) cards.scrollTop = atBottom ? cards.scrollHeight : keepScroll;
  }

  /* ---- context menus ---- */

  const rsMenuEl = document.createElement("div");
  rsMenuEl.className = "rs-menu";
  rsMenuEl.setAttribute("role", "menu");
  rsMenuEl.hidden = true;
  document.body.append(rsMenuEl);
  let rsMenuItems = [];
  let rsMenuOwner = null;

  function rsCloseMenu() {
    rsMenuEl.hidden = true;
    rsMenuOwner?.classList.remove("is-open");
    rsMenuOwner = null;
  }

  /** items: [{ icon, text, run, danger, hidden }]. At a point, or under/over an owner button. */
  function rsOpenMenu(items, at, owner = null) {
    rsCloseMenu();
    rsMenuItems = items.filter((i) => !i.hidden);
    rsMenuEl.innerHTML = rsMenuItems
      .map((i, n) => `<button type="button" role="menuitem" class="rs-menu-item${i.danger ? " is-danger" : ""}" data-rs-mi="${n}">${rsSvg(i.icon)}<span>${escapeHtml(i.text)}</span></button>`)
      .join("");
    rsMenuEl.hidden = false;
    const w = rsMenuEl.offsetWidth;
    const h = rsMenuEl.offsetHeight;
    let x;
    let y;
    if (owner) {
      const r = owner.getBoundingClientRect();
      x = r.left + r.width / 2 - w / 2;
      y = r.top - h - 6 >= 8 ? r.top - h - 6 : r.bottom + 6;
      rsMenuOwner = owner;
      owner.classList.add("is-open");
    } else {
      x = at.x;
      y = at.y;
    }
    rsMenuEl.style.left = `${Math.max(8, Math.min(x, innerWidth - w - 8))}px`;
    rsMenuEl.style.top = `${Math.max(8, Math.min(y, innerHeight - h - 8))}px`;
    rsMenuEl.querySelector(".rs-menu-item")?.focus({ preventScroll: true });
  }
  rsMenuEl.addEventListener("click", (event) => {
    const item = event.target.closest("[data-rs-mi]");
    if (!item) return;
    const def = rsMenuItems[Number(item.dataset.rsMi)];
    rsCloseMenu();
    def?.run();
  });
  document.addEventListener("mousedown", (event) => {
    if (!rsMenuEl.hidden && !rsMenuEl.contains(event.target) && !(rsMenuOwner && rsMenuOwner.contains(event.target))) rsCloseMenu();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (rsMenuEl.hidden) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      rsCloseMenu();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = $$(".rs-menu-item", rsMenuEl);
      const i = items.indexOf(document.activeElement);
      items[(i + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    }
  }, true);

  /* ---- actions ---- */

  function rsCopy(text, done) {
    copyText(text, done);
  }

  async function rsRunInGame(code, label) {
    if (!state.injected) return toast("warn", "Inject a client first.");
    if (!isDesktop) return toast("warn", "This needs the desktop build.");
    if (!engineAllowed() || !hasTargets()) return;
    try {
      await invokeCommand("execute_script", { script: code, targets: clientTargets() });
      toast("ok", label);
    } catch (error) {
      toast("err", String(error));
    }
  }

  function rsToggleIgnore(entry) {
    entry.ignored = !entry.ignored;
    toast("ok", `${entry.ignored ? "Started" : "Stopped"} ignoring ${entry.name}.`);
    rsAfterChange();
  }
  function rsToggleBlock(entry) {
    entry.blocked = !entry.blocked;
    if (isDesktop) void invokeCommand("remote_spy_block", { name: entry.name, path: entry.path, blocked: entry.blocked }).catch(() => {});
    toast("ok", `${entry.blocked ? "Started" : "Stopped"} blocking ${entry.name}.`);
    rsAfterChange();
  }
  function rsClearEntry(entry) {
    entry.calls = [];
    rs.page[entry.id] = 1;
    if (rs.sel[entry.dir] === entry.id) rs.sel[entry.dir] = null;
    rsCloseInfo();
    toast("ok", `Cleared the calls for ${entry.name}.`);
    rsAfterChange();
  }
  function rsClearAll() {
    const any = rs.logs.some((l) => l.calls.length);
    rs.logs.forEach((l) => (l.calls = []));
    rs.sel = { out: null, in: null };
    rs.page = {};
    rsCloseInfo();
    rsAfterChange();
    if (any) toast("ok", "Cleared all remote logs.");
  }
  function rsAfterChange() {
    rsRenderList();
    rsRenderCalls();
    if (rs.info) rsRenderInfo();
    const set = $('.rs-backdrop[data-rs-modal="settings"]', rsRoot);
    if (set) rsPaintLists(set);
  }

  const rsCallMenu = (entry, call) => [
    { icon: "i-arrow-right", text: "Copy calling code", run: () => rsCopy(rsCallCode(entry, call), "Copied the calling code.") },
    { icon: "i-shield", text: "Copy intercept code", run: () => rsCopy(rsHookCode(entry, call), "Copied the intercept code.") },
    { icon: "i-layers", text: "Copy remote path", run: () => rsCopy(rsEventRef(entry, call), "Copied the remote path.") },
    { icon: "i-search", text: "Copy script path", hidden: !(call.origin && call.origin.path), run: () => rsCopy(`local Script = ${rsPathCode(call.origin.path)}`, "Copied the script path.") },
    { icon: "i-play", text: "Replay", run: () => rsRunInGame(rsCallCode(entry, call), "Replayed the call.") },
  ];
  const rsRemoteMenu = (entry) => [
    { icon: entry.ignored ? "i-eye" : "i-eye-off", text: entry.ignored ? "Unignore" : "Ignore", run: () => rsToggleIgnore(entry) },
    { icon: entry.blocked ? "i-unlock" : "i-lock", text: entry.blocked ? "Unblock" : "Block", run: () => rsToggleBlock(entry) },
    { icon: "i-layers", text: "Copy remote path", run: () => rsCopy(rsEventRef(entry, entry.calls[0]), "Copied the remote path.") },
    { icon: "i-trash", text: "Clear logs", danger: true, run: () => rsClearEntry(entry) },
  ];

  /* ---- popups ---- */

  function rsModal(id, icon, title, body, cls = "") {
    rsCloseModal();
    const wrap = document.createElement("div");
    wrap.className = "rs-backdrop";
    wrap.dataset.rsModal = id;
    wrap.innerHTML = `<div class="rs-modal ${cls}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title || "Search")}">
      ${title !== null ? `<header class="rs-modal-head"><span class="rs-modal-ico">${icon}</span><h3>${escapeHtml(title)}</h3><button type="button" class="icon-btn" data-rs-close aria-label="Close"><svg class="icon"><use href="#i-x" /></svg></button></header>` : ""}
      <div class="rs-modal-body">${body}</div></div>`;
    rsRoot.append(wrap);
    wrap.addEventListener("mousedown", (event) => {
      if (event.target === wrap) rsCloseModal();
    });
    return wrap;
  }
  function rsCloseModal() {
    closeDropdown();
    rsCloseMenu();
    rs.info = null;
    $$(".rs-backdrop", rsRoot).forEach((m) => m.remove());
  }
  const rsCloseInfo = () => {
    if (rs.info) rsCloseModal();
  };

  /* Info window for one call */
  function rsOpenInfo(entry, call) {
    rs.info = { entry, call };
    rs.infoTab = "args";
    const wrap = rsModal("info", rsIcon(entry.type), "", `
      <div class="rs-info-tabs" role="tablist">
        <button type="button" class="rs-info-tab" role="tab" data-rs-itab="args">${rsSvg("i-more")}Arguments</button>
        <button type="button" class="rs-info-tab" role="tab" data-rs-itab="code">${rsSvg("i-code")}Code</button>
        <button type="button" class="rs-info-tab" role="tab" data-rs-itab="fn">${rsSvg("i-braces")}Function Info</button>
      </div>
      <div class="rs-info-box"></div>
      <footer class="rs-info-foot">
        <button type="button" class="rs-foot-btn" data-rs-foot="code">${rsSvg("i-code")}Code${rsSvg("i-chevron-down")}</button>
        <button type="button" class="rs-foot-btn" data-rs-foot="origin">${rsSvg("i-file-code")}Origin${rsSvg("i-chevron-down")}</button>
        <button type="button" class="rs-foot-btn" data-rs-foot="event">${rsSvg("i-globe")}Event${rsSvg("i-chevron-down")}</button>
      </footer>`, "is-info");
    rs.info = { entry, call };
    wrap.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-rs-itab]");
      if (tab) {
        rs.infoTab = tab.dataset.rsItab;
        rsRenderInfo();
        return;
      }
      const foot = event.target.closest("[data-rs-foot]");
      if (foot) {
        if (rsMenuOwner === foot) return rsCloseMenu();
        rsOpenMenu(rsFootMenu(foot.dataset.rsFoot), null, foot);
      }
    });
    rsRenderInfo();
  }

  function rsFootMenu(kind) {
    const { entry, call } = rs.info;
    if (kind === "code") {
      return [
        { icon: "i-arrow-right", text: "Calling code", run: () => rsCopy(rsCallCode(entry, call), "Copied the calling code.") },
        { icon: "i-shield", text: "Intercept code", run: () => rsCopy(rsHookCode(entry, call), "Copied the intercept code.") },
        { icon: "i-braces", text: "Function info", run: () => rsCopy(rsFunctionInfo(entry, call), "Copied the function info.") },
      ];
    }
    if (kind === "origin") {
      const sp = call.origin && call.origin.path;
      return [
        { icon: "i-layers", text: "Remote path", run: () => rsCopy(rsEventRef(entry, call), "Copied the remote path.") },
        { icon: "i-search", text: "Script path", hidden: !sp, run: () => rsCopy(`local Script = ${rsPathCode(sp)}`, "Copied the script path.") },
        {
          icon: "i-file-code",
          text: "Decompiled script",
          hidden: !sp,
          run: () => rsRunInGame(`setclipboard(decompile(${rsPathCode(sp)}))`, "Decompiled script copied to your clipboard."),
        },
      ];
    }
    return [
      { icon: "i-play", text: "Replay", run: () => rsRunInGame(rsCallCode(entry, call), "Replayed the call.") },
      { icon: entry.ignored ? "i-eye" : "i-eye-off", text: entry.ignored ? "Unignore" : "Ignore", run: () => rsToggleIgnore(entry) },
      { icon: entry.blocked ? "i-unlock" : "i-lock", text: entry.blocked ? "Unblock" : "Block", run: () => rsToggleBlock(entry) },
      { icon: "i-trash", text: "Clear logs", danger: true, run: () => rsClearEntry(entry) },
    ];
  }

  function rsRenderInfo() {
    const wrap = $('.rs-backdrop[data-rs-modal="info"]', rsRoot);
    if (!wrap || !rs.info) return;
    const { entry, call } = rs.info;
    $(".rs-modal-head h3", wrap).textContent = `${entry.name}${call.blocked ? " (blocked)" : ""}`;
    $(".rs-modal-ico", wrap).innerHTML = rsIcon(entry.type);
    $$(".rs-info-tab", wrap).forEach((t) => {
      const on = t.dataset.rsItab === rs.infoTab;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", String(on));
    });
    const box = $(".rs-info-box", wrap);
    if (rs.infoTab === "args") {
      box.innerHTML = call.args.length ? `<div class="rs-args is-info">${rsArgRows(call.args)}</div>` : `<p class="rs-empty-list">This call had no arguments.</p>`;
    } else {
      box.innerHTML = `<pre class="rs-code"></pre>`;
      if (rs.infoTab === "code") rsColorize($(".rs-code", box), rsCallCode(entry, call));
      else $(".rs-code", box).textContent = rsFunctionInfo(entry, call);
    }
  }

  function rsColorize(pre, code) {
    pre.textContent = code;
    pre.dataset.code = code;
    const m = window.monaco;
    if (m && m.editor && m.editor.colorize) {
      m.editor.colorize(code, "lua", { tabSize: 4 }).then((html) => {
        if (pre.isConnected && pre.dataset.code === code) pre.innerHTML = html;
      }).catch(() => {});
    }
  }

  /* Search */
  let rsFilter = "all";
  function rsOpenSearch() {
    const chips = [["all", "All"], ...RS_TYPES.map((t) => [t, t])]
      .map(([val, label]) => `<button type="button" class="rs-chip${rsFilter === val ? " is-on" : ""}" data-rs-filter="${val}">${val === "all" ? "" : rsIcon(val)}${label}</button>`)
      .join("");
    const wrap = rsModal("search", "", null, `
      <div class="rs-search">
        <svg class="icon"><use href="#i-search" /></svg>
        <input type="text" class="rs-search-input" placeholder="Search for logs…" spellcheck="false" aria-label="Search for logs" />
        <button type="button" class="icon-btn" data-rs-close aria-label="Close"><svg class="icon"><use href="#i-x" /></svg></button>
      </div>
      <div class="rs-chips" role="tablist">${chips}</div>
      <div class="rs-results" role="listbox"></div>`, "is-search");
    const input = $(".rs-search-input", wrap);
    let active = 0;
    let hits = [];
    const paint = () => {
      const q = input.value.trim().toLowerCase();
      hits = rs.logs
        .filter((l) => l.calls.length && (rsFilter === "all" || l.type === rsFilter) && (!q || l.name.toLowerCase().includes(q) || rsDotted(l).toLowerCase().includes(q)))
        .sort((a, b) => a.name.localeCompare(b.name));
      active = Math.min(active, Math.max(0, hits.length - 1));
      $(".rs-results", wrap).innerHTML = hits.length
        ? hits
            .map(
              (l, i) => `<button type="button" role="option" class="rs-hit${i === active ? " is-on" : ""}" data-rs-hit="${l.id}">${rsIcon(l.type)}<span class="rs-name">${escapeHtml(l.name)}</span><span class="rs-hit-dir">${l.dir === "out" ? "Outgoing" : "Incoming"}</span></button>`,
            )
            .join("")
        : `<p class="rs-noresults">${rs.logs.some((l) => l.calls.length) ? "No logs match that search." : "Nothing logged yet."}</p>`;
    };
    paint();
    input.addEventListener("input", () => {
      active = 0;
      paint();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!hits.length) return;
        active = (active + (event.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
        paint();
        $(".rs-hit.is-on", wrap)?.scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter" && hits[active]) {
        rsGo(hits[active].id);
      }
    });
    wrap.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-rs-filter]");
      if (chip) {
        rsFilter = chip.dataset.rsFilter;
        $$(".rs-chip", wrap).forEach((c) => c.classList.toggle("is-on", c === chip));
        chip.scrollIntoView({ block: "nearest", inline: "nearest" });
        active = 0;
        paint();
        input.focus();
      }
      const hit = event.target.closest("[data-rs-hit]");
      if (hit) rsGo(Number(hit.dataset.rsHit));
    });
    setTimeout(() => input.focus(), 0);
  }

  function rsGo(id) {
    const entry = rs.logs.find((l) => l.id === id);
    if (!entry) return;
    rs.dir = entry.dir;
    rs.sel[entry.dir] = id;
    rsCloseModal();
    rsRenderList();
    rsRenderCalls();
    $(`.rs-item[data-rs-id="${id}"]`, rsRoot)?.scrollIntoView({ block: "nearest" });
  }

  /* Plugins */
  function rsOpenPlugins() {
    rsModal("plugins", rsSvg("i-grid"), "Plugins", `
      <div class="rs-plugins">
        <div class="rs-plugins-head"><h4>Plugins</h4><span>No plugins installed.</span></div>
        <p class="rs-plugins-note">Plugins add their own tabs, menu actions and code generators to Remotes. Put a plugin file in the Lithium plugins folder and it shows up here.</p>
      </div>`, "is-tall");
  }

  /* Settings */
  const RS_SETTINGS = [
    ["Code generation", [
      { key: "pathChain", type: "select", label: "Instance path lookup chain", options: [["index", "Index"], ["wfc", "WaitForChild"], ["ffc", "FindFirstChild"]] },
      { key: "fallback", type: "select", label: "Fallback event ref strategy", options: [["getnil", "GetNil"], ["upvalue", "Upvalue Lookup"]] },
      { key: "preferBuffer", type: "toggle", label: "Prefer buffer.fromstring" },
      { key: "cachePaths", type: "toggle", label: "Cache event instance paths" },
      { key: "watermark", type: "toggle", label: "Show Lithium watermark" },
    ]],
    ["Main", [
      { key: "dpi", type: "select", label: "DPI scale", options: [["50", "50%"], ["75", "75%"], ["100", "100%"], ["125", "125%"], ["150", "150%"]] },
      { key: "perPage", type: "number", label: "Logs per page" },
      { key: "teleport", type: "toggle", label: "Execute on teleport" },
      { key: "altHook", type: "toggle", label: "Use alternative metamethod hook" },
      { key: "acBypass", type: "toggle", label: "Built-in anticheat bypass" },
      { key: "clearAll", type: "button", label: "Clear all logs", danger: true },
    ]],
    ["Filter", [
      { key: "ignoreTypes", type: "types", label: "Ignore remotes" },
      { key: "autoSpam", type: "toggle", label: "Auto ignore spammy events" },
      { key: "logActors", type: "toggle", label: "Log events from actors" },
      { key: "ignorePlayerModule", type: "toggle", label: "Ignore player module remotes" },
      { key: "showExecutor", type: "toggle", label: "Show Lithium remote logs" },
      { key: "logBlocked", type: "toggle", label: "Log blocked remotes" },
      { key: "resetFilter", type: "button", label: "Reset filtering to default" },
    ]],
  ];

  function rsOpenSettings() {
    const control = (row) => {
      const v = rsOpt[row.key];
      if (row.type === "toggle") return toggleHtml(Boolean(v), `data-rs-opt="${row.key}"`, row.label);
      if (row.type === "number") return `<input type="number" class="rs-num" min="5" max="200" step="5" value="${Number(v) || 20}" data-rs-num="${row.key}" aria-label="${escapeHtml(row.label)}" />`;
      if (row.type === "types") {
        return `<div class="rs-type-picks">${RS_TYPES.map((t) => `<button type="button" class="rs-type-pick${v.includes(t) ? " is-on" : ""}" data-rs-type="${t}" aria-pressed="${v.includes(t)}" title="${t}">${rsIcon(t)}<span>${t.replace("RemoteEvent", "Event").replace("Remote", "").replace("Unreliable", "Unreliable ")}</span></button>`).join("")}</div>`;
      }
      const label = (row.options.find(([val]) => val === String(v)) || row.options[0])[1];
      return `<button type="button" class="ap-select" data-rs-select="${row.key}" aria-haspopup="listbox" aria-expanded="false"><span>${escapeHtml(label)}</span><svg class="icon"><use href="#i-chevron-down" /></svg></button>`;
    };
    const attached = Boolean(state.injected);
    const section = ([head, rows]) => `<section class="rs-set"><h4>${head}</h4>${rows
      .map((row) =>
        row.type === "button"
          ? `<button type="button" class="rs-set-btn${row.danger ? " is-danger" : ""}" data-rs-btn="${row.key}">${escapeHtml(row.label)}</button>`
          : row.type === "types"
            ? `<div class="rs-set-row is-stack"><span>${escapeHtml(row.label)}</span>${control(row)}</div>`
            : `<div class="rs-set-row"><span>${escapeHtml(row.label)}</span>${control(row)}</div>`,
      )
      .join("")}</section>`;
    const wrap = rsModal("settings", rsSvg("i-settings"), "Settings", `
      <section class="rs-set">
        <h4>Support info</h4>
        <div class="rs-set-row"><span>Executor</span><b>Lithium</b></div>
        <div class="rs-set-row"><span>Support</span><b class="${attached ? "is-ok" : ""}">${attached ? "Full" : "Full once attached"}</b></div>
      </section>
      ${RS_SETTINGS.map(section).join("")}
      <section class="rs-set"><h4>Ignored</h4><div class="rs-rlist" data-rs-list="ignored"></div></section>
      <section class="rs-set"><h4>Blocked</h4><div class="rs-rlist" data-rs-list="blocked"></div></section>
      <section class="rs-set">
        <h4>Logging</h4>
        <div class="rs-set-row"><span>Keep a session log</span>${toggleHtml(rsOpt.fileLogs, 'data-rs-opt="fileLogs"', "Keep a session log")}</div>
        <div class="rs-set-row"><span>Current session</span><b class="rs-session-name"></b></div>
        <div class="rs-set-pair">
          <button type="button" class="rs-set-btn" data-rs-btn="copySession">Copy session name</button>
          <button type="button" class="rs-set-btn" data-rs-btn="saveSession">Save session log</button>
        </div>
        <button type="button" class="rs-set-btn" data-rs-btn="exportHtml">Export logs to HTML</button>
      </section>`, "is-tall");
    rsPaintLists(wrap);

    wrap.addEventListener("click", (event) => {
      const tog = event.target.closest("[data-rs-opt]");
      if (tog) {
        const key = tog.dataset.rsOpt;
        rsOpt[key] = !rsOpt[key];
        tog.classList.toggle("is-on", rsOpt[key]);
        tog.setAttribute("aria-checked", String(rsOpt[key]));
        rsSave();
        rsApplyOpts(key);
        if (key === "fileLogs") rsPaintLists(wrap);
        return;
      }
      const pick = event.target.closest("[data-rs-type]");
      if (pick) {
        const t = pick.dataset.rsType;
        rsOpt.ignoreTypes = rsOpt.ignoreTypes.includes(t) ? rsOpt.ignoreTypes.filter((x) => x !== t) : [...rsOpt.ignoreTypes, t];
        pick.classList.toggle("is-on", rsOpt.ignoreTypes.includes(t));
        pick.setAttribute("aria-pressed", String(rsOpt.ignoreTypes.includes(t)));
        rsSave();
        return;
      }
      const sel = event.target.closest("[data-rs-select]");
      if (sel) {
        const row = RS_SETTINGS.flatMap(([, r]) => r).find((r) => r.key === sel.dataset.rsSelect);
        openDropdown(sel, row.options, String(rsOpt[row.key]), (val) => {
          rsOpt[row.key] = val;
          sel.querySelector("span").textContent = (row.options.find(([v]) => v === val) || row.options[0])[1];
          rsSave();
          rsApplyOpts(row.key);
        });
        return;
      }
      const unlist = event.target.closest("[data-rs-unlist]");
      if (unlist) {
        const [kind, id] = unlist.dataset.rsUnlist.split(":");
        const targets = id === "all" ? rs.logs.filter((l) => l[kind]) : rs.logs.filter((l) => l.id === Number(id));
        targets.forEach((l) => {
          l[kind] = false;
          if (kind === "blocked" && isDesktop) void invokeCommand("remote_spy_block", { name: l.name, path: l.path, blocked: false }).catch(() => {});
        });
        rsAfterChange();
        return;
      }
      const btn = event.target.closest("[data-rs-btn]");
      if (!btn) return;
      switch (btn.dataset.rsBtn) {
        case "clearAll":
          rsClearAll();
          break;
        case "resetFilter":
          RS_FILTER_KEYS.forEach((k) => (rsOpt[k] = Array.isArray(RS_DEFAULTS[k]) ? [...RS_DEFAULTS[k]] : RS_DEFAULTS[k]));
          rsSave();
          toast("ok", "Filtering is back to the defaults.");
          rsOpenSettings();
          $(".rs-modal-body", $('.rs-backdrop[data-rs-modal="settings"]', rsRoot))?.scrollTo(0, 9999);
          break;
        case "copySession":
          if (!rsOpt.fileLogs) return toast("err", "Turn on the session log first.");
          rsCopy(rs.session, "Copied the session name.");
          break;
        case "saveSession":
          if (!rsOpt.fileLogs) return toast("err", "Turn on the session log first.");
          void rsSaveText(`${rs.session}.log`, rs.sessionLines.join("\n") || "-- no calls logged yet\n", "Saved the session log.");
          break;
        case "exportHtml":
          void rsSaveText(`Lithium_Remotes_${Math.floor(Date.now() / 1000)}.html`, rsExportHtml(), "Exported the logs to HTML.");
          break;
      }
    });
    wrap.addEventListener("change", (event) => {
      const num = event.target.closest("[data-rs-num]");
      if (!num) return;
      const value = Math.min(200, Math.max(5, Math.round(Number(num.value) || 20)));
      num.value = value;
      rsOpt[num.dataset.rsNum] = value;
      rsSave();
      rsApplyOpts("perPage");
    });
  }

  function rsPaintLists(wrap) {
    for (const kind of ["ignored", "blocked"]) {
      const box = $(`[data-rs-list="${kind}"]`, wrap);
      if (!box) continue;
      const items = rs.logs.filter((l) => l[kind]);
      box.innerHTML = items.length
        ? items
            .map((l) => `<div class="rs-ritem">${rsIcon(l.type)}<span class="rs-name" title="${escapeHtml(rsDotted(l))}">${escapeHtml(l.name)}</span><button type="button" class="rs-ritem-x" data-rs-unlist="${kind}:${l.id}">${kind === "ignored" ? "Unignore" : "Unblock"}</button></div>`)
            .join("") + `<button type="button" class="rs-set-btn" data-rs-unlist="${kind}:all">Remove all</button>`
        : `<p class="rs-set-null">No remotes have been ${kind} yet.</p>`;
    }
    const name = $(".rs-session-name", wrap);
    if (name) name.textContent = rsOpt.fileLogs ? rsEnsureSession() : "Not logging";
  }

  /* Session log + HTML export */
  function rsEnsureSession() {
    if (!rs.session) {
      const d = new Date();
      const p = (n) => String(n).padStart(2, "0");
      rs.session = `Lithium_Session_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`;
    }
    return rs.session;
  }
  function rsSessionLine(entry, call) {
    rsEnsureSession();
    const args = call.args.map(rsPreview).join(", ");
    rs.sessionLines.push(`[${rsTime(call.t)}] ${entry.dir === "out" ? "OUT" : "IN "} ${entry.type} ${rsDotted(entry)}(${args})${call.blocked ? " [blocked]" : ""}`);
    if (rs.sessionLines.length > 20000) rs.sessionLines.splice(0, rs.sessionLines.length - 20000);
  }
  async function rsSaveText(name, text, done) {
    if (isDesktop) {
      try {
        const saved = await invokeCommand("save_script", { defaultName: name, contents: text });
        if (saved) toast("ok", done);
      } catch (error) {
        toast("err", `Could not save the file: ${error}`);
      }
      return;
    }
    downloadText(name, text);
    toast("ok", done);
  }
  function rsExportHtml() {
    const rows = rs.logs
      .filter((l) => l.calls.length)
      .map((l) => `<section><h2>${escapeHtml(l.name)} <small>${l.type}, ${l.dir === "out" ? "outgoing" : "incoming"}, ${l.calls.length} call${l.calls.length === 1 ? "" : "s"}</small></h2><p class="p">${escapeHtml(rsDotted(l))}</p>${l.calls
        .map((c, i) => `<details><summary>#${i + 1} at ${rsTime(c.t)} from ${escapeHtml(c.executor ? "Lithium" : c.origin ? c.origin.name : "Unknown")}${c.blocked ? " (blocked)" : ""}</summary><pre>${escapeHtml(rsCallCode(l, c))}</pre></details>`)
        .join("")}</section>`)
      .join("");
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Lithium Remotes export</title><style>body{margin:0;padding:32px;background:#0b0b0d;color:#e8e8ec;font:14px/1.5 system-ui,sans-serif;max-width:900px}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:28px 0 2px}small,.p,.m{color:#8a8a96;font-weight:400}.p{font-family:ui-monospace,monospace;font-size:12px;margin:0 0 8px}details{border:1px solid #222228;border-radius:8px;margin:6px 0;background:#121216}summary{padding:8px 12px;cursor:pointer}pre{margin:0;padding:12px;border-top:1px solid #222228;overflow:auto;font:12px/1.6 ui-monospace,monospace}</style></head><body><h1>Lithium Remotes</h1><p class="m">Exported ${escapeHtml(new Date().toLocaleString())}</p>${rows || "<p>No calls were logged.</p>"}</body></html>`;
  }

  function rsApplyOpts(key) {
    if (rsRoot) {
      rsRoot.style.zoom = String((Number(rsOpt.dpi) || 100) / 100);
      rsRoot.style.setProperty("--rs-list-w", `${rsOpt.listW}px`);
    }
    if (["teleport", "altHook", "acBypass", "logActors", "logBlocked"].includes(key) && isDesktop) {
      void invokeCommand("remote_spy_config", { config: rsOpt }).catch(() => {});
    }
    if (key === "fileLogs" && rsOpt.fileLogs) {
      rsEnsureSession();
      toast("ok", "Session logging is on.");
    }
    rsRenderList();
    rsRenderCalls();
    if (rs.info) rsRenderInfo();
  }

  /* ---- events ---- */

  if (rsRoot) {
    rsRoot.addEventListener("click", (event) => {
      if (event.target.closest("[data-rs-close]")) return rsCloseModal();
      if (event.target.closest(".rs-backdrop")) return;
      const seg = event.target.closest(".rs-seg-btn");
      if (seg) {
        rs.dir = seg.dataset.dir;
        rsRenderList();
        rsRenderCalls();
        return;
      }
      const item = event.target.closest("[data-rs-id]");
      if (item) {
        rs.sel[rs.dir] = Number(item.dataset.rsId);
        rsRenderList();
        rsRenderCalls();
        return;
      }
      const tool = event.target.closest("[data-rs-tool]");
      if (tool) {
        ({ search: rsOpenSearch, plugins: rsOpenPlugins, settings: rsOpenSettings })[tool.dataset.rsTool]();
        return;
      }
      const entry = rsSelected();
      const card = event.target.closest("[data-rs-call]");
      if (card && entry) {
        const call = entry.calls[Number(card.dataset.rsCall) - 1];
        if (call) rsOpenInfo(entry, call);
        return;
      }
      const page = event.target.closest("[data-rs-page]");
      if (page && entry) {
        rs.page[entry.id] = Number(page.dataset.rsPage);
        rsRenderCalls();
        $(".rs-cards", rsRoot).scrollTop = 0;
      }
    });

    rsRoot.addEventListener("contextmenu", (event) => {
      if (event.target.closest(".rs-backdrop")) return;
      const at = { x: event.clientX, y: event.clientY };
      const card = event.target.closest("[data-rs-call]");
      const entry = rsSelected();
      if (card && entry) {
        event.preventDefault();
        const call = entry.calls[Number(card.dataset.rsCall) - 1];
        if (call) rsOpenMenu(rsCallMenu(entry, call), at);
        return;
      }
      const item = event.target.closest("[data-rs-id]");
      if (item) {
        event.preventDefault();
        const target = rs.logs.find((l) => l.id === Number(item.dataset.rsId));
        if (target) rsOpenMenu(rsRemoteMenu(target), at);
      }
    });

    rsRoot.addEventListener("keydown", (event) => {
      const jump = event.target.closest(".rs-page-jump");
      if (!jump || event.key !== "Enter") return;
      const entry = rsSelected();
      const pages = entry ? Math.ceil(rsVisibleCalls(entry).length / Math.max(1, Number(rsOpt.perPage) || 20)) : 0;
      const n = Number(jump.value);
      if (!Number.isInteger(n) || n < 1 || n > pages) {
        toast("err", `Pick a page between 1 and ${pages}.`);
        jump.value = "";
        return;
      }
      rs.page[entry.id] = n;
      rsRenderCalls();
    });

    // Drag the line between the remote list and the calls to resize the list.
    const handle = $(".rs-split", rsRoot);
    handle?.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      const startX = event.clientX;
      const startW = Number(rsOpt.listW) || 230;
      const zoom = (Number(rsOpt.dpi) || 100) / 100;
      const max = Math.max(160, rsRoot.clientWidth / 2);
      const move = (e) => {
        rsOpt.listW = Math.round(Math.min(max, Math.max(150, startW + (e.clientX - startX) / zoom)));
        rsRoot.style.setProperty("--rs-list-w", `${rsOpt.listW}px`);
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        rsSave();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });

    document.addEventListener("keydown", (event) => {
      if (state.view !== "badge") return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && (key === "f" || key === "k")) {
        event.preventDefault();
        rsOpenSearch();
      } else if (event.key === "Escape" && $(".rs-backdrop", rsRoot) && !ddOwner && rsMenuEl.hidden) {
        rsCloseModal();
      }
    });

    // Desktop: the engine reports each call as a "remote-log" event.
    try {
      window.__TAURI__?.event?.listen?.("remote-log", (event) => rsPush(event.payload || {}));
    } catch {
      /* no event bridge */
    }

    // Browser preview: sample calls so the tab can be tried out.
    if (!isDesktop) {
      const RSP = ["ReplicatedStorage"];
      const net = [...RSP, "Remotes"];
      const main = { name: "ClientMain", path: ["Players", "LocalPlayer", "PlayerScripts", "ClientMain"] };
      const chat = { name: "ChatController", path: ["Players", "LocalPlayer", "PlayerScripts", "ChatController"] };
      const fn = (name, line) => ({ name, line, source: main.path.join("."), kind: "Luau function" });
      [
        { name: "CanChatWith", path: net, dir: "in", origin: chat, args: [{ t: "number", v: 1842271 }, { t: "boolean", v: true }] },
        { name: "SendPlayerProfileSettings", path: net, dir: "in", origin: main, args: [{ t: "table", v: { ShowBadges: { t: "boolean", v: true }, Theme: { t: "string", v: "Dark" } } }] },
        { name: "NewPlayerCanManageDetails", path: net, dir: "in", origin: main, args: [{ t: "boolean", v: false }] },
        { name: "NewPlayerGroupDetails", path: net, dir: "in", origin: main, args: [{ t: "number", v: 3321 }, { t: "string", v: "Member" }] },
        { name: "UpdateCharacter", path: [...RSP, "Events"], dir: "out", origin: main, fn: fn("updateMovement", 214), args: [{ t: "Vector3", v: [12.5, 4, -88] }, { t: "string", v: "Run" }] },
        { name: "Replicate", path: [...RSP, "Events"], type: "UnreliableRemoteEvent", dir: "out", origin: main, fn: fn("replicate", 88), args: [{ t: "CFrame", v: [12.5, 4, -88] }, { t: "buffer", v: "\x01\x00\x08" }] },
        { name: "GetInventory", path: [...RSP, "Functions"], type: "RemoteFunction", dir: "out", origin: main, fn: fn("loadInventory", 41), args: [] },
        { name: "PurchaseItem", path: [...RSP, "Functions"], type: "RemoteFunction", dir: "out", executor: true, args: [{ t: "string", v: "Sword" }, { t: "number", v: 1 }] },
        { name: "Ping", path: null, dir: "out", origin: main, fn: fn("heartbeat", 12), args: [{ t: "number", v: 0.048 }] },
      ].forEach((c) => rsPush(c));
      ["Walk", "Idle", "Jump", "Run", "Walk"].forEach((state_, i) =>
        rsPush({ name: "UpdateCharacter", path: [...RSP, "Events"], dir: "out", origin: main, fn: fn("updateMovement", 214), args: [{ t: "Vector3", v: [13 + i, 4, -90 - i * 2] }, { t: "string", v: state_ }] }),
      );
    }

    rsApplyOpts();
  }

  /* ----------------------------------------------------------
     Pro developer tools: game explorer (sidebar Explorer tab),
     decompiler, script inspector, save instance, HTTP logger.
     The engine answers through app commands; the browser preview
     uses a small sample game so every screen can be tried.
     ---------------------------------------------------------- */

  const DX_SCRIPT = /^(Script|LocalScript|ModuleScript)$/;
  const DX_SERVICES = ["Workspace", "Players", "ReplicatedStorage", "ReplicatedFirst", "StarterGui", "StarterPlayer", "Lighting", "SoundService"];

  // Preview sample game.
  const DX_SAMPLE = {
    Workspace: { cls: "Workspace", kids: { Map: { cls: "Model", kids: { Spawn: { cls: "SpawnLocation" }, Baseplate: { cls: "Part" } } }, NPCs: { cls: "Folder", kids: { Guard: { cls: "Model" } } } } },
    Players: { cls: "Players", kids: { LocalPlayer: { cls: "Player", kids: { PlayerScripts: { cls: "PlayerScripts", kids: { ClientMain: { cls: "LocalScript" }, ChatController: { cls: "LocalScript" }, PlayerModule: { cls: "ModuleScript" } } }, PlayerGui: { cls: "PlayerGui", kids: { Main: { cls: "ScreenGui" } } } } } } },
    ReplicatedStorage: { cls: "ReplicatedStorage", kids: {
      Remotes: { cls: "Folder", kids: { CanChatWith: { cls: "RemoteEvent" }, SendPlayerProfileSettings: { cls: "RemoteEvent" } } },
      Events: { cls: "Folder", kids: { UpdateCharacter: { cls: "RemoteEvent" }, Replicate: { cls: "UnreliableRemoteEvent" } } },
      Functions: { cls: "Folder", kids: { GetInventory: { cls: "RemoteFunction" }, PurchaseItem: { cls: "RemoteFunction" } } },
      Shared: { cls: "Folder", kids: { Config: { cls: "ModuleScript" }, Util: { cls: "ModuleScript" } } },
    } },
    ReplicatedFirst: { cls: "ReplicatedFirst", kids: { Loading: { cls: "LocalScript" } } },
    StarterGui: { cls: "StarterGui", kids: {} },
    StarterPlayer: { cls: "StarterPlayer", kids: {} },
    Lighting: { cls: "Lighting", kids: { Sky: { cls: "Sky" } } },
    SoundService: { cls: "SoundService", kids: {} },
  };

  function dxSampleNode(path) {
    let node = { kids: DX_SAMPLE };
    for (const part of path) node = node && node.kids && node.kids[part];
    return node || null;
  }

  async function dxChildren(path) {
    if (isDesktop) {
      try {
        const list = await invokeCommand("game_children", { path });
        return (list || []).map((c) => ({ name: c.name, cls: c.className, more: Boolean(c.hasChildren) }));
      } catch {
        return null;
      }
    }
    const node = path.length ? dxSampleNode(path) : { kids: DX_SAMPLE };
    return Object.entries((node && node.kids) || {}).map(([name, n]) => ({ name, cls: n.cls, more: Boolean(n.kids && Object.keys(n.kids).length) }));
  }

  async function dxProperties(path, cls) {
    if (isDesktop) {
      try {
        return (await invokeCommand("game_properties", { path })) || [];
      } catch {
        return [];
      }
    }
    const name = path[path.length - 1];
    const props = [
      { name: "Name", value: name, type: "string" },
      { name: "ClassName", value: cls, type: "string" },
      { name: "Parent", value: path.slice(0, -1).join(".") || "game", type: "Instance" },
      { name: "Archivable", value: "true", type: "boolean" },
    ];
    if (DX_SCRIPT.test(cls)) props.push({ name: "Enabled", value: "true", type: "boolean" }, { name: "RunContext", value: "Legacy", type: "EnumItem" });
    if (/Part|SpawnLocation/.test(cls)) props.push({ name: "Anchored", value: "true", type: "boolean" }, { name: "Size", value: "512, 20, 512", type: "Vector3" });
    return props;
  }

  /* ---- class icons ---- */

  function dxIcon(cls) {
    if (/RemoteEvent|RemoteFunction|Bindable/.test(cls)) return rsIcon(cls);
    let icon = "i-layers";
    let tone = "is-model";
    if (DX_SCRIPT.test(cls)) [icon, tone] = ["i-file-code", cls === "LocalScript" ? "is-local" : cls === "ModuleScript" ? "is-module" : "is-server"];
    else if (cls === "Folder") [icon, tone] = ["i-folder", "is-folder"];
    else if (DX_SERVICES.includes(cls) || /Service$|^Starter|^Replicated/.test(cls)) [icon, tone] = ["i-grid", "is-service"];
    else if (cls === "Player" || cls === "Players") [icon, tone] = ["i-user", "is-player"];
    else if (/Gui$/.test(cls)) [icon, tone] = ["i-panel", "is-gui"];
    return `<svg class="icon gx-ico ${tone}" aria-hidden="true"><use href="#${icon}" /></svg>`;
  }

  /* ---- tree ---- */

  const gx = { kids: {}, open: new Set(), sel: null, query: "", loaded: false };
  const gxTree = $("#gxTree");
  const gxProps = $("#gxProps");
  const gxKey = (path) => path.join("\u0001");

  async function gxLoad(path) {
    const key = gxKey(path);
    const list = await dxChildren(path);
    gx.kids[key] = list;
    return list;
  }

  async function gxInit(force = false) {
    if (!gxTree || (gx.loaded && !force)) return;
    gx.loaded = true;
    if (force) {
      gx.kids = {};
    }
    gxTree.innerHTML = `<p class="gx-note">Loading the game…</p>`;
    const roots = await gxLoad([]);
    if (!roots) {
      gx.loaded = false;
      gxTree.innerHTML = `<p class="gx-note">Attach to the game to browse the game.</p>`;
      return;
    }
    for (const key of [...gx.open]) {
      const path = key.split("\u0001");
      if (!gx.kids[key]) await gxLoad(path);
    }
    gxRender();
  }

  function gxRows(path, depth, out) {
    const list = gx.kids[gxKey(path)] || [];
    for (const node of list) {
      const p = [...path, node.name];
      const key = gxKey(p);
      const open = gx.open.has(key);
      out.push({ node, path: p, depth, open });
      if (open && gx.kids[key]) gxRows(p, depth + 1, out);
    }
    return out;
  }

  function gxRender() {
    if (!gxTree) return;
    const q = gx.query.trim().toLowerCase();
    let rows;
    if (q) {
      // Search everything loaded so far.
      rows = [];
      for (const [key, list] of Object.entries(gx.kids)) {
        const base = key ? key.split("\u0001") : [];
        for (const node of list || []) {
          if (node.name.toLowerCase().includes(q) || node.cls.toLowerCase().includes(q)) rows.push({ node, path: [...base, node.name], depth: 0, open: false, flat: true });
        }
      }
    } else {
      rows = gxRows([], 0, []);
    }
    if (!rows.length) {
      gxTree.innerHTML = `<p class="gx-note">${q ? "Nothing loaded matches that. Open folders to search inside them." : "The game tree is empty."}</p>`;
      return;
    }
    gxTree.innerHTML = rows
      .map(({ node, path, depth, open, flat }) => {
        const key = gxKey(path);
        const sel = gx.sel && gxKey(gx.sel.path) === key;
        return `<div class="gx-row${sel ? " is-on" : ""}" role="treeitem" tabindex="-1" aria-expanded="${node.more ? open : ""}" data-gx="${escapeHtml(key)}" data-cls="${escapeHtml(node.cls)}" style="--d:${depth}" title="${escapeHtml(path.join("."))}">
          <span class="gx-caret${node.more ? "" : " is-leaf"}${open ? " is-open" : ""}">${node.more ? rsSvg("i-chevron-right") : ""}</span>
          ${dxIcon(node.cls)}<span class="gx-name">${escapeHtml(node.name)}</span>${flat ? `<span class="gx-path">${escapeHtml(path.slice(0, -1).join("."))}</span>` : ""}
        </div>`;
      })
      .join("");
  }

  async function gxToggle(path, more) {
    if (!more) return;
    const key = gxKey(path);
    if (gx.open.has(key)) {
      gx.open.delete(key);
    } else {
      gx.open.add(key);
      if (!gx.kids[key]) await gxLoad(path);
    }
    gxRender();
  }

  async function gxSelect(path, cls) {
    gx.sel = { path, cls };
    // Only move the highlight: re-drawing the rows here would swallow a double-click.
    const key = gxKey(path);
    $$(".gx-row", gxTree).forEach((r) => r.classList.toggle("is-on", r.dataset.gx === key));
    if (!gxProps) return;
    gxProps.hidden = false;
    gxProps.innerHTML = `<div class="gx-props-head">${dxIcon(cls)}<strong>${escapeHtml(path[path.length - 1])}</strong><span>${escapeHtml(cls)}</span></div><p class="gx-note">Loading properties…</p>`;
    const props = await dxProperties(path, cls);
    if (!gx.sel || gxKey(gx.sel.path) !== gxKey(path)) return;
    gxProps.innerHTML = `<div class="gx-props-head">${dxIcon(cls)}<strong>${escapeHtml(path[path.length - 1])}</strong><span>${escapeHtml(cls)}</span></div>
      <dl class="gx-plist">${props.map((p) => `<div><dt>${escapeHtml(p.name)}</dt><dd title="${escapeHtml(String(p.value))}">${escapeHtml(String(p.value))}</dd></div>`).join("") || '<p class="gx-note">No properties.</p>'}</dl>`;
  }

  const gxFromEl = (el) => {
    const key = el.dataset.gx;
    return { path: key.split("\u0001"), cls: el.dataset.cls };
  };

  function gxMenu(path, cls) {
    const isScript = DX_SCRIPT.test(cls);
    return [
      { icon: "i-copy", text: "Copy path", run: () => copyText(rsPathCode(path), "Copied the path.") },
      { icon: "i-file-code", text: "Decompile", hidden: !isScript, run: () => dxDecompile(path, cls) },
      { icon: "i-braces", text: "Inspect script", hidden: !isScript, run: () => dxInspect(path, cls) },
      { icon: "i-download", text: "Save this instance", run: () => dxOpenSave(path, cls) },
      { icon: "i-refresh", text: "Refresh", run: async () => { delete gx.kids[gxKey(path)]; if (gx.open.has(gxKey(path))) await gxLoad(path); gxRender(); } },
    ];
  }

  if (gxTree) {
    gxTree.addEventListener("click", (event) => {
      const row = event.target.closest(".gx-row");
      if (!row) return;
      const { path, cls } = gxFromEl(row);
      const more = Boolean(row.querySelector(".gx-caret:not(.is-leaf)"));
      if (event.target.closest(".gx-caret")) return void gxToggle(path, more);
      void gxSelect(path, cls);
    });
    gxTree.addEventListener("dblclick", (event) => {
      const row = event.target.closest(".gx-row");
      if (!row) return;
      const { path, cls } = gxFromEl(row);
      if (DX_SCRIPT.test(cls)) dxDecompile(path, cls);
      else void gxToggle(path, Boolean(row.querySelector(".gx-caret:not(.is-leaf)")));
    });
    gxTree.addEventListener("contextmenu", (event) => {
      const row = event.target.closest(".gx-row");
      if (!row) return;
      event.preventDefault();
      const { path, cls } = gxFromEl(row);
      void gxSelect(path, cls);
      rsOpenMenu(gxMenu(path, cls), { x: event.clientX, y: event.clientY });
    });
    $("#gxSearch")?.addEventListener("input", (event) => {
      gx.query = event.target.value;
      gxRender();
    });
    $("#gxRefresh")?.addEventListener("click", () => void gxInit(true));
    $("#gxSave")?.addEventListener("click", () => dxOpenSave(gx.sel ? gx.sel.path : null, gx.sel ? gx.sel.cls : null));
    // Load the tree the first time the Explorer tab is opened.
    document.addEventListener("click", (event) => {
      if (event.target.closest('[data-side-tab="files"]')) window.setTimeout(() => void gxInit(), 0);
    });
    if (document.querySelector('.sidebar[data-side="files"]')) void gxInit();
  }

  /* ---- popups over the whole app (reuse the Remotes popup look) ---- */

  function dxModal(title, icon, body, cls = "") {
    dxClose();
    const wrap = document.createElement("div");
    wrap.className = "rs-backdrop dx-backdrop";
    wrap.innerHTML = `<div class="rs-modal ${cls}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <header class="rs-modal-head"><span class="rs-modal-ico">${icon}</span><h3>${escapeHtml(title)}</h3><button type="button" class="icon-btn" data-dx-close aria-label="Close"><svg class="icon"><use href="#i-x" /></svg></button></header>
      <div class="rs-modal-body">${body}</div></div>`;
    document.body.append(wrap);
    wrap.addEventListener("mousedown", (event) => {
      if (event.target === wrap) dxClose();
    });
    wrap.addEventListener("click", (event) => {
      if (event.target.closest("[data-dx-close]")) dxClose();
    });
    return wrap;
  }
  function dxClose() {
    closeDropdown();
    $$(".dx-backdrop").forEach((m) => m.remove());
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $(".dx-backdrop") && !ddOwner && rsMenuEl.hidden) dxClose();
  });

  /* ---- decompiler ---- */

  const DX_SAMPLE_SOURCE = (name) => `-- Decompiled with Lithium
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Events = ReplicatedStorage:WaitForChild("Events")
local UpdateCharacter = Events:WaitForChild("UpdateCharacter")

local player = Players.LocalPlayer
local lastState = "Idle"

local function updateMovement(humanoid)
    local state = humanoid.MoveDirection.Magnitude > 0 and "Run" or "Idle"
    if state ~= lastState then
        lastState = state
        UpdateCharacter:FireServer(humanoid.RootPart.Position, state)
    end
end

player.CharacterAdded:Connect(function(character)
    local humanoid = character:WaitForChild("Humanoid")
    humanoid:GetPropertyChangedSignal("MoveDirection"):Connect(function()
        updateMovement(humanoid)
    end)
end)

-- ${name}`;

  async function dxDecompile(path, cls) {
    const name = path[path.length - 1];
    let source;
    if (isDesktop) {
      if (!state.injected) return toast("warn", "Inject a client before decompiling.");
      try {
        source = await invokeCommand("decompile_script", { path });
      } catch (error) {
        return toast("err", `Could not decompile ${name}: ${error}`);
      }
    } else {
      source = DX_SAMPLE_SOURCE(path.join("."));
    }
    openImported(`${name}.lua`, `-- ${cls} ${path.join(".")}\n${source || "-- (empty)"}`);
  }

  /* ---- script inspector ---- */

  async function dxInspect(path, cls) {
    const name = path[path.length - 1];
    let data;
    if (isDesktop) {
      if (!state.injected) return toast("warn", "Inject a client before inspecting scripts.");
      try {
        data = await invokeCommand("inspect_script", { path });
      } catch (error) {
        return toast("err", `Could not inspect ${name}: ${error}`);
      }
    } else {
      data = {
        functions: [
          { name: "updateMovement", line: 11, upvalues: [{ name: "lastState", type: "string", value: '"Run"' }, { name: "UpdateCharacter", type: "Instance", value: "ReplicatedStorage.Events.UpdateCharacter" }], constants: ["MoveDirection", "Magnitude", "Run", "Idle", "FireServer", "RootPart", "Position"] },
          { name: "(anonymous)", line: 19, upvalues: [{ name: "updateMovement", type: "function", value: "function: updateMovement" }], constants: ["WaitForChild", "Humanoid", "GetPropertyChangedSignal", "MoveDirection", "Connect"] },
          { name: "main chunk", line: 1, upvalues: [], constants: ["GetService", "Players", "ReplicatedStorage", "WaitForChild", "Events", "UpdateCharacter", "LocalPlayer", "Idle", "CharacterAdded", "Connect"] },
        ],
      };
    }
    const fns = (data && data.functions) || [];
    const body = fns.length
      ? fns
          .map(
            (f, i) => `<details class="dx-fn"${i === 0 ? " open" : ""}>
              <summary><span class="dx-fn-name">${escapeHtml(f.name || "(anonymous)")}</span><span class="dx-fn-meta">line ${escapeHtml(String(f.line ?? "?"))}, ${f.upvalues.length} upvalue${f.upvalues.length === 1 ? "" : "s"}, ${f.constants.length} constant${f.constants.length === 1 ? "" : "s"}</span></summary>
              <h5>Upvalues</h5>
              ${f.upvalues.length ? `<div class="rs-args is-info">${f.upvalues.map((u, n) => `<div class="rs-arg"><span class="rs-arg-i">${n + 1}</span><span class="rs-arg-v ${RS_ARG_CLASS[u.type] || "is-misc"}">${escapeHtml(u.name)} = ${escapeHtml(String(u.value))}</span><span class="rs-arg-t">${escapeHtml(u.type)}</span></div>`).join("")}</div>` : '<p class="gx-note">None.</p>'}
              <h5>Constants</h5>
              ${f.constants.length ? `<div class="dx-consts">${f.constants.map((c) => `<span>${escapeHtml(String(c))}</span>`).join("")}</div>` : '<p class="gx-note">None.</p>'}
            </details>`,
          )
          .join("")
      : '<p class="gx-note">No functions were found in this script.</p>';
    dxModal(`Inspect ${name}`, rsSvg("i-braces"), `<div class="dx-inspect">${body}</div>`, "is-info");
  }

  /* ---- save instance ---- */

  function dxOpenSave(path, cls) {
    const target = path ? path.join(".") : "the whole game";
    const stamp = new Date().toISOString().slice(0, 10);
    const wrap = dxModal("Save instance", rsSvg("i-download"), `
      <section class="rs-set">
        <div class="rs-set-row"><span>What to save</span><b>${escapeHtml(path ? path[path.length - 1] : "Whole game")}</b></div>
        <div class="rs-set-row"><span>File name</span><input class="rs-num dx-name" type="text" value="${escapeHtml((path ? path[path.length - 1] : "Place") + "_" + stamp)}" spellcheck="false" /></div>
        <div class="rs-set-row"><span>Decompile scripts</span>${toggleHtml(true, 'data-dx-opt="decompile"', "Decompile scripts")}</div>
        <div class="rs-set-row"><span>Leave out player characters</span>${toggleHtml(true, 'data-dx-opt="noChars"', "Leave out player characters")}</div>
        <div class="rs-set-row"><span>Include terrain</span>${toggleHtml(true, 'data-dx-opt="terrain"', "Include terrain")}</div>
        <p class="rs-plugins-note">Saves ${escapeHtml(target)} as a .rbxl file you can open in Studio. It lands in your executor's workspace folder.</p>
        <button type="button" class="rs-set-btn dx-save-go">Save</button>
      </section>`);
    const opts = { decompile: true, noChars: true, terrain: true };
    wrap.addEventListener("click", async (event) => {
      const tog = event.target.closest("[data-dx-opt]");
      if (tog) {
        const k = tog.dataset.dxOpt;
        opts[k] = !opts[k];
        tog.classList.toggle("is-on", opts[k]);
        tog.setAttribute("aria-checked", String(opts[k]));
        return;
      }
      if (!event.target.closest(".dx-save-go")) return;
      const file = ($(".dx-name", wrap).value.trim() || "Place").replace(/[^\w\- .]/g, "_");
      const objectCode = path ? `, Object = ${rsPathCode(path)}` : "";
      const code = `saveinstance({ FilePath = ${rsStr(file)}${objectCode}, Decompile = ${opts.decompile}, RemovePlayerCharacters = ${opts.noChars}, SaveNonCreatable = true, IgnoreDefaultProperties = true${opts.terrain ? "" : ", ExtraInstances = {}, IsolateTerrain = false"} })`;
      if (!state.injected) return toast("warn", "Inject a client before saving the game.");
      if (!isDesktop) return toast("warn", "Saving needs the desktop build.");
      if (!engineAllowed() || !hasTargets()) return;
      try {
        await invokeCommand("execute_script", { script: code, targets: clientTargets() });
        toast("ok", `Saving ${file}.rbxl. The game may pause while it writes.`);
        dxClose();
      } catch (error) {
        toast("err", String(error));
      }
    });
  }

  /* ---- HTTP logger ---- */

  const hx = { reqs: [], sel: null, method: "All", query: "", paused: false, tab: "req", seq: 0 };
  const hxRoot = $("#httpLog");
  const HX_METHODS = ["All", "GET", "POST", "PUT", "PATCH", "DELETE"];

  function hxPush(raw = {}) {
    if (hx.paused || !raw.url) return;
    hx.reqs.push({
      id: ++hx.seq,
      t: raw.time || Date.now(),
      method: String(raw.method || "GET").toUpperCase(),
      url: String(raw.url),
      reqHeaders: raw.requestHeaders || {},
      reqBody: raw.requestBody || "",
      status: raw.status ?? null,
      resHeaders: raw.responseHeaders || {},
      resBody: raw.responseBody || "",
      ms: raw.duration ?? null,
      source: raw.source || "game",
    });
    if (hx.reqs.length > 2000) hx.reqs.splice(0, hx.reqs.length - 2000);
    hxQueue();
  }
  window.lithiumHttp = { push: hxPush };

  let hxQueued = false;
  function hxQueue() {
    if (hxQueued) return;
    hxQueued = true;
    requestAnimationFrame(() => {
      hxQueued = false;
      hxRenderList();
      if (!hx.sel && hx.reqs.length) hxRenderDetail();
    });
  }

  const hxShortUrl = (url) => {
    try {
      const u = new URL(url);
      return { host: u.host, path: u.pathname + u.search };
    } catch {
      return { host: "", path: url };
    }
  };
  const hxStatusTone = (s) => (s == null ? "is-wait" : s >= 500 ? "is-bad" : s >= 400 ? "is-warn" : "is-ok");

  function hxVisible() {
    const q = hx.query.trim().toLowerCase();
    return hx.reqs.filter((r) => (hx.method === "All" || r.method === hx.method) && (!q || r.url.toLowerCase().includes(q) || String(r.status).includes(q)));
  }

  const HX_STATUS = { 200: "OK", 201: "Created", 204: "No Content", 301: "Moved", 302: "Found", 304: "Not Modified", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Not Allowed", 409: "Conflict", 429: "Too Many Requests", 500: "Server Error", 502: "Bad Gateway", 503: "Unavailable", 504: "Timed Out" };
  const hxAgo = (t) => {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 5) return "now";
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    return rsTime(t);
  };

  function hxRenderList() {
    if (!hxRoot) return;
    const counts = {};
    hx.reqs.forEach((r) => (counts[r.method] = (counts[r.method] || 0) + 1));
    $(".hx-methods", hxRoot).innerHTML = HX_METHODS.filter((m) => m === "All" || counts[m])
      .map((m) => `<button type="button" class="hx-tabm${hx.method === m ? " is-on" : ""}" data-hx-method="${m}">${m === "All" ? "All" : m}<span>${m === "All" ? hx.reqs.length : counts[m]}</span></button>`)
      .join("");
    const list = $("#hxList");
    const rows = hxVisible();
    if (!rows.length) {
      list.innerHTML = `<p class="hx-empty-list">${hx.reqs.length ? "No requests match this filter." : "Nothing yet. Requests the game and your scripts make appear here while Lithium is attached."}</p>`;
      return;
    }
    list.innerHTML = rows
      .slice()
      .reverse()
      .map((r) => {
        const u = hxShortUrl(r.url);
        return `<button type="button" class="hx-row${hx.sel === r.id ? " is-on" : ""}" data-hx="${r.id}" title="${escapeHtml(r.url)}">
          <span class="hx-row-top"><span class="hx-path">${escapeHtml(u.path || "/")}</span><span class="hx-code ${hxStatusTone(r.status)}">${r.status ?? "…"}</span></span>
          <span class="hx-row-sub"><span class="hx-m hx-m-${r.method.toLowerCase()}">${r.method}</span><span class="hx-host">${escapeHtml(u.host)}</span><span class="hx-ago">${hxAgo(r.t)}</span></span>
        </button>`;
      })
      .join("");
  }

  function hxHeaders(h) {
    const entries = Object.entries(h || {});
    return entries.length
      ? `<dl class="hx-kv">${entries.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(String(v))}</dd></div>`).join("")}</dl>`
      : '<p class="hx-none">None</p>';
  }
  function hxBody(text) {
    if (!text) return '<p class="hx-none">Empty</p>';
    let pretty = String(text);
    try {
      pretty = JSON.stringify(JSON.parse(pretty), null, 2);
    } catch {
      /* not JSON */
    }
    return `<pre class="hx-pre">${escapeHtml(pretty)}</pre>`;
  }
  const hxSection = (title, inner, extra = "") => `<section class="hx-sec"><h4>${title}${extra}</h4>${inner}</section>`;

  function hxCode(r) {
    const headers = Object.entries(r.reqHeaders || {});
    const lines = [];
    if (rsOpt.watermark) lines.push("-- Generated by Lithium HTTP logger", "");
    lines.push("local response = request({", `    Url = ${rsStr(r.url)},`, `    Method = ${rsStr(r.method)},`);
    if (headers.length) lines.push(`    Headers = {\n${headers.map(([k, v]) => `        [${rsStr(k)}] = ${rsStr(v)},`).join("\n")}\n    },`);
    if (r.reqBody) lines.push(`    Body = ${rsStr(r.reqBody)},`);
    lines.push("})", "", "print(response.StatusCode, response.Body)");
    return lines.join("\n");
  }

  function hxRenderDetail() {
    const pane = $("#hxDetail");
    if (!pane) return;
    const r = hx.reqs.find((x) => x.id === hx.sel);
    if (!r) {
      pane.innerHTML = `<div class="hx-blank"><svg class="icon"><use href="#i-globe" /></svg><strong>Select a request</strong><p>See what was sent, what came back, and copy it as Luau.</p></div>`;
      return;
    }
    const u = hxShortUrl(r.url);
    const tone = hxStatusTone(r.status);
    const statusText = r.status == null ? "Waiting" : `${r.status} ${HX_STATUS[r.status] || ""}`.trim();
    const tabs = [["req", "Request"], ["res", "Response"], ["code", "Luau"]];
    pane.innerHTML = `
      <header class="hx-head">
        <h2 class="hx-title" title="${escapeHtml(r.url)}">${escapeHtml(u.path || "/")}</h2>
        <div class="hx-facts">
          <span class="hx-m hx-m-${r.method.toLowerCase()}">${r.method}</span>
          <span>${escapeHtml(u.host)}</span>
          <span class="hx-status ${tone}"><i></i>${escapeHtml(statusText)}</span>
          ${r.ms != null ? `<span>${Math.round(r.ms)} ms</span>` : ""}
          <span>${rsTime(r.t)}</span>
          <span>${r.source === "executor" ? "Your script" : "The game"}</span>
        </div>
      </header>
      <nav class="hx-tabs">
        ${tabs.map(([k, label]) => `<button type="button" class="hx-tab${hx.tab === k ? " is-on" : ""}" data-hx-tab="${k}">${label}</button>`).join("")}
        <span class="hx-tabs-gap"></span>
        <button type="button" class="hx-action" data-hx-copy="url">${rsSvg("i-copy")}Copy URL</button>
        <button type="button" class="hx-action" data-hx-copy="code">${rsSvg("i-code")}Copy as Luau</button>
      </nav>
      <div class="hx-content">${
        hx.tab === "req"
          ? hxSection("URL", `<pre class="hx-pre">${escapeHtml(r.url)}</pre>`) + hxSection("Headers", hxHeaders(r.reqHeaders)) + hxSection("Body", hxBody(r.reqBody))
          : hx.tab === "res"
            ? hxSection("Status", `<p class="hx-status-line ${tone}"><i></i>${escapeHtml(statusText)}</p>`) + hxSection("Headers", hxHeaders(r.resHeaders)) + hxSection("Body", hxBody(r.resBody))
            : `<pre class="hx-pre hx-luau"></pre>`
      }</div>`;
    if (hx.tab === "code") rsColorize($(".hx-luau", pane), hxCode(r));
  }

  if (hxRoot) {
    hxRoot.addEventListener("click", (event) => {
      const m = event.target.closest("[data-hx-method]");
      if (m) {
        hx.method = m.dataset.hxMethod;
        hxRenderList();
        return;
      }
      const row = event.target.closest("[data-hx]");
      if (row) {
        hx.sel = Number(row.dataset.hx);
        hxRenderList();
        hxRenderDetail();
        return;
      }
      const tab = event.target.closest("[data-hx-tab]");
      if (tab) {
        hx.tab = tab.dataset.hxTab;
        hxRenderDetail();
        return;
      }
      const copy = event.target.closest("[data-hx-copy]");
      if (copy) {
        const r = hx.reqs.find((x) => x.id === hx.sel);
        if (r) copyText(copy.dataset.hxCopy === "url" ? r.url : hxCode(r), copy.dataset.hxCopy === "url" ? "Copied the URL." : "Copied the request as Luau.");
      }
    });
    $("#hxSearch")?.addEventListener("input", (event) => {
      hx.query = event.target.value;
      hxRenderList();
    });
    $("#hxClear")?.addEventListener("click", () => {
      hx.reqs = [];
      hx.sel = null;
      hxRenderList();
      hxRenderDetail();
    });
    $("#hxPause")?.addEventListener("click", (event) => {
      hx.paused = !hx.paused;
      const b = event.currentTarget;
      b.setAttribute("aria-pressed", String(hx.paused));
      b.classList.toggle("is-on", hx.paused);
      b.title = hx.paused ? "Resume logging" : "Pause logging";
      b.querySelector("use").setAttribute("href", hx.paused ? "#i-play" : "#i-pause");
      toast("info", hx.paused ? "HTTP logging paused." : "HTTP logging resumed.");
    });

    try {
      window.__TAURI__?.event?.listen?.("http-log", (event) => hxPush(event.payload || {}));
    } catch {
      /* no event bridge */
    }

    if (!isDesktop) {
      const now = Date.now();
      [
        { method: "GET", url: "https://games.roblox.com/v1/games?universeIds=1818", status: 200, duration: 84, responseHeaders: { "content-type": "application/json" }, responseBody: '{"data":[{"id":1818,"name":"Classic: Crossroads","playing":312}]}' },
        { method: "POST", url: "https://api.example-game.com/v2/session/start", status: 201, duration: 162, requestHeaders: { "Content-Type": "application/json", "X-Client": "roblox" }, requestBody: '{"userId":1842271,"version":"4.12"}', responseBody: '{"token":"abc123","expires":3600}' },
        { method: "GET", url: "https://raw.githubusercontent.com/someone/scripts/main/loader.lua", status: 200, duration: 230, source: "executor", responseHeaders: { "content-type": "text/plain" }, responseBody: "-- loader\nprint('loaded')" },
        { method: "GET", url: "https://api.example-game.com/v2/shop/items?page=2", status: 404, duration: 61, responseBody: '{"error":"not found"}' },
        { method: "DELETE", url: "https://api.example-game.com/v2/session/abc123", status: 500, duration: 410, responseBody: "Internal Server Error" },
      ].forEach((r, i) => hxPush({ ...r, time: now - (5 - i) * 4000 }));
    }
    hxRenderList();
    hxRenderDetail();
    window.setInterval(() => {
      if (state.view === "http") hxRenderList();
    }, 15000);
  }

  const splash = $("#splash");
  const splashFill = $("#splashFill");
  const splashStatus = $("#splashStatus");
  const splashOpenedAt = performance.now();
  const splashVersion = $("#splashVersion");
  if (splashVersion) splashVersion.textContent = `v${APP_VERSION}`;
  const ovxVersion = $("#ovxVersion");
  if (ovxVersion) ovxVersion.textContent = APP_VERSION;
  const ovxBuild = $("#ovxBuild");
  if (ovxBuild) ovxBuild.textContent = `${APP_VERSION}, up to date`;
  paintOverviewState();

  const splashPct = $("#splashPct");
  let splashShownAt = 0;

  function setSplashProgress(value, text) {
    if (splashFill) splashFill.style.transform = `scaleX(${value})`;
    if (splashPct) splashPct.textContent = `${Math.round(value * 100)}%`;
    if (text && splashStatus) splashStatus.textContent = text;
  }

  /** Shows a step and keeps it on screen long enough to be read. */
  async function splashStep(value, text, work) {
    const wait = Math.max(0, 260 - (performance.now() - splashShownAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    setSplashProgress(value, text);
    splashShownAt = performance.now();
    if (work) {
      try {
        await work();
      } catch {
        /* a failed step still lets the app open */
      }
    }
  }

  async function dismissSplash() {
    if (!splash) return;

    await splashStep(1, "Ready");
    await new Promise((resolve) => setTimeout(resolve, 220));
    splash.classList.add("splash-hide");
    setTimeout(() => splash.remove(), 400);
  }

  // Real work starts at once; the steps below follow it and name what is
  // happening, each held just long enough to be read.
  initAuth();
  const splashAuth = isDesktop ? invokeCommand("auth_snapshot").catch(() => null) : Promise.resolve();
  const splashEditor = bootEditor().catch(() => {});
  const splashEngine = isDesktop ? invokeCommand("injection_status").catch(() => null) : Promise.resolve();
  void (async () => {
    await splashStep(0.14, "Loading your settings…");
    await splashStep(0.32, "Checking your license…", () => splashAuth);
    await splashStep(0.52, "Loading the editor…", () => splashEditor);
    await splashStep(0.72, "Restoring your tabs…");
    await splashStep(0.88, isDesktop ? "Looking for the game…" : "Getting the preview ready…", () => splashEngine);
    await dismissSplash();
  })();
})();
