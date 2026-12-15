import {
  SUPPORTED_FOREIGN_CODES,
  fetchJsonWithTimeout,
  formatIsoToPacific,
  validateCurrencyRates,
} from './utils.js';

const VBCE_API_URL =
  'https://rs1.smallfactory.dev/api/v1/rates?apikey=bc9959c3faab76071c6fb348c509f7f32';
const VBCE_PUBLIC_URL = 'https://www.vbce.ca/travel-rates';

export async function parseVbce() {
  const data = await fetchJsonWithTimeout(VBCE_API_URL);
  if (!Array.isArray(data)) {
    throw new Error('VBCE: unexpected payload shape');
  }

  const rates = {};
  let updatedAt = null;

  for (const row of data) {
    const code = String(row?.iso || '').toUpperCase();
    if (!SUPPORTED_FOREIGN_CODES.includes(code)) continue;
    try {
      rates[code] = validateCurrencyRates(row.buy_price, row.sell_price, code, 'VBCE');
      if (code === 'USD' && row.updated_at) {
        updatedAt = row.updated_at;
      }
    } catch {
      // Omit invalid secondary pairs without failing the bureau
    }
  }

  if (!rates.USD) {
    throw new Error('VBCE: USD entry not found');
  }

  return {
    chainId: 'vbce',
    name: 'VBCE',
    status: 'live',
    rates,
    publishedAt: formatIsoToPacific(updatedAt) || 'Live on vbce.ca',
    publishedRaw: updatedAt,
    sourceUrl: VBCE_PUBLIC_URL,
  };
}
