import { describe, expect, it } from 'vitest';
import { spokenTexts } from '../../scripts/voice/texts';
import { translate } from '../i18n';
import { phrasesIn } from '../i18n/phrases';
import hi from '../voice/hi.json';
import kn from '../voice/kn.json';
import te from '../voice/te.json';

describe.each([
  ['hi', hi],
  ['te', te],
  ['kn', kn],
] as const)('recorded voice: %s', (lang, index) => {
  const has = (p: string) => Object.hasOwn(index, p);
  const none = new Set<string>();

  it('has a recording for everything the app says', () => {
    expect(spokenTexts(lang).filter((text) => !phrasesIn(text, has, none))).toEqual([]);
  });

  it('joins phrases for sentences made while the app runs', () => {
    const options = ['A', 'B', '3'].join(translate(lang, ', or '));
    const found = phrasesIn(translate(lang, 'Is it {options}?', { options }), has, none)!;
    expect(found).toEqual(expect.arrayContaining(['A', 'B', '3']));
  });

  it('passes over names, but refuses other unknown words', () => {
    const hello = translate(lang, 'Hello {name}!', { name: 'Zoya' });
    expect(phrasesIn(hello, has, new Set(['Zoya']))).toHaveLength(1);
    expect(phrasesIn(hello, has, none)).toBeNull();
  });
});
