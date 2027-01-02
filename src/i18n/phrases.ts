// Recorded speech is stored as short phrases. A sentence made while the app runs, such as
// "Is it a carrot, or a banana?", is spoken by joining the phrases it contains.

/** Words without punctuation, so a phrase matches wherever it stands in a sentence. */
export const wordsOf = (text: string): string[] =>
  text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\u200c\u200d]+/gu, ' ').trim().split(' ').filter(Boolean);

/**
 * The recorded phrases that make up a text, longest first at each word. Null when a word was never
 * recorded, so a lesson a teacher wrote is not read with words missing. Names cannot be recorded
 * and are passed over.
 */
export function phrasesIn(text: string, has: (phrase: string) => boolean, names: Set<string>): string[] | null {
  const words = wordsOf(text);
  const found: string[] = [];
  for (let at = 0; at < words.length; ) {
    let size = words.length - at;
    while (size > 0 && !has(words.slice(at, at + size).join(' '))) size--;
    if (size > 0) found.push(words.slice(at, at + size).join(' '));
    else if (!names.has(words[at])) return null;
    at += Math.max(1, size);
  }
  return found.length > 0 ? found : null;
}
