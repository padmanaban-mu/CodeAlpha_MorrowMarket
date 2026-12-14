const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats numeric monetary amounts in Indian Rupees (INR).
 */
export function formatCurrency(amount: number): string {
  return inrFormatter.format(amount);
}
