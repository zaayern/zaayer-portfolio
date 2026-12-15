const METRO_VAN_BOUNDS = {
  minLat: 49.0,
  maxLat: 49.45,
  minLng: -123.35,
  maxLng: -122.15,
};

const CACHE_TTL_SECONDS = 86400; // 24 hours

function normalizeQuery(raw) {
  const trimmed = String(raw || '').trim();
  // Format Canadian postal code e.g. V5H4M1 -> V5H 4M1
  const postal = trimmed.replace(/\s+/g, '').toUpperCase();
  if (/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(postal)) {
    return `${postal.slice(0, 3)} ${postal.slice(3)}`;
  }
  return trimmed;
}

function isInMetroVancouver(lat, lng) {
  return (
    lat >= METRO_VAN_BOUNDS.minLat &&
    lat <= METRO_VAN_BOUNDS.maxLat &&
    lng >= METRO_VAN_BOUNDS.minLng &&
    lng <= METRO_VAN_BOUNDS.maxLng
  );
}

function buildShortLabel(item, normalizedInput) {
  const parts = String(item.display_name || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return `${parts[0]}, ${parts[1]}`;
  }
  return parts[0] || normalizedInput;
}

const CANADIAN_POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\s\d[ABCEGHJ-NPRSTV-Z]\d$/;

function isCanadianPostalCode(normalized) {
  return CANADIAN_POSTAL_RE.test(normalized);
}

async function queryBcGeocoder(addressString) {
  const bcUrl = new URL('https://geocoder.api.gov.bc.ca/addresses.json');
  bcUrl.searchParams.set('addressString', addressString);
  bcUrl.searchParams.set('maxResults', '5');
  bcUrl.searchParams.set('minScore', '55');
  bcUrl.searchParams.set('outputSRS', '4326');
  bcUrl.searchParams.set(
    'bbox',
    `${METRO_VAN_BOUNDS.minLng},${METRO_VAN_BOUNDS.minLat},${METRO_VAN_BOUNDS.maxLng},${METRO_VAN_BOUNDS.maxLat}`
  );

  try {
    const upstream = await fetch(bcUrl.toString(), {
      headers: {
        'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!upstream.ok) return null;

    const data = await upstream.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    const match = features.find((f) => {
      const coords = f?.geometry?.coordinates;
      const precision = String(f?.properties?.matchPrecision || '').toUpperCase();
      if (!Array.isArray(coords) || coords.length < 2) return false;
      if (precision === 'PROVINCE') return false;
      const [lng, lat] = [Number(coords[0]), Number(coords[1])];
      return isInMetroVancouver(lat, lng);
    });

    if (!match) return null;

    const [lng, lat] = match.geometry.coordinates.map(Number);
    const fullAddress = match.properties?.fullAddress || addressString;
    const label = fullAddress.replace(/,\s*BC$/i, '');

    return {
      lat,
      lng,
      label,
      displayName: fullAddress,
      provider: 'bc-geocoder',
    };
  } catch {
    return null;
  }
}

async function queryNominatim(params) {
  const nominatimUrl = new URL('https://nominatim.openstreetmap.org/search');
  for (const [key, value] of Object.entries(params)) {
    nominatimUrl.searchParams.set(key, value);
  }
  nominatimUrl.searchParams.set('format', 'jsonv2');
  nominatimUrl.searchParams.set('countrycodes', 'ca');
  nominatimUrl.searchParams.set(
    'viewbox',
    `${METRO_VAN_BOUNDS.minLng},${METRO_VAN_BOUNDS.maxLat},${METRO_VAN_BOUNDS.maxLng},${METRO_VAN_BOUNDS.minLat}`
  );
  nominatimUrl.searchParams.set('bounded', '1');
  nominatimUrl.searchParams.set('limit', '3');

  const upstream = await fetch(nominatimUrl.toString(), {
    headers: {
      'User-Agent': 'VanFX/1.0 (Metro Vancouver Cash Exchange Finder)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!upstream.ok) {
    throw new Error(`Geocoder HTTP ${upstream.status}`);
  }

  const results = await upstream.json();
  return Array.isArray(results)
    ? results.find((r) => isInMetroVancouver(Number(r.lat), Number(r.lon))) || null
    : null;
}

export async function onRequestGet(context) {
  const { request } = context;
  const url = new URL(request.url);
  const rawQuery = url.searchParams.get('q') || '';
  const normalized = normalizeQuery(rawQuery);

  if (!normalized || normalized.length < 2) {
    return new Response(
      JSON.stringify({ error: 'Please enter a Metro Vancouver postal code or address.' }),
      { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  const cacheKey = new Request(
    `${url.origin}/api/geocode?q=${encodeURIComponent(normalized.toLowerCase())}`,
    { method: 'GET' }
  );
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const isPostal = isCanadianPostalCode(normalized);
  const searchQuery = /bc|british columbia|canada/i.test(normalized)
    ? normalized
    : `${normalized}, BC, Canada`;

  try {
    let payload = null;

    // 1. For street addresses, intersections, and localities, try BC Government Geocoder first
    if (!isPostal) {
      const bcMatch = await queryBcGeocoder(normalized);
      if (bcMatch) {
        payload = {
          lat: bcMatch.lat,
          lng: bcMatch.lng,
          label: bcMatch.label,
          displayName: bcMatch.displayName,
          query: normalized,
          provider: bcMatch.provider,
          approximate: false,
        };
      }
    }

    // 2. Fallback (or primary for postal codes): OpenStreetMap Nominatim + 3-char FSA fallback
    if (!payload) {
      let match = await queryNominatim({ q: searchQuery });
      let usedFsaFallback = false;

      if (!match && isPostal) {
        match = await queryNominatim({ postalcode: normalized });
        if (!match) {
          const fsa = normalized.slice(0, 3);
          match =
            (await queryNominatim({ postalcode: fsa })) ||
            (await queryNominatim({ q: `${fsa}, BC, Canada` }));
          if (match) usedFsaFallback = true;
        }
      }

      if (match) {
        const baseLabel = buildShortLabel(match, normalized);
        payload = {
          lat: Number(match.lat),
          lng: Number(match.lon),
          label: usedFsaFallback ? `${normalized} (${baseLabel})` : baseLabel,
          displayName: match.display_name,
          query: normalized,
          provider: 'nominatim',
          approximate: usedFsaFallback,
        };
      }
    }

    if (!payload) {
      return new Response(
        JSON.stringify({
          error:
            'Could not find that location in Metro Vancouver. Try a valid postal code (e.g., V5H 4M1) or street address.',
        }),
        { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const response = new Response(JSON.stringify(payload), {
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
  } catch (err) {
    console.error(JSON.stringify({ event: 'geocode_failed', query: normalized, error: String(err) }));
    return new Response(
      JSON.stringify({
        error: 'Location lookup is temporarily unavailable. Try using GPS or selecting All Metro Vancouver.',
      }),
      { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
}
