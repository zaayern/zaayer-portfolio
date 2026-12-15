import { rankBranches } from './calc.js';
import { geocodeAddress, requestBrowserGps } from './geocode.js';
import { createSearchForm } from './components/searchForm.js';
import { createResultsList } from './components/resultsList.js';
import { createProductSpec } from './components/productSpec.js';
import { createRelease2View } from './components/release2View.js';

const state = {
  activeView: 'rates', // 'rates' | 'release2' | 'spec'
  hasSearched: false,
  isLoading: false,
  isLocating: false,

  // Form inputs (no auto-load on boot)
  amountInput: '',
  fromCurrency: 'CAD',
  toCurrency: 'USD',
  locationInput: '',
  origin: null, // { lat, lng, label, source: 'gps' | 'geocode' }
  lastGeocodedQuery: '',
  radius: 10, // 2 | 5 | 10 | 25 | 'all'

  // Feedback
  formError: null,
  invalidField: null,
  gpsNotice: null,
  ratesError: null,

  // Data
  directory: null,
  ratesPayload: null,
  comparison: {
    ranked: [],
    bestPayout: 0,
    worstPayout: 0,
    savings: 0,
    nearestOutside: null,
  },
};

const viewRatesEl = document.getElementById('view-rates');
const viewRelease2El = document.getElementById('view-release2');
const viewSpecEl = document.getElementById('view-spec');
const navTabRates = document.getElementById('nav-tab-rates');
const navTabRelease2 = document.getElementById('nav-tab-release2');
const navTabSpec = document.getElementById('nav-tab-spec');
const brandHomeBtn = document.getElementById('brand-home-btn');
const searchFormMount = document.getElementById('search-form-mount');
const resultsMount = document.getElementById('results-mount');
const r2FormMount = document.getElementById('r2-form-mount');
const r2ResultsMount = document.getElementById('r2-results-mount');
const specMount = document.getElementById('spec-mount');

function parsePositiveAmount(raw) {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

async function ensureDirectoryLoaded() {
  if (state.directory) return state.directory;
  const res = await fetch('/data/branches.json');
  if (!res.ok) throw new Error('Failed to load Metro Vancouver branch directory.');
  state.directory = await res.json();
  return state.directory;
}

async function fetchLiveRates() {
  const res = await fetch('/api/rates');
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.chains) {
    throw new Error(
      'All live exchange sources are currently unreachable. Please try again in a moment.'
    );
  }
  return data;
}

function recomputeComparison() {
  if (!state.directory || !state.ratesPayload) return;
  const amount = parsePositiveAmount(state.amountInput);
  if (!amount) return;

  state.comparison = rankBranches({
    branches: state.directory.branches,
    chainsMeta: state.directory.chains,
    liveRatesByChain: state.ratesPayload.chains,
    amount,
    fromCurrency: state.fromCurrency,
    toCurrency: state.toCurrency,
    origin: state.radius === 'all' && !state.origin ? null : state.origin,
    radius: state.radius,
  });
}

function syncViewClasses() {
  const showRates = state.activeView === 'rates';
  const showRelease2 = state.activeView === 'release2';
  const showSpec = state.activeView === 'spec';

  viewRatesEl.hidden = !showRates;
  viewRelease2El.hidden = !showRelease2;
  viewSpecEl.hidden = !showSpec;

  navTabRates.classList.toggle('is-active', showRates);
  navTabRates.setAttribute('aria-selected', showRates ? 'true' : 'false');
  navTabRelease2.classList.toggle('is-active', showRelease2);
  navTabRelease2.setAttribute('aria-selected', showRelease2 ? 'true' : 'false');
  navTabSpec.classList.toggle('is-active', showSpec);
  navTabSpec.setAttribute('aria-selected', showSpec ? 'true' : 'false');

  const inResultsMode = state.hasSearched || state.isLoading;
  viewRatesEl.classList.toggle('is-landing', !inResultsMode);
  viewRatesEl.classList.toggle('is-results', inResultsMode);
}

function renderAll() {
  syncViewClasses();
  searchForm.render(state);
  resultsList.render(state);
}

async function executeSearch({ forceFreshRates = true } = {}) {
  state.formError = null;
  state.invalidField = null;
  state.ratesError = null;

  const amount = parsePositiveAmount(state.amountInput);
  if (!amount) {
    state.formError = 'Enter a valid cash amount greater than 0.';
    state.invalidField = 'amount';
    renderAll();
    return;
  }

  const needsOrigin = state.radius !== 'all';
  const hasTypedLocation = state.locationInput.trim().length > 0;
  const usingGps = state.origin?.source === 'gps';

  if (needsOrigin && !usingGps && !hasTypedLocation) {
    state.formError =
      'Enter a Metro Vancouver postal code or address, click GPS, or select All.';
    state.invalidField = 'location';
    renderAll();
    return;
  }

  state.isLoading = true;
  renderAll();

  try {
    // Resolve location if user typed an address/postal code
    if (!usingGps && hasTypedLocation) {
      const normalized = state.locationInput.trim().toLowerCase();
      if (state.lastGeocodedQuery !== normalized || !state.origin) {
        state.origin = await geocodeAddress(state.locationInput);
        state.lastGeocodedQuery = normalized;
      }
    } else if (!usingGps && !hasTypedLocation) {
      state.origin = null;
      state.lastGeocodedQuery = '';
    }

    const [directory, ratesPayload] = await Promise.all([
      ensureDirectoryLoaded(),
      forceFreshRates || !state.ratesPayload
        ? fetchLiveRates()
        : Promise.resolve(state.ratesPayload),
    ]);

    state.directory = directory;
    state.ratesPayload = ratesPayload;
    state.hasSearched = true;
    recomputeComparison();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Something went wrong.';
    if (
      message.toLowerCase().includes('location') ||
      message.toLowerCase().includes('postal') ||
      message.toLowerCase().includes('metro vancouver')
    ) {
      state.formError = message;
      state.invalidField = 'location';
    } else {
      state.hasSearched = true;
      state.ratesError = message;
    }
  } finally {
    state.isLoading = false;
    renderAll();
  }
}

const searchForm = createSearchForm(searchFormMount, {
  onAmountChange(val) {
    state.amountInput = val;
    if (state.invalidField === 'amount') {
      state.formError = null;
      state.invalidField = null;
    }
  },

  onLocationInputChange(val) {
    state.locationInput = val;
    if (state.origin?.source === 'gps') {
      state.origin = null;
    }
    if (state.invalidField === 'location') {
      state.formError = null;
      state.invalidField = null;
    }
    state.gpsNotice = null;
  },

  onSelectCurrency(side, code) {
    if (side === 'from') {
      if (code === state.toCurrency) {
        state.toCurrency = state.fromCurrency;
      }
      state.fromCurrency = code;
    } else {
      if (code === state.fromCurrency) {
        state.fromCurrency = state.toCurrency;
      }
      state.toCurrency = code;
    }

    if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
      recomputeComparison();
    }
    renderAll();
  },

  onSwapCurrencies() {
    const prevFrom = state.fromCurrency;
    state.fromCurrency = state.toCurrency;
    state.toCurrency = prevFrom;

    if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
      recomputeComparison();
    }
    renderAll();
  },

  onSelectRadius(radiusVal) {
    state.radius = radiusVal;
    if (state.invalidField === 'location' && radiusVal === 'all') {
      state.formError = null;
      state.invalidField = null;
    }
    if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
      if (radiusVal === 'all' || state.origin) {
        recomputeComparison();
        renderAll();
        return;
      }
    }
    renderAll();
  },

  async onUseGps() {
    state.gpsNotice = null;
    state.formError = null;
    state.invalidField = null;
    state.isLocating = true;
    renderAll();

    try {
      state.origin = await requestBrowserGps();
      state.locationInput = '';
      state.lastGeocodedQuery = '';
    } catch (err) {
      state.gpsNotice =
        err instanceof Error
          ? err.message
          : 'Location access was denied—enter a Metro Vancouver postal code or address instead.';
    } finally {
      state.isLocating = false;
      renderAll();
    }
  },

  onClearGps() {
    state.origin = null;
    state.gpsNotice = null;
    renderAll();
  },

  onSubmit() {
    executeSearch({ forceFreshRates: true });
  },

  onRequestRender() {
    renderAll();
  },
});

const resultsList = createResultsList(resultsMount, {
  onRequestRender() {
    resultsList.render(state);
  },

  onExpandRadius(nextRadius) {
    state.radius = nextRadius;
    if (state.ratesPayload) {
      recomputeComparison();
      renderAll();
    } else {
      executeSearch({ forceFreshRates: false });
    }
  },

  onRetry() {
    executeSearch({ forceFreshRates: true });
  },
});

const release2View = createRelease2View({
  sectionEl: viewRelease2El,
  formMountEl: r2FormMount,
  resultsMountEl: r2ResultsMount,
  loadDirectory: ensureDirectoryLoaded,
  loadRates: fetchLiveRates,
});

createProductSpec(specMount, {
  onSwitchToRates() {
    state.activeView = 'rates';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
});

// Top-level navigation
navTabRates.addEventListener('click', () => {
  state.activeView = 'rates';
  renderAll();
});

navTabRelease2.addEventListener('click', () => {
  state.activeView = 'release2';
  renderAll();
});

navTabSpec.addEventListener('click', () => {
  state.activeView = 'spec';
  renderAll();
});

brandHomeBtn.addEventListener('click', () => {
  if (state.activeView === 'release2') {
    release2View.resetToLanding();
  } else {
    state.activeView = 'rates';
    state.hasSearched = false;
    state.isLoading = false;
    state.formError = null;
    state.invalidField = null;
    state.ratesError = null;
    resultsList.clearExpanded();
    renderAll();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Initial clean render — zero network fetches, zero GPS prompts!
renderAll();
