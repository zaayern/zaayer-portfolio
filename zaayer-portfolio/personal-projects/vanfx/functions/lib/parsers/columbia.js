import {
  SUPPORTED_FOREIGN_CODES,
  fetchTextWithTimeout,
  validateCurrencyRates,
} from './utils.js';

const COLUMBIA_URL = 'https://columbiacurrencyexchange.ca/exchange-rates/';

export async function parseColumbia() {
  const html = await fetchTextWithTimeout(COLUMBIA_URL);

  const rates = {};
  for (const code of SUPPORTED_FOREIGN_CODES) {
    const re = new RegExp(
      `<tr[^>]*>[\\s\\S]*?<td[^>]*>\\s*${code}\\s*<\\/td>\\s*<td[^>]*>[\\s\\S]*?<\\/td>\\s*<td[^>]*>[\\s\\S]*?<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>`,
      'i'
    );
    const match = html.match(re);
    if (!match) continue;
    try {
      rates[code] = validateCurrencyRates(match[1], match[2], code, 'Columbia');
    } catch {
      // Omit invalid secondary pairs
    }
  }

  if (!rates.USD) {
    throw new Error('Columbia: USD rate not found');
  }

  const stampMatch = html.match(
    /class="published-date"[^>]*>\s*(?:Last Updated:\s*)?([^<]+?)\s*<\/div>/i
  );
  const publishedRaw = stampMatch ? stampMatch[1].trim() : null;

  return {
    chainId: 'columbia',
    name: 'Columbia Currency Exchange',
    status: 'live',
    rates,
    publishedAt: publishedRaw ? `${publishedRaw} PST` : 'Live on columbiacurrencyexchange.ca',
    publishedRaw,
    sourceUrl: COLUMBIA_URL,
  };
}
