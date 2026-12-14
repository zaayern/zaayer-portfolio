# PixelPure — Engineering & Workspace Guardrails

## 1. Architecture & Hosting Constraints
* **Static Only:** Build as a 100% static web application (vanilla HTML, CSS, and modern ES Modules—or a lightweight static Vite build) that deploys cleanly to **GitHub + Cloudflare Pages** with zero backend server, zero serverless functions, and zero database.
* **Zero-Network Privacy Guarantee:** After the initial page load, loading, parsing, redacting, and exporting an image MUST trigger **0 external network requests**.
  * Bundle any EXIF parsing logic locally in the repository (do NOT rely on runtime third-party CDNs for parsing).
  * Bundle the 1-click sample JPEG (`assets/sample-photo.jpg`) locally with real embedded synthetic EXIF metadata (GPS, camera make/model, lens, timestamp). Never hardcode fake EXIF text in the UI.
* **No Tracking:** Do not include Google Analytics, telemetry scripts, or external tracking pixels.

## 2. Code Quality & UX Standards
* **Source of Truth:** Always follow `SPEC.md` for all features, edge cases, and Product Management documentation copy. Do not invent placeholder text for the Product Management tab—use the exact content from `SPEC.md`.
* **Coordinate & Orientation Accuracy:**
  * Ensure blur/pixelate boxes drawn on a responsive scaled canvas map accurately to the image's full native resolution on export.
  * Ensure EXIF orientation is respected so portrait photos export upright after metadata is stripped.
* **Visual Polish:** Clean, modern studio-utility design using `Space Grotesk` (with system sans-serif fallback) and monospace for metadata/filenames. Fully responsive on desktop and mobile.
* **Interactive PM Traceability:** Clicking any Release 1 Story Map card (`PP-1` through `PP-6`) must switch to the `Requirements` sub-tab and activate the matching `UC 1`–`UC 6` tab.

## 3. Workflow & Verification Rules
* **Plan First:** Before writing code for a new milestone, read `SPEC.md` and present a concise Implementation Plan for approval.
* **Browser Verification:** After building, launch the app in the built-in browser and verify:
  1. Clicking **`Try Sample Photo`** populates all 4 Metadata X-Ray categories (GPS, Device, Timestamp, Filename) from real EXIF bytes.
  2. Drawing `Blur` and `Pixelate` boxes, using `Undo` / `Clear All`, and exporting produces a clean downloaded image.
  3. Re-uploading the exported image into PixelPure confirms **0 EXIF tags remain** ("No embedded EXIF detected").
  4. All 4 sub-tabs under **`Product Management`** render cleanly, and clicking Story Map cards (`PP-1`–`PP-6`) jumps to the matching `UC` tab.
  5. Zero console errors and zero external network requests during photo processing.