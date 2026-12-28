import { deepStrictEqual } from 'node:assert';
import { describe, it } from 'node:test';
import * as fc from 'fast-check';
import { createSearch } from '../lib/createSearch';
import { tokenize } from '../lib/tokenize';

// titles found by the query, in a list where another item never matches
function find(title: string, query: string) {
  return createSearch('title')([{ title }, { title: 'other' }])(query).map(item => item.title);
}

function shouldFind(title: string, ...queries: string[]) {
  for (const query of queries) {
    deepStrictEqual(find(title, query), [title], `"${query}" in "${title}"`);
  }
}

describe('scripts written without spaces', () => {
  it('should find Latin words and numbers attached to the text', () => {
    shouldFind('华为P30手机壳', 'P30', 'p3', '华为', '手机', '华为P30', '华为P30手机壳');
    shouldFind('東京2020', '2020', '東京', '東京20', '東京2020');
    shouldFind('新品iPhone', 'iphone', '新品', '新品iPhone');
    shouldFind('삼성Galaxy폰', 'galaxy', '삼성', '폰');
    shouldFind('ซื้อiPhoneใหม่', 'iphone', 'ซื้อ', 'ใหม่');
    shouldFind('ຊື້iPhoneໃໝ່', 'iphone', 'ຊື້', 'ໃໝ່');
    shouldFind('ទិញiPhoneថ្មី', 'iphone', 'ទិញ', 'ថ្មី');
    shouldFind('ဝယ်iPhoneအသစ်', 'iphone', 'ဝယ်', 'အသစ်');
  });

  it('should keep a run of the text whole', () => {
    deepStrictEqual(tokenize('食べ物、ラーメン・ｺｰﾋｰ 人々'), ['食べ物', 'ラーメン', 'ｺｰﾋｰ', '人々']);
    deepStrictEqual(tokenize('대한민국 서울'), ['대한민국', '서울']);
    deepStrictEqual(tokenize('ที่นี่ น้ำ'), ['ที่นี่', 'น้ำ']);
    deepStrictEqual(find('食べ物', '物'), []);
  });

  it('should not split words of other scripts', () => {
    // these characters are used in Thai or Japanese text as well
    deepStrictEqual(tokenize('g\u0303uahu a\u0305b'), ['g\u0303uahu', 'a\u0305b']);
    deepStrictEqual(tokenize('п\u02bcять'), ['п\u02bcять']);
    deepStrictEqual(tokenize('Pokémon мир2'), ['pokémon', 'мир2']);
  });
});

describe('emoji', () => {
  it('should not hide the word that follows', () => {
    shouldFind('\u2764\ufe0fStar', 'star');
    shouldFind('\u2139\ufe0fInfo', 'info');
    shouldFind('\u2139\ufe0eInfo', 'info');
    shouldFind('1\ufe0f\u20e3First', 'first', '1');
    shouldFind('#\ufe0f\u20e3Tag', 'tag');
    shouldFind('\ud83d\udeb8\u20e0Zone', 'zone');
  });

  it('should be ignored in a query', () => {
    const list = [{ title: 'b \u2600 weather' }, { title: 'a \u2764\ufe0f' }];
    const search = createSearch('title')(list);

    deepStrictEqual(search('\u2764\ufe0f'), search(''));
    deepStrictEqual(search('\u2600\ufe0f weather'), [list[0]]);
    deepStrictEqual(tokenize('\ufe0f \u20e3 \u0301'), []);
  });
});

describe('composed and decomposed characters', () => {
  for (const word of ['café', 'Ångström', '한국', 'が', 'ǰ', 'việt']) {
    it(`should match both ways: ${word}`, () => {
      const composed = word.normalize('NFC');
      const decomposed = word.normalize('NFD');

      shouldFind(composed, decomposed, composed.toUpperCase(), decomposed.toUpperCase());
      shouldFind(decomposed, composed, composed.toUpperCase(), decomposed.toUpperCase());
    });
  }

  it('should match both ways when the letter is composed only in lower case', () => {
    shouldFind('J\u030c', '\u01f0');
    shouldFind('\u01f0', 'J\u030c');
  });

  it('should measure relevance the same way for both', () => {
    for (const query of ['é'.normalize('NFC'), 'é'.normalize('NFD')]) {
      const list = [
        { title: 'aa é'.normalize('NFC') },
        { title: 'b é'.normalize('NFD') }
      ];

      deepStrictEqual(createSearch('title')(list)(query), [list[1], list[0]]);
    }

    // the accents before the word do not move it
    const list = [
      { title: 'éé b x'.normalize('NFD') },
      { title: 'zzz b x' }
    ];

    deepStrictEqual(createSearch('title')(list)('b'), [list[0], list[1]]);
  });
});

describe('Latin accents', () => {
  it('should still distinguish accents by default', () => {
    deepStrictEqual(find('café', 'cafe'), []);
    deepStrictEqual(find('cafe', 'café'), []);
  });

  it('should optionally ignore accents in both the text and the query', () => {
    const list = ['Cafe Central', 'José Perez', 'Pokemon', 'Ångström'].map(title => ({ title }));
    const search = createSearch('title', { ignoreLatinAccents: true })(list);

    deepStrictEqual(search('café'), [list[0]]);
    deepStrictEqual(search('CAFE\u0301'), [list[0]]);
    deepStrictEqual(search('jose'), [list[1]]);
    deepStrictEqual(search('Pokémon'), [list[2]]);
    deepStrictEqual(search('angstrom'), [list[3]]);
  });

  it('should remove quotes before comparing and keep emoji marks as word boundaries', () => {
    const list = [{ title: "L'Haÿ" }, { title: 'A\ufe0fB' }];
    const search = createSearch('title', { ignoreLatinAccents: true })(list);

    deepStrictEqual(search('lhay'), [list[0]]);
    deepStrictEqual(search('b'), [list[1]]);
  });

  it('should also ignore accents when ranking by a separate display field', () => {
    const list = [{ title: 'Cafe A', label: 'A cafe' }, { title: 'Cafe B', label: 'Café' }];
    const search = createSearch('title', { displayField: 'label', ignoreLatinAccents: true })(list);

    deepStrictEqual(search('cafe'), [list[1], list[0]]);
    deepStrictEqual(createSearch('title', 'label')(list)('cafe'), list);
  });

  it('should preserve other scripts and letters without a canonical decomposition', () => {
    const index = createSearch('title', { ignoreLatinAccents: true });

    for (const [title, query] of [
      ['йога', 'иога'], ['が', 'か'], ['किताब', 'कताब'], ['삼성', '사'],
      ['ø', 'o'], ['ł', 'l'], ['ß', 'ss']
    ]) {
      const list = [{ title: 'café ' + title }];
      const search = index(list);
      deepStrictEqual(search('cafe ' + title), list, title);
      deepStrictEqual(search('cafe ' + query), [], title);
    }
  });
});

describe('a long run of combining marks', () => {
  it('should be cut, because normalizing it takes quadratic time', () => {
    const marks = '\u0301\u0323'.repeat(5000);

    // á is one character, 29 marks are left
    deepStrictEqual(tokenize(`a${marks} b`).map(token => token.length), [30, 1]);
    shouldFind(`a${marks} b`, 'b', `a${marks}`);
    deepStrictEqual(tokenize(`a${marks} b`, true), ['a', 'b']);
  });
});

describe('digits', () => {
  it('should index digits of any script', () => {
    deepStrictEqual(tokenize('सन २०२४ — ٢٠٢٤'), ['सन', '२०२४', '٢٠٢٤']);
    shouldFind('सन २०२४', '२०');
  });
});

describe('a sequence of queries over Unicode text', () => {
  const text = fc.array(
    fc.constantFrom(
      'a', 'é', 'e\u0301', 'e', '\u0301', 'İ', 'ß', 'Σ', 'σ', '東', '京', 'ー', '한', '한'.normalize('NFD'),
      'ก', '\u0e34', '1', '٢', '\u2764', '\ufe0f', '\u20e3', '\u200d', '\ud801', '\udc00', '\'', ' '
    ),
    { maxLength: 8 }
  ).map(parts => parts.join(''));

  it('should give the same results as a new search for each query', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.record({ title: text, body: text }), { maxLength: 12 }),
        fc.array(fc.tuple(fc.boolean(), text), { minLength: 2, maxLength: 8 }),
        (list, steps) => {
          const indexer = createSearch(['title', 'body']);
          const search = indexer(list);
          let query = '';

          for (const [append, part] of steps) {
            query = append ? query + part : part;
            deepStrictEqual(search(query), indexer(list)(query));
          }
        }
      ),
      { numRuns: 2000 }
    );
  });
});
