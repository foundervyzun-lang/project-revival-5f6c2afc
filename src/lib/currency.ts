/** All new VYZUN offers and settled creator displays use US dollars. */
export const PRIME_PRICES = { platinum: 19.99, creator: 49.99 } as const;
export const PRIME_PRICE_DESCRIPTION = '$19.99 / month · $49.99 / month (Creator)';
export function formatUSD(amount: number) {
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}
export function isUSD(currency: string) { return currency.toUpperCase() === 'USD'; }
