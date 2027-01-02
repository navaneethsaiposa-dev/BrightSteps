import { Translated } from '../i18n';
import { phrasesIn } from '../i18n/phrases';

// Most devices have no Hindi, Telugu or Kannada voice, so the app brings its own recordings.
// Each language is one file of short MP3 phrases and an index of where each phrase starts.

interface Recordings {
  index: Record<string, [start: number, length: number]>;
  sound: Blob;
}

const FILES: Record<Translated, () => Promise<[{ default: unknown }, { default: string }]>> = {
  hi: () => Promise.all([import('../voice/hi.json'), import('../voice/hi.mp3?url')]),
  te: () => Promise.all([import('../voice/te.json'), import('../voice/te.mp3?url')]),
  kn: () => Promise.all([import('../voice/kn.json'), import('../voice/kn.mp3?url')]),
};
const CACHE = 'bs-voice';
const loaded = new Map<Translated, Promise<Recordings>>();

/** Kept on the device after the first download, so the voice also works without internet. */
async function download(url: string, lang: Translated): Promise<Blob> {
  // While developing, the file can change without its address changing
  const cache = import.meta.env.PROD ? await globalThis.caches?.open(CACHE).catch(() => undefined) : undefined;
  const saved = await cache?.match(url);
  if (saved) return saved.blob();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No recordings for ${lang}`);
  if (cache) {
    const copy = res.clone();
    // Drop the recordings of an older version; a full device must not stop the voice
    const old = (await cache.keys()).filter((k) => new RegExp(`/${lang}[^/]*\\.mp3`).test(k.url));
    await Promise.all(old.map((k) => cache.delete(k)));
    await cache.put(url, copy).catch(() => {});
  }
  return res.blob();
}

export function loadRecordings(lang: Translated): Promise<Recordings> {
  let job = loaded.get(lang);
  if (!job) {
    job = FILES[lang]().then(async ([index, url]) => ({
      index: index.default as Recordings['index'],
      sound: await download(url.default, lang),
    }));
    // Try again next time, for example when the internet is back
    job.catch(() => loaded.delete(lang));
    loaded.set(lang, job);
  }
  return job;
}

/** One sound for the whole text, or null when it has words that were not recorded. */
export async function recordingOf(text: string, lang: Translated, names: Set<string>): Promise<Blob | null> {
  const { index, sound } = await loadRecordings(lang);
  const phrases = phrasesIn(text, (p) => Object.hasOwn(index, p), names);
  return phrases && new Blob(phrases.map((p) => sound.slice(index[p][0], index[p][0] + index[p][1])), { type: 'audio/mpeg' });
}
