import { parseExifFromBuffer, analyzeFilename } from './exif/parser.js';
import { decodeUprightCanvas, RedactionEditor } from './canvas/editor.js';
import { getExportFormat, sanitizeBaseFilename, formatBytes, scrubAndExport } from './export/scrub.js';
import {
  initAnalytics,
  onFeatureFlag,
  trackPhotoUploaded,
  trackMetadataViewed,
  trackPhotoDownloaded,
} from './analytics/posthog.js';

initAnalytics();

const PRIVACY_BANNER_ID = 'privacy-announcement-banner';
const PRIVACY_BANNER_TEXT = '100% Local Processing • Your photos never leave your device.';

function setPrivacyBannerVisible(visible) {
  const existing = document.getElementById(PRIVACY_BANNER_ID);
  if (!visible) {
    if (existing) existing.remove();
    return;
  }
  if (existing) return;

  const banner = document.createElement('div');
  banner.id = PRIVACY_BANNER_ID;
  banner.className = 'privacy-banner';
  banner.setAttribute('role', 'status');

  const inner = document.createElement('div');
  inner.className = 'privacy-banner-inner';

  const dot = document.createElement('span');
  dot.className = 'privacy-banner-dot';
  dot.setAttribute('aria-hidden', 'true');

  const text = document.createElement('span');
  text.textContent = PRIVACY_BANNER_TEXT;

  inner.append(dot, text);
  banner.appendChild(inner);

  const header = document.querySelector('.site-header');
  if (header && header.parentNode) {
    header.parentNode.insertBefore(banner, header);
  } else {
    document.body.prepend(banner);
  }
}

onFeatureFlag('show-privacy-banner', (isEnabled) => {
  setPrivacyBannerVisible(isEnabled);
});

const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SUPPORTED_EXT_RE = /\.(jpe?g|png|webp)$/i;
const LARGE_FILE_BYTES = 25 * 1024 * 1024;

// DOM Elements
const brandHome = document.getElementById('brand-home');

const emptyState = document.getElementById('empty-state');
const workspace = document.getElementById('workspace');
const uploadAlert = document.getElementById('upload-alert');
const workspaceAlert = document.getElementById('workspace-alert');
const largeFileWarning = document.getElementById('large-file-warning');

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const browseBtn = document.getElementById('browse-btn');
const sampleBtn = document.getElementById('sample-btn');
const startOverBtn = document.getElementById('start-over-btn');
const replaceBtn = document.getElementById('replace-btn');
const replaceInput = document.getElementById('replace-input');

const modeBlurBtn = document.getElementById('mode-blur');
const modePixelateBtn = document.getElementById('mode-pixelate');
const undoBtn = document.getElementById('undo-btn');
const clearBtn = document.getElementById('clear-btn');
const imageDimsEl = document.getElementById('image-dims');
const imageFormatEl = document.getElementById('image-format');
const exportStatusEl = document.getElementById('export-status');
const boxCountEl = document.getElementById('box-count');
const canvasEl = document.getElementById('redaction-canvas');

const exifSummaryBadge = document.getElementById('exif-summary-badge');
const xrayRows = document.getElementById('xray-rows');
const rawExifDrawer = document.getElementById('raw-exif-drawer');
const rawExifContent = document.getElementById('raw-exif-content');

const keepFilenameToggle = document.getElementById('keep-filename-toggle');
const safeFilenameInput = document.getElementById('safe-filename-input');
const inputWithExt = safeFilenameInput.closest('.input-with-ext');
const safeFilenameExt = document.getElementById('safe-filename-ext');
const exportBtn = document.getElementById('export-btn');
const privacyReceipt = document.getElementById('privacy-receipt');
const receiptList = document.getElementById('receipt-list');



// App State
let currentFile = null;
let currentExif = null;
let currentSourceCanvas = null;
let keepMetadata = { gps: false, device: false, timestamp: false };
let keepOriginalName = false;

const editor = new RedactionEditor(canvasEl, () => {
  const count = editor.getBoxes().length;
  undoBtn.disabled = count === 0;
  clearBtn.disabled = count === 0;
  boxCountEl.textContent = `${count} ${count === 1 ? 'redaction' : 'redactions'}`;
  if (currentFile) {
    exportStatusEl.textContent = count > 0 ? 'Status: Unsaved Changes' : 'Status: Ready to Scrub';
    exportStatusEl.className = 'mono-pill status-pill-pending';
  }
});

function resetToEmptyState() {
  clearAlerts();
  currentFile = null;
  currentExif = null;
  currentSourceCanvas = null;
  keepMetadata = { gps: false, device: false, timestamp: false };
  keepOriginalName = false;
  keepFilenameToggle.checked = false;
  safeFilenameInput.readOnly = false;
  inputWithExt.classList.remove('is-locked');
  editor.clearAll();
  editor.setMode('blur');
  modeBlurBtn.classList.add('is-active');
  modePixelateBtn.classList.remove('is-active');
  largeFileWarning.classList.add('hidden');
  privacyReceipt.classList.add('hidden');
  workspace.classList.add('hidden');
  emptyState.classList.remove('hidden');
}

brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  resetToEmptyState();
});

startOverBtn.addEventListener('click', () => {
  resetToEmptyState();
});

// Alerts
function showAlert(message) {
  const target = currentFile ? workspaceAlert : uploadAlert;
  const other = currentFile ? uploadAlert : workspaceAlert;
  other.classList.add('hidden');
  target.textContent = message;
  target.classList.remove('hidden');
}

function clearAlerts() {
  uploadAlert.classList.add('hidden');
  workspaceAlert.classList.add('hidden');
}

function isSupportedFile(file) {
  if (!file) return false;
  if (SUPPORTED_TYPES.has((file.type || '').toLowerCase())) return true;
  return SUPPORTED_EXT_RE.test(file.name || '');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMetadataXRay(file, exif) {
  const fnAnalysis = analyzeFilename(file.name);
  const riskCount = [exif.gps, exif.device, exif.timestamp, fnAnalysis.hasClues].filter(Boolean).length;

  if (!exif.hasExif) {
    exifSummaryBadge.textContent = 'No embedded EXIF detected';
    exifSummaryBadge.className = 'status-badge status-clean';
  } else if (exif.gps) {
    exifSummaryBadge.textContent = `High Risk · ${riskCount} exposed`;
    exifSummaryBadge.className = 'status-badge status-danger';
  } else {
    exifSummaryBadge.textContent = `${riskCount} ${riskCount === 1 ? 'clue' : 'clues'} found`;
    exifSummaryBadge.className = 'status-badge status-warn';
  }

  const rows = [
    {
      key: 'gps',
      present: Boolean(exif.gps),
      label: 'Location (GPS)',
      badge: exif.gps ? (keepMetadata.gps ? 'Kept' : 'Exposed') : 'None detected',
      badgeClass: exif.gps ? (keepMetadata.gps ? 'status-clean' : 'status-danger') : 'status-clean',
      value: exif.gps ? exif.gps.formatted : 'No GPS coordinates embedded',
      note: exif.gps
        ? (keepMetadata.gps ? 'Will be preserved in exported JPEG.' : 'Will be stripped on export.')
        : 'Safe — no latitude/longitude tags present.',
    },
    {
      key: 'device',
      present: Boolean(exif.device),
      label: 'Device Fingerprint',
      badge: exif.device ? (keepMetadata.device ? 'Kept' : 'Exposed') : 'None detected',
      badgeClass: exif.device ? (keepMetadata.device ? 'status-clean' : 'status-warn') : 'status-clean',
      value: exif.device ? exif.device.formatted : 'No camera or lens tags detected',
      note: exif.device
        ? (keepMetadata.device ? 'Will be preserved in exported JPEG.' : 'Will be stripped on export.')
        : 'Safe — no hardware identifiers found.',
    },
    {
      key: 'timestamp',
      present: Boolean(exif.timestamp),
      label: 'Capture Timestamp',
      badge: exif.timestamp ? (keepMetadata.timestamp ? 'Kept' : 'Exposed') : 'None detected',
      badgeClass: exif.timestamp ? (keepMetadata.timestamp ? 'status-clean' : 'status-warn') : 'status-clean',
      value: exif.timestamp || 'No capture timestamp embedded',
      note: exif.timestamp
        ? (keepMetadata.timestamp ? 'Will be preserved in exported JPEG.' : 'Will be stripped on export.')
        : 'Safe — no original timestamp found.',
    },
    {
      key: 'filename',
      present: false,
      label: 'Filename Clues',
      badge: keepOriginalName ? 'Kept' : (fnAnalysis.hasClues ? 'Revealing' : 'Clean'),
      badgeClass: keepOriginalName ? 'status-warn' : (fnAnalysis.hasClues ? 'status-warn' : 'status-clean'),
      value: file.name,
      note: keepOriginalName ? 'Original filename will be kept on export.' : fnAnalysis.reason,
    },
  ];

  xrayRows.innerHTML = rows
    .map((r) => {
      const toggleHtml = r.present
        ? `<div class="meta-toggle" role="group" aria-label="${escapeHtml(r.label)} export action">
            <button type="button" class="meta-toggle-btn is-remove ${!keepMetadata[r.key] ? 'is-active' : ''}" data-meta-key="${r.key}" data-meta-action="remove">Remove</button>
            <button type="button" class="meta-toggle-btn is-keep ${keepMetadata[r.key] ? 'is-active' : ''}" data-meta-key="${r.key}" data-meta-action="keep">Keep</button>
          </div>`
        : `<span class="status-badge ${r.badgeClass}">${escapeHtml(r.badge)}</span>`;

      return `
      <div class="xray-row ${r.badgeClass.replace('status-', 'is-')}">
        <div class="xray-row-top">
          <span class="xray-label">${escapeHtml(r.label)}</span>
          <div class="xray-controls">${toggleHtml}</div>
        </div>
        <div class="xray-value">${escapeHtml(r.value)}</div>
        <div class="xray-note">${escapeHtml(r.note)}</div>
      </div>`;
    })
    .join('');

  xrayRows.querySelectorAll('.meta-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.metaKey;
      const keep = btn.dataset.metaAction === 'keep';
      keepMetadata[key] = keep;
      trackMetadataViewed(Boolean(currentExif?.gps));
      renderMetadataXRay(currentFile, currentExif);
    });
  });

  if (exif.rawTags.length > 0) {
    rawExifDrawer.classList.remove('hidden');
    rawExifContent.innerHTML = `
      <table class="raw-table">
        <thead>
          <tr><th>IFD</th><th>Tag</th><th>Name</th><th>Value</th></tr>
        </thead>
        <tbody>
          ${exif.rawTags
            .map(
              (t) => `
            <tr>
              <td>${escapeHtml(t.ifd)}</td>
              <td><code>${escapeHtml(t.tagHex)}</code></td>
              <td>${escapeHtml(t.name)}</td>
              <td>${escapeHtml(t.value)}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
  } else {
    rawExifDrawer.open = false;
    rawExifContent.innerHTML =
      '<p style="padding:10px;font-size:12px;color:var(--text-subtle);">No embedded EXIF detected in this file.</p>';
  }
}

async function handleFile(file) {
  clearAlerts();

  if (!isSupportedFile(file)) {
    const extMatch = (file?.name || '').match(/\.([^.]+)$/);
    const extLabel = extMatch ? `.${extMatch[1].toLowerCase()}` : 'This file format';
    showAlert(
      `${extLabel} is not supported in Release 1. Please choose a JPEG, PNG, or WebP photo locally (native HEIC decoding is planned for Release 2).`
    );
    return;
  }

  largeFileWarning.classList.toggle('hidden', file.size <= LARGE_FILE_BYTES);

  try {
    const [buffer, uprightCanvas] = await Promise.all([
      file.arrayBuffer(),
      decodeUprightCanvas(file),
    ]);

    const exif = parseExifFromBuffer(buffer);
    currentFile = file;
    currentExif = exif;
    currentSourceCanvas = uprightCanvas;
    keepMetadata = { gps: false, device: false, timestamp: false };
    keepOriginalName = false;
    keepFilenameToggle.checked = false;
    safeFilenameInput.readOnly = false;
    inputWithExt.classList.remove('is-locked');

    editor.setSource(uprightCanvas);
    imageDimsEl.textContent = `${uprightCanvas.width} × ${uprightCanvas.height} px · ${formatBytes(file.size)}`;
    renderMetadataXRay(file, exif);

    const { ext } = getExportFormat(file);
    const extMatch = (file.name || '').toLowerCase().match(/\.(jpe?g|png|webp)$/);
    const fileType = extMatch ? extMatch[1] : ext.replace(/^\./, '');
    trackPhotoUploaded(fileType);

    imageFormatEl.textContent = ext.replace('.', '').toUpperCase();
    exportStatusEl.textContent = 'Status: Ready to Scrub';
    exportStatusEl.className = 'mono-pill status-pill-pending';
    safeFilenameInput.value = 'pixelpure-clean-01';
    safeFilenameExt.textContent = ext;

    privacyReceipt.classList.add('hidden');
    emptyState.classList.add('hidden');
    workspace.classList.remove('hidden');
  } catch (err) {
    showAlert(err?.message || 'Could not decode this image locally. Please try another JPEG, PNG, or WebP file.');
  }
}

// Drop Zone & File Inputs
browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});

dropZone.addEventListener('click', (e) => {
  if (e.target.closest('button')) return;
  fileInput.click();
});

dropZone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener('change', () => {
  if (fileInput.files && fileInput.files[0]) {
    handleFile(fileInput.files[0]);
    fileInput.value = '';
  }
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('is-dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('is-dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('is-dragover');
  if (e.dataTransfer?.files?.[0]) {
    handleFile(e.dataTransfer.files[0]);
  }
});

// Sample Photo (PP-2) — feeds bundled local JPEG through exact same handleFile pipeline
sampleBtn.addEventListener('click', async (e) => {
  e.stopPropagation();
  clearAlerts();
  try {
    const res = await fetch('./assets/sample-photo.jpg');
    if (!res.ok) throw new Error('Could not load bundled sample photo.');
    const blob = await res.blob();
    const sampleFile = new File([blob], 'IMG_20261213_Home_Driveway.jpg', {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    await handleFile(sampleFile);
  } catch (err) {
    showAlert(err?.message || 'Unable to load sample photo.');
  }
});

// Replace Photo
replaceBtn.addEventListener('click', () => replaceInput.click());
replaceInput.addEventListener('change', () => {
  if (replaceInput.files && replaceInput.files[0]) {
    handleFile(replaceInput.files[0]);
    replaceInput.value = '';
  }
});

// Canvas Mode & History Controls
modeBlurBtn.addEventListener('click', () => {
  editor.setMode('blur');
  modeBlurBtn.classList.add('is-active');
  modePixelateBtn.classList.remove('is-active');
});

modePixelateBtn.addEventListener('click', () => {
  editor.setMode('pixelate');
  modePixelateBtn.classList.add('is-active');
  modeBlurBtn.classList.remove('is-active');
});

undoBtn.addEventListener('click', () => editor.undo());
clearBtn.addEventListener('click', () => editor.clearAll());

// Keep Original Filename Toggle & Live Sanitization
keepFilenameToggle.addEventListener('change', () => {
  if (!currentFile) return;
  keepOriginalName = keepFilenameToggle.checked;
  safeFilenameInput.readOnly = keepOriginalName;
  inputWithExt.classList.toggle('is-locked', keepOriginalName);
  safeFilenameInput.value = keepOriginalName
    ? sanitizeBaseFilename(currentFile.name)
    : 'pixelpure-clean-01';
  renderMetadataXRay(currentFile, currentExif);
});

safeFilenameInput.addEventListener('blur', () => {
  if (!keepOriginalName) {
    safeFilenameInput.value = sanitizeBaseFilename(safeFilenameInput.value);
  }
});

// Raw EXIF Drawer Inspection Tracking
rawExifDrawer.addEventListener('toggle', () => {
  if (rawExifDrawer.open && currentExif) {
    trackMetadataViewed(Boolean(currentExif.gps));
  }
});

// Scrub & Export (PP-6)
exportBtn.addEventListener('click', async () => {
  if (!currentFile || !currentSourceCanvas) return;
  clearAlerts();
  exportBtn.disabled = true;
  const prevLabel = exportBtn.textContent;
  exportBtn.textContent = 'Scrubbing locally…';

  try {
    const boxes = editor.getBoxes();
    const sanitizedBase = sanitizeBaseFilename(safeFilenameInput.value);
    safeFilenameInput.value = sanitizedBase;

    const { cleanFilename, blobSize, tagsRemovedCount } = await scrubAndExport({
      sourceCanvas: currentSourceCanvas,
      boxes,
      originalFile: currentFile,
      desiredBaseName: sanitizedBase,
      keepOriginalName,
      exif: currentExif,
      keepMetadata,
    });

    trackPhotoDownloaded(tagsRemovedCount);

    const statusFor = (present, kept) => {
      if (!present) return 'None Present';
      return kept ? 'Kept (by user)' : 'Removed ✓';
    };

    const receiptRows = [
      ['GPS Coordinates', statusFor(currentExif?.gps, keepMetadata.gps)],
      ['Device & Camera Info', statusFor(currentExif?.device, keepMetadata.device)],
      ['Capture Timestamp', statusFor(currentExif?.timestamp, keepMetadata.timestamp)],
      ['Visual Redactions', `${boxes.length} area(s) permanently baked in ✓`],
      ['Filename', keepOriginalName ? `Kept original (${cleanFilename})` : `${currentFile.name} → ${cleanFilename} ✓`],
      ['File Size', `${formatBytes(currentFile.size)} → ${formatBytes(blobSize)}`],
      ['Data Uploaded to Server', '0 KB ✓'],
    ];

    receiptList.innerHTML = receiptRows
      .map(
        ([k, v]) => `
        <div class="receipt-item">
          <dt>${escapeHtml(k)}</dt>
          <dd>${escapeHtml(v)}</dd>
        </div>`
      )
      .join('');

    exportStatusEl.textContent = 'Status: Exported Clean ✓';
    exportStatusEl.className = 'mono-pill status-pill-done';
    privacyReceipt.classList.remove('hidden');
  } catch (err) {
    showAlert(err?.message || 'Failed to scrub and export image.');
  } finally {
    exportBtn.disabled = false;
    exportBtn.textContent = prevLabel;
  }
});

// Interactive Before/After Hero Comparison Slider
const heroCompare = document.getElementById('hero-compare');
const compareBefore = document.getElementById('compare-before');
const compareAfter = document.getElementById('compare-after');
const compareDivider = document.getElementById('compare-divider');

if (heroCompare && compareBefore && compareDivider) {
  const updateSplit = (clientX) => {
    const rect = heroCompare.getBoundingClientRect();
    const pct = Math.min(88, Math.max(12, ((clientX - rect.left) / rect.width) * 100));
    compareBefore.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    if (compareAfter) compareAfter.style.clipPath = `inset(0 0 0 ${pct}%)`;
    compareDivider.style.left = `${pct}%`;
  };

  heroCompare.addEventListener('click', (e) => e.stopPropagation());
  heroCompare.addEventListener('pointermove', (e) => {
    updateSplit(e.clientX);
  });
}
