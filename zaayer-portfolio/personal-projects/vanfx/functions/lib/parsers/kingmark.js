import {
  SUPPORTED_FOREIGN_CODES,
  fetchTextWithTimeout,
  validateCurrencyRates,
} from './utils.js';

const KINGMARK_TABLE_URL = 'https://kcce.azurewebsites.net/portal/exchangerate/table';
const KINGMARK_PUBLIC_URL = 'https://kingmark.ca/exchange-rates/';

export async function parseKingmark() {
  const html = await fetchTextWithTimeout(KINGMARK_TABLE_URL);

  const rates = {};
  for (const code of SUPPORTED_FOREIGN_CODES) {
    // Columns: Flag | Currency | Code | KCCE Buys at | Inverse Buy | KCCE Sells at | Inverse Sell
    const re = new RegExp(
      `<tr[^>]*>[\\s\\S]*?<td[^>]*>\\s*${code}\\s*<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>\\s*<td[^>]*>\\s*[0-9.]+\\s*<\\/td>\\s*<td[^>]*>\\s*([0-9.]+)\\s*<\\/td>`,
      'i'
    );
    const match = html.match(re);
    if (!match) continue;
    try {
      rates[code] = validateCurrencyRates(match[1], match[2], code, 'Kingmark');
    } catch {
      // Omit invalid secondary pairs
    }
  }

  if (!rates.USD) {
    throw new Error('Kingmark: USD rate row not found');
  }

  const stampMatch = html.match(/Last Updated:\s*([^<]+?)\s*<\/small>/i);
  const publishedRaw = stampMatch ? stampMatch[1].trim() : null;

  return {
    chainId: 'kingmark',
    name: 'Kingmark',
    status: 'live',
    rates,
    publishedAt: publishedRaw || 'Live on kingmark.ca',
    publishedRaw,
    sourceUrl: KINGMARK_PUBLIC_URL,
  };
}
