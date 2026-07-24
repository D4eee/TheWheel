(() => {
  const transparentModeListeners = new Set();

  const post = (type, payload = {}) => {
    if (!window.chrome?.webview) {
      return;
    }

    window.chrome.webview.postMessage({ type, ...payload });
  };

  window.desktopWindow = {
    setTransparentMode(enabled) {
      post("desktop:set-transparent", { enabled: Boolean(enabled) });
    },
    setControlsOnlyMode(enabled) {
      post("desktop:set-controls-only-mode", { enabled: Boolean(enabled) });
    },
    updateInteractiveRegions(regions) {
      post("desktop:update-interactive-regions", {
        regions: Array.isArray(regions) ? regions : []
      });
    },
    closeWindow() {
      post("desktop:close-window");
    },
    onTransparentModeChanged(callback) {
      if (typeof callback === "function") {
        transparentModeListeners.add(callback);
      }
    }
  };

  const beginDrag = (event) => {
    if (event.button !== 0) {
      return;
    }

    post("window:begin-drag");
  };

  window.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.desktop = "webview2";
    document.querySelector(".window-drag-region")?.addEventListener("mousedown", beginDrag);
  });

  window.chrome?.webview?.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || data.type !== "desktop:transparent-mode-changed") {
      return;
    }

    transparentModeListeners.forEach((listener) => {
      listener(Boolean(data.enabled));
    });
  });
})();
