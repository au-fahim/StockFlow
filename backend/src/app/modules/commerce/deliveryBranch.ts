export interface IDeliveryLine {
  name: string;
  quantity: number;
  /** Branches that sell the product, with the free stock and price there. */
  offers: { branchId: string; free: number; price: number }[];
}

const listNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** Branches that can send the whole order, or a message that tells the customer what to change. */
export const planDelivery = (lines: IDeliveryLine[]) => {
  const short = lines.filter((line) => !line.offers.some((offer) => offer.free >= line.quantity));
  if (short.length) {
    const details = short.map((line) => {
      const left = Math.max(0, ...line.offers.map((offer) => offer.free));
      return left ? `${line.name} has only ${left} left` : `${line.name} is out of stock`;
    });
    return { branches: [], problem: `${details.join('. ')}. Please change your bag to continue.` };
  }
  const branchIds = [...new Set(lines.flatMap((line) => line.offers.map((offer) => offer.branchId)))];
  const options = branchIds.map((branchId) => {
    const held = lines.map((line) => ({ line, offer: line.offers.find((offer) => offer.branchId === branchId && offer.free >= line.quantity) }));
    return {
      branchId,
      missing: held.filter((item) => !item.offer).map((item) => item.line.name),
      subtotal: held.reduce((sum, { line, offer }) => sum + Math.round((offer?.price ?? 0) * 100) * line.quantity, 0) / 100,
      spare: Math.min(...held.map(({ line, offer }) => (offer?.free ?? 0) - line.quantity)),
    };
  });
  const branches = options.filter((option) => !option.missing.length);
  if (branches.length) return { branches, problem: '' };
  const fullest = options.reduce((best, option) => (option.missing.length < best.missing.length ? option : best));
  return { branches: [], problem: `These products are kept in different branches, so they cannot be sent in one delivery. Please remove ${listNames(fullest.missing)} and order it separately.` };
};
