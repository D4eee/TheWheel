const { app, BrowserWindow, globalShortcut, shell, ipcMain } = require("electron");
const os = require("node:os");
const path = require("node:path");

let mainWindow = null;
let transparentModeEnabled = false;
let controlsOnlyModeEnabled = false;
let interactiveRegions = [];

function isWindows10OrEarlier() {
  if (process.platform !== "win32") {
    return false;
  }

  const buildNumber = Number.parseInt(os.release().split(".")[2] || "0", 10);
  return Number.isFinite(buildNumber) && buildNumber > 0 && buildNumber < 22000;
}

function supportsBackgroundMaterial() {
  return process.platform === "win32" && !isWindows10OrEarlier();
}

function normalizeInteractiveRegions(regions) {
  if (!Array.isArray(regions)) {
    return [];
  }

  return regions
    .map((region) => ({
      x: Number.parseInt(region?.x, 10),
      y: Number.parseInt(region?.y, 10),
      width: Number.parseInt(region?.width, 10),
      height: Number.parseInt(region?.height, 10)
    }))
    .filter((region) =>
      Number.isFinite(region.x) &&
      Number.isFinite(region.y) &&
      Number.isFinite(region.width) &&
      Number.isFinite(region.height) &&
      region.width > 0 &&
      region.height > 0
    );
}

function applyInteractiveShape() {
  if (!mainWindow || mainWindow.isDestroyed() || typeof mainWindow.setShape !== "function") {
    return;
  }

  if (!controlsOnlyModeEnabled) {
    mainWindow.setShape([]);
    return;
  }

  if (interactiveRegions.length === 0) {
    return;
  }

  mainWindow.setShape(interactiveRegions);
}

function broadcastTransparentMode() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send("desktop:transparent-mode-changed", transparentModeEnabled);
}

function applyTransparentMode(enabled) {
  transparentModeEnabled = Boolean(enabled);

  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.setBackgroundColor(transparentModeEnabled ? "#00000000" : "#090909");
  if (supportsBackgroundMaterial() && typeof mainWindow.setBackgroundMaterial === "function") {
    mainWindow.setBackgroundMaterial(transparentModeEnabled ? "none" : "auto");
  }
  mainWindow.setIgnoreMouseEvents(false);
  applyInteractiveShape();
  mainWindow.show();

  broadcastTransparentMode();
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: "#00000000",
    transparent: true,
    frame: false,
    thickFrame: false,
    hasShadow: false,
    autoHideMenuBar: true,
    title: "赌命轮盘",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (supportsBackgroundMaterial()) {
    win.setBackgroundMaterial("none");
  }

  mainWindow = win;
  win.loadFile(path.join(__dirname, "app", "index.html"));
  win.webContents.on("did-finish-load", () => {
    broadcastTransparentMode();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

ipcMain.on("desktop:set-transparent", (_event, enabled) => {
  applyTransparentMode(enabled);
});

ipcMain.on("desktop:set-controls-only-mode", (_event, enabled) => {
  controlsOnlyModeEnabled = Boolean(enabled);
  applyInteractiveShape();
});

ipcMain.on("desktop:update-interactive-regions", (_event, regions) => {
  interactiveRegions = normalizeInteractiveRegions(regions);
  applyInteractiveShape();
});

ipcMain.on("desktop:close-window", () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    app.quit();
    return;
  }

  mainWindow.close();
});

app.whenReady().then(() => {
  globalShortcut.register("CommandOrControl+Shift+T", () => {
    applyTransparentMode(!transparentModeEnabled);
  });
  globalShortcut.register("F8", () => {
    applyTransparentMode(false);
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});
