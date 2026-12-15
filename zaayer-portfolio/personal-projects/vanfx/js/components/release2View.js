import { rankBranches } from '../calc.js';
import { geocodeAddress, requestBrowserGps } from '../geocode.js';
import { createSearchForm } from './searchForm.js';
import { createResultsList } from './resultsList.js';
import { createMapView } from './mapView.js';

function parsePositiveAmount(raw) {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function createRelease2View({ sectionEl, formMountEl, resultsMountEl, loadDirectory, loadRates }) {
  const state = {
    hasSearched: false,
    isLoading: false,
    isLocating: false,

    // Multi-currency defaults (no auto-load on boot)
    amountInput: '',
    fromCurrency: 'CAD',
    toCurrency: 'EUR',
    lastForeignCurrency: 'EUR',
    locationInput: '',
    origin: null,
    lastGeocodedQuery: '',
    radius: 10,
    resultsViewMode: 'list', // 'list' | 'map'

    formError: null,
    invalidField: null,
    gpsNotice: null,
    ratesError: null,

    directory: null,
    ratesPayload: null,
    comparison: {
      ranked: [],
      bestPayout: 0,
      worstPayout: 0,
      savings: 0,
      nearestOutside: null,
      unsupportedNearby: [],
      inRadiusBranchCount: 0,
      foreignCode: 'EUR',
    },
  };

  const mapView = createMapView();

  function recompute() {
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

  function render() {
    const inResultsMode = state.hasSearched || state.isLoading;
    sectionEl.classList.toggle('is-landing', !inResultsMode);
    sectionEl.classList.toggle('is-results', inResultsMode);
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
      render();
      return;
    }

    const needsOrigin = state.radius !== 'all';
    const hasTypedLocation = state.locationInput.trim().length > 0;
    const usingGps = state.origin?.source === 'gps';

    if (needsOrigin && !usingGps && !hasTypedLocation) {
      state.formError =
        'Enter a Metro Vancouver postal code or address, click GPS, or select All.';
      state.invalidField = 'location';
      render();
      return;
    }

    state.isLoading = true;
    render();

    try {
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
        loadDirectory(),
        forceFreshRates || !state.ratesPayload ? loadRates() : Promise.resolve(state.ratesPayload),
      ]);

      state.directory = directory;
      state.ratesPayload = ratesPayload;
      state.hasSearched = true;
      recompute();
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
      render();
    }
  }

  const searchForm = createSearchForm(
    formMountEl,
    {
      onAmountChange(val) {
        state.amountInput = val;
        if (state.invalidField === 'amount') {
          state.formError = null;
          state.invalidField = null;
        }
      },

      onLocationInputChange(val) {
        state.locationInput = val;
        if (state.origin?.source === 'gps') state.origin = null;
        if (state.invalidField === 'location') {
          state.formError = null;
          state.invalidField = null;
        }
        state.gpsNotice = null;
      },

      onSelectLocationSuggestion(item) {
        state.locationInput = item.label;
        state.origin = {
          lat: item.lat,
          lng: item.lng,
          label: item.label,
          source: 'geocode',
        };
        state.lastGeocodedQuery = item.label.trim().toLowerCase();
        state.formError = null;
        state.invalidField = null;
        state.gpsNotice = null;
        render();
      },

      onSelectCurrency(side, code) {
        // Keep every pair anchored to CAD (all Metro Vancouver bureaus quote Foreign <-> CAD)
        if (side === 'from') {
          if (code === 'CAD') {
            state.fromCurrency = 'CAD';
            state.toCurrency = state.lastForeignCurrency || 'EUR';
          } else {
            state.fromCurrency = code;
            state.toCurrency = 'CAD';
            state.lastForeignCurrency = code;
          }
        } else {
          if (code === 'CAD') {
            state.toCurrency = 'CAD';
            state.fromCurrency = state.lastForeignCurrency || 'EUR';
          } else {
            state.toCurrency = code;
            state.fromCurrency = 'CAD';
            state.lastForeignCurrency = code;
          }
        }

        if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
          recompute();
        }
        render();
      },

      onSwapCurrencies() {
        const prev = state.fromCurrency;
        state.fromCurrency = state.toCurrency;
        state.toCurrency = prev;
        if (state.fromCurrency !== 'CAD') state.lastForeignCurrency = state.fromCurrency;
        if (state.toCurrency !== 'CAD') state.lastForeignCurrency = state.toCurrency;

        if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
          recompute();
        }
        render();
      },

      onSelectRadius(radiusVal) {
        state.radius = radiusVal;
        if (state.invalidField === 'location' && radiusVal === 'all') {
          state.formError = null;
          state.invalidField = null;
        }
        if (state.hasSearched && state.ratesPayload && parsePositiveAmount(state.amountInput)) {
          if (radiusVal === 'all' || state.origin) {
            recompute();
            render();
            return;
          }
        }
        render();
      },

      async onUseGps() {
        state.gpsNotice = null;
        state.formError = null;
        state.invalidField = null;
        state.isLocating = true;
        render();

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
          render();
        }
      },

      onClearGps() {
        state.origin = null;
        state.gpsNotice = null;
        render();
      },

      onSubmit() {
        executeSearch({ forceFreshRates: true });
      },

      onRequestRender() {
        render();
      },
    },
    { allowRelease2: true, idPrefix: 'r2' }
  );

  const resultsList = createResultsList(
    resultsMountEl,
    {
      onRequestRender() {
        resultsList.render(state);
      },

      onExpandRadius(nextRadius) {
        state.radius = nextRadius;
        if (state.ratesPayload) {
          recompute();
          render();
        } else {
          executeSearch({ forceFreshRates: false });
        }
      },

      onRetry() {
        executeSearch({ forceFreshRates: true });
      },

      onSetViewMode(mode) {
        if (mode !== 'list' && mode !== 'map') return;
        if (mode === 'list') mapView.destroy();
        state.resultsViewMode = mode;
        render();
      },

      onRenderMap(mapEl) {
        mapView.render(mapEl, {
          ranked: state.comparison.ranked,
          origin: state.origin,
          radius: state.radius,
          outputCurrency: state.toCurrency,
        });
      },
    },
    { enableMapToggle: true }
  );

  function resetToLanding() {
    mapView.destroy();
    state.hasSearched = false;
    state.isLoading = false;
    state.formError = null;
    state.invalidField = null;
    state.ratesError = null;
    state.resultsViewMode = 'list';
    resultsList.clearExpanded();
    render();
  }

  render();
  return { render, resetToLanding };
}
