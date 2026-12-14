# PixelPure — Release 1 Product Specification

## 1. Product Overview
**PixelPure** is a 100% client-side, zero-upload web application that lets users inspect hidden metadata (EXIF) inside their photos, permanently blur or pixelate sensitive visual details, anonymize revealing filenames, and download a verified clean copy—without a single byte ever leaving their device.

The application is also a Product Management portfolio showcase and features two top-level views:
1. **`PixelPure App`** — The live, functional privacy utility.
2. **`Product Management`** — The complete PM documentation suite (Overview, interactive Story Map, Requirements with 1:1 Use Cases, and FAQs).

### Core Product Promise & Zero-Network Guarantee
* **Zero Uploads:** All parsing, rendering, redaction, and re-encoding happen strictly in the user's browser.
* **Self-Contained Assets:** All scripts (including any EXIF parser) and the 1-click sample photo must be bundled locally inside the repository. After the initial page load, uploading, inspecting, blurring, and exporting a photo must trigger **zero external network requests** (verifiable in Browser DevTools → Network tab).

---

## 2. Visual Direction & Layout
* **Typography:** `Space Grotesk` (with clean system sans-serif fallback) and monospace for metadata values, coordinates, and filenames.
* **Aesthetic:** Clean, modern studio-utility interface. High-contrast neutral surfaces, crisp borders, subtle privacy trust badge (`Local-Only · 0 KB Uploaded`) in the header, and clear visual hierarchy.
* **Navigation:** Top-level header with the **PixelPure** wordmark, trust badge, and a two-tab switcher: **`PixelPure App`** | **`Product Management`**.
* **Responsiveness:** Desktop split-panel workspace; cleanly stacked layout on tablet and mobile viewports.

---

## 3. Tab 1: Live App Experience (`PixelPure App`)

### 3.1 Empty State (Load Photo)
* Centered drag-and-drop zone with a file picker button supporting `JPEG`, `PNG`, and `WebP`.
* Prominent **`Try Sample Photo`** button right below/beside the drop zone so first-time visitors and recruiters can test the full workflow in one click.
* **Edge Cases:**
  * *Unsupported formats (e.g., `.heic`, `.gif`, `.pdf`):* Display a clear inline alert explaining that Release 1 supports `JPEG`, `PNG`, and `WebP` locally, and that native HEIC decoding is planned for Release 2. Do not clear an already-loaded session on error.
  * *Large files (> 25 MB):* Show a non-blocking warning that large images may take a moment to process locally, then proceed without crashing.

### 3.2 Sample Photo Asset Requirement (`PP-2`)
* Bundle a realistic local sample JPEG (e.g., `assets/sample-photo.jpg`) with **real embedded synthetic EXIF bytes**—never fake or hardcoded UI strings.
* Synthetic EXIF data to embed in the sample JPEG:
  * **Filename:** `IMG_20261213_Home_Driveway.jpg`
  * **GPS Coordinates:** Realistic public landmark coordinates (e.g., `49.2827° N, 123.1207° W`)
  * **Camera / Device:** `Apple iPhone 16 Pro` · Lens: `24mm f/1.78`
  * **Capture Timestamp:** `2026-12-13 14:22:08`
* Clicking **`Try Sample Photo`** must feed this bundled file through the **exact same EXIF parser and Canvas export pipeline** as a user-uploaded file.

### 3.3 Workspace (Split View)
Once an image is loaded, display a two-column workspace (stacked on mobile):

#### Left Panel: Interactive Redaction Canvas
* Renders the loaded photo upright (respecting EXIF orientation tags).
* **Toolbar above canvas:**
  * Mode toggle: **`Blur`** | **`Pixelate`**
  * **`Undo`** (removes the most recent redaction box)
  * **`Clear All`** (removes all redaction boxes)
  * **`Replace Photo`** (returns to empty state or opens file picker)
* **Interaction:** Click-and-drag (mouse) or touch-and-drag (mobile) to draw rectangular redaction regions directly over the photo. Show live preview of the blur/pixelate effect inside each drawn box.

#### Right Panel: Metadata X-Ray & Export Controls
1. **Metadata X-Ray Card ("What Apps Can See"):**
   * Plain-English risk breakdown grouped into 4 items:
     * **Location (GPS):** Flagged with a high-visibility warning badge if coordinates exist (display rounded lat/lng); green *"None detected"* badge otherwise.
     * **Device Fingerprint:** Camera/phone make, model, and lens details.
     * **Capture Timestamp:** Original date and time taken.
     * **Filename Clues:** Displays the original filename and flags if it contains dates/words.
   * If no EXIF metadata is present (e.g., a screenshot or already-scrubbed image), display a clear green **"No embedded EXIF detected"** summary while keeping visual blur and safe rename active.
   * Collapsible **"View Raw EXIF Tags"** drawer for technical users.
2. **Safe Rename Control:**
   * Auto-populates a generic, non-identifying filename (e.g., `pixelpure-clean-01.jpg`).
   * Editable text input; automatically sanitizes invalid filename characters and preserves the correct file extension.
3. **Primary CTA:**
   * **`Scrub & Download Clean Photo`**

### 3.4 Local Scrub, Export & Privacy Receipt (`PP-6`)
* Clicking **`Scrub & Download Clean Photo`**:
  1. Creates an offscreen HTML5 `<canvas>` at the image's **full native resolution** (upright orientation).
  2. Draws the image and permanently bakes all blur/pixelate redaction boxes onto the canvas, mapping viewport coordinates accurately to native pixel dimensions.
  3. Exports a fresh blob (`image/jpeg` at `0.92` quality for JPEGs; `image/png` for PNGs; `image/webp` for WebP), which genuinely strips all EXIF, IPTC, and XMP headers.
  4. Triggers a local browser download using the anonymized filename.
  5. Displays a **Before vs. After Privacy Receipt** card/modal summarizing:
     * `GPS Coordinates: Removed ✓` (or `None Present`)
     * `Device & Camera Info: Removed ✓` (or `None Present`)
     * `Visual Redactions: X area(s) permanently baked in ✓`
     * `Filename: [original] → [clean filename] ✓`
     * `File Size: [before] → [after]`
     * `Data Uploaded to Server: 0 KB ✓`

---

## 4. Tab 2: Product Management Showcase (`Product Management`)

Structured on a real enterprise PM documentation format:
* **Header Bar:** Page title **`PixelPure — Product Documentation`**, status badge **`Official`**, and info callout **`Target Release: Release 1 · Dec 2026`**.
* **4 Horizontal Sub-Tabs:**
  1. `Overview`
  2. `Story Map`
  3. `Requirements`
  4. `FAQs`

### 4.1 Sub-Tab 1: `Overview`
Render the following sections cleanly with anchor links (mini table of contents) at the top:

#### Background & Pain Points
* A November 2026 CBC Marketplace investigation testing six popular Canadian apps found that granting photo access exposed far more than visible pixels: Facebook collected exact GPS latitude and longitude on posted images alongside metadata (filenames, timestamps, and camera settings) from photos on the device, while other everyday apps gathered camera lens and device details capable of digital fingerprinting.
* As former Ontario Privacy Commissioner Ann Cavoukian summarized in the report: *"You lack total control."*
* **The Trust Paradox:** Everyday users who want to strip EXIF data or blur a license plate before posting to social media or online marketplaces are forced to choose between complex desktop tools or free "online EXIF remover" websites—which require uploading private photos to unknown third-party servers.

#### Objectives
1. Give users instant visibility into the hidden metadata inside their photos in plain English.
2. Combine metadata scrubbing, visual redaction (blur/pixelate), and filename anonymization into a single 30-second flow.
3. Eliminate server-side trust risk by executing 100% of parsing, editing, and exporting locally in the browser.

#### Out of Scope (Release 1)
1. Batch multi-photo processing and ZIP downloads (deferred to Release 2).
2. Native `.heic` / `.heif` decoding (deferred to Release 2).
3. Aspect-ratio cropping, resizing presets, and automated AI face/license-plate detection (deferred to Release 2).
4. User accounts, cloud storage, or third-party analytics tracking pixels.

#### Prioritization / Impact
| Key Question | Answer |
|---|---|
| **Primary Driver** | User Privacy & Competitive Differentiation (Zero-Upload Client-Side Architecture) |
| **Target Audience & Impact** | Everyday social media users, online marketplace sellers, parents sharing family photos, and privacy-conscious consumers who lack a trustworthy, frictionless prep tool. |
| **Manual Workaround (Acceptable?)** | Users can take screenshots of photos (degrades resolution and still requires a separate blur tool) or use CLI tools like `exiftool` (too technical for everyday users). Not acceptable for mainstream use. |
| **Competition** | Online EXIF removers (require server uploads, ad-heavy) and native OS sharing toggles (inconsistent across platforms, no visual blur or filename scrubbing in one workflow). |
| **Feature Summary** | A zero-login, browser-only web app that surfaces hidden EXIF risks, lets users blur sensitive visual areas, anonymizes filenames, and exports a verified clean image locally. |

#### Solution & Current Functionality
* **Current Functionality:** None (net-new Release 1 launch).
* **Solution:** Static single-page web application hosted on Cloudflare Pages that runs local binary EXIF parsing and HTML5 Canvas re-encoding entirely on the user's device.

#### Dependencies / Technical Risks
1. **Coordinate Accuracy on Responsive Canvases:** Blur boxes drawn on a scaled-down viewport must map accurately to native image pixel dimensions on export.
2. **EXIF Orientation Tags:** Portrait phone photos rely on EXIF orientation flags; Canvas re-encoding must render upright pixels before stripping the tag so exported photos are not rotated sideways.
3. **Sample Photo Authenticity:** The 1-click sample photo must contain real embedded EXIF bytes (synthetic GPS/camera data) parsed by the exact same code path as user uploads—never hardcoded UI text.

#### Outstanding Questions / Decisions
1. *Default Export Format:* Export JPEGs as `image/jpeg` (0.92 quality) and PNGs as `image/png` to avoid unnecessary file size bloat. **(Decided)**
2. *Zero-Network Purity:* Bundle any EXIF parsing script locally rather than loading from a third-party CDN so DevTools stays completely quiet during use. **(Decided)**

#### Helpful Links
* CBC Marketplace Investigation (Nov. 2026): `https://www.cbc.ca/news/canada/app-data-privacy-9.7417814`
* Live PixelPure App (switches to Tab 1)

---

### 4.2 Sub-Tab 2: `Story Map`
Render a visual 4-column Story Map (**Activities → User Steps → Details**) with a prominent horizontal **`─── Release 1 MVP Cut Line ───`**.

* **Interactive Traceability:** Every Release 1 card (`PP-1` through `PP-6`) must be clickable and navigate directly to its corresponding `UC` sub-tab (`UC 1` through `UC 6`) inside **Requirements**.

| Activity | 1. Load Photo | 2. Inspect Hidden Data | 3. Redact & Prep | 4. Scrub & Export |
|---|---|---|---|---|
| **User Step** | Select a local photo or try a sample | Understand what apps can harvest | Hide visual details & scrub filename | Strip metadata locally & verify |
| **Release 1 (MVP)** | **`PP-1` (`UC 1`):** Upload local JPEG, PNG, or WebP<br>**`PP-2` (`UC 2`):** Load 1-click sample photo with realistic EXIF | **`PP-3` (`UC 3`):** View plain-English Metadata X-Ray (GPS, device, timestamp, filename) | **`PP-4` (`UC 4`):** Draw blur/pixelate boxes with Undo & Clear<br>**`PP-5` (`UC 5`):** Auto-anonymize filename with manual edit | **`PP-6` (`UC 6`):** Local Canvas scrub, clean download & Privacy Receipt |
| **Release 2+ (Cut)** | Batch upload & HEIC native decoding | Interactive map pin showing GPS exposure | Aspect-ratio crop/resize & auto face/plate blur | Batch ZIP export & downloadable audit log |

---

### 4.3 Sub-Tab 3: `Requirements`
Render a horizontal sub-tab bar: **`Summary`** | **`UC 1`** | **`UC 2`** | **`UC 3`** | **`UC 4`** | **`UC 5`** | **`UC 6`**.

#### `Summary` Table
| Use Case # | Ticket ID | Use Case Description |
|---|---|---|
| UC 1 | PP-1 | Local Photo Upload (JPEG, PNG, WebP) |
| UC 2 | PP-2 | 1-Click Sample Photo with Realistic Synthetic EXIF |
| UC 3 | PP-3 | Plain-English Metadata X-Ray |
| UC 4 | PP-4 | Visual Privacy Redaction (Blur / Pixelate) |
| UC 5 | PP-5 | Safe Filename Anonymization |
| UC 6 | PP-6 | Local Scrub, Clean Download & Privacy Receipt |

#### Individual Use Case Tabs (`UC 1` – `UC 6`)
Each tab displays two structured tables: **Header (`Ticket ID`, `User Story`)** and **Specification (`Identification`, `Scenario Description`)**.

##### `UC 1` (`PP-1`) — Local Photo Upload
* **User Story:** As a privacy-conscious user, I want to drag-and-drop or browse for a local photo so that I can inspect and clean it without uploading it to a server.
* **Identification:** Title: Local Photo Upload | Goal: Load a supported local image into the browser workspace | Actor: End User
* **Pre-conditions:** User is on the PixelPure App tab in a modern desktop or mobile browser.
* **Post-conditions:** Image renders upright on the workspace canvas and triggers local metadata parsing.
* **Scenario:** 1. User drags a file onto the drop zone (or clicks Browse). 2. App validates file type (`JPEG`, `PNG`, `WebP`). 3. App reads the file locally via `FileReader` / `ObjectURL` and opens the workspace.
* **Acceptance Criteria:** 1. Accepts `.jpg`, `.jpeg`, `.png`, and `.webp` files via drag-and-drop or file picker. 2. Unsupported file types display a clear inline error without clearing an existing session. 3. Zero network requests are fired when loading the file. 4. Users can return to the main upload screen to start over (resetting the current workspace) at any time.

##### `UC 2` (`PP-2`) — 1-Click Sample Photo
* **User Story:** As a first-time visitor or reviewer, I want to load a pre-packaged sample photo in one click so that I can test PixelPure immediately without using a personal image.
* **Identification:** Title: 1-Click Sample Photo | Goal: Demonstrate full metadata X-Ray and scrubbing flow with zero friction | Actor: First-Time Visitor / Hiring Manager
* **Pre-conditions:** User is on the empty state or clicks "Try Sample Photo."
* **Post-conditions:** Sample JPEG containing real synthetic EXIF tags (GPS, camera make/model, lens, timestamp, and revealing filename `IMG_20261213_Home_Driveway.jpg`) loads into the workspace.
* **Scenario:** 1. User clicks `Try Sample Photo`. 2. App loads the bundled local sample asset and runs it through the standard EXIF parser. 3. User sees live risk flags and can blur, rename, and export normally.
* **Acceptance Criteria:** 1. Sample photo triggers the exact same parsing and export pipeline as a user-uploaded file. 2. Metadata X-Ray populates all 4 risk categories (GPS, Device, Timestamp, Filename) on the sample image. 3. Users can return to the main upload screen to start over after testing the sample photo.

##### `UC 3` (`PP-3`) — Plain-English Metadata X-Ray
* **User Story:** As a user, I want to see hidden metadata translated into clear privacy risks so that I understand what apps could collect if I shared the original file.
* **Identification:** Title: Metadata X-Ray | Goal: Surface embedded EXIF and filename risks in plain language | Actor: End User
* **Pre-conditions:** A supported image or sample photo is loaded in the workspace.
* **Post-conditions:** Metadata panel displays risk status badges and extracted values for GPS, Device/Lens, Timestamp, and Filename.
* **Scenario:** 1. App parses binary EXIF tags locally. 2. Panel flags GPS coordinates in high-visibility warning styling if present, alongside camera/lens model, capture date, and original filename. 3. Optional toggle reveals the raw EXIF tag list for technical users.
* **Acceptance Criteria:** 1. Displays GPS latitude/longitude (rounded clearly), device make/model/lens, capture date/time, and original filename when present. 2. Gracefully displays "No embedded EXIF detected" if the file has no metadata, without throwing errors. 3. Includes a collapsible "View Raw Tags" drawer for power users. 4. Allows users to toggle Remove or Keep independently for GPS, Device Fingerprint, and Capture Timestamp.

##### `UC 4` (`PP-4`) — Visual Privacy Redaction
* **User Story:** As a user, I want to draw blur or pixelate boxes over faces, license plates, or addresses so that sensitive visual details are permanently obscured before sharing.
* **Identification:** Title: Visual Privacy Redaction | Goal: Obscure user-selected regions on the photo | Actor: End User
* **Pre-conditions:** An image is loaded in the workspace canvas.
* **Post-conditions:** One or more redaction regions are previewed on canvas and queued to be permanently baked into the exported pixels.
* **Scenario:** 1. User selects `Blur` or `Pixelate` mode. 2. User clicks/touches and drags to draw a rectangle over a sensitive area. 3. User can draw multiple boxes, click `Undo` to remove the last box, or `Clear All` to reset.
* **Acceptance Criteria:** 1. Supports mouse and touch drag-to-draw redaction boxes. 2. Supports both `Blur` and `Pixelate` styles, plus `Undo` and `Clear All`. 3. Exported redactions align accurately with the previewed areas regardless of screen size or image resolution.

##### `UC 5` (`PP-5`) — Safe Filename Anonymization
* **User Story:** As a user, I want revealing filenames automatically replaced with a generic name so that apps and recipients cannot infer dates, locations, or context from the filename.
* **Identification:** Title: Safe Filename Anonymization | Goal: Strip identifying clues from the exported filename | Actor: End User
* **Pre-conditions:** An image is loaded in the workspace.
* **Post-conditions:** Exported file downloads with the anonymized (or user-customized) filename and appropriate extension.
* **Scenario:** 1. App automatically proposes a clean filename (e.g., `pixelpure-clean-01.jpg`). 2. User may keep the default or type a custom safe name. 3. App sanitizes invalid filesystem characters before download.
* **Acceptance Criteria:** 1. Auto-generates a non-identifying default filename on every upload. 2. Allows manual editing or keeping the original filename via a toggle while preserving the correct file extension automatically.

##### `UC 6` (`PP-6`) — Local Scrub, Export & Privacy Receipt
* **User Story:** As a user, I want to download a metadata-free copy of my photo with a clear verification summary so that I feel confident sharing it.
* **Identification:** Title: Local Scrub & Privacy Receipt | Goal: Permanently strip metadata, bake redactions, download locally, and confirm results | Actor: End User
* **Pre-conditions:** An image is loaded in the workspace (with or without blur boxes).
* **Post-conditions:** Clean image is downloaded to the user's device and a Before vs. After Privacy Receipt is displayed.
* **Scenario:** 1. User clicks `Scrub & Download Clean Photo`. 2. App renders the original image + redactions onto an offscreen HTML5 `<canvas>` at native resolution and exports a fresh blob. 3. Browser downloads the clean file and displays the Privacy Receipt showing what was stripped and confirming `0 KB uploaded`.
* **Acceptance Criteria:** 1. With default Remove settings, re-uploading the exported file into PixelPure confirms 0 GPS, camera, and timestamp EXIF tags remain; any categories toggled to Keep are accurately preserved. 2. Exported image maintains upright orientation and permanently bakes in all blur/pixelate regions. 3. Privacy Receipt displays accurate Before vs. After status and file size comparison.

---

### 4.4 Sub-Tab 4: `FAQs` (Expandable Accordions)
1. **How can I verify that my photo never leaves my device?**
   Open your browser's Developer Tools (Network tab)—or even disconnect from Wi-Fi after the page loads—and run a photo through PixelPure. You will see 0 KB of outgoing network traffic during inspection, blurring, and export.
2. **Why not just take a screenshot of my photo instead?**
   Screenshots reduce image resolution, alter aspect ratios, still require a separate app to blur faces or license plates, and often leave identifying screenshot timestamps in the filename.
3. **Does blurring actually destroy the underlying pixels?**
   Yes. When you export, PixelPure flattens your blur or pixelate boxes directly onto a brand-new image canvas. The original pixels underneath are permanently overwritten, not stored as removable layers.
4. **Why aren't iPhone `.heic` photos supported yet?**
   Supporting `.heic` 100% locally in the browser requires bundling a heavy multi-megabyte WebAssembly decoder. To keep Release 1 fast and lightweight, `.heic` decoding is scoped for Release 2 on the Story Map.