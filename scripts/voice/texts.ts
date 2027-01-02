// Everything the app says by itself in each translated language. Used to make the recordings, and by a test
// that fails when a text has none. See README.md in this folder.
import { INITIAL_ACTIVITIES, INITIAL_LESSONS, MODULE_METADATA } from '../../src/data/seedLessons';
import { localizeActivity, localizeLesson, PACKS, Translated, translate } from '../../src/i18n';
import { wordsOf } from '../../src/i18n/phrases';

export const languages = Object.keys(PACKS) as Translated[];

/** Screen texts that are spoken. A blank is filled in while the app runs. */
const SCREEN = [
  "Let's learn together!",
  'Hello! I am Sunny. Let us learn together.',
  'Who is learning today? Tap your picture.',
  'Hello! Let’s sign you in first.',
  'Hello {name}!',
  'Opening {subject}',
  'Is it {options}?',
  ', or ',
  'What do you do first?',
  'What do you do next?',
  'Tap a picture. Then tap its name.',
  'First, tap a picture.',
  'Look closely. Try another one.',
  'Good try. {hint}',
  'Great job! You won a star!',
  'Memory cards',
  'Find two of the same',
  'Draw letters',
  'Trace with your finger',
  'Calm corner',
  'Breathe with Sunny',
  'Breathe in',
  'Breathe out',
  'Draw over the letter {glyph}',
  'Draw over the number {glyph}',
  'You have {n} star, {name}!',
  'You have {n} stars, {name}!',
  'Play one game to win your first star.',
];

/** Whole texts, and the fixed part of those with a blank. */
export function spokenTexts(lang: Translated): string[] {
  const texts = SCREEN.flatMap((s) => translate(lang, s).split(/\{\w+\}/));
  for (const m of Object.values(MODULE_METADATA)) texts.push(translate(lang, m.title), translate(lang, m.subtitle));
  for (const lesson of INITIAL_LESSONS) {
    const l = localizeLesson(lesson, lang);
    texts.push(l.title, l.lesson_content.primaryLabel, l.audio_reference);
    for (const s of l.lesson_content.steps || []) texts.push(s.audioText);
  }
  for (const activity of INITIAL_ACTIVITIES) {
    const lesson = INITIAL_LESSONS.find((l) => l.id === activity.lesson_id)!;
    const a = localizeActivity(activity, lesson, INITIAL_LESSONS, lang);
    texts.push(a.audio_prompt, a.hint_text);
    if (a.activity_type !== 'sequence') texts.push(...a.options.map((o) => o.label));
  }
  texts.push(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'); // drawing game
  for (let n = 0; n <= 100; n++) texts.push(String(n)); // stars won
  return texts.filter((x) => wordsOf(x).length > 0);
}

const LETTERS: Record<Translated, string> = {
  hi: 'ए बी सी डी ई एफ़ जी एच आई जे के एल एम एन ओ पी क्यू आर एस टी यू वी डब्ल्यू एक्स वाई ज़ेड',
  te: 'ఏ బీ సీ డీ ఈ ఎఫ్ జీ హెచ్ ఐ జే కే ఎల్ ఎమ్ ఎన్ ఓ పీ క్యూ ఆర్ ఎస్ టీ యూ వీ డబ్ల్యూ ఎక్స్ వై జెడ్',
  kn: 'ಏ ಬೀ ಸೀ ಡೀ ಈ ಎಫ್ ಜೀ ಎಚ್ ಐ ಜೇ ಕೇ ಎಲ್ ಎಮ್ ಎನ್ ಓ ಪೀ ಕ್ಯೂ ಆರ್ ಎಸ್ ಟೀ ಯೂ ವೀ ಡಬ್ಲ್ಯೂ ಎಕ್ಸ್ ವೈ ಝಡ್',
};
const WORDS =
  'Apple Ball Cat Dog Elephant Fish Grapes House Ice-cream Jug Kite Lion Moon Nest Orange Pencil Queen Rainbow Sun Tree Umbrella Van Watch Xylophone Yo-yo Zebra';
const WORDS_IN: Record<Translated, string> = {
  hi: 'ऐपल बॉल कैट डॉग एलिफ़ेंट फ़िश ग्रेप्स हाउस आइस-क्रीम जग काइट लायन मून नेस्ट ऑरेंज पेंसिल क्वीन रेनबो सन ट्री अम्ब्रेला वैन वॉच ज़ाइलोफ़ोन यो-यो ज़ेब्रा',
  te: 'యాపిల్ బాల్ క్యాట్ డాగ్ ఎలిఫెంట్ ఫిష్ గ్రేప్స్ హౌస్ ఐస్-క్రీమ్ జగ్ కైట్ లయన్ మూన్ నెస్ట్ ఆరెంజ్ పెన్సిల్ క్వీన్ రెయిన్‌బో సన్ ట్రీ అంబ్రెల్లా వ్యాన్ వాచ్ జైలోఫోన్ యో-యో జీబ్రా',
  kn: 'ಆಪಲ್ ಬಾಲ್ ಕ್ಯಾಟ್ ಡಾಗ್ ಎಲಿಫೆಂಟ್ ಫಿಶ್ ಗ್ರೇಪ್ಸ್ ಹೌಸ್ ಐಸ್-ಕ್ರೀಮ್ ಜಗ್ ಕೈಟ್ ಲಯನ್ ಮೂನ್ ನೆಸ್ಟ್ ಆರೆಂಜ್ ಪೆನ್ಸಿಲ್ ಕ್ವೀನ್ ರೇನ್‌ಬೋ ಸನ್ ಟ್ರೀ ಅಂಬ್ರೆಲಾ ವ್ಯಾನ್ ವಾಚ್ ಝೈಲೋಫೋನ್ ಯೋ-ಯೋ ಝೀಬ್ರಾ',
};

/** English letters and words spelled in the language's own script, because its voice reads only that. */
function readable(text: string, lang: Translated): string {
  const english = WORDS.split(' ');
  const spelled = WORDS_IN[lang].split(' ');
  let out = text.replace(/Ice[ -]?cream/gi, 'Ice-cream');
  english.forEach((w, i) => (out = out.replace(new RegExp(`\\b${w}\\b`, 'gi'), spelled[i])));
  out = out.replace(/\b[A-Z]\b/g, (c) => LETTERS[lang].split(' ')[c.charCodeAt(0) - 65]);
  return out
    .replace(/\d+/g, (n) => PACKS[lang].words.numbers[Number(n) - 1] || n)
    .replace(/[()“”"—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[,.!?।]\s*/, '');
}

/** One recording per sentence: the phrase it is found by, and what the voice reads. */
export function recordings(lang: Translated): Array<{ phrase: string; say: string }> {
  const list = new Map<string, string>();
  for (const text of spokenTexts(lang)) {
    for (const sentence of text.split(/(?<=[.!?।])\s+/)) {
      const phrase = wordsOf(sentence).join(' ');
      if (phrase && !list.has(phrase)) list.set(phrase, readable(sentence, lang));
    }
  }
  return [...list].map(([phrase, say]) => ({ phrase, say }));
}
