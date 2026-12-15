import {
  SUPPORTED_FOREIGN_CODES,
  fetchTextWithTimeout,
  validateCurrencyRates,
} from './utils.js';

const CHARLIES_URL = 'https://charliescurrency.com/rates/';

export async function parseCharlies() {
  const html = await fetchTextWithTimeout(CHARLIES_URL);

  const rates = {};
  for (const code of SUPPORTED_FOREIGN_CODES) {
    const re = new RegExp(
      `<tr[^>]*>[\\s\\S]*?<strong[^>]*>\\s*${code}\\s*<\\/strong>[\\s\\S]*?<td[^>]*class="[^"]*buy[^"]*"[^>]*>\\s*([0-9.]+)\\s*<\\/td>[\\s\\S]*?<td[^>]*class="[^"]*sell[^"]*"[^>]*>\\s*([0-9.]+)\\s*<\\/td>`,
      'i'
    );
    const match = html.match(re);
    if (!match) continue;
    try {
      rates[code] = validateCurrencyRates(match[1], match[2], code, "Charlie's");
    } catch {
      // Omit invalid secondary pairs
    }
  }

  if (!rates.USD) {
    throw new Error("Charlie's: USD rate row not found");
  }

  const stampMatch = html.match(/id="rates-updated-stamp"[^>]*>\s*([^<]+?)\s*<\/span>/i);
  const publishedRaw = stampMatch ? stampMatch[1].trim() : null;

  return {
    chainId: 'charlies',
    name: "Charlie's Currency Exchange",
    status: 'live',
    rates,
    publishedAt: publishedRaw || 'Live on charliescurrency.com',
    publishedRaw,
    sourceUrl: CHARLIES_URL,
  };
}
