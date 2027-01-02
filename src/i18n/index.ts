import { Activity, Lesson, Reward } from '../types/database';
import { HI } from './hi';
import { ENGLISH_BY_ID, HINDI_BY_ID, stepAudioHi } from './lessonsHi';

export type Language = 'en' | 'hi';

/** Each language is named in its own script, so anyone can find their way back to it. */
export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
];

type Vars = Record<string, string | number>;

/** English text in, chosen language out. Text without a translation stays in English. */
export function translate(lang: Language, text: string, vars: Vars = {}): string {
  const pattern = lang === 'hi' ? HI[text] ?? text : text;
  return pattern.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/** Anything with Hindi letters needs a Hindi voice; an English lesson a teacher wrote needs an English one. */
export const languageOf = (text: string): Language => (/[ऀ-ॿ]/.test(text) ? 'hi' : 'en');

/** Built-in lessons in the chosen language. Words a teacher changed are kept as the teacher wrote them. */
export function localizeLesson(lesson: Lesson, lang: Language): Lesson {
  const en = ENGLISH_BY_ID.get(lesson.id);
  const hi = HINDI_BY_ID.get(lesson.id);
  if (lang === 'en' || !en || !hi) return lesson;
  const c = lesson.lesson_content;
  const enC = en.lesson_content;
  const hiC = hi.lesson_content;
  return {
    ...lesson,
    title: lesson.title === en.title ? hi.title : lesson.title,
    description: lesson.description === en.description ? hi.description : lesson.description,
    audio_reference: lesson.audio_reference === en.audio_reference ? hi.audio_reference : lesson.audio_reference,
    lesson_content: {
      ...c,
      primaryLabel: c.primaryLabel === enC.primaryLabel ? hiC.primaryLabel : c.primaryLabel,
      secondaryLabel: c.secondaryLabel === enC.secondaryLabel ? hiC.secondaryLabel : c.secondaryLabel,
      oneLineExplanation:
        c.oneLineExplanation === enC.oneLineExplanation ? hiC.oneLineExplanation : c.oneLineExplanation,
      steps: c.steps?.map((s) => {
        // Found by name, because a teacher may have moved or removed steps
        const i = enC.steps?.findIndex((x) => x.title === s.title) ?? -1;
        if (i < 0) return s;
        const was = enC.steps![i];
        const now = hiC.steps![i];
        return {
          ...s,
          title: now.title,
          instruction: s.instruction === was.instruction ? now.instruction : s.instruction,
          audioText: s.audioText === was.audioText ? stepAudioHi(s.stepNumber, now.title) : s.audioText,
        };
      }),
    },
  };
}

/** The same game in the chosen language. Answer ids never change, so scoring is not affected. */
export function localizeActivity(activity: Activity, lesson: Lesson, pool: Lesson[], lang: Language): Activity {
  if (lang === 'en') return activity;
  const own = localizeLesson(lesson, lang);
  const content = own.lesson_content;
  const nameOf = (match: (l: Lesson) => boolean, fallback: string) => {
    const found = pool.find(match);
    return found ? localizeLesson(found, lang).lesson_content.primaryLabel : fallback;
  };
  const change = (question: string, audio_prompt: string, hint_text: string, options = activity.options): Activity => ({
    ...activity,
    question,
    audio_prompt,
    hint_text,
    options,
  });

  if (activity.activity_type === 'sequence') {
    return change(
      `"${own.title}" के कदम सही क्रम में लगाओ!`,
      `चलो, "${own.title}" के कदम पहले से आखिरी तक लगाएँ।`,
      'सोचो, पहले क्या करते हैं, फिर क्या, और आखिर में क्या।',
      activity.options.map((o) => ({
        ...o,
        label: content.steps?.find((s) => `step-${s.stepNumber}` === o.id)?.title || o.label,
      }))
    );
  }
  if (activity.activity_type === 'counting') {
    return change(
      'यहाँ कितनी चीज़ें हैं?',
      'चलो, साथ में गिनें। यहाँ कितनी चीज़ें हैं?',
      `हर तस्वीर को छुओ और ${content.numericValue} तक गिनो।`
    );
  }
  if (activity.activity_type === 'identify_object') {
    return change(
      'इस तस्वीर में क्या है?',
      'तस्वीर को ध्यान से देखो। इसमें क्या है?',
      content.oneLineExplanation || own.description,
      activity.options.map((o) => ({ ...o, label: nameOf((l) => l.id === o.id, o.label) }))
    );
  }
  const sum = activity.question.match(/(\d+) \+ (\d+)/);
  if (sum) {
    const [, a, b] = sum;
    return change(`${a} + ${b} कितने होते हैं?`, `चलो, जोड़ें! ${a} और ${b} कितने होते हैं?`, `पहले ${a} गिनो, फिर ${b} और गिनो!`);
  }
  if (lesson.category === 'alphabets') {
    const word = lesson.lesson_content.exampleWord || lesson.lesson_content.secondaryLabel || '';
    return change(
      `“${word}” शब्द किस अक्षर से शुरू होता है?`,
      `तस्वीर देखो। ${word} शब्द किस अक्षर से शुरू होता है?`,
      `धीरे-धीरे बोलो: ${word}। यह शब्द ${content.primaryLabel} से शुरू होता है!`
    );
  }
  if (lesson.category === 'shapes' || lesson.category === 'colours') {
    const kind = lesson.category === 'shapes' ? 'आकार' : 'रंग';
    return change(
      `${content.primaryLabel} ${kind} ढूँढो!`,
      `${content.primaryLabel} ${kind} को छुओ।`,
      content.oneLineExplanation || own.description,
      activity.options.map((o) => ({
        ...o,
        label: nameOf((l) => l.category === lesson.category && l.lesson_content.visualKey === o.id, o.label),
      }))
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
  if (text in HI) return HI[text];
  const lesson = lessons.find((l) => l.title === text);
  return lesson ? localizeLesson(lesson, lang).title : text;
}

export function starName(reward: Pick<Reward, 'reward_name'>, lang: Language, lessons: Lesson[]): string {
  const name = reward.reward_name;
  if (lang === 'hi' && name in HI) return HI[name];
  return rewardText(name.replace(/ Star$/, ''), lang, lessons);
}

/** What a screen reader says for a drawn shape or a patch of colour. */
export function pictureLabel(kind: 'shape' | 'colour', key: string, lang: Language): string {
  if (lang === 'en') return `${key} ${kind}`;
  const name = HINDI_BY_ID.get(`lesson-${kind}-${key}`)?.title;
  const word = kind === 'shape' ? 'आकार' : 'रंग';
  return name ? `${name} ${word}` : word;
}
