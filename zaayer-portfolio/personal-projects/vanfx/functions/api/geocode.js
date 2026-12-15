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
    const match = Array.isArray(results)
      ? results.find((r) => isInMetroVancouver(Number(r.lat), Number(r.lon)))
      : null;

    if (!match) {
      return new Response(
        JSON.stringify({
          error:
            'Could not find that location in Metro Vancouver. Try a valid postal code (e.g., V5H 4M1) or street address.',
        }),
        { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const payload = {
      lat: Number(match.lat),
      lng: Number(match.lon),
      label: buildShortLabel(match, normalized),
      displayName: match.display_name,
      query: normalized,
    };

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
