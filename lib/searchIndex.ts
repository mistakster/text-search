import { splitWords, tokenize } from './tokenize';
import { isArray, isString, toComparable } from './utils';
import { Field, ItemToSearch } from './types';

export class SearchIndex<T extends ItemToSearch> {
  rank = 0;

  private readonly tokens: string[] = [];

  private readonly values: string[] = [];

  private readonly displayValue: string = '';

  constructor(readonly item: T, field: Field, displayField?: string, ignoreLatinAccents = false) {
    const fields = isArray(field) ? field : [field];
    const record = item as Record<string, unknown>;
    const display = isString(displayField) ? record[displayField] : undefined;

    if (isString(display)) {
      this.displayValue = toComparable(display, ignoreLatinAccents);
    }

    for (let i = 0; i < fields.length; i++) {
      const value = record[fields[i]];
      const text = isString(value) ? value : '';

      // an empty value keeps the following fields at their positions for sorting
      this.values.push(text);

      // Reuse the normalized display value unless tokenizing needs to remove quotes first.
      const tokens = text === display && !/["']/.test(text)
        ? splitWords(this.displayValue)
        : tokenize(text, ignoreLatinAccents);

      // not push(...tokens): a long text would overflow the stack
      for (const token of tokens) {
        this.tokens.push(token);
      }
    }
  }

  compareWith(target: SearchIndex<T>): -1 | 0 | 1 {
    const valuesA = this.values;
    const valuesB = target.values;

    for (let i = 0; i < valuesA.length; i++) {
      if (valuesA[i] !== valuesB[i]) {
        return valuesA[i] > valuesB[i] ? 1 : -1;
      }
    }

    return 0;
  }

  hasToken(queryToken: string) {
    return this.tokens.some(token => token.startsWith(queryToken));
  }

  findPosition(queryToken: string) {
    return this.displayValue.indexOf(queryToken);
  }
}
