export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isArray(list: unknown): list is unknown[] | readonly unknown[] {
  return Array.isArray(list);
}

export function hasNonAscii(value: string) {
  return /[^\x00-\x7F]/.test(value);
}

export const HAS_LATIN = /\p{sc=Latin}/u;
// Only diacritical marks on Latin letters. Other marks include emoji variation selectors.
const LATIN_ACCENTS = /(\p{sc=Latin})(?:(?=\p{M})\p{Diacritic})+/gu;

// Lower case, with accented letters in one form, however they were typed.
// The case goes first: some letters have a composed form only in lower case.
export function toComparable(value: string, ignoreLatinAccents = false) {
  let text = value.toLowerCase();

  if (!hasNonAscii(text)) {
    return text;
  }

  // Normalizing a long run of combining marks takes quadratic time. Real words have a few marks,
  // and a short text can't have a run long enough to matter.
  if (text.length > 1000) {
    text = text.replace(/(\p{M}{30})\p{M}+/gu, '$1');
  }

  if (ignoreLatinAccents && HAS_LATIN.test(text)) {
    // Compose again below so that syllables such as Korean Hangul still match as a unit.
    text = text.normalize('NFD').replace(LATIN_ACCENTS, '$1');
  }

  // one sigma: the lower case of Σ depends on whether the word has been typed to its end
  return text.normalize('NFC').replace(/ς/g, 'σ');
}
