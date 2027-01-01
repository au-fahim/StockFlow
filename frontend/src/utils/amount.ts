/** A price without the currency sign, in the number format of the browser. */
export const amount = (value: number | string) => {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number) : String(value);
};
