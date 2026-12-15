export const FETCH_TIMEOUT_MS = 7000;

export const SUPPORTED_FOREIGN_CODES = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'MXN',
  'CNY',
  'AUD',
  'INR',
];

export const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-CA,en;q=0.9',
};

export async function fetchTextWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: DEFAULT_HEADERS,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.text();
}

export async function fetchJsonWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: {
      ...DEFAULT_HEADERS,
      Accept: 'application/json, text/plain, */*',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

/**
 * Validates that parsed CAD-per-1-foreign-unit rates are finite numbers
 * in realistic bounds and strictly satisfy buyRate < sellRate.
 */
export function validateCurrencyRates(buyRaw, sellRaw, code, chainName) {
  const buy = Number.parseFloat(String(buyRaw).trim());
  const sell = Number.parseFloat(String(sellRaw).trim());

  if (!Number.isFinite(buy) || !Number.isFinite(sell)) {
    throw new Error(`${chainName} (${code}): non-numeric buy/sell rate (${buyRaw}, ${sellRaw})`);
  }
  if (buy <= 0.0001 || sell >= 10.0) {
    throw new Error(`${chainName} (${code}): rate out of bounds (buy=${buy}, sell=${sell})`);
  }
  if (!(buy < sell)) {
    throw new Error(`${chainName} (${code}): invalid spread (buy=${buy} is not < sell=${sell})`);
  }

  return { buy, sell };
}

export function validateUsdRates(buyRaw, sellRaw, chainName) {
  return validateCurrencyRates(buyRaw, sellRaw, 'USD', chainName);
}

export function formatIsoToPacific(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Vancouver',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}
