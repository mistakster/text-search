import { tokenize } from './tokenize';
import { createIndexer } from './createIndexer';
import type { SearchIndex } from './searchIndex';
import { Field, ItemToSearch } from './types';

// enough for two queries of 100 words each
const MAX_NARROWING_CHECKS = 10_000;

type SearchOptions = {
  displayField?: string;
  ignoreLatinAccents?: boolean;
};

export function createSearch(field: Field, options?: string | SearchOptions) {
  const { displayField, ignoreLatinAccents = false }: SearchOptions =
    typeof options === 'string' ? { displayField: options } : options ?? {};
  const indexer = createIndexer(field, displayField, ignoreLatinAccents);

  return <T extends ItemToSearch>(list: ReadonlyArray<T>) => {
    const entries = indexer(list);
    let ranked = false;
    let lastTokens: string[] = [];
    let lastHits = entries;

    return (query: string) => {
      const queryTokens = tokenize(query, ignoreLatinAccents);

      if (!ranked) {
        // results with equal relevance are always in this order
        entries.slice().sort((a, b) => a.compareWith(b)).forEach((entry, i) => {
          entry.rank = i;
        });
        ranked = true;
      }

      // A longer query can only match a subset of what the previous one matched.
      // For two very long queries, checking that would take longer than the search itself.
      const canNarrow = lastTokens.length * queryTokens.length <= MAX_NARROWING_CHECKS
        && lastTokens.every(last => queryTokens.some(token => token.startsWith(last)));
      const source = canNarrow ? lastHits : entries;
      const hits: SearchIndex<T>[] = [];
      const found: [number, SearchIndex<T>][] = [];

      for (const entry of source) {
        if (queryTokens.every(token => entry.hasToken(token))) {
          let rel = Infinity;

          for (const token of queryTokens) {
            const pos = entry.findPosition(token);

            if (pos > -1 && pos < rel) {
              rel = pos;
            }
          }

          hits.push(entry);
          found.push([rel, entry]);
        }
      }

      lastTokens = queryTokens;
      lastHits = hits;

      found.sort((a, b) => a[0] === b[0] ? a[1].rank - b[1].rank : a[0] > b[0] ? 1 : -1);

      return found.map(tuple => tuple[1].item);
    };
  };
}
