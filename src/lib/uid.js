// Unique ids for repeated components (e.g. a card's aria-labelledby target). Ids only need to be
// unique within a page; one build-wide counter guarantees that, whatever is on the page twice.
let n = 0;
export const uid = (prefix = 'u') => `${prefix}-${(++n).toString(36)}`;
