import { getCurrencyByCode } from './config/currencies.js';

const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Straight-line Haversine distance in kilometers.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Exact physical cash payout calculation for any CAD <-> Foreign pair.
 * All 5 Metro Vancouver chains quote CAD per 1 unit of foreign currency (buyRate < sellRate):
 * - CAD -> Foreign (dealer sells foreign cash): payoutForeign = amount / sellRate (lowest sellRate wins)
 * - Foreign -> CAD (dealer buys foreign cash):  payoutCAD = amount * buyRate      (highest buyRate wins)
 */
export function computePayout(amount, fromCurrency, toCurrency, pairRates) {
  if (!pairRates || !(pairRates.buy < pairRates.sell)) return null;

  if (fromCurrency === 'CAD' && toCurrency !== 'CAD') {
    const appliedRate = pairRates.sell;
    return {
      payout: amount / appliedRate,
      appliedRate,
      rateType: 'sell',
      outputCurrency: toCurrency,
    };
  }

  if (fromCurrency !== 'CAD' && toCurrency === 'CAD') {
    const appliedRate = pairRates.buy;
    return {
      payout: amount * appliedRate,
      appliedRate,
      rateType: 'buy',
      outputCurrency: 'CAD',
    };
  }

  return null;
}

/**
 * Filters branches by radius (when not 'all') and ranks live branches that quote
 * the selected currency by:
 * 1. Highest cash payout descending
 * 2. Closest distance ascending (tie-breaker)
 *
 * Also tracks in-radius bureaus that are live but do not quote the selected currency.
 */
export function rankBranches({
  branches,
  chainsMeta,
  liveRatesByChain,
  amount,
  fromCurrency,
  toCurrency,
  origin,
  radius,
}) {
  const foreignCode = fromCurrency === 'CAD' ? toCurrency : fromCurrency;
  const enriched = [];
  const unsupportedNearbySet = new Set();
  let nearestOutside = null;
  let inRadiusBranchCount = 0;

  for (const branch of branches) {
    const liveChain = liveRatesByChain?.[branch.chainId];
    if (!liveChain || liveChain.status !== 'live' || !liveChain.rates) {
      continue;
    }

    const distanceKm = origin
      ? haversineKm(origin.lat, origin.lng, branch.lat, branch.lng)
      : null;

    const withinRadius = radius === 'all' || distanceKm === null || distanceKm <= radius;
    if (withinRadius) {
      inRadiusBranchCount += 1;
    }

    const pairRates = liveChain.rates[foreignCode];
    if (!pairRates) {
      if (withinRadius && chainsMeta[branch.chainId]) {
        unsupportedNearbySet.add(chainsMeta[branch.chainId].name);
      }
      continue;
    }

    const calc = computePayout(amount, fromCurrency, toCurrency, pairRates);
    if (!calc) continue;

    const item = {
      branch,
      chain: chainsMeta[branch.chainId],
      live: liveChain,
      payout: calc.payout,
      appliedRate: calc.appliedRate,
      rateType: calc.rateType,
      outputCurrency: calc.outputCurrency,
      distanceKm,
    };

    if (withinRadius) {
      enriched.push(item);
    } else if (!nearestOutside || distanceKm < nearestOutside.distanceKm) {
      nearestOutside = item;
    }
  }

  enriched.sort((a, b) => {
    const payoutDiff = b.payout - a.payout;
    if (Math.abs(payoutDiff) > 0.0001) return payoutDiff;
    if (a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    return a.branch.branchName.localeCompare(b.branch.branchName);
  });

  const bestPayout = enriched.length > 0 ? enriched[0].payout : 0;
  const worstPayout = enriched.length > 0 ? enriched[enriched.length - 1].payout : 0;
  const savings = enriched.length >= 2 ? Math.max(0, bestPayout - worstPayout) : 0;

  const ranked = enriched.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    deltaVsBest: idx === 0 ? 0 : item.payout - bestPayout,
  }));

  return {
    ranked,
    bestPayout,
    worstPayout,
    savings,
    nearestOutside,
    unsupportedNearby: Array.from(unsupportedNearbySet),
    inRadiusBranchCount,
    foreignCode,
  };
}

export function formatMoney(value, currencyCode) {
  const meta = getCurrencyByCode(currencyCode);
  const symbol = meta?.symbol || '$';
  const isZeroDecimal = currencyCode === 'JPY';
  const formatted = new Intl.NumberFormat('en-CA', {
    minimumFractionDigits: isZeroDecimal ? 0 : 2,
    maximumFractionDigits: isZeroDecimal ? 0 : 2,
  }).format(Math.abs(value));
  const sign = value < 0 ? '-' : '';
  return `${sign}${symbol}${formatted} ${currencyCode}`;
}

export function formatRate(rate) {
  const num = Number(rate);
  if (num < 0.1) return num.toFixed(5);
  return num.toFixed(4);
}

export function formatDistance(km) {
  if (km === null || km === undefined) return null;
  return `${km.toFixed(1)} km away`;
}
