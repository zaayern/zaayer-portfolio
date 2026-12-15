import { formatDistance, formatMoney, formatRate } from '../calc.js';

const ICONS = {
  chevron: `<svg class="card-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  pin: `<svg class="info-tile-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
  clock: `<svg class="info-tile-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  card: `<svg class="info-tile-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
  shield: `<svg class="info-tile-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`,
  phone: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  external: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>`,
  alert: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  spark: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48 2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48 2.83-2.83"/></svg>`,
  searchOff: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  info: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  list: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  map: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
};

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildDirectionsUrl(address, origin) {
  const params = new URLSearchParams({
    api: '1',
    destination: address,
  });
  if (origin?.lat != null && origin?.lng != null) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function renderSkeletons() {
  return `
    <div class="results-list" aria-busy="true" aria-label="Loading live exchange rates">
      ${[0, 1, 2]
        .map(
          () => `
        <div class="skeleton-card">
          <div class="skeleton-row">
            <div style="flex:1">
              <div class="skeleton-bar" style="width:48%;height:18px;margin-bottom:8px;"></div>
              <div class="skeleton-bar" style="width:65%;height:13px;"></div>
            </div>
            <div style="width:128px;display:flex;flex-direction:column;align-items:flex-end;">
              <div class="skeleton-bar" style="width:110px;height:22px;margin-bottom:8px;"></div>
              <div class="skeleton-bar" style="width:82px;height:13px;"></div>
            </div>
          </div>
          <div style="margin-top:16px;padding-top:12px;border-top:1px solid #F1F4F2;display:flex;justify-content:space-between;">
            <div class="skeleton-bar" style="width:38%;height:12px;"></div>
            <div class="skeleton-bar" style="width:20%;height:12px;"></div>
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function getNextRadiusOption(currentRadius, nearestKm) {
  if (currentRadius === 'all') return { value: 'all', label: 'All Metro Vancouver' };
  const presets = [2, 5, 10, 25];
  for (const r of presets) {
    if (r > currentRadius && (!nearestKm || r >= Math.ceil(nearestKm))) {
      return { value: r, label: `Expand to ${r} km` };
    }
  }
  return { value: 'all', label: 'Show All Metro Vancouver' };
}

export function createResultsList(mountEl, handlers, options = {}) {
  const enableMapToggle = Boolean(options.enableMapToggle);
  const expandedIds = new Set();

  function render(state) {
    if (!state.hasSearched && !state.isLoading) {
      mountEl.hidden = true;
      mountEl.innerHTML = '';
      return;
    }

    mountEl.hidden = false;

    if (state.isLoading) {
      mountEl.innerHTML = renderSkeletons();
      return;
    }

    if (state.ratesError) {
      mountEl.innerHTML = `
        <div class="empty-results-card" role="alert">
          <div class="empty-results-icon">${ICONS.alert}</div>
          <h2 class="empty-results-title">Unable to reach live exchange rates</h2>
          <p class="empty-results-desc">${escapeHtml(state.ratesError)}</p>
          <button type="button" class="expand-radius-btn" data-action="retry-rates">
            Try again
          </button>
        </div>
      `;
      return;
    }

    const {
      ranked,
      savings,
      nearestOutside,
      unsupportedNearby = [],
      inRadiusBranchCount = 0,
      foreignCode = 'USD',
    } = state.comparison;
    const unavailable = state.ratesPayload?.unavailable || [];
    const outputCurrency = state.toCurrency;
    const viewMode = enableMapToggle ? state.resultsViewMode || 'list' : 'list';

    const partialNoticeHtml =
      unavailable.length > 0
        ? `
      <div class="partial-notice" role="status">
        ${ICONS.alert}
        <span>
          <strong>Temporarily unavailable:</strong> ${escapeHtml(unavailable.join(', '))} did not respond in time. Showing live rates from the remaining exchanges.
        </span>
      </div>
    `
        : '';

    const coverageNoticeHtml =
      unsupportedNearby.length > 0
        ? `
      <div class="coverage-notice" role="status">
        ${ICONS.info}
        <span>
          <strong>Not quoted online nearby:</strong> ${escapeHtml(unsupportedNearby.join(', '))} ${
            unsupportedNearby.length === 1 ? 'does' : 'do'
          } not publish a live ${escapeHtml(foreignCode)} rate online—call ahead to confirm availability.
        </span>
      </div>
    `
        : '';

    if (ranked.length === 0) {
      const nextRadius = getNextRadiusOption(state.radius, nearestOutside?.distanceKm);
      const isCoverageGap = inRadiusBranchCount > 0 && unsupportedNearby.length > 0;
      const emptyTitle = isCoverageGap
        ? `No nearby exchanges quote ${foreignCode} within ${state.radius === 'all' ? 'Metro Vancouver' : `${state.radius} km`}`
        : `No exchanges within ${state.radius} km`;
      const nearestMsg = nearestOutside
        ? `The closest branch quoting <strong>${escapeHtml(foreignCode)}</strong> is <strong>${escapeHtml(nearestOutside.chain.name)} — ${escapeHtml(nearestOutside.branch.branchName)}</strong> at <strong class="tabular-nums">${nearestOutside.distanceKm.toFixed(1)} km</strong> away.`
        : 'Try widening your radius or choosing another currency to see Metro Vancouver branches.';

      mountEl.innerHTML = `
        ${partialNoticeHtml}
        ${coverageNoticeHtml}
        <div class="empty-results-card">
          <div class="empty-results-icon">${ICONS.searchOff}</div>
          <h2 class="empty-results-title">${escapeHtml(emptyTitle)}</h2>
          <p class="empty-results-desc">${nearestMsg}</p>
          ${
            state.radius !== 'all'
              ? `
            <button
              type="button"
              class="expand-radius-btn"
              data-action="expand-radius"
              data-radius="${nextRadius.value}"
            >
              ${escapeHtml(nextRadius.label)}
            </button>
          `
              : ''
          }
        </div>
      `;
      return;
    }

    const locationSummary =
      state.radius === 'all'
        ? `<strong>${ranked.length}</strong> ${ranked.length === 1 ? 'place' : 'places'} across Metro Vancouver`
        : `<strong>${ranked.length}</strong> ${ranked.length === 1 ? 'place' : 'places'} within <strong>${state.radius} km</strong>${
            state.origin?.label ? ` of ${escapeHtml(state.origin.label)}` : ''
          }`;

    const savingsBadgeHtml =
      savings >= 0.01
        ? `
      <span class="savings-pill tabular-nums" title="Savings vs. the lowest-paying exchange in your radius">
        ${ICONS.spark}
        <span>Save ${escapeHtml(formatMoney(savings, outputCurrency))}</span>
      </span>
    `
        : '';

    const cardsHtml = ranked
      .map((item) => {
        const isWinner = item.rank === 1;
        const isExpanded = expandedIds.has(item.branch.id);
        const distText = formatDistance(item.distanceKm);
        const metaParts = [item.branch.neighborhood, distText].filter(Boolean);

        const rateCaption = isWinner
          ? `Rate ${formatRate(item.appliedRate)}`
          : `<span class="card-delta">${escapeHtml(formatMoney(item.deltaVsBest, outputCurrency))}</span> · ${formatRate(item.appliedRate)}`;

        const directionsUrl = buildDirectionsUrl(item.branch.address, state.origin);
        const telHref = `tel:${item.branch.phone.replace(/[^\d+]/g, '')}`;

        return `
          <article class="result-card ${isWinner ? 'is-winner' : ''} ${isExpanded ? 'is-expanded' : ''}">
            <button
              type="button"
              class="result-card-trigger"
              data-action="toggle-card"
              data-branch-id="${escapeHtml(item.branch.id)}"
              aria-expanded="${isExpanded ? 'true' : 'false'}"
            >
              <div class="card-top-row">
                <div class="card-identity">
                  <div class="card-title-row">
                    <h2 class="card-chain-name">${escapeHtml(item.chain.name)}</h2>
                    ${isWinner ? '<span class="best-rate-badge">Best rate</span>' : ''}
                  </div>
                  <p class="card-meta-line tabular-nums">${escapeHtml(metaParts.join(' · '))}</p>
                </div>

                <div class="card-payout-col">
                  <div class="card-payout tabular-nums">${escapeHtml(formatMoney(item.payout, outputCurrency))}</div>
                  <div class="card-rate-line tabular-nums">${rateCaption}</div>
                </div>
              </div>

              <div class="card-quiet-footer">
                <span>Published ${escapeHtml(item.live.publishedAt || 'live today')}</span>
                <span class="card-toggle-label">
                  <span>${isExpanded ? 'Hide details' : 'Show details'}</span>
                  ${ICONS.chevron}
                </span>
              </div>
            </button>

            ${
              isExpanded
                ? `
              <div class="card-drawer">
                <div class="tile-grid">
                  <div class="info-tile">
                    <div class="info-tile-header">
                      ${ICONS.pin}
                      <span class="info-tile-label">Location</span>
                    </div>
                    <div class="info-tile-value">${escapeHtml(item.branch.address)}</div>
                  </div>

                  <div class="info-tile">
                    <div class="info-tile-header">
                      ${ICONS.clock}
                      <span class="info-tile-label">Hours</span>
                    </div>
                    <div class="info-tile-value">
                      ${item.branch.hours
                        .map((line) => `<span class="hours-line">${escapeHtml(line)}</span>`)
                        .join('')}
                    </div>
                  </div>

                  <div class="info-tile">
                    <div class="info-tile-header">
                      ${ICONS.card}
                      <span class="info-tile-label">Fees &amp; Payment</span>
                    </div>
                    <div class="info-tile-value">${escapeHtml(item.branch.paymentNote)}</div>
                  </div>

                  <div class="info-tile">
                    <div class="info-tile-header">
                      ${ICONS.shield}
                      <span class="info-tile-label">Live Source</span>
                    </div>
                    <div class="info-tile-value">
                      ${escapeHtml(item.live.publishedAt || 'Live on official website')}
                    </div>
                  </div>
                </div>

                <div class="card-actions-bar">
                  <a class="action-pill action-pill-soft tabular-nums" href="${escapeHtml(telHref)}">
                    ${ICONS.phone}
                    <span>${escapeHtml(item.branch.phone)}</span>
                  </a>

                  <div class="card-actions-right">
                    <a
                      class="action-pill action-pill-soft"
                      href="${escapeHtml(item.branch.officialUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>Verify rate</span>
                      ${ICONS.external}
                    </a>
                    <a
                      class="action-pill action-pill-dark"
                      href="${escapeHtml(directionsUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>Directions</span>
                      ${ICONS.external}
                    </a>
                  </div>
                </div>
              </div>
            `
                : ''
            }
          </article>
        `;
      })
      .join('');

    const mapToggleHtml = enableMapToggle
      ? `
      <div class="view-mode-toggle" role="tablist" aria-label="Results view mode">
        <button
          type="button"
          role="tab"
          aria-selected="${viewMode === 'list' ? 'true' : 'false'}"
          class="view-mode-btn ${viewMode === 'list' ? 'is-active' : ''}"
          data-action="set-view-mode"
          data-mode="list"
        >
          ${ICONS.list}
          <span>List</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${viewMode === 'map' ? 'true' : 'false'}"
          class="view-mode-btn ${viewMode === 'map' ? 'is-active' : ''}"
          data-action="set-view-mode"
          data-mode="map"
        >
          ${ICONS.map}
          <span>Map</span>
        </button>
      </div>
    `
      : '';

    mountEl.innerHTML = `
      <div class="results-summary-strip">
        <div class="results-count-text tabular-nums">${locationSummary}</div>
        <div class="results-strip-right">
          ${savingsBadgeHtml}
          ${mapToggleHtml}
        </div>
      </div>
      ${partialNoticeHtml}
      ${coverageNoticeHtml}
      ${
        viewMode === 'map'
          ? `<div class="map-card"><div class="map-canvas" data-role="map-canvas" aria-label="Interactive map of matching exchange branches"></div></div>`
          : `<div class="results-list">${cardsHtml}</div>`
      }
    `;

    if (viewMode === 'map' && handlers.onRenderMap) {
      const mapEl = mountEl.querySelector('[data-role="map-canvas"]');
      handlers.onRenderMap(mapEl);
    }
  }

  mountEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'toggle-card') {
      const id = btn.dataset.branchId;
      if (expandedIds.has(id)) {
        expandedIds.delete(id);
      } else {
        expandedIds.add(id);
      }
      handlers.onRequestRender();
    } else if (action === 'expand-radius') {
      const raw = btn.dataset.radius;
      const val = raw === 'all' ? 'all' : Number(raw);
      handlers.onExpandRadius(val);
    } else if (action === 'retry-rates') {
      handlers.onRetry();
    } else if (action === 'set-view-mode' && handlers.onSetViewMode) {
      handlers.onSetViewMode(btn.dataset.mode);
    }
  });

  function clearExpanded() {
    expandedIds.clear();
  }

  return { render, clearExpanded };
}
