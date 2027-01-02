import { INITIAL_LESSONS } from '../data/seedLessons';
import { Activity, Lesson, Reward } from '../types/database';
import { HI } from './hi';
import { KN } from './kn';
import { LESSONS_HI } from './lessonsHi';
import { LESSONS_KN } from './lessonsKn';
import { LESSONS_TE } from './lessonsTe';
import { ENGLISH_BY_ID, LessonWords, translateLesson } from './lessonWords';
import { TE } from './te';

export type Language = 'en' | 'hi' | 'te' | 'kn';
export type Translated = Exclude<Language, 'en'>;

/** Each language is named in its own script, so anyone can find their way back to it. */
export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'te', label: 'తెలుగు' },
  { id: 'kn', label: 'ಕನ್ನಡ' },
];
/** Names the language choice itself, readable whichever language is on. */
export const LANGUAGE_HEADING = 'Language / भाषा / భాష / ಭಾಷೆ';

interface Pack {
  /** Words on the child's screens, by their English text. */
  screen: Record<string, string>;
  words: LessonWords;
  /** Letters that belong to this language. */
  script: RegExp;
  lessons: Map<string, Lesson>;
}

const pack = (screen: Pack['screen'], words: LessonWords, script: RegExp): Pack => ({
  screen,
  words,
  script,
  lessons: new Map(INITIAL_LESSONS.map((l) => [l.id, translateLesson(l, words, screen)])),
});

/**
 * To add a language: two files like te.ts and lessonsTe.ts, a line here, its name above, and its
 * recordings (scripts/voice/README.md). The type check points to the other places.
 */
export const PACKS: Record<Translated, Pack> = {
  hi: pack(HI, LESSONS_HI, /[ऀ-ॿ]/),
  te: pack(TE, LESSONS_TE, /[ఀ-౿]/),
  kn: pack(KN, LESSONS_KN, /[ಀ-೿]/),
};
const TRANSLATED = Object.keys(PACKS) as Translated[];

type Vars = Record<string, string | number>;

/** English text in, chosen language out. Text without a translation stays in English. */
export function translate(lang: Language, text: string, vars: Vars = {}): string {
  const pattern = lang === 'en' ? text : PACKS[lang].screen[text] ?? text;
  return pattern.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/** Which voice a text needs, from its letters. An English lesson a teacher wrote needs an English voice. */
export const languageOf = (text: string): Language => TRANSLATED.find((l) => PACKS[l].script.test(text)) ?? 'en';

/** Built-in lessons in the chosen language. Words a teacher changed are kept as the teacher wrote them. */
export function localizeLesson(lesson: Lesson, lang: Language): Lesson {
  if (lang === 'en') return lesson;
  const en = ENGLISH_BY_ID.get(lesson.id);
  const now = PACKS[lang].lessons.get(lesson.id);
  if (!en || !now) return lesson;
  const c = lesson.lesson_content;
  const enC = en.lesson_content;
  const nowC = now.lesson_content;
  return {
    ...lesson,
    title: lesson.title === en.title ? now.title : lesson.title,
    description: lesson.description === en.description ? now.description : lesson.description,
    audio_reference: lesson.audio_reference === en.audio_reference ? now.audio_reference : lesson.audio_reference,
    lesson_content: {
      ...c,
      primaryLabel: c.primaryLabel === enC.primaryLabel ? nowC.primaryLabel : c.primaryLabel,
      secondaryLabel: c.secondaryLabel === enC.secondaryLabel ? nowC.secondaryLabel : c.secondaryLabel,
      oneLineExplanation:
        c.oneLineExplanation === enC.oneLineExplanation ? nowC.oneLineExplanation : c.oneLineExplanation,
      steps: c.steps?.map((s) => {
        // Found by name, because a teacher may have moved or removed steps
        const i = enC.steps?.findIndex((x) => x.title === s.title) ?? -1;
        if (i < 0) return s;
        const was = enC.steps![i];
        const step = nowC.steps![i];
        return {
          ...s,
          title: step.title,
          instruction: s.instruction === was.instruction ? step.instruction : s.instruction,
          audioText: s.audioText === was.audioText ? PACKS[lang].words.say.step(s.stepNumber, step.title) : s.audioText,
        };
      }),
    },
  };
}

/** The same game in the chosen language. Answer ids never change, so scoring is not affected. */
export function localizeActivity(activity: Activity, lesson: Lesson, pool: Lesson[], lang: Language): Activity {
  if (lang === 'en') return activity;
  const { games } = PACKS[lang].words;
  const own = localizeLesson(lesson, lang);
  const content = own.lesson_content;
  const ownSentence = content.oneLineExplanation || own.description;
  const change = ([question, audio_prompt, hint_text]: [string, string, string], options = activity.options): Activity => ({
    ...activity,
    question,
    audio_prompt,
    hint_text,
    options,
  });
  const named = (match: (l: Lesson, optionId: string) => boolean) =>
    activity.options.map((o) => {
      const found = pool.find((l) => match(l, o.id));
      return { ...o, label: found ? localizeLesson(found, lang).lesson_content.primaryLabel : o.label };
    });

  if (activity.activity_type === 'sequence') {
    return change(
      games.order(own.title),
      activity.options.map((o) => ({
        ...o,
        label: content.steps?.find((s) => `step-${s.stepNumber}` === o.id)?.title || o.label,
      }))
    );
  }
  if (activity.activity_type === 'counting') return change(games.count(content.numericValue || 1));
  if (activity.activity_type === 'identify_object') {
    return change([...games.whatIsThis, ownSentence], named((l, id) => l.id === id));
  }
  const sum = activity.question.match(/(\d+) \+ (\d+)/);
  if (sum) return change(games.add(sum[1], sum[2]));
  if (lesson.category === 'alphabets') {
    const word = lesson.lesson_content.exampleWord || lesson.lesson_content.secondaryLabel || '';
    return change(games.firstLetter(word, content.primaryLabel));
  }
  if (lesson.category === 'shapes' || lesson.category === 'colours') {
    const find = lesson.category === 'shapes' ? games.findShape : games.findColour;
    return change(
      [...find(content.primaryLabel), ownSentence],
      named((l, id) => l.category === lesson.category && l.lesson_content.visualKey === id)
    );
  }
  return activity;
}

// Rewards are saved in English so reports stay the same for everyone, and translated when shown
const REWARD_PATTERNS: Array<[RegExp, string, string]> = [
  [/^Tracing (.+)$/, 'Tracing {glyph}', 'glyph'],
  [/^(\d+) Lessons Champion$/, '{n} Lessons Champion', 'n'],
  [/^Completed (\d+) learning activities!$/, 'Completed {n} learning activities!', 'n'],
  [/^(\d+) Day Streak$/, '{n} Day Streak', 'n'],
  [/^Learned (\d+) days in a row!$/, 'Learned {n} days in a row!', 'n'],
];

/** A saved reward name or description in the chosen language. */
export function rewardText(text: string, lang: Language, lessons: Lesson[]): string {
  if (lang === 'en') return text;
  for (const [pattern, key, name] of REWARD_PATTERNS) {
    const m = text.match(pattern);
    if (m) return translate(lang, key, { [name]: m[1] });
  }
  // "Orange" is both a fruit and a colour; the dictionary word is right for both
  const { screen } = PACKS[lang];
  if (text in screen) return screen[text];
  const lesson = lessons.find((l) => l.title === text);
  return lesson ? localizeLesson(lesson, lang).title : text;
}

export function starName(reward: Pick<Reward, 'reward_name'>, lang: Language, lessons: Lesson[]): string {
  const name = reward.reward_name;
  if (lang !== 'en' && name in PACKS[lang].screen) return PACKS[lang].screen[name];
  return rewardText(name.replace(/ Star$/, ''), lang, lessons);
}

/** What a screen reader says for a drawn shape or a patch of colour. */
export function pictureLabel(kind: 'shape' | 'colour', key: string, lang: Language): string {
  if (lang === 'en') return `${key} ${kind}`;
  const { lessons, words } = PACKS[lang];
  const name = lessons.get(`lesson-${kind}-${key}`)?.title || '';
  return (kind === 'shape' ? words.shapeLabel(name) : words.colourLabel(name)).trim();
}
