import {
  SUPPORTED_FOREIGN_CODES,
  fetchTextWithTimeout,
  validateCurrencyRates,
} from './utils.js';

const HAPPY_URL = 'https://happycurrency.com/';

export async function parseHappy() {
  const html = await fetchTextWithTimeout(HAPPY_URL);

  const rates = {};
  for (const code of SUPPORTED_FOREIGN_CODES) {
    const re = new RegExp(
      `<tr[^>]*>[\\s\\S]*?<td[^>]*>\\s*${code}\\s*<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>`,
      'i'
    );
    const match = html.match(re);
    if (!match) continue;
    try {
      rates[code] = validateCurrencyRates(match[1], match[2], code, 'Happy');
    } catch {
      // Omit invalid secondary pairs
    }
  }

  if (!rates.USD) {
    throw new Error('Happy: USD rate row not found');
  }

  const stampMatch = html.match(/Rates updated on\s*([^<]+?)\s*<\/p>/i);
  const publishedRaw = stampMatch ? stampMatch[1].trim() : null;

  return {
    chainId: 'happy',
    name: 'Happy Currency Exchange',
    status: 'live',
    rates,
    publishedAt: publishedRaw || 'Live on happycurrency.com',
    publishedRaw,
    sourceUrl: HAPPY_URL,
  };
}
