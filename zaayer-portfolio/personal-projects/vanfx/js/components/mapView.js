import { formatDistance, formatMoney, formatRate } from '../calc.js';

let leafletPromise = null;

/**
 * Lazy-loads Leaflet CSS + JS only when the user opens Map View in Release 2.
 * Zero network cost on initial page load or Release 1.
 */
function ensureLeafletLoaded() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('Could not load interactive map library.'));
    document.head.appendChild(script);
  });

  return leafletPromise;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildDirectionsUrl(address, origin) {
  const params = new URLSearchParams({ api: '1', destination: address });
  if (origin?.lat != null && origin?.lng != null) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function createMapView() {
  let mapInstance = null;
  let layerGroup = null;
  let currentContainer = null;

  function destroy() {
    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
      layerGroup = null;
      currentContainer = null;
    }
  }

  async function render(containerEl, { ranked, origin, radius, outputCurrency }) {
    if (!containerEl) return;

    let L;
    try {
      L = await ensureLeafletLoaded();
    } catch (err) {
      containerEl.innerHTML = `<div class="map-fallback">${escapeHtml(err.message)}</div>`;
      return;
    }

    if (currentContainer !== containerEl) {
      destroy();
      currentContainer = containerEl;
      mapInstance = L.map(containerEl, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView([49.23, -123.02], 11);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapInstance);

      layerGroup = L.layerGroup().addTo(mapInstance);
    }

    layerGroup.clearLayers();
    const boundsPoints = [];

    // Starting location pin & radius circle
    if (origin?.lat != null && origin?.lng != null) {
      const originLatLng = [origin.lat, origin.lng];
      boundsPoints.push(originLatLng);

      const originIcon = L.divIcon({
        className: 'vanfx-origin-pin-wrap',
        html: `<div class="vanfx-origin-pin" title="${escapeHtml(origin.label || 'Starting location')}"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker(originLatLng, { icon: originIcon, zIndexOffset: 500 })
        .bindPopup(`<strong>Starting location</strong><br/>${escapeHtml(origin.label || 'Selected point')}`)
        .addTo(layerGroup);

      if (radius !== 'all' && typeof radius === 'number') {
        const circle = L.circle(originLatLng, {
          radius: radius * 1000,
          color: '#059669',
          weight: 2,
          dashArray: '6 6',
          fillColor: '#10B981',
          fillOpacity: 0.08,
        }).addTo(layerGroup);

        const circleBounds = circle.getBounds();
        boundsPoints.push(circleBounds.getNorthEast(), circleBounds.getSouthWest());
      }
    }

    // Ranked branch pins (render lower ranks first so #1 stays on top)
    [...ranked].reverse().forEach((item) => {
      const isWinner = item.rank === 1;
      const latLng = [item.branch.lat, item.branch.lng];
      boundsPoints.push(latLng);

      const shortMoney = formatMoney(item.payout, outputCurrency).replace(` ${outputCurrency}`, '');
      const pinIcon = L.divIcon({
        className: 'vanfx-branch-pin-wrap',
        html: `<div class="vanfx-branch-pin tabular-nums ${isWinner ? 'is-winner' : ''}">${
          isWinner ? '★ ' : ''
        }${escapeHtml(shortMoney)}</div>`,
        iconSize: null,
        iconAnchor: [44, 16],
      });

      const distText = formatDistance(item.distanceKm);
      const directionsUrl = buildDirectionsUrl(item.branch.address, origin);

      const popupHtml = `
        <div class="map-popup">
          <div class="map-popup-header">
            <strong>${escapeHtml(item.chain.name)}</strong>
            ${isWinner ? '<span class="map-popup-badge">Best rate</span>' : ''}
          </div>
          <div class="map-popup-meta">${escapeHtml(item.branch.neighborhood)}${
            distText ? ` · ${escapeHtml(distText)}` : ''
          }</div>
          <div class="map-popup-payout tabular-nums">${escapeHtml(
            formatMoney(item.payout, outputCurrency)
          )}</div>
          <div class="map-popup-rate tabular-nums">Rate ${formatRate(item.appliedRate)} · Published ${escapeHtml(
            item.live.publishedAt || 'live'
          )}</div>
          <div class="map-popup-actions">
            <a href="${escapeHtml(item.branch.officialUrl)}" target="_blank" rel="noopener noreferrer">Verify rate ↗</a>
            <a href="${escapeHtml(directionsUrl)}" target="_blank" rel="noopener noreferrer" class="is-primary">Directions ↗</a>
          </div>
        </div>
      `;

      L.marker(latLng, { icon: pinIcon, zIndexOffset: isWinner ? 1000 : 100 })
        .bindPopup(popupHtml, { maxWidth: 260 })
        .addTo(layerGroup);
    });

    setTimeout(() => {
      if (!mapInstance) return;
      mapInstance.invalidateSize();
      if (boundsPoints.length > 0) {
        mapInstance.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
      }
    }, 60);
  }

  return { render, destroy };
}
