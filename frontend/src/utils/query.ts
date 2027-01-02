/** The query text of an address, without the values that are not set. */
export const toQuery = (values: object) => {
  const entries = Object.entries<unknown>({ ...values }).filter(([, value]) => value !== undefined && value !== null && value !== '');
  return new URLSearchParams(entries.map(([name, value]) => [name, String(value)])).toString();
};
