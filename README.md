# text-search

## Overview

This code contains a simple search library that allows you to create a search function
to find items in a list based on specific fields and perform a ranked search based
on a query string.

Prepare your data as a list of objects, where each object represents an item you want
to search through. Each object should have properties corresponding to the fields you
want to use for search.

The search function will return a list of items that match the query, sorted by relevance.
The relevance is determined based on the position of the query tokens in the display field.

The display field is the one that relevance is measured in. If no display field
is provided, the first field specified in the field parameter is used instead.
Items with equal relevance are ordered by the values of the searched fields,
in the order the fields are listed.

A word matches when it starts with a word of the query, and every word of the query
has to match. Words can be written in any alphabet. A field that is missing or isn't
a string is treated as empty. A query without letters or digits returns the whole list.

- By default, `cafe` does not find `café`, and `café` does not find `cafe`.
  It makes no difference whether an accented letter is stored as one character or as a
  letter and a combining mark.
- A Korean syllable matches once it is complete: `사` does not find `삼성`.
- Chinese, Japanese, Korean, Thai, Lao, Khmer and Burmese text is not split into words.
  An unbroken run of it matches from its start only: `東京` finds `東京タワー`,
  but `タワー` does not. Latin words and numbers inside such text are separate words:
  `P30` and `手机` both find `华为P30手机壳`.

The list is indexed once, when you pass it in. If you add, remove or change items,
create the search function again.

The first query also sorts the list, so on a very large one (about 100,000 items)
it is noticeably slower than the next ones.

If you run the search on a server with queries from users, limit the length of a query.
The time grows with the number of words in it.

## Ignoring Latin accents

Pass an options object in place of the display field to ignore Latin accents when
matching words and ranking results. The original items are returned unchanged.

```ts
const search = createSearch('title', { ignoreLatinAccents: true })([
  { title: 'Café Central' }, { title: 'Jose Perez' }
]);

search('cafe'); // [{ title: 'Café Central' }]
search('José'); // [{ title: 'Jose Perez' }]
```

To rank by another field, pass `{ displayField: 'label', ignoreLatinAccents: true }`.
Accents are ignored only on Latin letters, including when written as combining
marks. Letters like `ø`, `ł` and `ß` stay distinct from `o`, `l` and `ss`. Other scripts
keep their marks, so `か` and `が` still differ.

## Requirements

Node.js 14, Chrome 64, Edge 79, Firefox 78, Safari 12, or newer. The library uses
regular expressions with Unicode properties, which older browsers don't support.

## Example

```ts
import { createSearch } from '@mistakster/text-search';

const indexer = createSearch('title'); // ['title', 'description']

const search = indexer([
  {
    title: 'Star Wars: Episode IV - A New Hope',
    description: `Luke Skywalker joins forces with a Jedi Knight,
      a cocky pilot, a Wookiee and two droids to save the galaxy from
      the Empire's world-destroying battle station, while also attempting
      to rescue Princess Leia from the mysterious Darth Vader.`
  },
  {
    title: 'Star Wars: Episode V - The Empire Strikes Back',
    description: `After the Rebels are brutally overpowered by
      the Empire on the ice planet Hoth, Luke Skywalker begins Jedi
      training with Yoda, while his friends are pursued by Darth Vader
      and a bounty hunter named Boba Fett all over the galaxy.`
  },
  {
    title: 'Star Wars: Episode VI - Return of the Jedi',
    description: `After a daring mission to rescue Han Solo from Jabba the Hutt,
      the Rebels dispatch to Endor to destroy the second Death Star. Meanwhile,
      Luke struggles to help Darth Vader back from the dark side without falling
      into the Emperor's trap.`
  }
]);

const results = search('Jedi');
```

## History

### Unreleased

- Add `ignoreLatinAccents` for matching and ranking without Latin accents (#5).

### 3.0.0

- Searching is faster, especially while a query is being typed.
- Words in non-Latin alphabets and with accented letters are now indexed and searched.
  Before, they were split apart or dropped, and a query in such an alphabet returned
  the whole list.
- Accented letters match however they are stored, composed or decomposed.
- A missing or non-string field no longer hides the fields listed after it.
- Very long texts no longer crash indexing.
- Items can be typed with a TypeScript interface.
- **Breaking:** the search works on the list as it was when indexed. Items removed
  from your array afterwards are still returned.
- **Breaking:** the part of a word after an accented or other non-Latin letter no longer
  matches on its own: `mon` does not find `Pokémon`, and `m` does not find `25µm`.
  The exceptions are text in the scripts written without spaces, described above, and
  Latin words attached to Cyrillic, Greek, Hebrew or Arabic letters, as in `בWhatsApp`.
- **Breaking:** `café` no longer finds `cafe`. It did when the accented letter was at the
  end of the word.
- **Breaking:** `cafe` no longer finds `café` stored with a combining mark. It never found
  the one stored as a single character.
- **Breaking:** browsers without Unicode properties in regular expressions
  are not supported.
