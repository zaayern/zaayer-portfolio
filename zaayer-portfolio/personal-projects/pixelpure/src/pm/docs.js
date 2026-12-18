/**
 * Product Management Documentation Showcase
 * Renders Overview, Story Map (with PP-1..PP-6 -> UC 1..UC 6 traceability),
 * Requirements (Summary + UC 1..UC 6), and FAQs using exact specification copy.
 */

import { trackPmSpecTabClicked } from '../analytics/posthog.js';

const USE_CASES = [
  {
    id: 'uc1',
    ucLabel: 'UC 1',
    ticket: 'PP-1',
    shortDesc: 'Local Photo Upload (JPEG, PNG, WebP)',
    title: 'Local Photo Upload',
    goal: 'Load a supported local image into the browser workspace',
    actor: 'End User',
    userStory:
      'As a privacy-conscious user, I want to drag-and-drop or browse for a local photo so that I can inspect and clean it without uploading it to a server.',
    pre: 'User is on the PixelPure App tab in a modern desktop or mobile browser.',
    post: 'Image renders upright on the workspace canvas and triggers local metadata parsing.',
    scenario: [
      'User drags a file onto the drop zone (or clicks Browse).',
      'App validates file type (JPEG, PNG, WebP).',
      'App reads the file locally via FileReader / ObjectURL and opens the workspace.',
    ],
    acceptance: [
      'Accepts .jpg, .jpeg, .png, and .webp files via drag-and-drop or file picker.',
      'Unsupported file types display a clear inline error without clearing an existing session.',
      'Zero network requests are fired when loading the file.',
      'Users can return to the main upload screen to start over (resetting the current workspace) at any time.',
    ],
  },
  {
    id: 'uc2',
    ucLabel: 'UC 2',
    ticket: 'PP-2',
    shortDesc: '1-Click Sample Photo with Realistic Synthetic EXIF',
    title: '1-Click Sample Photo',
    goal: 'Demonstrate full metadata X-Ray and scrubbing flow with zero friction',
    actor: 'First-Time Visitor / Hiring Manager',
    userStory:
      'As a first-time visitor or reviewer, I want to load a pre-packaged sample photo in one click so that I can test PixelPure immediately without using a personal image.',
    pre: 'User is on the empty state or clicks "Try Sample Photo."',
    post: 'Sample JPEG containing real synthetic EXIF tags (GPS, camera make/model, lens, timestamp, and revealing filename IMG_20261213_Home_Driveway.jpg) loads into the workspace.',
    scenario: [
      'User clicks Try Sample Photo.',
      'App loads the bundled local sample asset and runs it through the standard EXIF parser.',
      'User sees live risk flags and can blur, rename, and export normally.',
    ],
    acceptance: [
      'Sample photo triggers the exact same parsing and export pipeline as a user-uploaded file.',
      'Metadata X-Ray populates all 4 risk categories (GPS, Device, Timestamp, Filename) on the sample image.',
      'Users can return to the main upload screen to start over after testing the sample photo.',
    ],
  },
  {
    id: 'uc3',
    ucLabel: 'UC 3',
    ticket: 'PP-3',
    shortDesc: 'Plain-English Metadata X-Ray',
    title: 'Metadata X-Ray',
    goal: 'Surface embedded EXIF and filename risks in plain language',
    actor: 'End User',
    userStory:
      'As a user, I want to see hidden metadata translated into clear privacy risks so that I understand what apps could collect if I shared the original file.',
    pre: 'A supported image or sample photo is loaded in the workspace.',
    post: 'Metadata X-Ray displays plain-English risk rows for GPS, Device, Timestamp, and Filename.',
    scenario: [
      'App parses binary EXIF bytes locally.',
      'App displays GPS coordinates, camera/lens model, capture date, and original filename, with per-category Remove | Keep toggles for each EXIF group.',
      'Optional toggle reveals the raw EXIF tag list for technical users.',
    ],
    acceptance: [
      'Displays GPS latitude/longitude (rounded clearly), device make/model/lens, capture date/time, and original filename when present.',
      'Gracefully displays "No embedded EXIF detected" if the file has no metadata, without throwing errors.',
      'Includes a collapsible "View Raw Tags" drawer for power users.',
      'Allows users to toggle Remove or Keep independently for GPS, Device Fingerprint, and Capture Timestamp.',
    ],
  },
  {
    id: 'uc4',
    ucLabel: 'UC 4',
    ticket: 'PP-4',
    shortDesc: 'Visual Privacy Redaction (Blur / Pixelate)',
    title: 'Visual Privacy Redaction',
    goal: 'Obscure user-selected regions on the photo',
    actor: 'End User',
    userStory:
      'As a user, I want to draw blur or pixelate boxes over faces, license plates, or addresses so that sensitive visual details are permanently obscured before sharing.',
    pre: 'An image is loaded in the workspace canvas.',
    post: 'One or more redaction regions are previewed on canvas and queued to be permanently baked into the exported pixels.',
    scenario: [
      'User selects Blur or Pixelate mode.',
      'User clicks/touches and drags to draw a rectangle over a sensitive area.',
      'User can draw multiple boxes, click Undo to remove the last box, or Clear All to reset.',
    ],
    acceptance: [
      'Supports mouse and touch drag-to-draw redaction boxes.',
      'Supports both Blur and Pixelate styles, plus Undo and Clear All.',
      'Exported redactions align accurately with the previewed areas regardless of screen size or image resolution.',
    ],
  },
  {
    id: 'uc5',
    ucLabel: 'UC 5',
    ticket: 'PP-5',
    shortDesc: 'Safe Filename Anonymization',
    title: 'Safe Filename Anonymization',
    goal: 'Strip identifying clues from the exported filename',
    actor: 'End User',
    userStory:
      'As a user, I want revealing filenames automatically replaced with a generic name so that apps and recipients cannot infer dates, locations, or context from the filename.',
    pre: 'An image is loaded in the workspace.',
    post: 'Exported file downloads with the anonymized (or user-customized) filename and appropriate extension.',
    scenario: [
      'App automatically proposes a clean filename (e.g., pixelpure-clean-01.jpg).',
      'User may keep the default, type a custom safe name, or toggle "Keep original filename" to preserve the original name.',
      'App sanitizes invalid filesystem characters before download.',
    ],
    acceptance: [
      'Auto-generates a non-identifying default filename on every upload.',
      'Allows manual editing or keeping the original filename via a toggle while preserving the correct file extension automatically.',
    ],
  },
  {
    id: 'uc6',
    ucLabel: 'UC 6',
    ticket: 'PP-6',
    shortDesc: 'Local Scrub, Clean Download & Privacy Receipt',
    title: 'Local Scrub & Privacy Receipt',
    goal: 'Permanently strip metadata, bake redactions, download locally, and confirm results',
    actor: 'End User',
    userStory:
      'As a user, I want to download a metadata-free copy of my photo with a clear verification summary so that I feel confident sharing it.',
    pre: 'An image is loaded in the workspace (with or without blur boxes).',
    post: 'Clean image is downloaded to the user\'s device and a Before vs. After Privacy Receipt is displayed.',
    scenario: [
      'User clicks Scrub & Download Clean Photo.',
      'App renders the original image + redactions onto an offscreen HTML5 <canvas> at native resolution, strips all metadata by default, and selectively preserves only the EXIF categories the user toggled to Keep.',
      'Browser downloads the clean file and displays the Privacy Receipt showing what was stripped and confirming 0 KB uploaded.',
    ],
    acceptance: [
      'With default Remove settings, re-uploading the exported file into PixelPure confirms 0 GPS, camera, and timestamp EXIF tags remain; any categories toggled to Keep are accurately preserved.',
      'Exported image maintains upright orientation and permanently bakes in all blur/pixelate regions.',
      'Privacy Receipt displays accurate Before vs. After status and file size comparison.',
    ],
  },
  {
    id: 'uc7',
    ucLabel: 'UC 7',
    ticket: 'PP-7',
    release: 'Release 1.1',
    releaseStatus: 'Release 1.1',
    shortDesc: 'Privacy-First Analytics Instrumentation (Cookie-Free PostHog)',
    title: 'Privacy-First Analytics Instrumentation',
    goal: 'Measure product adoption without compromising local-only privacy',
    actor: 'Product Manager',
    userStory:
      'As a Product Manager, I want cookie-free, zero-PII product analytics integrated into PixelPure so that I can measure adoption without compromising our local-only privacy promise.',
    pre: 'PixelPure is deployed with the PostHog analytics wrapper configured in memory-only persistence mode.',
    post: 'Anonymous, cookie-free analytics initialize silently without storing cookies, localStorage identifiers, or user PII, and fail gracefully when blocked.',
    scenario: [
      'App initializes PostHog using memory persistence (zero cookies or persistent browser storage).',
      'Session replay and autocapture are disabled by default.',
      'No filenames, image data, or raw EXIF/GPS metadata are attached to outgoing events.',
    ],
    acceptance: [
      'Cookie-free PostHog setup (memory persistence), session replay & autocapture disabled, zero PII (no filenames, images, or raw EXIF/GPS data sent).',
    ],
  },
  {
    id: 'uc8',
    ucLabel: 'UC 8',
    ticket: 'PP-8',
    release: 'Release 1.1',
    releaseStatus: 'Release 1.1',
    shortDesc: 'Core Activation Funnel & Event Taxonomy (object_action)',
    title: 'Core Activation Funnel & Event Taxonomy',
    goal: 'Measure end-to-end activation, time-to-convert, and drop-off by file format',
    actor: 'Product Manager',
    userStory:
      'As a Product Manager, I want intentional object_action events tracked across the core user journey so that I can measure end-to-end activation, time-to-convert, and drop-off by file format.',
    pre: 'Privacy-first PostHog analytics (PP-7) are active in production.',
    post: 'Key activation events fire with minimal non-PII properties and populate a saved PostHog conversion funnel.',
    scenario: [
      'User lands on PixelPure (Pageview) and uploads or loads a sample photo (photo_uploaded with file_type).',
      'Metadata X-Ray renders (metadata_viewed with has_gps_data).',
      'User downloads the clean image (photo_downloaded with tags_removed_count) or navigates PM docs (pm_spec_tab_clicked).',
      'Product Manager reviews conversion rate and median time-to-convert in a saved PostHog funnel.',
    ],
    acceptance: [
      'Track Pageview → photo_uploaded (file_type) → metadata_viewed (has_gps_data) → photo_downloaded (tags_removed_count), plus pm_spec_tab_clicked; visualize conversion rate and median time-to-convert in a saved PostHog funnel.',
    ],
  },
  {
    id: 'uc9',
    ucLabel: 'UC 9',
    ticket: 'PP-9',
    release: 'Release 1.1',
    releaseStatus: 'Release 1.1',
    shortDesc: 'Decoupled Releases via Remote Feature Flags (show-privacy-banner)',
    title: 'Decoupled Releases via Remote Feature Flags',
    goal: 'Enable phased rollouts and instant UI kill-switch toggles without redeploying code',
    actor: 'Product Manager',
    userStory:
      'As a Product Manager, I want to gate UI elements behind remote feature flags so that I can run phased rollouts and instantly toggle features off without a code redeployment.',
    pre: 'PostHog feature flag "show-privacy-banner" is configured in the PostHog dashboard and subscribed to by the app.',
    post: 'Top privacy announcement banner renders cleanly when enabled and hides with zero layout shift when disabled or blocked.',
    scenario: [
      'App subscribes to the remote PostHog flag "show-privacy-banner" via onFeatureFlags().',
      'Banner remains hidden until the flag evaluates to true, preventing layout shift when off.',
      'Product Manager toggles the flag off in PostHog to verify instant kill-switch behavior in production without redeploying.',
    ],
    acceptance: [
      'Gate the top privacy announcement banner behind the PostHog flag "show-privacy-banner", render cleanly with zero layout shift when off, and verify instant kill-switch toggling in production without redeploying.',
    ],
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderOverview(onSwitchToApp) {
  const wrap = document.createElement('div');
  wrap.className = 'pm-doc-card';
  wrap.innerHTML = `
    <nav class="pm-toc" aria-label="Overview Sections">
      <a href="#pm-background">Background &amp; Pain Points</a>
      <a href="#pm-objectives">Objectives</a>
      <a href="#pm-out-of-scope">Out of Scope</a>
      <a href="#pm-prioritization">Prioritization / Impact</a>
      <a href="#pm-solution">Solution &amp; Technical Risks</a>
      <a href="#pm-decisions">Questions / Decisions</a>
      <a href="#pm-links">Helpful Links</a>
    </nav>

    <section id="pm-background" class="pm-section">
      <h2>Background &amp; Pain Points</h2>
      <ul>
        <li>A November 2026 CBC Marketplace investigation testing six popular Canadian apps found that granting photo access exposed far more than visible pixels: Facebook collected exact GPS latitude and longitude on posted images alongside metadata (filenames, timestamps, and camera settings) from photos on the device, while other everyday apps gathered camera lens and device details capable of digital fingerprinting.</li>
        <li>As former Ontario Privacy Commissioner Ann Cavoukian summarized in the report: <em>"You lack total control."</em></li>
        <li><strong>The Trust Paradox:</strong> Everyday users who want to strip EXIF data or blur a license plate before posting to social media or online marketplaces are forced to choose between complex desktop tools or free "online EXIF remover" websites—which require uploading private photos to unknown third-party servers.</li>
      </ul>
    </section>

    <section id="pm-objectives" class="pm-section">
      <h2>Objectives</h2>
      <ol>
        <li>Give users instant visibility into the hidden metadata inside their photos in plain English.</li>
        <li>Combine metadata scrubbing, visual redaction (blur/pixelate), and filename anonymization into a single 30-second flow.</li>
        <li>Eliminate server-side trust risk by executing 100% of parsing, editing, and exporting locally in the browser.</li>
      </ol>
    </section>

    <section id="pm-out-of-scope" class="pm-section">
      <h2>Out of Scope (Release 1)</h2>
      <ol>
        <li>Batch multi-photo processing and ZIP downloads (deferred to Release 2).</li>
        <li>Native <code>.heic</code> / <code>.heif</code> decoding (deferred to Release 2).</li>
        <li>Aspect-ratio cropping, resizing presets, and automated AI face/license-plate detection (deferred to Release 2).</li>
        <li>User accounts or cloud storage.</li>
      </ol>
    </section>

    <section id="pm-prioritization" class="pm-section">
      <h2>Prioritization / Impact</h2>
      <div class="pm-table-wrap">
        <table class="pm-table">
          <tbody>
            <tr>
              <th>Primary Driver</th>
              <td>User Privacy &amp; Competitive Differentiation (Zero-Upload Client-Side Architecture)</td>
            </tr>
            <tr>
              <th>Target Audience &amp; Impact</th>
              <td>Everyday social media users, online marketplace sellers, parents sharing family photos, and privacy-conscious consumers who lack a trustworthy, frictionless prep tool.</td>
            </tr>
            <tr>
              <th>Manual Workaround (Acceptable?)</th>
              <td>Users can take screenshots of photos (degrades resolution and still requires a separate blur tool) or use CLI tools like <code>exiftool</code> (too technical for everyday users). Not acceptable for mainstream use.</td>
            </tr>
            <tr>
              <th>Competition</th>
              <td>Online EXIF removers (require server uploads, ad-heavy) and native OS sharing toggles (inconsistent across platforms, no visual blur or filename scrubbing in one workflow).</td>
            </tr>
            <tr>
              <th>Feature Summary</th>
              <td>A zero-login, browser-only web app that surfaces hidden EXIF risks, lets users blur sensitive visual areas, anonymizes filenames, and exports a verified clean image locally.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="pm-solution" class="pm-section">
      <h2>Solution &amp; Dependencies / Technical Risks</h2>
      <p><strong>Solution:</strong> Static single-page web application hosted on Cloudflare Pages that runs local binary EXIF parsing and HTML5 Canvas re-encoding entirely on the user's device.</p>
      <ol>
        <li><strong>Coordinate Accuracy on Responsive Canvases:</strong> Blur boxes drawn on a scaled-down viewport must map accurately to native image pixel dimensions on export.</li>
        <li><strong>EXIF Orientation Tags:</strong> Portrait phone photos rely on EXIF orientation flags; Canvas re-encoding must render upright pixels before stripping the tag so exported photos are not rotated sideways.</li>
        <li><strong>Sample Photo Authenticity:</strong> The 1-click sample photo must contain real embedded EXIF bytes (synthetic GPS/camera data) parsed by the exact same code path as user uploads—never hardcoded UI text.</li>
      </ol>
    </section>

    <section id="pm-decisions" class="pm-section">
      <h2>Outstanding Questions / Decisions</h2>
      <ol>
        <li><em>Default Export Format:</em> Export JPEGs as <code>image/jpeg</code> (0.92 quality) and PNGs as <code>image/png</code> to avoid unnecessary file size bloat. <strong>(Decided)</strong></li>
        <li><em>Zero Photo/EXIF Network Traffic:</em> Bundle any EXIF parsing script locally rather than loading from a third-party CDN so zero photo bytes or EXIF metadata ever leave the device. <strong>(Decided)</strong></li>
      </ol>
    </section>

    <section id="pm-links" class="pm-section">
      <h2>Helpful Links</h2>
      <ul>
        <li>CBC Marketplace Investigation (Nov. 2026): <a href="https://www.cbc.ca/news/canada/app-data-privacy-9.7417814" target="_blank" rel="noopener noreferrer">cbc.ca/news/canada/app-data-privacy-9.7417814</a></li>
        <li><a id="pm-go-app" class="pm-inline-link" href="https://pixelpure.zaayer.me/" target="_blank" rel="noopener noreferrer">Live PixelPure App ↗</a></li>
      </ul>
    </section>
  `;

  return wrap;
}

function renderStoryMap(onSelectUc) {
  const wrap = document.createElement('div');
  wrap.className = 'pm-doc-card';
  wrap.innerHTML = `
    <div class="story-map-topbar">
      <p class="story-map-hint">
        Click any shipped card (<code>PP-1</code> through <code>PP-9</code>) to jump directly to its matching Use Case in <strong>Requirements</strong>.
      </p>
      <div class="story-map-legend" aria-label="Story map legend">
        <span class="legend-item"><span class="legend-swatch is-activity"></span>Activity</span>
        <span class="legend-item"><span class="legend-swatch is-task"></span>Task</span>
        <span class="legend-item"><span class="legend-swatch is-story"></span>Release 1</span>
        <span class="legend-item"><span class="legend-swatch is-story-v11"></span>Release 1.1</span>
        <span class="legend-item"><span class="legend-swatch is-planned"></span>Planned</span>
      </div>
    </div>

    <div class="story-map-wrap">
      <div class="story-map-matrix">
        <div class="sm-row is-stretch">
          <div class="sm-row-label is-activity">Activity<span>User goal</span></div>
          <div class="sm-col-header">1. Load Photo</div>
          <div class="sm-col-header">2. Inspect Hidden Data</div>
          <div class="sm-col-header">3. Redact &amp; Prep</div>
          <div class="sm-col-header">4. Scrub &amp; Export</div>
          <div class="sm-col-header">5. Analytics &amp; Controls<span class="sm-col-tag">Internal</span></div>
        </div>

        <div class="sm-row is-stretch">
          <div class="sm-row-label is-task">Task<span>Key step</span></div>
          <div class="sm-step">Select a local photo or try a sample</div>
          <div class="sm-step">Understand what apps can harvest</div>
          <div class="sm-step">Hide visual details &amp; scrub filename</div>
          <div class="sm-step">Strip metadata locally &amp; verify</div>
          <div class="sm-step">Measure adoption &amp; manage releases</div>
        </div>

        <div class="sm-row">
          <div class="sm-row-label is-stories">Stories<span>Release 1</span></div>
          <div class="sm-cards">
            <button class="sm-card" type="button" data-uc="uc1">
              <span class="sm-card-id">PP-1 (UC 1)</span>
              <div>Upload local JPEG, PNG, or WebP</div>
            </button>
            <button class="sm-card" type="button" data-uc="uc2">
              <span class="sm-card-id">PP-2 (UC 2)</span>
              <div>Load 1-click sample photo with realistic EXIF</div>
            </button>
          </div>

          <div class="sm-cards">
            <button class="sm-card" type="button" data-uc="uc3">
              <span class="sm-card-id">PP-3 (UC 3)</span>
              <div>View Metadata X-Ray &amp; toggle Remove/Keep per EXIF category</div>
            </button>
          </div>

          <div class="sm-cards">
            <button class="sm-card" type="button" data-uc="uc4">
              <span class="sm-card-id">PP-4 (UC 4)</span>
              <div>Draw blur/pixelate boxes with Undo &amp; Clear</div>
            </button>
            <button class="sm-card" type="button" data-uc="uc5">
              <span class="sm-card-id">PP-5 (UC 5)</span>
              <div>Auto-anonymize filename or toggle Keep Original</div>
            </button>
          </div>

          <div class="sm-cards">
            <button class="sm-card" type="button" data-uc="uc6">
              <span class="sm-card-id">PP-6 (UC 6)</span>
              <div>Local Canvas scrub, clean download &amp; Privacy Receipt</div>
            </button>
          </div>

          <div class="sm-cell-empty" aria-hidden="true"></div>
        </div>

        <div class="sm-cut-line" role="separator">Release 1 MVP Cut Line</div>

        <div class="sm-row">
          <div class="sm-row-label is-stories-v11">Stories<span>Release 1.1</span></div>
          <div class="sm-cell-empty" aria-hidden="true"></div>
          <div class="sm-cell-empty" aria-hidden="true"></div>
          <div class="sm-cell-empty" aria-hidden="true"></div>
          <div class="sm-cell-empty" aria-hidden="true"></div>
          <div class="sm-cards">
            <button class="sm-card is-v11" type="button" data-uc="uc7">
              <span class="sm-card-id">PP-7 (UC 7)</span>
              <div>Privacy-First Analytics Instrumentation (cookie-free PostHog, zero PII)</div>
            </button>
            <button class="sm-card is-v11" type="button" data-uc="uc8">
              <span class="sm-card-id">PP-8 (UC 8)</span>
              <div>Core Activation Funnel &amp; Event Taxonomy (<code>object_action</code>)</div>
            </button>
            <button class="sm-card is-v11" type="button" data-uc="uc9">
              <span class="sm-card-id">PP-9 (UC 9)</span>
              <div>Decoupled Releases via Remote Feature Flags (<code>show-privacy-banner</code>)</div>
            </button>
          </div>
        </div>

        <div class="sm-cut-line is-v11" role="separator">Release 1.1 Cut Line</div>

        <div class="sm-row is-stretch">
          <div class="sm-row-label is-planned">Planned<span>Release 2+</span></div>
          <div class="sm-card-r2"><strong>Release 2+:</strong> Batch upload &amp; HEIC native decoding</div>
          <div class="sm-card-r2"><strong>Release 2+:</strong> Interactive map pin showing GPS exposure</div>
          <div class="sm-card-r2"><strong>Release 2+:</strong> Aspect-ratio crop/resize &amp; auto face/plate blur</div>
          <div class="sm-card-r2"><strong>Release 2+:</strong> Batch ZIP export &amp; downloadable audit log</div>
          <div class="sm-cell-empty" aria-hidden="true"></div>
        </div>
      </div>
    </div>
  `;

  wrap.querySelectorAll('.sm-card[data-uc]').forEach((btn) => {
    btn.addEventListener('click', () => onSelectUc(btn.dataset.uc));
  });

  return wrap;
}

function renderRequirements(activeUcId, onSelectUc) {
  const wrap = document.createElement('div');
  wrap.className = 'pm-doc-card';

  const tabsHtml = [
    `<button class="uc-tab ${activeUcId === 'summary' ? 'is-active' : ''}" type="button" data-uc="summary">Summary</button>`,
    ...USE_CASES.map(
      (uc) =>
        `<button class="uc-tab ${activeUcId === uc.id ? 'is-active' : ''}" type="button" data-uc="${uc.id}">${uc.ucLabel}</button>`
    ),
  ].join('');

  let bodyHtml = '';
  if (activeUcId === 'summary') {
    const rows = USE_CASES.map(
      (uc) => `
      <tr>
        <td><button class="pm-inline-link" type="button" data-uc="${uc.id}">${uc.ucLabel}</button></td>
        <td><code>${uc.ticket}</code></td>
        <td><span class="release-pill is-shipped">${escapeHtml(uc.release || 'Release 1')}</span></td>
        <td>${escapeHtml(uc.shortDesc)}</td>
      </tr>`
    ).join('');

    bodyHtml = `
      <h2 class="uc-block-title" style="margin-top:0;">Use Case Summary</h2>
      <div class="pm-table-wrap">
        <table class="pm-table">
          <thead>
            <tr>
              <th>Use Case #</th>
              <th>Ticket ID</th>
              <th>Release</th>
              <th>Use Case Description</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } else {
    const uc = USE_CASES.find((item) => item.id === activeUcId) || USE_CASES[0];
    bodyHtml = `
      <h2 class="uc-block-title" style="margin-top:0;">${uc.ucLabel} (<code>${uc.ticket}</code>) — ${escapeHtml(uc.title)}</h2>
      <div class="pm-table-wrap">
        <table class="pm-table">
          <tbody>
            <tr>
              <th>Ticket ID</th>
              <td><code>${uc.ticket}</code> &nbsp; <span class="release-pill is-shipped">${escapeHtml(uc.releaseStatus || uc.release || 'Release 1')}</span></td>
            </tr>
            <tr>
              <th>User Story</th>
              <td>${escapeHtml(uc.userStory)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 class="uc-block-title">Specification</h3>
      <div class="pm-table-wrap">
        <table class="pm-table">
          <tbody>
            <tr>
              <th>Identification</th>
              <td><strong>Title:</strong> ${escapeHtml(uc.title)} &nbsp;|&nbsp; <strong>Goal:</strong> ${escapeHtml(uc.goal)} &nbsp;|&nbsp; <strong>Actor:</strong> ${escapeHtml(uc.actor)}</td>
            </tr>
            <tr>
              <th>Pre-conditions</th>
              <td>${escapeHtml(uc.pre)}</td>
            </tr>
            <tr>
              <th>Post-conditions</th>
              <td>${escapeHtml(uc.post)}</td>
            </tr>
            <tr>
              <th>Scenario Description</th>
              <td>
                <ol style="margin:0;padding-left:18px;">
                  ${uc.scenario.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                </ol>
              </td>
            </tr>
            <tr>
              <th>Acceptance Criteria</th>
              <td>
                <ol style="margin:0;padding-left:18px;">
                  ${uc.acceptance.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
                </ol>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  wrap.innerHTML = `
    <div class="uc-tabs" role="tablist" aria-label="Requirements Use Cases">${tabsHtml}</div>
    ${bodyHtml}
  `;

  wrap.querySelectorAll('[data-uc]').forEach((el) => {
    el.addEventListener('click', () => {
      const sourceSection = el.classList.contains('uc-tab')
        ? 'requirements_tabs'
        : 'requirements_summary';
      onSelectUc(el.dataset.uc, sourceSection);
    });
  });

  return wrap;
}

function renderFaqs() {
  const wrap = document.createElement('div');
  wrap.className = 'pm-doc-card';
  wrap.innerHTML = `
    <div class="faq-list">
      <details class="faq-item" open>
        <summary>1. How can I verify that my photo never leaves my device?</summary>
        <p>Open your browser's Developer Tools (Network tab)—or even disconnect from Wi-Fi after the page loads—and run a photo through PixelPure. You will see 0 KB of photo or EXIF data uploaded during inspection, blurring, and export; the only network requests (if not blocked by your browser) are lightweight, cookie-free anonymous product events and feature-flag checks.</p>
      </details>
      <details class="faq-item">
        <summary>2. Why not just take a screenshot of my photo instead?</summary>
        <p>Screenshots reduce image resolution, alter aspect ratios, still require a separate app to blur faces or license plates, and often leave identifying screenshot timestamps in the filename.</p>
      </details>
      <details class="faq-item">
        <summary>3. Does blurring actually destroy the underlying pixels?</summary>
        <p>Yes. When you export, PixelPure flattens your blur or pixelate boxes directly onto a brand-new image canvas. The original pixels underneath are permanently overwritten, not stored as removable layers.</p>
      </details>
      <details class="faq-item">
        <summary>4. Why aren't iPhone <code>.heic</code> photos supported yet?</summary>
        <p>Supporting <code>.heic</code> 100% locally in the browser requires bundling a heavy multi-megabyte WebAssembly decoder. To keep Release 1 fast and lightweight, <code>.heic</code> decoding is scoped for Release 2 on the Story Map.</p>
      </details>
    </div>
  `;
  return wrap;
}

export class ProductManagementView {
  constructor(container, subtabButtons, onSwitchToApp) {
    this.container = container;
    this.subtabButtons = subtabButtons;
    this.onSwitchToApp = onSwitchToApp;
    this.activeSubtab = 'overview';
    this.activeUcId = 'summary';

    this.subtabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setSubtab(btn.dataset.pmTab, 'pm_subtabs');
      });
    });

    this.render();
  }

  trackOpen(sourceSection = 'header_nav') {
    trackPmSpecTabClicked(sourceSection);
  }

  setSubtab(tab, sourceSection = null) {
    if (sourceSection) {
      trackPmSpecTabClicked(sourceSection);
    }
    this.activeSubtab = tab;
    this.subtabButtons.forEach((btn) => {
      const isMatch = btn.dataset.pmTab === tab;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
    this.render();
  }

  navigateToUseCase(ucId, sourceSection = 'story_map') {
    this.activeUcId = ucId;
    this.setSubtab('requirements', sourceSection);
  }

  render() {
    this.container.innerHTML = '';
    let node;
    switch (this.activeSubtab) {
      case 'story-map':
        node = renderStoryMap((ucId) => this.navigateToUseCase(ucId, 'story_map'));
        break;
      case 'requirements':
        node = renderRequirements(this.activeUcId, (ucId, sourceSection) => {
          trackPmSpecTabClicked(sourceSection || 'requirements_tabs');
          this.activeUcId = ucId;
          this.render();
        });
        break;
      case 'faqs':
        node = renderFaqs();
        break;
      case 'overview':
      default:
        node = renderOverview(this.onSwitchToApp);
        break;
    }
    this.container.appendChild(node);
  }
}
