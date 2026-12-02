/**
 * "1 card", "3 cards". Only handles words that pluralize with a trailing "s".
 * @param {number} count
 * @param {string} word  singular form
 * @returns {string}
 */
export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
