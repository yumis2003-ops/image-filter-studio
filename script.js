'use strict';

// ===== STATE =====
const state = {
  originalImageData: null,
  currentFilter: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  fileName: '',
  fileSize: 0,
  imgWidth: 0,
  imgHeight: 0,
};

// ===== DOM REFS =====
const fileInput = document.getElementById('file-input');
const fileInput2 = document.getElementById('file-input-2');
const dropZone = document.getElementById('drop-zone');
const editorSection = document.getElementById('editor-section');
const uploadSection = document.getElementById('upload-section');
const originalCanvas = document.getElementById('original-canvas');
const filteredCanvas = document.getElementById('filtered-canvas');
const origCtx = originalCanvas.getContext('2d');
const filtCtx = filteredCanvas.getContext('2d');

const brightnessSlider = document.getElementById('brightness-slider');
const contrastSlider = document.getElementById('contrast-slider');
const saturationSlider = document.getElementById('saturation-slider');
const blurSlider = document.getElementById('blur-slider');

const brightnessValue = document.getElementById('brightness-value');
const contrastValue = document.getElementById('contrast-value');
const saturationValue = document.getElementById('saturation-value');
const blurValue = document.getElementById('blur-value');

const infoSize = document.getElementById('info-size');
const infoDimensions = document.getElementById('info-dimensions');
const infoFilter = document.getElementById('info-filter');

const resetBtn = document.getElementById('reset-btn');
const downloadBtn = document.getElementById('download-btn');
const resetAdjustBtn = document.getElementById('reset-adjustments-btn');

// ===== FILE LOADING =====
function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  state.fileName = file.name;
  state.fileSize = file.size;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      state.imgWidth = img.naturalWidth;
      state.imgHeight = img.naturalHeight;
      drawOriginal(img);
      showEditor();
      updateInfo();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function drawOriginal(img) {
  const MAX = 800;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (w > MAX || h > MAX) {
    const ratio = Math.min(MAX / w, MAX / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }
  originalCanvas.width = w;
  originalCanvas.height = h;
  filteredCanvas.width = w;
  filteredCanvas.height = h;

  origCtx.drawImage(img, 0, 0, w, h);
  state.originalImageData = origCtx.getImageData(0, 0, w, h);

  originalCanvas.classList.add('loaded');
  filteredCanvas.classList.add('loaded');

  applyAll();
}

// ===== SHOW / HIDE =====
function showEditor() {
  uploadSection.classList.add('hidden');
  editorSection.classList.remove('hidden');
  editorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ===== APPLY PIPELINE =====
function applyAll() {
  if (!state.originalImageData) return;

  const src = state.originalImageData;
  const w = src.width;
  const h = src.height;

  // Clone data
  const output = new ImageData(new Uint8ClampedArray(src.data), w, h);

  // 1. Apply named filter
  applyNamedFilter(output, state.currentFilter);

  // 2. Apply adjustments
  applyBrightness(output, state.brightness);
  applyContrast(output, state.contrast);
  applySaturation(output, state.saturation);

  // Draw to temp offscreen, then blur if needed
  if (state.blur > 0) {
    const tmp = new OffscreenCanvas(w, h);
    const tc = tmp.getContext('2d');
    tc.putImageData(output, 0, 0);
    filtCtx.filter = `blur(${state.blur}px)`;
    filtCtx.drawImage(tmp, 0, 0);
    filtCtx.filter = 'none';
  } else {
    filtCtx.putImageData(output, 0, 0);
  }
}

// ===== NAMED FILTERS =====
function applyNamedFilter(imgData, filter) {
  const d = imgData.data;
  switch (filter) {
    case 'grayscale':  filterGrayscale(d);  break;
    case 'sepia':      filterSepia(d);      break;
    case 'invert':     filterInvert(d);     break;
    case 'warm':       filterWarm(d);       break;
    case 'cool':       filterCool(d);       break;
    case 'vintage':    filterVintage(d);    break;
    case 'fade':       filterFade(d);       break;
    default: break; // 'none'
  }
}

function filterGrayscale(d) {
  for (let i = 0; i < d.length; i += 4) {
    const g = d[i] * 0.299 + d[i+1] * 0.587 + d[i+2] * 0.114;
    d[i] = d[i+1] = d[i+2] = g;
  }
}

function filterSepia(d) {
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    d[i]   = clamp(r * 0.393 + g * 0.769 + b * 0.189);
    d[i+1] = clamp(r * 0.349 + g * 0.686 + b * 0.168);
    d[i+2] = clamp(r * 0.272 + g * 0.534 + b * 0.131);
  }
}

function filterInvert(d) {
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = 255 - d[i];
    d[i+1] = 255 - d[i+1];
    d[i+2] = 255 - d[i+2];
  }
}

function filterWarm(d) {
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = clamp(d[i]   * 1.1 + 20);  // more red
    d[i+1] = clamp(d[i+1] * 1.0 + 5);
    d[i+2] = clamp(d[i+2] * 0.85 - 15); // less blue
  }
}

function filterCool(d) {
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = clamp(d[i]   * 0.85 - 10);
    d[i+1] = clamp(d[i+1] * 1.0 + 5);
    d[i+2] = clamp(d[i+2] * 1.15 + 20);
  }
}

function filterVintage(d) {
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    // Sepia-ish + reduced contrast + slight vignette tint
    d[i]   = clamp(r * 0.42 + g * 0.50 + b * 0.12 + 30);
    d[i+1] = clamp(r * 0.28 + g * 0.46 + b * 0.10 + 20);
    d[i+2] = clamp(r * 0.18 + g * 0.30 + b * 0.30 + 10);
  }
}

function filterFade(d) {
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = clamp(d[i]   * 0.75 + 50);
    d[i+1] = clamp(d[i+1] * 0.75 + 50);
    d[i+2] = clamp(d[i+2] * 0.80 + 45);
  }
}

// ===== ADJUSTMENTS =====
function applyBrightness(imgData, value) {
  if (value === 0) return;
  const d = imgData.data;
  const delta = value * 2.55;
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = clamp(d[i]   + delta);
    d[i+1] = clamp(d[i+1] + delta);
    d[i+2] = clamp(d[i+2] + delta);
  }
}

function applyContrast(imgData, value) {
  if (value === 0) return;
  const d = imgData.data;
  const factor = (259 * (value + 255)) / (255 * (259 - value));
  for (let i = 0; i < d.length; i += 4) {
    d[i]   = clamp(factor * (d[i]   - 128) + 128);
    d[i+1] = clamp(factor * (d[i+1] - 128) + 128);
    d[i+2] = clamp(factor * (d[i+2] - 128) + 128);
  }
}

function applySaturation(imgData, value) {
  if (value === 0) return;
  const d = imgData.data;
  const s = (value + 100) / 100; // 0 = grayscale, 1 = original, 2 = double
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    const gray = r * 0.299 + g * 0.587 + b * 0.114;
    d[i]   = clamp(gray + (r - gray) * s);
    d[i+1] = clamp(gray + (g - gray) * s);
    d[i+2] = clamp(gray + (b - gray) * s);
  }
}

// ===== UTILITY =====
function clamp(v) { return Math.max(0, Math.min(255, v)); }

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

const FILTER_LABELS = {
  none: 'なし', grayscale: 'グレースケール', sepia: 'セピア',
  invert: '反転', warm: 'ウォーム', cool: 'クール',
  vintage: 'ヴィンテージ', fade: 'フェード',
};

function updateInfo() {
  infoSize.textContent = formatSize(state.fileSize);
  infoDimensions.textContent = `${state.imgWidth} × ${state.imgHeight}`;
  infoFilter.textContent = `フィルター: ${FILTER_LABELS[state.currentFilter]}`;
}

// ===== EVENT HANDLERS =====

// Drag & Drop
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) loadFile(file);
});
dropZone.addEventListener('click', (e) => {
  if (e.target.id !== 'upload-label-btn') fileInput.click();
});

fileInput.addEventListener('change', (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); });
fileInput2.addEventListener('change', (e) => {
  if (e.target.files[0]) {
    resetAll();
    uploadSection.classList.remove('hidden');
    editorSection.classList.add('hidden');
    loadFile(e.target.files[0]);
  }
});

// Filter buttons
document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.currentFilter = btn.dataset.filter;
    applyAll();
    updateInfo();
  });
});

// Sliders
function bindSlider(slider, valueEl, stateKey) {
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value, 10);
    state[stateKey] = v;
    valueEl.textContent = v;
    slider.setAttribute('aria-valuenow', v);
    applyAll();
  });
}
bindSlider(brightnessSlider, brightnessValue, 'brightness');
bindSlider(contrastSlider, contrastValue, 'contrast');
bindSlider(saturationSlider, saturationValue, 'saturation');
bindSlider(blurSlider, blurValue, 'blur');

// Reset all
function resetAll() {
  state.currentFilter = 'none';
  state.brightness = 0;
  state.contrast = 0;
  state.saturation = 0;
  state.blur = 0;
  syncSliders();
  document.querySelectorAll('.filter-btn').forEach((b) => {
    b.classList.remove('active');
    b.setAttribute('aria-pressed', 'false');
  });
  document.getElementById('filter-none').classList.add('active');
  document.getElementById('filter-none').setAttribute('aria-pressed', 'true');
  applyAll();
  updateInfo();
}

// Reset adjustments only
function resetAdjustments() {
  state.brightness = 0;
  state.contrast = 0;
  state.saturation = 0;
  state.blur = 0;
  syncSliders();
  applyAll();
}

function syncSliders() {
  brightnessSlider.value = state.brightness;
  brightnessValue.textContent = state.brightness;
  contrastSlider.value = state.contrast;
  contrastValue.textContent = state.contrast;
  saturationSlider.value = state.saturation;
  saturationValue.textContent = state.saturation;
  blurSlider.value = state.blur;
  blurValue.textContent = state.blur;
}

resetBtn.addEventListener('click', resetAll);
resetAdjustBtn.addEventListener('click', resetAdjustments);

// Download
downloadBtn.addEventListener('click', () => {
  const link = document.createElement('a');
  const base = state.fileName.replace(/\.[^.]+$/, '');
  link.download = `${base}_filtered.png`;
  link.href = filteredCanvas.toDataURL('image/png');
  link.click();
});
