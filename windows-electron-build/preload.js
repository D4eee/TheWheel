const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopWindow", {
  setTransparentMode(enabled) {
    ipcRenderer.send("desktop:set-transparent", Boolean(enabled));
  },
  setControlsOnlyMode(enabled) {
    ipcRenderer.send("desktop:set-controls-only-mode", Boolean(enabled));
  },
  updateInteractiveRegions(regions) {
    ipcRenderer.send("desktop:update-interactive-regions", Array.isArray(regions) ? regions : []);
  },
  closeWindow() {
    ipcRenderer.send("desktop:close-window");
  },
  onTransparentModeChanged(callback) {
    if (typeof callback !== "function") {
      return;
    }

    ipcRenderer.on("desktop:transparent-mode-changed", (_event, enabled) => {
      callback(Boolean(enabled));
    });
  }
});

window.addEventListener("DOMContentLoaded", () => {
  document.body.dataset.desktop = "electron";
});
