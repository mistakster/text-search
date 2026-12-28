import { HAS_LATIN, hasNonAscii, isString, toComparable } from './utils';

// Scripts written without spaces between words. A combining mark belongs to the character
// before it, so it continues a run but can't start one.
const NO_SPACES = [
  // scx: the characters both kana and kanji use, like the long vowel mark, are included
  '\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}',
  '\\p{sc=Hangul}\\p{sc=Thai}\\p{sc=Lao}\\p{sc=Khmer}\\p{sc=Myanmar}'
].join('');
const NO_SPACES_RUN = new RegExp(`(?!\\p{M})[${NO_SPACES}][${NO_SPACES}\\p{M}]*`, 'gu');

// no character before Thai needs the replacement above, which saves time on other alphabets
const MAY_HAVE_NO_SPACES = /[\u0E00-\uFFFF]/;

// symbols which Unicode counts as letters or numbers, like ① ❶ ㉑ 🄋 and ℹ
const SYMBOLS = /[\u2139\u2460-\u24FF\u2776-\u2793\u3248-\u324F\u3251-\u325F\u32B1-\u32BF]|\ud83c[\udd00-\udd0c]/g;

// Latin words attached to another alphabet, as in בWhatsApp. No lookbehind: old browsers
const OTHER = '[\\p{sc=Cyrillic}\\p{sc=Greek}\\p{sc=Hebrew}\\p{sc=Arabic}]';
const HAS_OTHER = new RegExp(OTHER, 'u');
// The last letter before the other alphabet, with its marks. A tatweel joins a Hebrew or Arabic
// prefix to the word, and belongs to the prefix.
const LAST_LETTER = new RegExp([
  `(?=\\p{L})${OTHER}[\\p{M}\\u0640]*(?=(?=\\p{L})\\p{sc=Latin})`,
  `(?=\\p{L})\\p{sc=Latin}\\p{M}*(?=(?=\\p{L})${OTHER})`
].join('|'), 'gu');

// the parts of an emoji that Unicode treats as combining marks
const EMOJI_MARKS = /[\uFE0E\uFE0F\u20E3]/g;

const WORD = /[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*/gu;

function isMixed(text: string) {
  return HAS_OTHER.test(text) && HAS_LATIN.test(text);
}

// Only the words which mix the alphabets are searched for a place to split: that is slow
function splitMixed(words: string[]) {
  const result: string[] = [];

  for (const word of words) {
    if (isMixed(word)) {
      // not push(...parts), which overflows the stack when there are too many
      for (const part of word.replace(LAST_LETTER, '$& ').split(' ')) {
        result.push(part);
      }
    } else {
      result.push(word);
    }
  }

  return result;
}

export function tokenize(value: string, ignoreLatinAccents = false): string[] {
  if (!isString(value)) {
    return [];
  }

  return splitWords(toComparable(value.replace(/["']/g, ''), ignoreLatinAccents));
}

export function splitWords(text: string): string[] {
  if (hasNonAscii(text)) {
    text = text.replace(EMOJI_MARKS, ' ').replace(SYMBOLS, ' $& ');

    if (MAY_HAVE_NO_SPACES.test(text)) {
      text = text.replace(NO_SPACES_RUN, ' $& ');
    }

    if (isMixed(text)) {
      return splitMixed(text.match(WORD) || []);
    }
  }

  return text.match(WORD) || [];
}
