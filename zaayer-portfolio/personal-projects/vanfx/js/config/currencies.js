export const CURRENCIES = [
  {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: '$',
    flag: '🇨🇦',
    enabled: true,
    release: 'R1',
  },
  {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    flag: '🇺🇸',
    enabled: true,
    release: 'R1',
  },
  {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    flag: '🇪🇺',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    flag: '🇬🇧',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    flag: '🇯🇵',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'MXN',
    name: 'Mexican Peso',
    symbol: '$',
    flag: '🇲🇽',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'CNY',
    name: 'Chinese Yuan',
    symbol: '¥',
    flag: '🇨🇳',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: '$',
    flag: '🇦🇺',
    enabled: false,
    release: 'R2',
  },
  {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    flag: '🇮🇳',
    enabled: false,
    release: 'R2',
  },
];

export const RADIUS_OPTIONS = [
  { value: 2, label: '2km' },
  { value: 5, label: '5km' },
  { value: 10, label: '10km' },
  { value: 25, label: '25km' },
  { value: 'all', label: 'All' },
];

export function getCurrencyByCode(code) {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}
