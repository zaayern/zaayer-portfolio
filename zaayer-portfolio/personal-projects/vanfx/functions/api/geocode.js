const METRO_VAN_BOUNDS = {
  minLat: 49.0,
  maxLat: 49.45,
  minLng: -123.35,
  maxLng: -122.15,
};

const CACHE_TTL_SECONDS = 86400; // 24 hours
const SUGGEST_CACHE_TTL_SECONDS = 3600; // 1 hour

const POSTAL_FULL_RE = /^([ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z])\s*(\d[ABCEGHJ-NPRSTV-Z]\d)$/i;
const POSTAL_FSA_RE = /^([ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z])$/i;

function normalizeQuery(raw) {
  const trimmed = String(raw || '').trim();
  const fullMatch = trimmed.match(POSTAL_FULL_RE);
  if (fullMatch) {
    return `${fullMatch[1].toUpperCase()} ${fullMatch[2].toUpperCase()}`;
  }
  const fsaMatch = trimmed.match(POSTAL_FSA_RE);
  if (fsaMatch) {
    return fsaMatch[1].toUpperCase();
  }
  return trimmed;
}

function extractPostalFsa(normalized) {
  const fullMatch = normalized.match(POSTAL_FULL_RE);
  if (fullMatch) return fullMatch[1].toUpperCase();
  const fsaMatch = normalized.match(POSTAL_FSA_RE);
  if (fsaMatch) return fsaMatch[1].toUpperCase();
  return null;
}

function isPlausibleLocationQuery(normalized) {
  if (!normalized || normalized.length < 3) return false;
  // Reject bare numbers like "1234" with no street name,
  // while allowing numbered Surrey/Delta streets like "10355 152"
  const hasLetter = /[a-z]/i.test(normalized);
  const hasNumberedStreet = /^\d+\s+\d+/.test(normalized);
  return hasLetter || hasNumberedStreet;
}

function isInMetroVancouver(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= METRO_VAN_BOUNDS.minLat &&
    lat <= METRO_VAN_BOUNDS.maxLat &&
    lng >= METRO_VAN_BOUNDS.minLng &&
    lng <= METRO_VAN_BOUNDS.maxLng
  );
}

function buildShortLabel(displayName, fallback) {
  const parts = String(displayName || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return `${parts[0]}, ${parts[1]}`;
  }
  return parts[0] || fallback;
}

async function lookupZippopotamFsa(fsa, originalLabel) {
  try {
    const res = await fetch(`https://api.zippopotam.us/CA/${encodeURIComponent(fsa)}`, {
      headers: { 'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)', Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const place = Array.isArray(data?.places) ? data.places[0] : null;
    if (!place) return null;
    const lat = Number(place.latitude);
    const lng = Number(place.longitude);
    if (!isInMetroVancouver(lat, lng)) return null;
    const placeName = place['place name'] || 'Metro Vancouver';
    return {
      lat,
      lng,
      label: `${originalLabel}, ${placeName}`,
      displayName: `${originalLabel}, ${placeName}, BC, Canada`,
      query: originalLabel,
    };
  } catch {
    return null;
  }
}

async function lookupNominatim(normalized) {
  const searchQuery = /bc|british columbia|canada/i.test(normalized)
    ? normalized
    : `${normalized}, BC, Canada`;

  const nominatimUrl = new URL('https://nominatim.openstreetmap.org/search');
  nominatimUrl.searchParams.set('q', searchQuery);
  nominatimUrl.searchParams.set('format', 'jsonv2');
  nominatimUrl.searchParams.set('countrycodes', 'ca');
  nominatimUrl.searchParams.set(
    'viewbox',
    `${METRO_VAN_BOUNDS.minLng},${METRO_VAN_BOUNDS.maxLat},${METRO_VAN_BOUNDS.maxLng},${METRO_VAN_BOUNDS.minLat}`
  );
  nominatimUrl.searchParams.set('bounded', '1');
  nominatimUrl.searchParams.set('limit', '3');

  try {
    const res = await fetch(nominatimUrl.toString(), {
      headers: {
        'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const results = await res.json();
    const match = Array.isArray(results)
      ? results.find((r) => isInMetroVancouver(Number(r.lat), Number(r.lon)))
      : null;
    if (!match) return null;
    return {
      lat: Number(match.lat),
      lng: Number(match.lon),
      label: buildShortLabel(match.display_name, normalized),
      displayName: match.display_name,
      query: normalized,
    };
  } catch {
    return null;
  }
}

async function fetchBcGovSuggestions(query) {
  try {
    const bcUrl = new URL('https://geocoder.api.gov.bc.ca/addresses.json');
    bcUrl.searchParams.set('addressString', query);
    bcUrl.searchParams.set('autoComplete', 'true');
    bcUrl.searchParams.set('maxResults', '5');
    bcUrl.searchParams.set('minScore', '55');
    bcUrl.searchParams.set('outputSRS', '4326');
    bcUrl.searchParams.set(
      'bbox',
      `${METRO_VAN_BOUNDS.minLng},${METRO_VAN_BOUNDS.minLat},${METRO_VAN_BOUNDS.maxLng},${METRO_VAN_BOUNDS.maxLat}`
    );

    const res = await fetch(bcUrl.toString(), {
      headers: { 'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)', Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    return features
      .map((f) => {
        const coords = f?.geometry?.coordinates || [];
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        const fullAddress = String(f?.properties?.fullAddress || '').trim();
        if (!fullAddress || !isInMetroVancouver(lat, lng)) return null;
        return {
          label: fullAddress.replace(/, BC$/i, ''),
          sublabel: 'British Columbia',
          lat,
          lng,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchPhotonSuggestions(query) {
  try {
    const pUrl = new URL('https://photon.komoot.io/api/');
    pUrl.searchParams.set('q', query);
    pUrl.searchParams.set('lat', '49.2488');
    pUrl.searchParams.set('lon', '-122.9805');
    pUrl.searchParams.set(
      'bbox',
      `${METRO_VAN_BOUNDS.minLng},${METRO_VAN_BOUNDS.minLat},${METRO_VAN_BOUNDS.maxLng},${METRO_VAN_BOUNDS.maxLat}`
    );
    pUrl.searchParams.set('limit', '5');

    const res = await fetch(pUrl.toString(), {
      headers: { 'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)', Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    return features
      .map((f) => {
        const coords = f?.geometry?.coordinates || [];
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!isInMetroVancouver(lat, lng)) return null;
        const p = f?.properties || {};
        const primary = p.housenumber && p.street
          ? `${p.housenumber} ${p.street}`
          : p.name || p.street || p.postcode;
        if (!primary) return null;
        const city = p.city || p.town || p.district || '';
        const label = city && !primary.toLowerCase().includes(city.toLowerCase())
          ? `${primary}, ${city}`
          : primary;
        return {
          label,
          sublabel: p.postcode ? `${p.postcode} · BC` : 'Metro Vancouver',
          lat,
          lng,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function handleSuggest(normalized, cache, cacheKey, context) {
  const fsa = extractPostalFsa(normalized);
  const suggestions = [];

  if (fsa) {
    const exact = await lookupNominatim(normalized);
    if (exact) {
      suggestions.push({ label: exact.label, sublabel: 'Postal code · BC', lat: exact.lat, lng: exact.lng });
    } else {
      const zipMatch = await lookupZippopotamFsa(fsa, normalized);
      if (zipMatch) {
        suggestions.push({ label: zipMatch.label, sublabel: 'Postal code · BC', lat: zipMatch.lat, lng: zipMatch.lng });
      }
    }
  } else {
    const [bcList, photonList] = await Promise.all([
      fetchBcGovSuggestions(normalized),
      fetchPhotonSuggestions(normalized),
    ]);
    const seen = new Set();
    for (const item of [...bcList, ...photonList]) {
      const key = item.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      suggestions.push(item);
      if (suggestions.length >= 5) break;
    }
  }

  const response = new Response(JSON.stringify({ suggestions }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${SUGGEST_CACHE_TTL_SECONDS}`,
    },
  });

  if (cache && suggestions.length > 0) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

export async function onRequestGet(context) {
  const { request } = context;
  const url = new URL(request.url);
  const rawQuery = url.searchParams.get('q') || '';
  const isSuggest = url.searchParams.get('suggest') === '1';
  const normalized = normalizeQuery(rawQuery);

  if (!isPlausibleLocationQuery(normalized)) {
    if (isSuggest) {
      return new Response(JSON.stringify({ suggestions: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return new Response(
      JSON.stringify({
        error:
          'Enter a full street address (e.g., 4700 Kingsway), neighborhood (e.g., Metrotown), or postal code (e.g., V5H 4M1).',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  const cacheKey = new Request(
    `${url.origin}/api/geocode?q=${encodeURIComponent(normalized.toLowerCase())}${isSuggest ? '&suggest=1' : ''}`,
    { method: 'GET' }
  );
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  if (isSuggest) {
    return handleSuggest(normalized, cache, cacheKey, context);
  }

  const fsa = extractPostalFsa(normalized);
  let resolved = await lookupNominatim(normalized);

  // Fallback 1: Canadian postal code FSA via Zippopotam (handles newer residential postal codes)
  if (!resolved && fsa) {
    resolved = await lookupZippopotamFsa(fsa, normalized);
  }

  // Fallback 2: Official BC Government Address Geocoder for street addresses
  if (!resolved && !fsa) {
    const bcMatches = await fetchBcGovSuggestions(normalized);
    if (bcMatches.length > 0) {
      resolved = {
        lat: bcMatches[0].lat,
        lng: bcMatches[0].lng,
        label: bcMatches[0].label,
        displayName: `${bcMatches[0].label}, BC, Canada`,
        query: normalized,
      };
    }
  }

  if (!resolved) {
    return new Response(
      JSON.stringify({
        error:
          'Could not find that location in Metro Vancouver. Try a valid postal code (e.g., V5H 4M1) or street address.',
      }),
      { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  const response = new Response(JSON.stringify(resolved), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
    },
  });

  if (cache) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
