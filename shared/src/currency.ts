/**
 * Format currency in Indian Numbering System (Lakhs, Crores) with Rupee symbol
 */
export function formatCurrencyINR(amount: number, showSymbol = true): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return showSymbol ? '₹0.00' : '0.00';
  }

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const fixedStr = absAmount.toFixed(2);
  const [intPart, decPart] = fixedStr.split('.');

  // Indian numbering format regex
  let lastThree = intPart.substring(intPart.length - 3);
  const otherNumbers = intPart.substring(0, intPart.length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInt = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  const formatted = `${isNegative ? '-' : ''}${formattedInt}.${decPart}`;

  return showSymbol ? `₹${formatted}` : formatted;
}

export function roundCurrency(amount: number): number {
  if (isNaN(amount) || amount === null || amount === undefined) return 0;
  return Math.round(amount * 100) / 100;
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)} k`;
  }
  return formatCurrencyINR(amount);
}
