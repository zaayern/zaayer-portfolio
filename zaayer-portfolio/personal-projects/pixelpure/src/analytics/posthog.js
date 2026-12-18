/**
 * Privacy-first PostHog analytics wrapper for PixelPure.
 *
 * Guarantees:
 * - Cookie-free (persistence: 'memory')
 * - No autocapture, no session recording
 * - Never sends filenames, image bytes, or raw EXIF/GPS values
 * - Fails silently if blocked by ad-blockers or offline
 */

const POSTHOG_API_KEY = 'phc_yVz4niny6i5GXDKzAhQHpVezPvZjT2hzaNgXtNMYdkYo';
const POSTHOG_API_HOST = 'https://us.i.posthog.com';
const POSTHOG_SCRIPT_SRC = 'https://us-assets.i.posthog.com/static/array.js';

const ALLOWED_FILE_TYPES = new Set(['jpg', 'jpeg', 'png', 'webp']);

let initialized = false;
let loadingStarted = false;
const pendingEvents = [];
const pendingFlagCallbacks = [];

function bindFeatureFlagListener(flagKey, callback) {
  if (!initialized || !window.posthog || typeof window.posthog.onFeatureFlags !== 'function') {
    return;
  }
  try {
    window.posthog.onFeatureFlags(() => {
      try {
        const isEnabled =
          typeof window.posthog.isFeatureEnabled === 'function' &&
          Boolean(window.posthog.isFeatureEnabled(flagKey));
        callback(isEnabled);
      } catch {
        // Fail silently so feature flags never interrupt the local privacy workflow
      }
    });
  } catch {
    // Fail silently
  }
}

function flushPendingFlagCallbacks() {
  if (!initialized || !window.posthog || typeof window.posthog.onFeatureFlags !== 'function') {
    return;
  }
  while (pendingFlagCallbacks.length > 0) {
    const { flagKey, callback } = pendingFlagCallbacks.shift();
    bindFeatureFlagListener(flagKey, callback);
  }
}

function flushPendingEvents() {
  if (!initialized || !window.posthog || typeof window.posthog.capture !== 'function') {
    return;
  }
  while (pendingEvents.length > 0) {
    const { eventName, properties } = pendingEvents.shift();
    try {
      window.posthog.capture(eventName, properties);
    } catch {
      // Fail silently so analytics never interrupts the local privacy workflow
    }
  }
}

function configurePostHog() {
  if (initialized || !window.posthog || typeof window.posthog.init !== 'function') {
    return;
  }
  try {
    window.posthog.init(POSTHOG_API_KEY, {
      api_host: POSTHOG_API_HOST,
      autocapture: false,
      disable_session_recording: true,
      persistence: 'memory',
    });
    initialized = true;
    flushPendingEvents();
    flushPendingFlagCallbacks();
  } catch {
    // Fail silently if PostHog initialization is blocked
  }
}

/**
 * Load and initialize PostHog with strict privacy-first settings.
 * Safe to call multiple times.
 */
export function initAnalytics() {
  if (initialized || loadingStarted || typeof document === 'undefined') {
    return;
  }

  if (window.posthog && typeof window.posthog.init === 'function') {
    configurePostHog();
    return;
  }

  loadingStarted = true;
  const script = document.createElement('script');
  script.type = 'text/javascript';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = POSTHOG_SCRIPT_SRC;
  script.onload = () => {
    configurePostHog();
  };
  script.onerror = () => {
    // Analytics blocked or offline — discard queued events and flag listeners quietly
    pendingEvents.length = 0;
    pendingFlagCallbacks.length = 0;
  };

  document.head.appendChild(script);
}

function safeCapture(eventName, properties) {
  if (initialized && window.posthog && typeof window.posthog.capture === 'function') {
    try {
      window.posthog.capture(eventName, properties);
    } catch {
      // Fail silently
    }
    return;
  }

  if (!loadingStarted) {
    initAnalytics();
  }

  if (pendingEvents.length < 50) {
    pendingEvents.push({ eventName, properties });
  }
}

/**
 * Subscribe to a PostHog boolean feature flag via posthog.onFeatureFlags().
 * Callback is invoked only after feature flags finish loading.
 * Fails silently if PostHog is blocked or offline.
 * @param {string} flagKey
 * @param {(isEnabled: boolean) => void} callback
 */
export function onFeatureFlag(flagKey, callback) {
  if (typeof callback !== 'function') {
    return;
  }

  if (initialized && window.posthog && typeof window.posthog.onFeatureFlags === 'function') {
    bindFeatureFlagListener(flagKey, callback);
    return;
  }

  if (!loadingStarted) {
    initAnalytics();
  }

  pendingFlagCallbacks.push({ flagKey, callback });
}

/**
 * Track when a user uploads/loads a supported photo.
 * Strictly whitelists the file extension — never sends filenames.
 * @param {string} rawExtension
 */
export function trackPhotoUploaded(rawExtension) {
  const normalized = String(rawExtension || '')
    .toLowerCase()
    .replace(/^\./, '');
  const file_type = ALLOWED_FILE_TYPES.has(normalized) ? normalized : 'unknown';
  safeCapture('photo_uploaded', { file_type });
}

/**
 * Track when a user views/inspects EXIF metadata (e.g., expands raw EXIF drawer
 * or interacts with Metadata X-Ray Remove/Keep toggles).
 * Never sends actual EXIF or GPS values.
 * @param {boolean} hasGpsData
 */
export function trackMetadataViewed(hasGpsData) {
  safeCapture('metadata_viewed', {
    has_gps_data: Boolean(hasGpsData),
  });
}

/**
 * Track when a user downloads a scrubbed photo.
 * Only sends the integer count of EXIF tags removed.
 * @param {number} tagsRemovedCount
 */
export function trackPhotoDownloaded(tagsRemovedCount) {
  const count = Number.isFinite(tagsRemovedCount) ? Math.max(0, Math.round(tagsRemovedCount)) : 0;
  safeCapture('photo_downloaded', {
    tags_removed_count: count,
  });
}

/**
 * Track when a user opens the PM specification / user story tab.
 * @param {string} sourceSection
 */
export function trackPmSpecTabClicked(sourceSection) {
  safeCapture('pm_spec_tab_clicked', {
    source_section: String(sourceSection || 'unknown'),
  });
}
