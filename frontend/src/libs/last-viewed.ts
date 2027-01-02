const KEY = 'stockflow-last-viewed';
const KEPT = 12;

/** IDs of the products this browser opened, newest first. */
export const getLastViewed = (): string[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const addLastViewed = (productId: string) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([productId, ...getLastViewed().filter((id) => id !== productId)].slice(0, KEPT)));
  } catch {
    // Some private windows refuse storage. The product page works without it.
  }
};
