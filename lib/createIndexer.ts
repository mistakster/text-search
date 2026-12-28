import { SearchIndex } from './searchIndex';
import { isArray, isString } from './utils';
import { Field, ItemToSearch } from './types';

export function createIndexer(field: Field, displayField?: string, ignoreLatinAccents = false) {
  const firstField = isArray(field) ? field[0] : field;
  const displayOrFirstField = isString(displayField) ? displayField : firstField;

  return <T extends ItemToSearch>(list: ReadonlyArray<T>) => {
    return list.map(item => new SearchIndex(item, field, displayOrFirstField, ignoreLatinAccents));
  };
}
