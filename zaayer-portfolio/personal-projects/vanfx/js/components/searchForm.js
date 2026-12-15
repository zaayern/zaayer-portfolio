import { CURRENCIES, RADIUS_OPTIONS, getCurrencyByCode } from '../config/currencies.js';
import { fetchAddressSuggestions } from '../geocode.js';

const ICONS = {
  swap: `<svg class="swap-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 7H4m0 0 4-4M4 7l4 4"/><path d="M8 17h12m0 0-4-4m4 4-4 4"/></svg>`,
  chevron: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
  pin: `<svg class="location-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  crosshair: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>`,
  alert: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
};

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderCurrencyDropdown(side, selectedCode, openMenu, allowRelease2) {
  const active = getCurrencyByCode(selectedCode);
  const isOpen = openMenu === side;
  const enabledList = allowRelease2
    ? CURRENCIES
    : CURRENCIES.filter((c) => c.enabled);
  const disabledList = allowRelease2
    ? []
    : CURRENCIES.filter((c) => !c.enabled);

  return `
    <div class="currency-select-wrap" data-currency-side="${side}">
      <button
        type="button"
        class="currency-pill"
        data-action="toggle-currency-menu"
        data-side="${side}"
        aria-haspopup="listbox"
        aria-expanded="${isOpen ? 'true' : 'false'}"
        aria-label="${side === 'from' ? 'Currency I have' : 'Currency I want'}: ${active.code}"
      >
        <span class="currency-flag" aria-hidden="true">${active.flag}</span>
        <span>${active.code}</span>
        ${ICONS.chevron}
      </button>
      ${
        isOpen
          ? `
        <div class="currency-menu" role="listbox" aria-label="Select currency">
          <div class="currency-menu-section">${allowRelease2 ? 'Supported currencies' : 'Available now'}</div>
          ${enabledList
            .map(
              (c) => `
            <button
              type="button"
              role="option"
              aria-selected="${c.code === selectedCode ? 'true' : 'false'}"
              class="currency-option ${c.code === selectedCode ? 'is-selected' : ''}"
              data-action="select-currency"
              data-side="${side}"
              data-code="${c.code}"
            >
              <span class="currency-option-left">
                <span aria-hidden="true">${c.flag}</span>
                <span><strong>${c.code}</strong> <span class="currency-option-name">${c.name}</span></span>
              </span>
              ${c.code === selectedCode ? ICONS.check : ''}
            </button>
          `
            )
            .join('')}
          ${
            disabledList.length > 0
              ? `
          <div class="currency-menu-section">Coming in Release 2</div>
          ${disabledList
            .map(
              (c) => `
            <button
              type="button"
              role="option"
              class="currency-option"
              disabled
            >
              <span class="currency-option-left">
                <span aria-hidden="true">${c.flag}</span>
                <span>${c.code} <span class="currency-option-name">${c.name}</span></span>
              </span>
              <span class="r2-tag">R2</span>
            </button>
          `
            )
            .join('')}
          `
              : ''
          }
        </div>
      `
          : ''
      }
    </div>
  `;
}

export function createSearchForm(mountEl, handlers, options = {}) {
  const allowRelease2 = Boolean(options.allowRelease2);
  const idPrefix = options.idPrefix || 'r1';
  let openMenu = null;
  let swapRotated = false;
  let suggestions = [];
  let suggestionHint = '';
  let activeSuggestionIdx = -1;
  let suggestTimer = null;
  let suggestAbort = null;

  function renderSuggestionsDropdown() {
    const host = mountEl.querySelector('[data-role="location-suggestions"]');
    if (!host) return;
    if (suggestions.length === 0 && !suggestionHint) {
      host.innerHTML = '';
      return;
    }
    if (suggestions.length === 0 && suggestionHint) {
      host.innerHTML = `
        <div class="location-suggestions-menu" role="status">
          <div class="location-suggestion-hint">${escapeHtml(suggestionHint)}</div>
        </div>
      `;
      return;
    }
    host.innerHTML = `
      <div class="location-suggestions-menu" role="listbox" aria-label="Address suggestions">
        ${suggestions
          .map(
            (s, idx) => `
          <button
            type="button"
            role="option"
            aria-selected="${idx === activeSuggestionIdx ? 'true' : 'false'}"
            class="location-suggestion-item ${idx === activeSuggestionIdx ? 'is-highlighted' : ''}"
            data-action="pick-suggestion"
            data-suggestion-index="${idx}"
          >
            ${ICONS.pin}
            <span class="location-suggestion-text">
              <strong>${escapeHtml(s.label)}</strong>
              ${s.sublabel ? `<span>${escapeHtml(s.sublabel)}</span>` : ''}
            </span>
          </button>
        `
          )
          .join('')}
      </div>
    `;
  }

  function clearSuggestions() {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (suggestAbort) suggestAbort.abort();
    suggestions = [];
    suggestionHint = '';
    activeSuggestionIdx = -1;
    renderSuggestionsDropdown();
  }

  function scheduleSuggestions(query) {
    if (suggestTimer) clearTimeout(suggestTimer);
    if (suggestAbort) suggestAbort.abort();
    const trimmed = String(query || '').trim();
    if (trimmed.length < 3) {
      suggestions = [];
      suggestionHint = '';
      activeSuggestionIdx = -1;
      renderSuggestionsDropdown();
      return;
    }

    // Bare house number with no street name yet (e.g. "1234")
    if (/^\d+$/.test(trimmed)) {
      suggestions = [];
      suggestionHint = `Keep typing a street name (e.g. "${trimmed} Kingsway" or "${trimmed} 152 St")`;
      activeSuggestionIdx = -1;
      renderSuggestionsDropdown();
      return;
    }

    suggestionHint = '';
    suggestTimer = setTimeout(async () => {
      suggestAbort = new AbortController();
      try {
        const list = await fetchAddressSuggestions(trimmed, suggestAbort.signal);
        suggestions = list;
        suggestionHint = '';
        activeSuggestionIdx = -1;
        renderSuggestionsDropdown();
      } catch {
        // Ignore aborted requests
      }
    }, 220);
  }

  function render(state) {
    const ctaLabel = state.isLoading
      ? 'Fetching live rates…'
      : state.hasSearched
        ? 'Update live rates'
        : 'Find best rates';

    const usingGps = state.origin?.source === 'gps';

    mountEl.innerHTML = `
      <form class="form-card" data-role="search-form" novalidate>
        <div class="exchange-row">
          <div class="input-well ${state.invalidField === 'amount' ? 'is-invalid' : ''}">
            <label class="well-label" for="${idPrefix}-amount-input">I have</label>
            <div class="well-main-row">
              <input
                id="${idPrefix}-amount-input"
                data-role="amount-input"
                class="amount-input tabular-nums"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="1000"
                value="${escapeHtml(state.amountInput)}"
                aria-label="Cash amount I have"
              />
              ${renderCurrencyDropdown('from', state.fromCurrency, openMenu, allowRelease2)}
            </div>
          </div>

          <div class="swap-btn-wrap">
            <button
              type="button"
              class="swap-btn ${swapRotated ? 'is-rotated' : ''}"
              data-action="swap"
              aria-label="Swap I have and I want currencies"
              title="Swap currencies"
            >
              ${ICONS.swap}
            </button>
          </div>

          <div class="input-well input-well-want">
            <span class="well-label">I want</span>
            <div class="well-main-row">
              ${renderCurrencyDropdown('to', state.toCurrency, openMenu, allowRelease2)}
            </div>
          </div>
        </div>

        <div class="location-radius-row">
          <div class="location-field-wrap">
            <div class="location-well ${state.invalidField === 'location' ? 'is-invalid' : ''}">
              ${ICONS.pin}
              <input
                id="${idPrefix}-location-input"
                data-role="location-input"
                class="location-input"
                type="text"
                autocomplete="off"
                placeholder="${usingGps ? 'Using current location' : 'Postal code or address (e.g. V5H 4M1)'}"
                value="${usingGps ? '' : escapeHtml(state.locationInput)}"
                aria-label="Starting postal code or street address"
                aria-autocomplete="list"
              />
              ${
                usingGps
                  ? `
                <button
                  type="button"
                  class="gps-btn is-active"
                  data-action="clear-gps"
                  aria-label="Clear current GPS location"
                >
                  Current location · Clear
                </button>
              `
                  : `
                <button
                  type="button"
                  class="gps-btn"
                  data-action="use-gps"
                  ${state.isLocating ? 'disabled' : ''}
                  aria-label="Use my current GPS location"
                >
                  ${ICONS.crosshair}
                  <span>${state.isLocating ? 'Locating…' : 'GPS'}</span>
                </button>
              `
              }
            </div>
            <div data-role="location-suggestions"></div>
          </div>

          <div class="radius-track" role="radiogroup" aria-label="Search radius">
            ${RADIUS_OPTIONS.map(
              (opt) => `
              <button
                type="button"
                role="radio"
                aria-checked="${state.radius === opt.value ? 'true' : 'false'}"
                class="radius-pill ${state.radius === opt.value ? 'is-active' : ''}"
                data-action="select-radius"
                data-radius="${opt.value}"
              >
                ${opt.label}
              </button>
            `
            ).join('')}
          </div>
        </div>

        ${
          state.formError
            ? `
          <div class="form-feedback is-error" role="alert">
            ${ICONS.alert}
            <span>${escapeHtml(state.formError)}</span>
          </div>
        `
            : state.gpsNotice
              ? `
          <div class="form-feedback is-info" role="status">
            ${ICONS.alert}
            <span>${escapeHtml(state.gpsNotice)}</span>
          </div>
        `
              : ''
        }

        <button
          type="submit"
          id="find-rates-btn"
          class="primary-cta"
          ${state.isLoading ? 'disabled' : ''}
        >
          ${state.isLoading ? '<span class="spinner" aria-hidden="true"></span>' : ''}
          <span>${ctaLabel}</span>
        </button>
      </form>
    `;
  }

  // Event delegation on mountEl
  mountEl.addEventListener('input', (e) => {
    const role = e.target.dataset.role;
    if (role === 'amount-input') {
      handlers.onAmountChange(e.target.value);
    } else if (role === 'location-input') {
      handlers.onLocationInputChange(e.target.value);
      scheduleSuggestions(e.target.value);
    }
  });

  mountEl.addEventListener('keydown', (e) => {
    if (e.target.dataset.role !== 'location-input' || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeSuggestionIdx = (activeSuggestionIdx + 1) % suggestions.length;
      renderSuggestionsDropdown();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeSuggestionIdx = (activeSuggestionIdx - 1 + suggestions.length) % suggestions.length;
      renderSuggestionsDropdown();
    } else if (e.key === 'Enter' && activeSuggestionIdx >= 0) {
      e.preventDefault();
      const picked = suggestions[activeSuggestionIdx];
      clearSuggestions();
      if (handlers.onSelectLocationSuggestion) {
        handlers.onSelectLocationSuggestion(picked);
      }
    } else if (e.key === 'Escape') {
      clearSuggestions();
    }
  });

  mountEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'toggle-currency-menu') {
      const side = btn.dataset.side;
      openMenu = openMenu === side ? null : side;
      handlers.onRequestRender();
    } else if (action === 'select-currency') {
      const side = btn.dataset.side;
      const code = btn.dataset.code;
      openMenu = null;
      handlers.onSelectCurrency(side, code);
    } else if (action === 'swap') {
      openMenu = null;
      swapRotated = !swapRotated;
      handlers.onSwapCurrencies();
    } else if (action === 'select-radius') {
      const raw = btn.dataset.radius;
      const val = raw === 'all' ? 'all' : Number(raw);
      handlers.onSelectRadius(val);
    } else if (action === 'use-gps') {
      clearSuggestions();
      handlers.onUseGps();
    } else if (action === 'clear-gps') {
      clearSuggestions();
      handlers.onClearGps();
    } else if (action === 'pick-suggestion') {
      const idx = Number(btn.dataset.suggestionIndex);
      const picked = suggestions[idx];
      clearSuggestions();
      if (picked && handlers.onSelectLocationSuggestion) {
        handlers.onSelectLocationSuggestion(picked);
      }
    }
  });

  mountEl.addEventListener('submit', (e) => {
    if (e.target.dataset.role === 'search-form') {
      e.preventDefault();
      openMenu = null;
      clearSuggestions();
      handlers.onSubmit();
    }
  });

  // Close currency dropdown & address suggestions on outside click or Escape
  document.addEventListener('click', (e) => {
    if (openMenu && !e.target.closest('.currency-select-wrap')) {
      openMenu = null;
      handlers.onRequestRender();
    }
    if ((suggestions.length > 0 || suggestionHint) && !e.target.closest('.location-field-wrap')) {
      clearSuggestions();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openMenu) {
      openMenu = null;
      handlers.onRequestRender();
    }
  });

  return { render };
}
