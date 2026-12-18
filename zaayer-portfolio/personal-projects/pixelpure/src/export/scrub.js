import { parseExifFromBuffer } from '../exif/parser.js';
import { buildSelectiveExifApp1, injectApp1IntoJpegBlob } from '../exif/writer.js';
import { renderRedactedScene } from '../canvas/editor.js';

/**
 * Determine export MIME type and file extension from the uploaded File.
 * @param {File} file
 * @returns {{ mime: string, ext: string, quality: number | undefined }}
 */
export function getExportFormat(file) {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  if (type === 'image/png' || name.endsWith('.png')) {
    return { mime: 'image/png', ext: '.png', quality: undefined };
  }
  if (type === 'image/webp' || name.endsWith('.webp')) {
    return { mime: 'image/webp', ext: '.webp', quality: 0.92 };
  }
  return { mime: 'image/jpeg', ext: '.jpg', quality: 0.92 };
}

/**
 * Sanitize a user-entered base filename (without extension).
 * Strips invalid filesystem characters and falls back to 'pixelpure-clean-01' if empty.
 *
 * @param {string} rawBase
 * @returns {string}
 */
export function sanitizeBaseFilename(rawBase) {
  const cleaned = String(rawBase || '')
    .replace(/\.[^/.]+$/, '') // strip accidental extension if typed
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80);

  return cleaned || 'pixelpure-clean-01';
}

/**
 * Format byte counts cleanly for the Privacy Receipt.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Render upright source image + permanent redactions onto a native-resolution offscreen canvas,
 * export a metadata-free Blob, and trigger a local download.
 *
 * @param {{
 *   sourceCanvas: HTMLCanvasElement,
 *   boxes: Array<{ x: number, y: number, w: number, h: number, mode: 'blur'|'pixelate' }>,
 *   originalFile: File,
 *   desiredBaseName: string
 * }} params
 * @returns {Promise<{ cleanFilename: string, blobSize: number, mime: string }>}
 */
export async function scrubAndExport({
  sourceCanvas,
  boxes,
  originalFile,
  desiredBaseName,
  keepOriginalName = false,
  exif = null,
  keepMetadata = { gps: false, device: false, timestamp: false },
}) {
  const { mime, ext, quality } = getExportFormat(originalFile);
  const safeBase = keepOriginalName
    ? sanitizeBaseFilename(originalFile.name)
    : sanitizeBaseFilename(desiredBaseName);
  const cleanFilename = `${safeBase}${ext}`;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = sourceCanvas.width;
  exportCanvas.height = sourceCanvas.height;
  const ctx = exportCanvas.getContext('2d');

  renderRedactedScene(
    ctx,
    sourceCanvas,
    boxes,
    exportCanvas.width,
    exportCanvas.height,
    { showOutlines: false }
  );

  let blob = await new Promise((resolve, reject) => {
    exportCanvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode clean image in browser.'));
      },
      mime,
      quality
    );
  });

  const originalTagCount = exif?.rawTags?.length || 0;
  let keptTagCount = 0;

  if (mime === 'image/jpeg' && exif) {
    const app1 = buildSelectiveExifApp1(exif, keepMetadata);
    if (app1) {
      blob = await injectApp1IntoJpegBlob(blob, app1);
      const exportedExif = parseExifFromBuffer(await blob.arrayBuffer());
      keptTagCount = exportedExif.rawTags.length;
    }
  }

  const tagsRemovedCount = Math.max(0, originalTagCount - keptTagCount);

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = cleanFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    cleanFilename,
    blobSize: blob.size,
    mime,
    tagsRemovedCount,
  };
}
