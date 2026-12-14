/**
 * Interactive orientation-aware redaction canvas and shared Blur/Pixelate renderer.
 * Coordinates are stored normalized [0..1] relative to the upright native image,
 * guaranteeing 1:1 alignment between responsive preview and native-resolution export.
 */

/**
 * Apply blur or pixelate redaction boxes onto a target 2D canvas context.
 * Shared between live preview and native-resolution export.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLCanvasElement} sourceCanvas - Upright full-resolution source bitmap
 * @param {Array<{ x: number, y: number, w: number, h: number, mode: 'blur'|'pixelate' }>} boxes
 * @param {number} targetW
 * @param {number} targetH
 * @param {{ showOutlines?: boolean }} [options]
 */
export function renderRedactedScene(ctx, sourceCanvas, boxes, targetW, targetH, options = {}) {
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;

  for (const box of boxes) {
    const dx = Math.round(box.x * targetW);
    const dy = Math.round(box.y * targetH);
    const dw = Math.max(1, Math.round(box.w * targetW));
    const dh = Math.max(1, Math.round(box.h * targetH));

    const sx = Math.round(box.x * srcW);
    const sy = Math.round(box.y * srcH);
    const sw = Math.max(1, Math.round(box.w * srcW));
    const sh = Math.max(1, Math.round(box.h * srcH));

    if (box.mode === 'pixelate') {
      const blockSize = Math.max(8, Math.round(Math.min(targetW, targetH) * 0.022));
      const smallW = Math.max(2, Math.round(dw / blockSize));
      const smallH = Math.max(2, Math.round(dh / blockSize));

      const scratch = document.createElement('canvas');
      scratch.width = smallW;
      scratch.height = smallH;
      const sctx = scratch.getContext('2d');
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, smallW, smallH);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(scratch, 0, 0, smallW, smallH, dx, dy, dw, dh);
      ctx.restore();
    } else {
      const blurRadius = Math.max(10, Math.round(Math.min(targetW, targetH) * 0.024));
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, dy, dw, dh);
      ctx.clip();

      if ('filter' in ctx) {
        ctx.filter = `blur(${blurRadius}px)`;
        // Draw slightly padded region so blur edges stay opaque inside the clip
        const pad = blurRadius * 2;
        const padSrcX = Math.max(0, sx - pad);
        const padSrcY = Math.max(0, sy - pad);
        const padSrcR = Math.min(srcW, sx + sw + pad);
        const padSrcB = Math.min(srcH, sy + sh + pad);

        const scaleX = targetW / srcW;
        const scaleY = targetH / srcH;

        ctx.drawImage(
          sourceCanvas,
          padSrcX,
          padSrcY,
          padSrcR - padSrcX,
          padSrcB - padSrcY,
          padSrcX * scaleX,
          padSrcY * scaleY,
          (padSrcR - padSrcX) * scaleX,
          (padSrcB - padSrcY) * scaleY
        );
      } else {
        // Fallback heavy downscale-upscale blur if CanvasRenderingContext2D.filter is unavailable
        const scratch = document.createElement('canvas');
        scratch.width = Math.max(2, Math.round(dw / 14));
        scratch.height = Math.max(2, Math.round(dh / 14));
        const sctx = scratch.getContext('2d');
        sctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, scratch.width, scratch.height);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(scratch, 0, 0, scratch.width, scratch.height, dx, dy, dw, dh);
      }
      ctx.restore();
    }

    if (options.showOutlines) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(dx + 0.5, dy + 0.5, Math.max(0, dw - 1), Math.max(0, dh - 1));
      ctx.restore();
    }
  }
}

/**
 * Decode an image File into an upright native-resolution offscreen canvas.
 * Respects EXIF orientation automatically via createImageBitmap.
 *
 * @param {File} file
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function decodeUprightCanvas(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

export class RedactionEditor {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {() => void} onChange
   */
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange;

    this.sourceCanvas = null;
    this.boxes = [];
    this.mode = 'blur';
    this.draftBox = null;
    this.dragStart = null;
    this.activePointerId = null;

    this._bindEvents();
  }

  setSource(sourceCanvas) {
    this.sourceCanvas = sourceCanvas;
    this.boxes = [];
    this.draftBox = null;

    // Cap preview canvas internal resolution for snappy 60fps drawing while keeping full native sourceCanvas for export
    const maxPreviewDim = 1280;
    const scale = Math.min(1, maxPreviewDim / Math.max(sourceCanvas.width, sourceCanvas.height));
    this.canvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
    this.canvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));

    this.render();
    this.onChange();
  }

  setMode(mode) {
    this.mode = mode === 'pixelate' ? 'pixelate' : 'blur';
  }

  undo() {
    if (this.boxes.length === 0) return;
    this.boxes.pop();
    this.render();
    this.onChange();
  }

  clearAll() {
    if (this.boxes.length === 0) return;
    this.boxes = [];
    this.render();
    this.onChange();
  }

  getBoxes() {
    return [...this.boxes];
  }

  render() {
    if (!this.sourceCanvas) return;
    const allBoxes = this.draftBox ? [...this.boxes, this.draftBox] : this.boxes;
    renderRedactedScene(
      this.ctx,
      this.sourceCanvas,
      allBoxes,
      this.canvas.width,
      this.canvas.height,
      { showOutlines: true }
    );
  }

  _getNormalizedPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  }

  _bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.sourceCanvas || e.button > 0) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.canvas.setPointerCapture(e.pointerId);
      this.dragStart = this._getNormalizedPoint(e);
      this.draftBox = {
        x: this.dragStart.x,
        y: this.dragStart.y,
        w: 0,
        h: 0,
        mode: this.mode,
      };
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragStart || e.pointerId !== this.activePointerId) return;
      const pt = this._getNormalizedPoint(e);
      this.draftBox = {
        x: Math.min(this.dragStart.x, pt.x),
        y: Math.min(this.dragStart.y, pt.y),
        w: Math.abs(pt.x - this.dragStart.x),
        h: Math.abs(pt.y - this.dragStart.y),
        mode: this.mode,
      };
      this.render();
    });

    const finishDrag = (e) => {
      if (!this.dragStart || e.pointerId !== this.activePointerId) return;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }

      const box = this.draftBox;
      this.dragStart = null;
      this.draftBox = null;
      this.activePointerId = null;

      // Ignore accidental micro-clicks (< 0.8% of canvas dimension)
      if (box && box.w > 0.008 && box.h > 0.008) {
        this.boxes.push(box);
      }
      this.render();
      this.onChange();
    };

    this.canvas.addEventListener('pointerup', finishDrag);
    this.canvas.addEventListener('pointercancel', finishDrag);
  }
}
