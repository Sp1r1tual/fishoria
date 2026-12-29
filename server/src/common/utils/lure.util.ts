/** A lure is a hook and a bait at once, so it is told from them by its id. */
export const isLure = (itemId: string): boolean => itemId.startsWith('lure_');
