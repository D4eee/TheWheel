const state = {
  background: "dark",
  theme: "obsidian",
  font: "ui-sans",
  fontSize: 16,
  scale: 100,
  width: 1180,
};
let previousOpaqueBackground = state.background;

const fontStacks = {
  "ui-sans": '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif',
  "ui-rounded": '"SF Pro Rounded", "Arial Rounded MT Bold", "Hiragino Sans GB", "PingFang SC", "Microsoft YaHei", sans-serif',
  "ui-serif": 'Baskerville, "Iowan Old Style", "Palatino Linotype", Georgia, "Times New Roman", serif',
  "ui-sc": '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", serif',
};

const root = document.documentElement;
const body = document.body;
const bombOverlay = document.getElementById("bombOverlay");
const bombMessage = document.getElementById("bombMessage");
const settingsPanel = document.getElementById("settingsPanel");
const settingsTrigger = document.getElementById("settingsTrigger");
const closeSettings = document.getElementById("closeSettings");
const panelBackdrop = document.getElementById("panelBackdrop");
const windowResetTrigger = document.getElementById("windowResetTrigger");
const windowCloseTrigger = document.getElementById("windowCloseTrigger");

const tabButtons = document.querySelectorAll(".tab-button");
const tabPanels = document.querySelectorAll(".tab-panel");

const themeSelect = document.getElementById("themeSelect");
const fontSelect = document.getElementById("fontSelect");
const fontSizeRange = document.getElementById("fontSizeRange");
const fontSizeValue = document.getElementById("fontSizeValue");
const scaleRange = document.getElementById("scaleRange");
const scaleValue = document.getElementById("scaleValue");
const widthRange = document.getElementById("widthRange");
const widthValue = document.getElementById("widthValue");
const backgroundSelect = document.getElementById("backgroundSelect");
const solidColorField = document.getElementById("solidColorField");
const solidColorInput = document.getElementById("solidColorInput");
const desktopTransparentToggle = document.getElementById("desktopTransparentToggle");
const controlsOnlyField = document.getElementById("controlsOnlyField");
const controlsOnlyToggle = document.getElementById("controlsOnlyToggle");
const accentColor = document.getElementById("accentColor");
const accentColorValue = document.getElementById("accentColorValue");
const imageUploadField = document.getElementById("imageUploadField");
const videoUploadField = document.getElementById("videoUploadField");
const imageUpload = document.getElementById("imageUpload");
const videoUpload = document.getElementById("videoUpload");
const imageLayer = document.querySelector(".image-layer");
const videoLayer = document.querySelector(".video-layer");
const dropletSpawner = document.getElementById("dropletSpawner");
const dropletLayer = document.getElementById("dropletLayer");
const selectionBox = document.getElementById("selectionBox");
const contextMenu = document.getElementById("contextMenu");
const deleteSelectionButton = document.getElementById("deleteSelectionButton");
const dropletEditor = document.getElementById("dropletEditor");
const closeDropletEditor = document.getElementById("closeDropletEditor");
const dropletNameInput = document.getElementById("dropletNameInput");
const dropletEditorHint = document.getElementById("dropletEditorHint");
const dropletColorInput = document.getElementById("dropletColorInput");
const dropletSizeInput = document.getElementById("dropletSizeInput");
const dropletGlowInput = document.getElementById("dropletGlowInput");
const dropletWanderToggle = document.getElementById("dropletWanderToggle");
const toolTrigger = document.getElementById("toolTrigger");
const toolPopover = document.getElementById("toolPopover");
const numberBallButton = document.getElementById("numberBallButton");
const rouletteButton = document.getElementById("rouletteButton");
const podiumButton = document.getElementById("podiumButton");
const trashTrigger = document.getElementById("trashTrigger");
const bombTrigger = document.getElementById("bombTrigger");

const playerName = document.getElementById("playerName");
const playerSignature = document.getElementById("playerSignature");
const defaultProfile = {
  playerName: playerName.value,
  playerSignature: playerSignature.value,
};
const droplets = new Map();
const selectedDropletIds = new Set();
let selectedDropletId = null;
let dragState = null;
let marqueeState = null;
let orbitHandleDrag = null;
let numberDropletCount = 0;
let animationFrameId = null;
let lastAnimationTime = 0;
let bombDropletId = null;
let lastTapInfo = null;
let rouletteSequenceTimeouts = [];
let interactiveShapeFrameId = null;
let lastInteractiveShapeSignature = "";

const defaultState = { ...state };

const interactiveShapeSelectors = [
  ".bomb-overlay:not([hidden])",
  ".danger-trigger",
  ".window-close-trigger",
  ".settings-trigger",
  ".settings-panel.open",
  ".tool-trigger",
  ".tool-mini-button",
  ".droplet-spawner",
  ".context-menu:not([hidden])",
  ".droplet-editor:not([hidden])",
  ".droplet",
  ".orbit-visual",
  ".orbit-handle",
  ".orbit-start-button",
  ".droplet-name-float",
];

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const value = normalized.length === 3
    ? normalized.split("").map((char) => char + char).join("")
    : normalized;
  const number = Number.parseInt(value, 16);

  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b]
    .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  const delta = max - min;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));

    switch (max) {
      case rn:
        h = 60 * (((gn - bn) / delta) % 6);
        break;
      case gn:
        h = 60 * ((bn - rn) / delta + 2);
        break;
      default:
        h = 60 * ((rn - gn) / delta + 4);
        break;
    }
  }

  return {
    h: h < 0 ? h + 360 : h,
    s: s * 100,
    l: l * 100,
  };
}

function hslToRgb(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hue < 60) {
    r1 = c;
    g1 = x;
  } else if (hue < 120) {
    r1 = x;
    g1 = c;
  } else if (hue < 180) {
    g1 = c;
    b1 = x;
  } else if (hue < 240) {
    g1 = x;
    b1 = c;
  } else if (hue < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance({ r, g, b }) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function derivePalette(hex) {
  const { h } = rgbToHsl(hexToRgb(hex));
  const bgBase = rgbToHex(hslToRgb(h, 28, 9));
  const bgDeep = rgbToHex(hslToRgb(h, 32, 5));
  const panel = rgba(rgbToHex(hslToRgb(h, 22, 14)), 0.7);
  const panelStrong = rgba(rgbToHex(hslToRgb(h, 24, 16)), 0.84);
  const stroke = rgba(rgbToHex(hslToRgb(h, 18, 82)), 0.14);
  const textLight = rgbToHex(hslToRgb(h, 28, 96));
  const textDark = rgbToHex(hslToRgb(h, 22, 10));
  const accentStrong = rgbToHex(hslToRgb(h, 88, 76));
  const useDarkText = luminance(hexToRgb(bgBase)) > 0.62;

  return {
    bgBase,
    bgDeep,
    panel,
    panelStrong,
    stroke,
    text: useDarkText ? textDark : textLight,
    muted: useDarkText ? rgba(textDark, 0.64) : rgba(textLight, 0.72),
    accent: hex,
    accentStrong,
    bgSoft: useDarkText ? rgba(textDark, 0.08) : rgba(textLight, 0.1),
    shadow: `0 24px 80px ${rgba(bgDeep, 0.42)}`,
  };
}

function applyAccentPalette(hex) {
  const palette = derivePalette(hex);
  root.style.setProperty("--bg", palette.bgBase);
  root.style.setProperty("--panel", palette.panel);
  root.style.setProperty("--panel-strong", palette.panelStrong);
  root.style.setProperty("--stroke", palette.stroke);
  root.style.setProperty("--text", palette.text);
  root.style.setProperty("--muted", palette.muted);
  root.style.setProperty("--accent", palette.accent);
  root.style.setProperty("--accent-strong", palette.accentStrong);
  root.style.setProperty("--bg-soft", palette.bgSoft);
  root.style.setProperty("--shadow", palette.shadow);
  root.style.setProperty("--background-dark-start", rgba(palette.accentStrong, 0.18));
  root.style.setProperty("--background-dark-mid", rgba(palette.accent, 0.2));
  root.style.setProperty("--background-dark-deep", palette.bgDeep);
  root.style.setProperty("--lottery-highlight", luminance(hexToRgb(palette.bgBase)) > 0.62 ? "#101010" : "#fff8f0");
  accentColorValue.textContent = hex.toUpperCase();
  if (!selectedDropletId) {
    dropletColorInput.value = palette.accent;
    dropletGlowInput.value = palette.accentStrong;
  }
}

function applyState() {
  body.dataset.theme = state.theme;
  body.dataset.background = state.background;
  body.dataset.font = state.font;
  root.style.setProperty("--font-family", fontStacks[state.font] || fontStacks["ui-sans"]);
  root.style.setProperty("--font-size", `${state.fontSize}px`);
  root.style.setProperty("--shell-scale", `${state.scale / 100}`);
  root.style.setProperty("--shell-width", `${state.width}px`);
  fontSizeValue.textContent = `${state.fontSize}px`;
  scaleValue.textContent = `${state.scale}%`;
  widthValue.textContent = `${state.width}px`;
  syncWindowTransparency();
}

function setBackgroundMode(background) {
  state.background = background;
  backgroundSelect.value = background;
  if (background !== "transparent") {
    previousOpaqueBackground = background;
  }
  applyState();
  syncBackgroundControls();
}

function syncBackgroundControls() {
  solidColorField.hidden = state.background !== "solid";
  imageUploadField.hidden = state.background !== "image";
  videoUploadField.hidden = state.background !== "video";
  if (state.background !== "video") {
    videoLayer.pause();
  }
  if (state.background === "video" && videoLayer.src) {
    videoLayer.play().catch(() => {});
  }
}

function applyDesktopTransparentMode(enabled, { notifyDesktop = true } = {}) {
  body.dataset.desktopTransparent = enabled ? "true" : "false";
  desktopTransparentToggle.checked = enabled;

  syncWindowTransparency({ notifyDesktop });
}

function isWindowTransparent() {
  return root.dataset.windowTransparent === "true";
}

function isControlsOnlyInteractionEnabled() {
  return isWindowTransparent() && controlsOnlyToggle.checked;
}

function roundRect(rect) {
  const left = Math.floor(rect.left);
  const top = Math.floor(rect.top);
  const right = Math.ceil(rect.right);
  const bottom = Math.ceil(rect.bottom);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

function createRegion(left, top, right, bottom) {
  return {
    x: Math.floor(left),
    y: Math.floor(top),
    width: Math.max(0, Math.ceil(right) - Math.floor(left)),
    height: Math.max(0, Math.ceil(bottom) - Math.floor(top)),
  };
}

function parseRadiusValue(value, size) {
  if (!value) {
    return 0;
  }

  const numeric = Number.parseFloat(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }

  return value.includes("%") ? (numeric / 100) * size : numeric;
}

function getElementCornerRadius(element, rect) {
  const style = window.getComputedStyle(element);
  const radii = [
    parseRadiusValue(style.borderTopLeftRadius, Math.min(rect.width, rect.height)),
    parseRadiusValue(style.borderTopRightRadius, Math.min(rect.width, rect.height)),
    parseRadiusValue(style.borderBottomRightRadius, Math.min(rect.width, rect.height)),
    parseRadiusValue(style.borderBottomLeftRadius, Math.min(rect.width, rect.height)),
  ];

  return clamp(Math.max(...radii, 0), 0, Math.min(rect.width, rect.height) / 2);
}

function getShapeStep(rect) {
  const minSide = Math.min(rect.width, rect.height);
  if (minSide <= 28) {
    return 1;
  }
  if (minSide <= 96) {
    return 2;
  }
  if (minSide <= 220) {
    return 3;
  }
  return 4;
}

function buildRectRegions(rect) {
  return [roundRect(rect)];
}

function buildEllipseRegions(rect) {
  const step = getShapeStep(rect);
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const radiusX = rect.width / 2;
  const radiusY = rect.height / 2;
  const regions = [];

  for (let y = rect.top; y < rect.bottom; y += step) {
    const bandTop = y;
    const bandBottom = Math.min(rect.bottom, y + step);
    const bandCenterY = (bandTop + bandBottom) / 2;
    const normalizedY = radiusY === 0 ? 0 : (bandCenterY - centerY) / radiusY;
    const horizontalFactor = Math.sqrt(Math.max(0, 1 - normalizedY * normalizedY));
    const halfWidth = radiusX * horizontalFactor;
    const region = createRegion(centerX - halfWidth, bandTop, centerX + halfWidth, bandBottom);

    if (region.width > 0 && region.height > 0) {
      regions.push(region);
    }
  }

  return regions;
}

function buildRoundedRectRegions(rect, radius) {
  if (radius <= 1) {
    return buildRectRegions(rect);
  }

  const step = getShapeStep(rect);
  const regions = [];

  for (let y = rect.top; y < rect.bottom; y += step) {
    const bandTop = y;
    const bandBottom = Math.min(rect.bottom, y + step);
    const bandCenterY = (bandTop + bandBottom) / 2;
    let inset = 0;

    if (bandCenterY < rect.top + radius) {
      const dy = radius - (bandCenterY - rect.top);
      inset = radius - Math.sqrt(Math.max(0, radius * radius - dy * dy));
    } else if (bandCenterY > rect.bottom - radius) {
      const dy = radius - (rect.bottom - bandCenterY);
      inset = radius - Math.sqrt(Math.max(0, radius * radius - dy * dy));
    }

    const region = createRegion(rect.left + inset, bandTop, rect.right - inset, bandBottom);
    if (region.width > 0 && region.height > 0) {
      regions.push(region);
    }
  }

  return regions;
}

function isEllipseShape(element, rect, radius) {
  if (element.matches(".droplet, .orbit-visual, .orbit-handle, .droplet-spawner, .tool-trigger, .tool-mini-button")) {
    return true;
  }

  return Math.abs(rect.width - rect.height) <= 4 && radius >= Math.min(rect.width, rect.height) * 0.38;
}

function getElementShapeRegions(element) {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return [];
  }

  const radius = getElementCornerRadius(element, rect);
  if (isEllipseShape(element, rect, radius)) {
    return buildEllipseRegions(rect);
  }

  if (radius > 1) {
    return buildRoundedRectRegions(rect, radius);
  }

  return buildRectRegions(rect);
}

function isElementVisibleForShape(element) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  if (element.hidden) {
    return false;
  }

  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") {
    return false;
  }

  if (Number.parseFloat(style.opacity) < 0.05) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function collectInteractiveRegions() {
  const regions = [];
  const seen = new Set();

  interactiveShapeSelectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((element) => {
      if (!isElementVisibleForShape(element)) {
        return;
      }

      getElementShapeRegions(element).forEach((region) => {
        if (region.width === 0 || region.height === 0) {
          return;
        }

        const key = `${region.x}:${region.y}:${region.width}:${region.height}`;
        if (seen.has(key)) {
          return;
        }

        seen.add(key);
        regions.push(region);
      });
    });
  });

  return regions;
}

function syncInteractiveWindowShape() {
  if (!window.desktopWindow?.updateInteractiveRegions) {
    return;
  }

  const regions = collectInteractiveRegions();
  const signature = JSON.stringify(regions);
  if (signature === lastInteractiveShapeSignature) {
    return;
  }

  lastInteractiveShapeSignature = signature;
  window.desktopWindow.updateInteractiveRegions(regions);
}

function stopInteractiveShapeSync() {
  if (interactiveShapeFrameId) {
    window.cancelAnimationFrame(interactiveShapeFrameId);
    interactiveShapeFrameId = null;
  }
}

function startInteractiveShapeSync() {
  if (interactiveShapeFrameId) {
    return;
  }

  const tick = () => {
    interactiveShapeFrameId = null;
    if (!isControlsOnlyInteractionEnabled()) {
      return;
    }

    syncInteractiveWindowShape();
    interactiveShapeFrameId = window.requestAnimationFrame(tick);
  };

  interactiveShapeFrameId = window.requestAnimationFrame(tick);
}

function syncInteractionModeControls() {
  controlsOnlyToggle.checked = false;
  controlsOnlyToggle.disabled = true;
  controlsOnlyField.hidden = true;
}

function syncInteractiveMode() {
  root.dataset.controlsOnly = "false";
  body.dataset.controlsOnly = "false";
  stopInteractiveShapeSync();
  lastInteractiveShapeSignature = "";
  window.desktopWindow?.setControlsOnlyMode?.(false);
  window.desktopWindow?.updateInteractiveRegions?.([]);
}

function syncWindowTransparency({ notifyDesktop = true } = {}) {
  const enabled = state.background === "transparent" || body.dataset.desktopTransparent === "true";
  root.dataset.windowTransparent = enabled ? "true" : "false";

  if (notifyDesktop && window.desktopWindow?.setTransparentMode) {
    window.desktopWindow.setTransparentMode(enabled);
  }

  syncInteractionModeControls();
  syncInteractiveMode();
}

function setPanelOrigin() {
  const triggerRect = settingsTrigger.getBoundingClientRect();
  const panelRect = settingsPanel.getBoundingClientRect();
  const originX = triggerRect.left + triggerRect.width / 2 - panelRect.left;
  const originY = triggerRect.top + triggerRect.height / 2 - panelRect.top;
  document.documentElement.style.setProperty("--panel-origin-x", `${originX}px`);
  document.documentElement.style.setProperty("--panel-origin-y", `${originY}px`);
}

function openSettings() {
  setPanelOrigin();
  panelBackdrop.hidden = false;
  requestAnimationFrame(() => panelBackdrop.classList.add("visible"));
  body.classList.add("panel-open");
  settingsPanel.classList.add("open");
  settingsTrigger.classList.add("is-open");
  settingsTrigger.setAttribute("aria-expanded", "true");
}

function closeSettingsPanel() {
  settingsPanel.classList.remove("open");
  settingsTrigger.classList.remove("is-open");
  settingsTrigger.setAttribute("aria-expanded", "false");
  panelBackdrop.classList.remove("visible");
  body.classList.remove("panel-open");
  window.setTimeout(() => {
    if (!settingsPanel.classList.contains("open")) {
      panelBackdrop.hidden = true;
    }
  }, 260);
}

function closeDropletEditorPanel() {
  if (selectedDropletId && droplets.has(selectedDropletId)) {
    droplets.get(selectedDropletId).element.classList.remove("is-selected");
  }
  selectedDropletId = null;
  dropletEditor.hidden = true;
}

function syncSelectedClasses() {
  droplets.forEach((droplet) => {
    const isHighlighted = selectedDropletIds.has(droplet.id);
    droplet.shell.classList.toggle("is-multi-selected", isHighlighted);
    droplet.shell.classList.toggle("is-selected-shell", selectedDropletId === droplet.id);
  });
}

function clearSelection() {
  selectedDropletIds.clear();
  closeDropletEditorPanel();
  syncSelectedClasses();
}

function selectDroplets(ids, { openEditor = false } = {}) {
  selectedDropletIds.clear();
  ids.forEach((id) => selectedDropletIds.add(id));

  if (openEditor && ids.length === 1) {
    openDropletEditor(ids[0]);
    return;
  }

  closeDropletEditorPanel();
  syncSelectedClasses();
}

function hideContextMenu() {
  contextMenu.hidden = true;
}

function showContextMenu(x, y) {
  if (selectedDropletIds.size === 0) {
    return;
  }

  contextMenu.hidden = false;
  contextMenu.style.left = `${Math.min(x, window.innerWidth - 140)}px`;
  contextMenu.style.top = `${Math.min(y, window.innerHeight - 64)}px`;
}

function deleteSelectedDroplets() {
  deleteDroplets(Array.from(selectedDropletIds));
  hideContextMenu();
  clearSelection();
}

function deleteDroplets(ids) {
  let shouldExplode = false;
  ids.forEach((id) => {
    const droplet = droplets.get(id);
    if (!droplet) {
      return;
    }
    if (bombDropletId === id) {
      shouldExplode = true;
      bombDropletId = null;
      bombTrigger.classList.remove("is-armed");
    }
    detachDropletFromOrbit(id);
    if (droplet.type === "roulette") {
      droplet.orbitMembers.slice().forEach((memberId) => detachDropletFromOrbit(memberId));
    }
    droplet.shell.remove();
    droplets.delete(id);
  });

  if (shouldExplode) {
    triggerBombEffect();
  }
}

function startMarqueeSelection(event) {
  marqueeState = {
    startX: event.clientX,
    startY: event.clientY,
  };
  selectionBox.hidden = false;
  selectionBox.style.left = `${event.clientX}px`;
  selectionBox.style.top = `${event.clientY}px`;
  selectionBox.style.width = "0px";
  selectionBox.style.height = "0px";
}

function updateMarqueeSelection(event) {
  if (!marqueeState) {
    return;
  }

  const left = Math.min(marqueeState.startX, event.clientX);
  const top = Math.min(marqueeState.startY, event.clientY);
  const width = Math.abs(event.clientX - marqueeState.startX);
  const height = Math.abs(event.clientY - marqueeState.startY);

  selectionBox.style.left = `${left}px`;
  selectionBox.style.top = `${top}px`;
  selectionBox.style.width = `${width}px`;
  selectionBox.style.height = `${height}px`;

  selectedDropletIds.clear();
  droplets.forEach((droplet) => {
    const rect = droplet.shell.getBoundingClientRect();
    const intersect =
      rect.left < left + width &&
      rect.right > left &&
      rect.top < top + height &&
      rect.bottom > top;

    if (intersect) {
      selectedDropletIds.add(droplet.id);
    }
  });

  closeDropletEditorPanel();
  syncSelectedClasses();
}

function stopMarqueeSelection() {
  marqueeState = null;
  selectionBox.hidden = true;
}

function removeAttractionHighlights() {
  droplets.forEach((droplet) => {
    droplet.shell.classList.remove("attracting");
    droplet.shell.classList.remove("attracting-to-podium");
    droplet.shell.classList.remove("is-podium-target");
  });
}

function getDropletCenter(droplet) {
  return {
    x: droplet.x + droplet.size / 2,
    y: droplet.y + droplet.size / 2,
  };
}

function resizeDropletKeepingCenter(droplet, nextSize) {
  const center = getDropletCenter(droplet);
  droplet.size = nextSize;
  droplet.x = clamp(center.x - nextSize / 2, 12, window.innerWidth - nextSize - 12);
  droplet.y = clamp(center.y - nextSize / 2, 12, window.innerHeight - nextSize - 12);
  droplet.shell.style.width = `${nextSize}px`;
  droplet.shell.style.height = `${nextSize}px`;
  droplet.shell.style.left = `${droplet.x}px`;
  droplet.shell.style.top = `${droplet.y}px`;
}

function renderPodiumAbsorbedMembers(host) {
  if (!host?.podiumAbsorbedContainer) {
    return;
  }

  host.podiumAbsorbedContainer.replaceChildren();

  host.absorbedMembers.slice(0, 9).forEach((member) => {
    const dot = document.createElement("span");
    dot.className = "podium-absorbed-dot";
    dot.style.setProperty("--podium-dot-color", member.color);
    dot.style.setProperty("--podium-dot-glow", member.glow);
    dot.title = member.name;
    host.podiumAbsorbedContainer.appendChild(dot);
  });
}

function detachDropletFromOrbit(dropletId) {
  const droplet = droplets.get(dropletId);
  if (!droplet || !droplet.hostId) {
    return;
  }

  const host = droplets.get(droplet.hostId);
  if (host) {
    host.orbitMembers = host.orbitMembers.filter((memberId) => memberId !== dropletId);
    host.orbitVelocity = Math.max(host.orbitVelocity || 0, 0.9);
  }

  droplet.hostId = null;
  droplet.orbitAngle = 0;
  droplet.shell.classList.remove("in-orbit");
}

function attachDropletsToRoulette(hostId, dropletIds) {
  const host = droplets.get(hostId);
  if (!host || host.type !== "roulette") {
    return;
  }

  dropletIds.forEach((dropletId) => {
    if (dropletId === hostId) {
      return;
    }

    const droplet = droplets.get(dropletId);
    if (!droplet || droplet.type === "roulette") {
      return;
    }

    detachDropletFromOrbit(dropletId);
    droplet.hostId = hostId;
    droplet.orbitAngle = 0;
    droplet.shell.classList.add("in-orbit");
    if (!host.orbitMembers.includes(dropletId)) {
      host.orbitMembers.push(dropletId);
    }
  });

  host.orbitVelocity = Math.max(host.orbitVelocity || 0, 1.4);
  host.orbitPhase = host.orbitPhase || 0;
}

function findNearbyRouletteHost(draggedIds) {
  const draggedSet = new Set(draggedIds);
  let match = null;

  droplets.forEach((candidate) => {
    if (candidate.type !== "roulette" || draggedSet.has(candidate.id)) {
      return;
    }

    const hostCenter = getDropletCenter(candidate);
    const threshold = candidate.size * 0.85 + 90;
    const isMatch = draggedIds.some((id) => {
      const droplet = droplets.get(id);
      if (!droplet || droplet.type === "roulette") {
        return false;
      }
      const center = getDropletCenter(droplet);
      const distance = Math.hypot(center.x - hostCenter.x, center.y - hostCenter.y);
      return distance < threshold;
    });

    if (isMatch) {
      match = candidate.id;
      candidate.shell.classList.add("attracting");
    }
  });

  return match;
}

function findNearbyPodiumHost(draggedIds) {
  const draggedSet = new Set(draggedIds);
  let match = null;

  droplets.forEach((candidate) => {
    if (candidate.type !== "podium" || draggedSet.has(candidate.id)) {
      return;
    }

    const hostCenter = getDropletCenter(candidate);
    const threshold = candidate.size * 0.7 + 96;
    const absorbRadius = candidate.size * 0.52 + 44;
    const isMatch = draggedIds.some((id) => {
      const droplet = droplets.get(id);
      if (!droplet || droplet.type === "podium") {
        return false;
      }
      const center = getDropletCenter(droplet);
      const distance = Math.hypot(center.x - hostCenter.x, center.y - hostCenter.y);
      return distance < threshold;
    });

    if (isMatch) {
      match = {
        id: candidate.id,
        type: "podium",
        absorbRadius,
      };
      candidate.shell.classList.add("attracting");
    }
  });

  return match;
}

function updatePodiumDragMagnetism(target, draggedIds) {
  if (!target || target.type !== "podium") {
    return;
  }

  const host = droplets.get(target.id);
  if (!host) {
    return;
  }

  const hostCenter = getDropletCenter(host);
  draggedIds.forEach((draggedId) => {
    const droplet = droplets.get(draggedId);
    if (!droplet || droplet.type === "podium") {
      return;
    }

    const center = getDropletCenter(droplet);
    const dx = hostCenter.x - center.x;
    const dy = hostCenter.y - center.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > target.absorbRadius * 1.65) {
      return;
    }

    const pullStrength = clamp((target.absorbRadius * 1.65 - distance) / (target.absorbRadius * 1.65), 0, 1) * 0.32;
    droplet.x = clamp(droplet.x + dx * pullStrength, 12, window.innerWidth - droplet.size - 12);
    droplet.y = clamp(droplet.y + dy * pullStrength, 12, window.innerHeight - droplet.size - 12);
    droplet.shell.style.left = `${droplet.x}px`;
    droplet.shell.style.top = `${droplet.y}px`;
    droplet.shell.classList.add("attracting-to-podium");
  });
}

function absorbDropletsIntoPodium(hostId, dropletIds) {
  const host = droplets.get(hostId);
  if (!host || host.type !== "podium") {
    return;
  }

  const members = dropletIds
    .map((id) => droplets.get(id))
    .filter((droplet) => droplet && droplet.id !== hostId && droplet.type !== "podium");

  if (members.length === 0) {
    return;
  }

  const hostCenter = getDropletCenter(host);
  members.forEach((member) => {
    detachDropletFromOrbit(member.id);
    member.shell.classList.remove("attracting-to-podium");
    host.absorbedMembers.push({
      name: member.name,
      color: member.color,
      glow: member.glow,
    });
    member.shell.style.transition = "left 220ms ease, top 220ms ease, transform 220ms ease, opacity 220ms ease";
    member.shell.style.left = `${hostCenter.x - member.size / 2}px`;
    member.shell.style.top = `${hostCenter.y - member.size / 2}px`;
    member.shell.style.transform = "scale(0.14)";
    member.shell.style.opacity = "0";
    window.setTimeout(() => {
      member.shell.remove();
      droplets.delete(member.id);
    }, 240);
  });

  host.absorbedCount += members.length;
  const nextSize = clamp(Math.round(host.baseSize + Math.sqrt(host.absorbedCount) * 18), host.baseSize, 236);
  resizeDropletKeepingCenter(host, nextSize);
  renderPodiumAbsorbedMembers(host);
  host.shell.classList.add("is-podium-target");
  window.setTimeout(() => {
    host.shell.classList.remove("is-podium-target");
  }, 360);

  if (selectedDropletId === hostId) {
    positionDropletEditor(host.element);
    dropletSizeInput.value = String(host.size);
  }

  members.forEach((member) => {
    selectedDropletIds.delete(member.id);
    if (selectedDropletId === member.id) {
      closeDropletEditorPanel();
    }
  });
}

function isOverTrash(draggedIds) {
  const rect = trashTrigger.getBoundingClientRect();
  return draggedIds.some((id) => {
    const droplet = droplets.get(id);
    if (!droplet) {
      return false;
    }
    const center = getDropletCenter(droplet);
    return center.x >= rect.left && center.x <= rect.right && center.y >= rect.top && center.y <= rect.bottom;
  });
}

function triggerBombEffect() {
  bombOverlay.hidden = false;
  bombOverlay.classList.add("active");
  bombMessage.classList.add("show");
  window.setTimeout(() => {
    bombOverlay.classList.remove("active");
    bombMessage.classList.remove("show");
    bombOverlay.hidden = true;
  }, 1000);
}

function getRingCounts(total) {
  if (total <= 0) {
    return [];
  }

  const capacities = [8, 12, 20];
  const counts = [];
  let remaining = total;
  let ringIndex = 0;

  while (remaining > 0) {
    const capacity = capacities[ringIndex] || capacities[capacities.length - 1];
    const count = Math.min(capacity, remaining);
    counts.push(count);
    remaining -= count;
    ringIndex += 1;
  }

  return counts;
}

function syncOrbitRings(host, radii) {
  if (!host.orbitVisual || !host.orbitRingsContainer) {
    return;
  }

  while (host.orbitRings.length < radii.length) {
    const ring = document.createElement("div");
    ring.className = "orbit-ring";
    host.orbitRingsContainer.appendChild(ring);
    host.orbitRings.push(ring);
  }

  while (host.orbitRings.length > radii.length) {
    const ring = host.orbitRings.pop();
    ring.remove();
  }

  host.orbitRings.forEach((ring, index) => {
    const radius = radii[index];
    ring.style.width = `${radius * 2}px`;
    ring.style.height = `${radius * 2}px`;
    ring.style.left = "50%";
    ring.style.top = "50%";
    ring.style.transform = "translate(-50%, -50%)";
  });
}

function clearRouletteHighlights(hostId = null) {
  droplets.forEach((droplet) => {
    if (!hostId || droplet.hostId === hostId || droplet.id === hostId) {
      droplet.shell.classList.remove("is-lottery-target");
    }
  });
}

function runRouletteSelection(hostId) {
  const host = droplets.get(hostId);
  if (!host || host.type !== "roulette" || host.orbitMembers.length === 0 || host.isRunningLottery) {
    return;
  }

  rouletteSequenceTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  rouletteSequenceTimeouts = [];
  host.isRunningLottery = true;
  host.isChoosing = true;
  host.orbitVelocity = Math.max(host.orbitVelocity || 0, 1.8);
  host.startButton?.classList.add("is-running");
  clearRouletteHighlights(hostId);

  const members = host.orbitMembers.map((id) => droplets.get(id)).filter(Boolean);
  let currentId = null;
  let elapsed = 0;
  const steps = 14 + Math.floor(Math.random() * 8);

  for (let index = 0; index < steps; index += 1) {
    elapsed += 90 + index * 28;
    const timeoutId = window.setTimeout(() => {
      clearRouletteHighlights(hostId);
      const candidate = members[Math.floor(Math.random() * members.length)];
      if (!candidate) {
        return;
      }
      currentId = candidate.id;
      candidate.shell.classList.add("is-lottery-target");
    }, elapsed);
    rouletteSequenceTimeouts.push(timeoutId);
  }

  const finalTimeout = window.setTimeout(() => {
    clearRouletteHighlights(hostId);
    const finalCandidate = droplets.get(currentId) || members[Math.floor(Math.random() * members.length)];
    if (!finalCandidate) {
      host.isRunningLottery = false;
      host.isChoosing = false;
      host.startButton?.classList.remove("is-running");
      return;
    }

    finalCandidate.shell.classList.add("is-lottery-target");
    detachDropletFromOrbit(finalCandidate.id);
    const hostCenter = getDropletCenter(host);
    const finalCenter = getDropletCenter(finalCandidate);
    const dx = finalCenter.x - hostCenter.x;
    const dy = finalCenter.y - hostCenter.y;
    const length = Math.hypot(dx, dy) || 1;
    const push = Math.max(32, (host.orbitRadius || host.size * 1.7) * 0.22);
    finalCandidate.x = clamp(finalCandidate.x + (dx / length) * push, 12, window.innerWidth - finalCandidate.size - 12);
    finalCandidate.y = clamp(finalCandidate.y + (dy / length) * push, 12, window.innerHeight - finalCandidate.size - 12);
    finalCandidate.shell.style.transition = "left 260ms ease, top 260ms ease";
    finalCandidate.shell.style.left = `${finalCandidate.x}px`;
    finalCandidate.shell.style.top = `${finalCandidate.y}px`;
    window.setTimeout(() => {
      finalCandidate.shell.style.transition = "";
      finalCandidate.shell.classList.remove("is-lottery-target");
    }, 520);
    host.isRunningLottery = false;
    host.isChoosing = false;
    host.startButton?.classList.remove("is-running");
  }, elapsed + 520);

  rouletteSequenceTimeouts.push(finalTimeout);
}

function updateWanderAndCollisions(delta) {
  const active = Array.from(droplets.values()).filter((droplet) =>
    droplet.wanderEnabled &&
    !droplet.hostId &&
    (!dragState || !dragState.draggedIds.includes(droplet.id))
  );

  active.forEach((droplet) => {
    const drift = 112 * delta;
    droplet.vx += (Math.random() - 0.5) * drift;
    droplet.vy += (Math.random() - 0.5) * drift;

    const speed = Math.hypot(droplet.vx, droplet.vy);
    const minSpeed = 92;
    const maxSpeed = 280;
    if (speed < minSpeed) {
      const angle = Math.random() * Math.PI * 2;
      droplet.vx += Math.cos(angle) * 56 * delta;
      droplet.vy += Math.sin(angle) * 56 * delta;
    } else if (speed > maxSpeed) {
      const ratio = maxSpeed / speed;
      droplet.vx *= ratio;
      droplet.vy *= ratio;
    }

    droplet.vx *= 0.998;
    droplet.vy *= 0.998;
    droplet.x += droplet.vx * delta;
    droplet.y += droplet.vy * delta;

    const minX = 12;
    const maxX = window.innerWidth - droplet.size - 12;
    const minY = 72;
    const maxY = window.innerHeight - droplet.size - 12;

    if (droplet.x <= minX || droplet.x >= maxX) {
      droplet.x = clamp(droplet.x, minX, maxX);
      droplet.vx *= -1;
    }

    if (droplet.y <= minY || droplet.y >= maxY) {
      droplet.y = clamp(droplet.y, minY, maxY);
      droplet.vy *= -1;
    }
  });

  for (let index = 0; index < active.length; index += 1) {
    for (let otherIndex = index + 1; otherIndex < active.length; otherIndex += 1) {
      const a = active[index];
      const b = active[otherIndex];
      const centerA = getDropletCenter(a);
      const centerB = getDropletCenter(b);
      const dx = centerB.x - centerA.x;
      const dy = centerB.y - centerA.y;
      const distance = Math.hypot(dx, dy) || 0.001;
      const minDistance = (a.size + b.size) * 0.48;

      if (distance >= minDistance) {
        continue;
      }

      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = (minDistance - distance) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const relativeVelocity = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relativeVelocity > 0) {
        continue;
      }

      const impulse = -relativeVelocity * 0.92;
      a.vx += impulse * nx;
      a.vy += impulse * ny;
      b.vx -= impulse * nx;
      b.vy -= impulse * ny;
    }
  }

  active.forEach((droplet) => {
    droplet.shell.style.left = `${droplet.x}px`;
    droplet.shell.style.top = `${droplet.y}px`;
  });
}

function updateOrbitPositions(now) {
  const delta = lastAnimationTime ? (now - lastAnimationTime) / 1000 : 0.016;
  lastAnimationTime = now;

  updateWanderAndCollisions(delta);

  droplets.forEach((host) => {
    if (host.type !== "roulette") {
      return;
    }

    const memberIds = host.orbitMembers.filter((memberId) => {
      const member = droplets.get(memberId);
      return member && member.hostId === host.id;
    });
    host.orbitMembers = memberIds;

    const activeCount = memberIds.length;
    const hostCenter = getDropletCenter(host);
    const maxMemberSize = memberIds.reduce((max, memberId) => {
      const member = droplets.get(memberId);
      return Math.max(max, member?.size || 0);
    }, 0);
    const ringGap = Math.max(48, maxMemberSize * 0.9);
    const baseRadius = host.orbitRadius || host.size * 1.55;
    const ringCounts = getRingCounts(activeCount);
    const ringRadii = ringCounts.length === 0
      ? [baseRadius]
      : ringCounts.map((_, index) => baseRadius + index * ringGap);
    const outermostRadius = ringRadii[ringRadii.length - 1];
    const memberAngles = [];

    if (activeCount === 0) {
      host.orbitVelocity = 0;
    } else {
      const resistance = 0.987 - Math.min(activeCount, 10) * 0.0015;
      const targetVelocity = host.orbitVelocity > 0.02 ? host.orbitVelocity : 0;
      host.orbitVelocity = targetVelocity * resistance;
      const spin = host.orbitVelocity / Math.max(1, activeCount * 0.7);
      host.orbitPhase = (host.orbitPhase || 0) + spin * delta;
      host.shell.style.setProperty("--roulette-rotation", `${((host.orbitPhase || 0) * 180) / Math.PI}deg`);

      let offset = 0;
      ringCounts.forEach((count, ringIndex) => {
        const radius = ringRadii[ringIndex];
        const ringStep = (Math.PI * 2) / count;

        for (let localIndex = 0; localIndex < count; localIndex += 1) {
          const memberId = memberIds[offset + localIndex];
          const member = droplets.get(memberId);
          if (!member) {
            continue;
          }
          const angle = (host.orbitPhase || 0) + localIndex * ringStep + ringIndex * 0.24;
          memberAngles.push(angle);
          member.x = hostCenter.x + Math.cos(angle) * radius - member.size / 2;
          member.y = hostCenter.y + Math.sin(angle) * radius - member.size / 2;
          member.shell.style.left = `${member.x}px`;
          member.shell.style.top = `${member.y}px`;
          member.shell.style.transform = "none";
        }

        offset += count;
      });
    }

    if (host.orbitVisual) {
      syncOrbitRings(host, ringRadii);

      if (!host.isDraggingHandle && !host.isChoosing) {
        const normalized = memberAngles
          .map((angle) => {
            const value = angle % (Math.PI * 2);
            return value < 0 ? value + Math.PI * 2 : value;
          })
          .sort((a, b) => a - b);

        const currentAngle = ((host.orbitHandleAngle || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const nearestDistance = normalized.length === 0
          ? Math.PI
          : Math.min(
              ...normalized.map((angle) => Math.abs(Math.atan2(Math.sin(angle - currentAngle), Math.cos(angle - currentAngle)))),
            );

        if (normalized.length === 0) {
          host.orbitHandleAngle = 0;
        } else if (nearestDistance > 0.46) {
          host.orbitHandleAngle = currentAngle;
        } else {
          let nearestSafeAngle = currentAngle;
          let nearestSafeDistance = Number.POSITIVE_INFINITY;

          for (let index = 0; index < normalized.length; index += 1) {
            const current = normalized[index];
            const next = index === normalized.length - 1 ? normalized[0] + Math.PI * 2 : normalized[index + 1];
            const gap = next - current;
            if (gap <= 0.92) {
              continue;
            }

            const candidate = current + gap / 2;
            const angularDistance = Math.abs(Math.atan2(Math.sin(candidate - currentAngle), Math.cos(candidate - currentAngle)));
            if (angularDistance < nearestSafeDistance) {
              nearestSafeDistance = angularDistance;
              nearestSafeAngle = candidate;
            }
          }

          if (nearestSafeDistance < Number.POSITIVE_INFINITY) {
            host.orbitHandleAngle = nearestSafeAngle;
          }
        }
      }

      host.orbitVisual.style.setProperty("--orbit-radius", `${outermostRadius}px`);
      host.orbitVisual.style.setProperty("--orbit-handle-angle", `${((host.orbitHandleAngle || 0) * 180) / Math.PI}deg`);
      if (host.orbitHandle) {
        host.orbitHandle.style.transform = `translate(${Math.cos(host.orbitHandleAngle || 0) * outermostRadius}px, ${Math.sin(host.orbitHandleAngle || 0) * outermostRadius}px)`;
      }
      if (host.startButton) {
        const buttonAngle = Math.PI / 4;
        const buttonRadius = outermostRadius + 34;
        host.startButton.style.transform = `translate(${Math.cos(buttonAngle) * buttonRadius}px, ${Math.sin(buttonAngle) * buttonRadius}px)`;
      }
    }
  });

  if (selectedDropletId && droplets.has(selectedDropletId) && !dropletEditor.hidden) {
    positionDropletEditor(droplets.get(selectedDropletId).element);
  }

  animationFrameId = window.requestAnimationFrame(updateOrbitPositions);
}

function createDroplet({
  size,
  x,
  y,
  name,
  color,
  glow,
  type = "default",
  launchFrom = null,
}) {
  const id = `droplet-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const shell = document.createElement("div");
  const droplet = document.createElement("button");
  const dropletLabel = document.createElement("span");
  const dropletNameFloat = document.createElement("span");
  const orbitVisual = type === "roulette" ? document.createElement("div") : null;
  const orbitRingsContainer = type === "roulette" ? document.createElement("div") : null;
  const orbitRing = type === "roulette" ? document.createElement("div") : null;
  const orbitRadiusLine = type === "roulette" ? document.createElement("div") : null;
  const orbitHandle = type === "roulette" ? document.createElement("button") : null;
  const startButton = type === "roulette" ? document.createElement("button") : null;
  const podiumVisual = type === "podium" ? document.createElement("div") : null;
  const podiumAbsorbedContainer = type === "podium" ? document.createElement("div") : null;

  shell.className = `droplet-shell${type === "number" ? " number-droplet" : ""}${type === "roulette" ? " roulette-droplet" : ""}${type === "podium" ? " podium-droplet" : ""}`;
  shell.style.width = `${size}px`;
  shell.style.height = `${size}px`;
  shell.style.left = `${x}px`;
  shell.style.top = `${y}px`;
  shell.style.setProperty("--float-duration", `${(5.6 + Math.random() * 3.2).toFixed(2)}s`);
  shell.style.setProperty("--float-delay", `${(-Math.random() * 4).toFixed(2)}s`);
  droplet.type = "button";
  droplet.className = "droplet";
  droplet.dataset.id = id;
  droplet.style.setProperty("--droplet-color", color);
  droplet.style.setProperty("--droplet-glow", glow);
  dropletLabel.className = "droplet-label";
  dropletLabel.textContent = name;
  dropletNameFloat.className = "droplet-name-float";
  dropletNameFloat.textContent = name;

  if (type === "roulette") {
    orbitVisual.className = "orbit-visual";
    orbitRingsContainer.className = "orbit-rings-container";
    orbitRing.className = "orbit-ring";
    orbitRadiusLine.className = "orbit-radius-line";
    orbitHandle.className = "orbit-handle";
    orbitHandle.type = "button";
    orbitHandle.setAttribute("aria-label", "调整轨道半径");
    startButton.className = "orbit-start-button";
    startButton.type = "button";
    startButton.textContent = "开始";
    orbitRingsContainer.appendChild(orbitRing);
    orbitVisual.appendChild(orbitRingsContainer);
    orbitVisual.appendChild(orbitRadiusLine);
    orbitVisual.appendChild(orbitHandle);
    orbitVisual.appendChild(startButton);
    shell.appendChild(orbitVisual);
  }

  if (type === "podium") {
    podiumVisual.className = "podium-visual";
    podiumAbsorbedContainer.className = "podium-absorbed";
    ["a", "b", "c"].forEach((suffix) => {
      const ring = document.createElement("span");
      ring.className = `podium-ring podium-ring-${suffix}`;
      podiumVisual.appendChild(ring);
    });
    shell.appendChild(podiumVisual);
    shell.appendChild(podiumAbsorbedContainer);
  }

  droplet.addEventListener("click", (event) => {
    if (dragState?.id === id && dragState.moved) {
      return;
    }
    event.stopPropagation();
  });

  shell.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    if (event.target.closest(".orbit-handle") || event.target.closest(".orbit-start-button")) {
      return;
    }

    event.stopPropagation();
    hideContextMenu();
    const hostForSpin = droplets.get(id)?.type === "roulette"
      ? droplets.get(id)
      : droplets.get(droplets.get(id)?.hostId);
    if (hostForSpin) {
      hostForSpin.orbitVelocity = Math.max(hostForSpin.orbitVelocity || 0, 1.1);
    }
    if (!selectedDropletIds.has(id)) {
      selectedDropletIds.clear();
      selectedDropletIds.add(id);
    }
    syncSelectedClasses();
    shell.setPointerCapture(event.pointerId);
    const draggedIds = selectedDropletIds.has(id) ? Array.from(selectedDropletIds) : [id];
    draggedIds.forEach((draggedId) => detachDropletFromOrbit(draggedId));
    dragState = {
      id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origins: draggedIds.map((dropletId) => {
        const target = droplets.get(dropletId);
        return {
          id: dropletId,
          left: Number.parseFloat(target.shell.style.left),
          top: Number.parseFloat(target.shell.style.top),
          size: target.size,
        };
      }),
      draggedIds,
      targetHost: null,
      moved: false,
    };
  });

  shell.addEventListener("pointermove", (event) => {
    if (!dragState || dragState.id !== id || dragState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;

    if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
      dragState.moved = true;
    }

    dragState.origins.forEach((origin) => {
      const target = droplets.get(origin.id);
      if (!target) {
        return;
      }
      const nextLeft = clamp(origin.left + deltaX, 12, window.innerWidth - origin.size - 12);
      const nextTop = clamp(origin.top + deltaY, 12, window.innerHeight - origin.size - 12);
      target.shell.style.left = `${nextLeft}px`;
      target.shell.style.top = `${nextTop}px`;
      target.x = nextLeft;
      target.y = nextTop;
    });

    removeAttractionHighlights();
    const podiumTarget = findNearbyPodiumHost(dragState.draggedIds);
    const rouletteTargetId = podiumTarget ? null : findNearbyRouletteHost(dragState.draggedIds);
    dragState.targetHost = podiumTarget || (rouletteTargetId ? { id: rouletteTargetId, type: "roulette" } : null);
    updatePodiumDragMagnetism(dragState.targetHost, dragState.draggedIds);
    trashTrigger.classList.toggle("is-active", isOverTrash(dragState.draggedIds));

    if (selectedDropletId === id) {
      positionDropletEditor(droplet);
    }
  });

  shell.addEventListener("pointerup", (event) => {
    if (!dragState || dragState.id !== id || dragState.pointerId !== event.pointerId) {
      return;
    }

    const wasMoved = dragState.moved;
    shell.releasePointerCapture(event.pointerId);
    dragState.origins.forEach((origin) => {
      const target = droplets.get(origin.id);
      if (!target) {
        return;
      }
      target.x = Number.parseFloat(target.shell.style.left);
      target.y = Number.parseFloat(target.shell.style.top);
    });

    if (dragState.targetHost?.type === "roulette") {
      attachDropletsToRoulette(
        dragState.targetHost.id,
        dragState.draggedIds.filter((draggedId) => droplets.get(draggedId)?.type !== "roulette"),
      );
    }

    if (dragState.targetHost?.type === "podium") {
      absorbDropletsIntoPodium(
        dragState.targetHost.id,
        dragState.draggedIds.filter((draggedId) => droplets.get(draggedId)?.type !== "podium"),
      );
    }
    if (isOverTrash(dragState.draggedIds)) {
      deleteDroplets(dragState.draggedIds);
      clearSelection();
      trashTrigger.classList.remove("is-active");
      removeAttractionHighlights();
      window.setTimeout(() => {
        dragState = null;
      }, 0);
      return;
    }
    removeAttractionHighlights();
    trashTrigger.classList.remove("is-active");

    if (!wasMoved) {
      const current = droplets.get(id);
      const now = performance.now();
      const isDoubleTap =
        current &&
        lastTapInfo &&
        lastTapInfo.id === id &&
        now - lastTapInfo.time < 320;

      if (isDoubleTap) {
        lastTapInfo = null;
        deleteDroplets([id]);
        clearSelection();
        return;
      }

      lastTapInfo = { id, time: now };
      selectDroplets([id], { openEditor: true });
    }

    window.setTimeout(() => {
      dragState = null;
    }, 0);
  });

  shell.addEventListener("pointercancel", (event) => {
    if (!dragState || dragState.id !== id || dragState.pointerId !== event.pointerId) {
      return;
    }

    shell.releasePointerCapture(event.pointerId);
    removeAttractionHighlights();
    trashTrigger.classList.remove("is-active");
    dragState = null;
  });

  shell.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedDropletIds.has(id)) {
      selectDroplets([id], { openEditor: false });
    } else {
      syncSelectedClasses();
    }
    showContextMenu(event.clientX, event.clientY);
  });

  droplet.appendChild(dropletLabel);
  shell.appendChild(dropletNameFloat);
  shell.appendChild(droplet);
  dropletLayer.appendChild(shell);

  if (orbitHandle) {
    orbitHandle.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      orbitHandle.setPointerCapture(event.pointerId);
      orbitHandle.classList.add("is-dragging");
      const state = droplets.get(id);
      if (state) {
        state.isDraggingHandle = true;
      }
      orbitHandleDrag = {
        id,
        pointerId: event.pointerId,
      };
    });

    orbitHandle.addEventListener("pointermove", (event) => {
      if (!orbitHandleDrag || orbitHandleDrag.id !== id || orbitHandleDrag.pointerId !== event.pointerId) {
        return;
      }
      const state = droplets.get(id);
      if (!state) {
        return;
      }
      const center = getDropletCenter(state);
      const dx = event.clientX - center.x;
      const dy = event.clientY - center.y;
      state.orbitRadius = clamp(Math.hypot(dx, dy), 70, 260);
      state.orbitHandleAngle = Math.atan2(dy, dx);
      state.orbitVelocity = Math.max(state.orbitVelocity || 0, 0.8);
      orbitVisual.style.setProperty("--orbit-radius", `${state.orbitRadius}px`);
      orbitVisual.style.setProperty("--orbit-handle-angle", `${(state.orbitHandleAngle * 180) / Math.PI}deg`);
      orbitHandle.style.transform = `translate(${Math.cos(state.orbitHandleAngle) * state.orbitRadius}px, ${Math.sin(state.orbitHandleAngle) * state.orbitRadius}px)`;
    });

    const stopHandleDrag = (event) => {
      if (!orbitHandleDrag || orbitHandleDrag.id !== id || orbitHandleDrag.pointerId !== event.pointerId) {
        return;
      }
      orbitHandle.releasePointerCapture(event.pointerId);
      orbitHandle.classList.remove("is-dragging");
      const state = droplets.get(id);
      if (state) {
        state.isDraggingHandle = false;
      }
      orbitHandleDrag = null;
    };

    orbitHandle.addEventListener("pointerup", stopHandleDrag);
    orbitHandle.addEventListener("pointercancel", stopHandleDrag);
  }

  if (startButton) {
    startButton.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
    });
    startButton.addEventListener("click", (event) => {
      event.stopPropagation();
      runRouletteSelection(id);
    });
  }

  const dropletState = {
    id,
    shell,
    element: droplet,
    label: dropletLabel,
    floatLabel: dropletNameFloat,
    name,
    color,
    glow,
    size,
    x,
    y,
    type,
    hostId: null,
    orbitMembers: [],
    orbitVelocity: 0,
    orbitAngle: 0,
    orbitPhase: 0,
    orbitHandleAngle: 0,
    orbitRadius: type === "roulette" ? size * 1.7 : 0,
    isDraggingHandle: false,
    orbitVisual,
    orbitRingsContainer,
    orbitRings: orbitRing ? [orbitRing] : [],
    orbitHandle,
    startButton,
    podiumVisual,
    podiumAbsorbedContainer,
    baseSize: size,
    absorbedCount: 0,
    absorbedMembers: [],
    isRunningLottery: false,
    isChoosing: false,
    wanderEnabled: false,
    vx: 0,
    vy: 0,
  };

  droplets.set(id, dropletState);

  if (type === "podium") {
    renderPodiumAbsorbedMembers(dropletState);
  }

  if (type === "roulette" && orbitVisual && orbitHandle) {
    orbitVisual.style.setProperty("--orbit-radius", `${dropletState.orbitRadius}px`);
    orbitVisual.style.setProperty("--orbit-handle-angle", "0deg");
    orbitHandle.style.transform = `translate(${dropletState.orbitRadius}px, 0px)`;
    if (startButton) {
      const buttonAngle = Math.PI / 4;
      const buttonRadius = dropletState.orbitRadius + 34;
      startButton.style.transform = `translate(${Math.cos(buttonAngle) * buttonRadius}px, ${Math.sin(buttonAngle) * buttonRadius}px)`;
    }
  }

  if (launchFrom) {
    shell.style.left = `${launchFrom.x}px`;
    shell.style.top = `${launchFrom.y}px`;
    shell.style.transition = "left 1.4s cubic-bezier(0.18, 0.82, 0.24, 1), top 1.4s cubic-bezier(0.18, 0.82, 0.24, 1)";
    requestAnimationFrame(() => {
      shell.style.left = `${x}px`;
      shell.style.top = `${y}px`;
    });
    window.setTimeout(() => {
      shell.style.transition = "";
    }, 1500);
  }

  return dropletState;
}

function positionDropletEditor(dropletElement) {
  const rect = dropletElement.getBoundingClientRect();
  const editorWidth = 280;
  const editorHeight = 318;
  const left = Math.min(rect.left + rect.width + 16, window.innerWidth - editorWidth - 16);
  const top = Math.min(Math.max(rect.top - 24, 16), window.innerHeight - editorHeight - 16);
  dropletEditor.style.left = `${left}px`;
  dropletEditor.style.top = `${top}px`;
}

function openDropletEditor(id) {
  if (selectedDropletId && droplets.has(selectedDropletId)) {
    droplets.get(selectedDropletId).element.classList.remove("is-selected");
  }

  const droplet = droplets.get(id);
  if (!droplet) {
    return;
  }

  selectedDropletIds.clear();
  selectedDropletIds.add(id);
  selectedDropletId = id;
  droplet.element.classList.add("is-selected");
  dropletNameInput.value = droplet.name;
  dropletNameInput.disabled = droplet.type === "number";
  dropletEditorHint.hidden = droplet.type !== "number";
  dropletColorInput.value = droplet.color;
  dropletGlowInput.value = droplet.glow;
  dropletSizeInput.value = String(droplet.size);
  dropletWanderToggle.checked = Boolean(droplet.wanderEnabled);
  positionDropletEditor(droplet.element);
  dropletEditor.hidden = false;
  syncSelectedClasses();
}

function updateSelectedDroplet() {
  if (!selectedDropletId) {
    return;
  }

  const droplet = droplets.get(selectedDropletId);
  if (!droplet) {
    return;
  }

  droplet.color = dropletColorInput.value;
  droplet.glow = dropletGlowInput.value;
  if (droplet.type !== "number") {
    droplet.name = dropletNameInput.value.trim() || "未命名水滴";
  }
  droplet.wanderEnabled = dropletWanderToggle.checked;
  resizeDropletKeepingCenter(droplet, Number(dropletSizeInput.value));
  droplet.element.style.setProperty("--droplet-color", droplet.color);
  droplet.element.style.setProperty("--droplet-glow", droplet.glow);
  droplet.label.textContent = droplet.name;
  droplet.floatLabel.textContent = droplet.name;
  positionDropletEditor(droplet.element);
}

function createRandomDroplet() {
  const size = 92;
  const defaultName = `水滴${droplets.size + 1}`;
  const buttonRect = dropletSpawner.getBoundingClientRect();
  const startX = buttonRect.left + buttonRect.width / 2 - size / 2;
  const startY = buttonRect.top + buttonRect.height / 2 - size / 2;
  const angle = Math.PI + (-0.9 + Math.random() * 0.9);
  const distance = 180 + Math.random() * 220;
  const x = clamp(startX + Math.cos(angle) * distance, 24, window.innerWidth - size - 24);
  const y = clamp(startY + Math.sin(angle) * distance, 80, window.innerHeight - size - 24);

  createDroplet({
    size,
    x,
    y,
    name: defaultName,
    color: accentColor.value,
    glow: dropletGlowInput.value || accentColor.value,
    launchFrom: { x: startX, y: startY },
  });
}

function createNumberDroplet() {
  const existingNumbers = Array.from(droplets.values()).filter((droplet) => droplet.type === "number");
  if (existingNumbers.length === 0) {
    numberDropletCount = 0;
  }

  numberDropletCount += 1;
  const name = String(numberDropletCount);
  const size = Math.floor(58 + Math.random() * 18);
  const buttonRect = numberBallButton.getBoundingClientRect();
  const startX = buttonRect.left + buttonRect.width / 2 - size / 2;
  const startY = buttonRect.top + buttonRect.height / 2 - size / 2;
  const angle = -0.2 + Math.random() * 1.2;
  const distance = 160 + Math.random() * 180;
  const targetX = clamp(startX + Math.cos(angle) * distance, 24, window.innerWidth - size - 24);
  const targetY = clamp(startY - Math.sin(angle) * distance, 80, window.innerHeight - size - 24);

  const dropletState = createDroplet({
    size,
    x: targetX,
    y: targetY,
    name,
    color: accentColor.value,
    glow: "#ffffff",
    type: "number",
    launchFrom: { x: startX, y: startY },
  });
}

function createRouletteDroplet() {
  const size = Math.floor(86 + Math.random() * 24);
  const buttonRect = rouletteButton.getBoundingClientRect();
  const startX = buttonRect.left + buttonRect.width / 2 - size / 2;
  const startY = buttonRect.top + buttonRect.height / 2 - size / 2;
  const angle = 0.25 + Math.random() * 1.05;
  const distance = 170 + Math.random() * 180;
  const x = clamp(startX + Math.cos(angle) * distance, 24, window.innerWidth - size - 24);
  const y = clamp(startY - Math.sin(angle) * distance, 80, window.innerHeight - size - 24);

  createDroplet({
    size,
    x,
    y,
    name: `转盘${Date.now().toString().slice(-3)}`,
    color: "#c53b35",
    glow: "#ffb2a8",
    type: "roulette",
    launchFrom: { x: startX, y: startY },
  });
}

function createPodiumDroplet() {
  const size = Math.floor(92 + Math.random() * 20);
  const buttonRect = podiumButton.getBoundingClientRect();
  const startX = buttonRect.left + buttonRect.width / 2 - size / 2;
  const startY = buttonRect.top + buttonRect.height / 2 - size / 2;
  const angle = 0.7 + Math.random() * 1.2;
  const distance = 150 + Math.random() * 170;
  const x = clamp(startX + Math.cos(angle) * distance, 24, window.innerWidth - size - 24);
  const y = clamp(startY - Math.sin(angle) * distance, 92, window.innerHeight - size - 24);

  createDroplet({
    size,
    x,
    y,
    name: `奖台${Date.now().toString().slice(-3)}`,
    color: "#c32121",
    glow: "#ffd95e",
    type: "podium",
    launchFrom: { x: startX, y: startY },
  });
}

function resetApplicationState() {
  deleteDroplets(Array.from(droplets.keys()));
  selectedDropletIds.clear();
  selectedDropletId = null;
  hideContextMenu();
  closeDropletEditorPanel();
  closeSettingsPanel();
  toolTrigger.classList.remove("is-open");
  toolPopover.setAttribute("aria-hidden", "true");
  bombDropletId = null;
  bombTrigger.classList.remove("is-armed");
  numberDropletCount = 0;
  rouletteSequenceTimeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
  rouletteSequenceTimeouts = [];
  lastTapInfo = null;

  state.background = defaultState.background;
  state.theme = defaultState.theme;
  state.font = defaultState.font;
  state.fontSize = defaultState.fontSize;
  state.scale = defaultState.scale;
  state.width = defaultState.width;
  previousOpaqueBackground = defaultState.background;
  backgroundSelect.value = state.background;
  themeSelect.value = state.theme;
  fontSelect.value = state.font;
  fontSizeRange.value = String(state.fontSize);
  scaleRange.value = String(state.scale);
  widthRange.value = String(state.width);
  solidColorInput.value = "#111111";
  document.documentElement.style.setProperty("--solid-bg-color", "#111111");
  accentColor.value = "#d6b36f";
  applyAccentPalette(accentColor.value);
  desktopTransparentToggle.checked = false;
  controlsOnlyToggle.checked = false;
  applyDesktopTransparentMode(false);
  imageUpload.value = "";
  videoUpload.value = "";
  imageLayer.removeAttribute("src");
  videoLayer.pause();
  videoLayer.removeAttribute("src");
  videoLayer.load();
  playerName.value = defaultProfile.playerName;
  playerSignature.value = defaultProfile.playerSignature;
  applyState();
  syncBackgroundControls();
}

function activateTab(tabName) {
  tabButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabName);
  });
  tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tabName);
  });
}

settingsTrigger.addEventListener("click", () => {
  if (settingsPanel.classList.contains("open")) {
    closeSettingsPanel();
    return;
  }
  openSettings();
});

closeSettings.addEventListener("click", () => {
  closeSettingsPanel();
});

tabButtons.forEach((button) => {
  button.addEventListener("click", () => activateTab(button.dataset.tab));
});

themeSelect.addEventListener("change", (event) => {
  state.theme = event.target.value;
  applyState();
});

fontSelect.addEventListener("change", (event) => {
  state.font = event.target.value;
  applyState();
});

fontSizeRange.addEventListener("input", (event) => {
  state.fontSize = Number(event.target.value);
  applyState();
});

scaleRange.addEventListener("input", (event) => {
  state.scale = Number(event.target.value);
  applyState();
});

widthRange.addEventListener("input", (event) => {
  state.width = Number(event.target.value);
  applyState();
});

backgroundSelect.addEventListener("change", (event) => {
  setBackgroundMode(event.target.value);
});

solidColorInput.addEventListener("input", (event) => {
  document.documentElement.style.setProperty("--solid-bg-color", event.target.value);
});

desktopTransparentToggle.addEventListener("change", (event) => {
  if (event.target.checked) {
    if (state.background !== "transparent") {
      previousOpaqueBackground = state.background;
      setBackgroundMode("transparent");
    }
    applyDesktopTransparentMode(true);
    return;
  }

  applyDesktopTransparentMode(false);
  if (state.background === "transparent") {
    setBackgroundMode(previousOpaqueBackground || "dark");
  }
});

controlsOnlyToggle.addEventListener("change", () => {
  syncInteractiveMode();
});

accentColor.addEventListener("input", (event) => {
  applyAccentPalette(event.target.value);
});

dropletSpawner.addEventListener("click", (event) => {
  event.stopPropagation();
  dropletSpawner.classList.add("is-active");
  window.setTimeout(() => dropletSpawner.classList.remove("is-active"), 180);
  createRandomDroplet();
});

toolTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  toolTrigger.classList.toggle("is-open");
  toolPopover.setAttribute("aria-hidden", String(!toolTrigger.classList.contains("is-open")));
});

bombTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  const candidates = Array.from(droplets.values()).filter((droplet) => droplet.type === "number");
  if (candidates.length === 0) {
    bombTrigger.classList.remove("is-armed");
    bombDropletId = null;
    return;
  }
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  bombDropletId = chosen.id;
  bombTrigger.classList.add("is-armed");
});

numberBallButton.addEventListener("click", (event) => {
  event.stopPropagation();
  createNumberDroplet();
});

rouletteButton.addEventListener("click", (event) => {
  event.stopPropagation();
  createRouletteDroplet();
});

podiumButton.addEventListener("click", (event) => {
  event.stopPropagation();
  createPodiumDroplet();
});

windowResetTrigger.addEventListener("click", () => {
  resetApplicationState();
});

closeDropletEditor.addEventListener("click", () => {
  closeDropletEditorPanel();
});

windowCloseTrigger.addEventListener("click", () => {
  if (window.desktopWindow?.closeWindow) {
    window.desktopWindow.closeWindow();
    return;
  }

  window.close();
});

deleteSelectionButton.addEventListener("click", () => {
  deleteSelectedDroplets();
});

dropletNameInput.addEventListener("input", updateSelectedDroplet);
dropletColorInput.addEventListener("input", updateSelectedDroplet);
dropletGlowInput.addEventListener("input", updateSelectedDroplet);
dropletSizeInput.addEventListener("input", updateSelectedDroplet);
dropletWanderToggle.addEventListener("change", updateSelectedDroplet);

imageUpload.addEventListener("change", (event) => {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }
  imageLayer.src = URL.createObjectURL(file);
  state.background = "image";
  backgroundSelect.value = "image";
  applyState();
  syncBackgroundControls();
});

videoUpload.addEventListener("change", (event) => {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }
  videoLayer.src = URL.createObjectURL(file);
  state.background = "video";
  backgroundSelect.value = "video";
  videoLayer.load();
  applyState();
  syncBackgroundControls();
});

playerName.addEventListener("input", () => {});

playerSignature.addEventListener("input", () => {});

panelBackdrop.addEventListener("click", closeSettingsPanel);

document.addEventListener("pointerdown", (event) => {
  const isBlankArea =
    !event.target.closest(".droplet-shell") &&
    !event.target.closest(".droplet-editor") &&
    !event.target.closest(".settings-panel") &&
    !event.target.closest(".settings-trigger") &&
    !event.target.closest(".tool-cluster") &&
    !event.target.closest(".droplet-spawner") &&
    !event.target.closest(".context-menu");

  if (event.button === 0 && isBlankArea) {
    hideContextMenu();
    clearSelection();
    startMarqueeSelection(event);
  } else if (!event.target.closest(".context-menu")) {
    hideContextMenu();
  }

  if (!settingsPanel.classList.contains("open")) {
    if (!dropletEditor.hidden) {
      if (!dropletEditor.contains(event.target) && !event.target.closest(".droplet")) {
        closeDropletEditorPanel();
      }
    }
  } else if (!settingsPanel.contains(event.target) && !settingsTrigger.contains(event.target)) {
    closeSettingsPanel();
  }
});

document.addEventListener("pointermove", (event) => {
  updateMarqueeSelection(event);
});

document.addEventListener("pointerup", () => {
  stopMarqueeSelection();
});

document.addEventListener("contextmenu", (event) => {
  if (event.target.closest(".droplet-shell")) {
    return;
  }

  if (selectedDropletIds.size > 0) {
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSettingsPanel();
  }
});

window.addEventListener("resize", () => {
  if (settingsPanel.classList.contains("open")) {
    setPanelOrigin();
  }
  if (selectedDropletId && droplets.has(selectedDropletId)) {
    positionDropletEditor(droplets.get(selectedDropletId).element);
  }
  syncInteractiveWindowShape();
});

if (window.desktopWindow?.onTransparentModeChanged) {
  window.desktopWindow.onTransparentModeChanged((enabled) => {
    applyDesktopTransparentMode(enabled, { notifyDesktop: false });
  });
}

applyState();
syncBackgroundControls();
applyDesktopTransparentMode(desktopTransparentToggle.checked, { notifyDesktop: false });
applyAccentPalette(accentColor.value);
animationFrameId = window.requestAnimationFrame(updateOrbitPositions);
