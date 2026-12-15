import { parseVbce } from '../lib/parsers/vbce.js';
import { parseCharlies } from '../lib/parsers/charlies.js';
import { parseKingmark } from '../lib/parsers/kingmark.js';
import { parseHappy } from '../lib/parsers/happy.js';
import { parseColumbia } from '../lib/parsers/columbia.js';

const CACHE_TTL_SECONDS = 300; // 5 minutes

const SOURCES = [
  { chainId: 'vbce', name: 'VBCE', sourceUrl: 'https://www.vbce.ca/travel-rates', parser: parseVbce },
  { chainId: 'charlies', name: "Charlie's Currency Exchange", sourceUrl: 'https://charliescurrency.com/rates/', parser: parseCharlies },
  { chainId: 'kingmark', name: 'Kingmark', sourceUrl: 'https://kingmark.ca/exchange-rates/', parser: parseKingmark },
  { chainId: 'happy', name: 'Happy Currency Exchange', sourceUrl: 'https://happycurrency.com/', parser: parseHappy },
  { chainId: 'columbia', name: 'Columbia Currency Exchange', sourceUrl: 'https://columbiacurrencyexchange.ca/exchange-rates/', parser: parseColumbia },
];

export async function onRequestGet(context) {
  const { request } = context;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = '';
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const startedAt = Date.now();
  const settled = await Promise.allSettled(SOURCES.map((s) => s.parser()));

  const chains = {};
  const unavailable = [];

  settled.forEach((result, index) => {
    const meta = SOURCES[index];
    if (result.status === 'fulfilled') {
      chains[meta.chainId] = result.value;
    } else {
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.error(JSON.stringify({ event: 'rate_source_failed', chainId: meta.chainId, reason }));
      chains[meta.chainId] = {
        chainId: meta.chainId,
        name: meta.name,
        status: 'unavailable',
        rates: null,
        publishedAt: null,
        sourceUrl: meta.sourceUrl,
        error: 'Temporarily unavailable',
      };
      unavailable.push(meta.name);
    }
  });

  const liveCount = SOURCES.length - unavailable.length;
  console.log(
    JSON.stringify({
      event: 'rates_fetched',
      liveCount,
      totalCount: SOURCES.length,
      durationMs: Date.now() - startedAt,
    })
  );

  const payload = {
    fetchedAt: new Date().toISOString(),
    cacheTtlSeconds: CACHE_TTL_SECONDS,
    liveCount,
    totalCount: SOURCES.length,
    unavailable,
    chains,
  };

  const response = new Response(JSON.stringify(payload), {
    status: liveCount > 0 ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': liveCount > 0 ? `public, max-age=${CACHE_TTL_SECONDS}` : 'no-store',
    },
  });

  if (cache && liveCount > 0) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return response;
}
