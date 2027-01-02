import { describe, expect, it } from 'vitest';
import { pickPairs } from '../components/games/LessonGame';
import { buildCustomActivity, INITIAL_ACTIVITIES, INITIAL_LESSONS, MODULE_METADATA } from '../data/seedLessons';
import { languageOf, localizeActivity, localizeLesson, PACKS, pictureLabel, rewardText, starName, Translated, translate } from '../i18n';
import { evaluateAdaptiveDifficulty } from '../services/adaptiveEngine';
import { Lesson, StudentProfile } from '../types/database';

const sources = import.meta.glob(
  ['../App.tsx', '../components/{common,games,student}/*.{ts,tsx}', '../context/AccessibilityContext.tsx'],
  { query: '?raw', import: 'default', eager: true }
) as Record<string, string>;

const LATIN_WORD = /[A-Za-z]{2,}/;
const byId = (id: string) => INITIAL_LESSONS.find((l) => l.id === id)!;

describe.each(Object.keys(PACKS) as Translated[])('%s', (lang) => {
  const WORDS = PACKS[lang].screen;
  const inLang = (id: string) => localizeLesson(byId(id), lang);

  describe('words on the child screens', () => {
    it('has a translation for every text passed to t()', () => {
      const keys = new Set<string>();
      for (const code of Object.values(sources)) {
        for (const m of code.matchAll(/\b(?:t|translate)\((?:\w+, )?\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/g)) keys.add(m[1] ?? m[2]);
        // t(a ? 'x' : 'y') and lists of labels
        for (const m of code.matchAll(/\b(?:label|title|text): '([^']*)'/g)) keys.add(m[1]);
      }
      expect(keys.size).toBeGreaterThan(100);
      expect([...keys].filter((k) => !(k in WORDS))).toEqual([]);
    });

    it('has no English sentence written straight into a screen', () => {
      const found: string[] = [];
      for (const [file, code] of Object.entries(sources)) {
        for (const m of code.matchAll(/(?:aria-label|title|label|nextLabel)="([^"]*[A-Za-z]{2}[^"]*)"/g)) found.push(`${file}: ${m[1]}`);
        for (const m of code.matchAll(/^\s*([A-Z][\w’',.!?&-]*(?: [\w’',.!?&-]+)*)\s*$/gm)) found.push(`${file}: ${m[1]}`);
      }
      const allowed = /BrightSteps$|BrightSteps, project|: [A-Z]\w+,$/;
      expect(found.filter((f) => !allowed.test(f))).toEqual([]);
    });

    it('keeps the same blanks in both languages', () => {
      const blanks = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
      for (const [en, text] of Object.entries(WORDS)) expect(blanks(text), en).toBe(blanks(en));
    });

    it('covers subjects, groups and level messages', () => {
      for (const m of Object.values(MODULE_METADATA)) {
        expect(WORDS).toHaveProperty([m.title]);
        expect(WORDS).toHaveProperty([m.subtitle]);
      }
      for (const l of INITIAL_LESSONS.filter((x) => x.category === 'objects')) expect(WORDS).toHaveProperty([l.sub_category!]);
      const student = { adaptive_enabled: true, consecutive_correct: 2, consecutive_incorrect: 1 } as StudentProfile;
      for (const learning_level of ['beginner', 'intermediate', 'advanced'] as const) {
        for (const params of [
          { wasCorrectFirstTry: true, attemptsUsed: 1, timeTakenSeconds: 5 },
          { wasCorrectFirstTry: false, attemptsUsed: 3, timeTakenSeconds: 5 },
          { wasCorrectFirstTry: false, attemptsUsed: 2, timeTakenSeconds: 90 },
        ]) {
          const { feedback } = evaluateAdaptiveDifficulty({ ...student, learning_level }, params);
          if (feedback.reason !== 'unchanged') expect(WORDS).toHaveProperty([feedback.message]);
        }
      }
    });

    it('fills in names and leaves English unchanged', () => {
      expect(translate(lang, 'Hi, {name}!', { name: 'Ravi' })).toMatch(/, Ravi!$/);
      expect(translate('en', 'Hi, {name}!', { name: 'Ravi' })).toBe('Hi, Ravi!');
    });
  });

  describe('translated lessons', () => {
    it('translates every built-in lesson and step', () => {
      for (const l of INITIAL_LESSONS) {
        const h = localizeLesson(l, lang);
        const texts = [h.title, h.description, h.audio_reference, h.lesson_content.oneLineExplanation!];
        for (const s of h.lesson_content.steps || []) texts.push(s.title, s.instruction, s.audioText);
        if (l.category !== 'alphabets' && l.category !== 'numbers') texts.push(h.lesson_content.primaryLabel);
        for (const t of texts) {
          expect(languageOf(t), `${l.id}: ${t}`).toBe(lang);
          // Only the alphabet lessons show English words, next to their Hindi meaning
          if (l.category !== 'alphabets') expect(t, l.id).not.toMatch(LATIN_WORD);
        }
        expect(localizeLesson(l, 'en')).toBe(l);
      }
    });

    it('keeps the words a teacher changed', () => {
      const edited: Lesson = { ...byId('lesson-obj-apple'), title: 'Green apple' };
      const h = localizeLesson(edited, lang);
      expect(h.title).toBe('Green apple');
      expect(h.description).toBe(inLang('lesson-obj-apple').description);
      const custom: Lesson = { ...byId('lesson-obj-apple'), id: 'custom-1', title: 'Mango' };
      expect(localizeLesson(custom, lang)).toBe(custom);
    });

    it('describes shapes and colours for screen readers', () => {
      expect(pictureLabel('shape', 'circle', lang)).toContain(inLang('lesson-shape-circle').title);
      expect(pictureLabel('colour', 'blue', lang)).toContain(inLang('lesson-colour-blue').title);
      expect(pictureLabel('colour', 'blue', 'en')).toBe('blue colour');
    });

    it('tells the fruit and the colour apart', () => {
      expect(inLang('lesson-obj-orange').title).not.toBe(inLang('lesson-colour-orange').title);
    });
  });

  describe('translated games', () => {
    it('translates every game without changing the answers', () => {
      for (const a of INITIAL_ACTIVITIES) {
        const lesson = byId(a.lesson_id);
        const h = localizeActivity(a, lesson, INITIAL_LESSONS, lang);
        expect(h.correct_answer).toEqual(a.correct_answer);
        expect(h.options.map((o) => o.id)).toEqual(a.options.map((o) => o.id));
        expect(new Set(h.options.map((o) => o.label)).size, a.id).toBe(a.options.length);
        for (const t of [h.question, h.audio_prompt, h.hint_text]) {
          expect(languageOf(t), `${a.id}: ${t}`).toBe(lang);
          if (lesson.category !== 'alphabets') expect(t, a.id).not.toMatch(LATIN_WORD);
        }
        for (const o of h.options) expect(o.label, a.id).not.toMatch(LATIN_WORD);
      }
    });

    it('works for a lesson a teacher added', () => {
      const custom: Lesson = {
        ...byId('lesson-obj-apple'),
        id: 'custom-1',
        title: 'Mango',
        lesson_content: { primaryLabel: 'Mango', visualType: 'object', visualKey: 'mango' },
      };
      const pool = [...INITIAL_LESSONS, custom];
      const h = localizeActivity(buildCustomActivity(custom, pool)!, custom, pool, lang);
      expect(h.question).toBe(PACKS[lang].words.games.whatIsThis[0]);
      expect(h.options.find((o) => o.id === 'custom-1')?.label).toBe('Mango');
      expect(h.options.filter((o) => languageOf(o.label) === lang)).toHaveLength(3);
    });

    it('never shows two cards with the same name in a matching game', () => {
      for (const l of INITIAL_LESSONS.filter((x) => x.category !== 'daily_life')) {
        const names = pickPairs(l, INITIAL_LESSONS.filter((x) => x.category === l.category)).map(
          (p) => localizeLesson(p, lang).lesson_content.primaryLabel
        );
        expect(new Set(names).size).toBe(3);
      }
    });
  });

  describe('translated rewards', () => {
    const star = (title: string) => starName({ reward_name: `${title} Star` }, lang, INITIAL_LESSONS);
    it('translates saved stars and badges', () => {
      for (const l of INITIAL_LESSONS) expect(languageOf(star(l.title)), l.title).toBe(lang);
      expect(star('Tracing A')).toBe(translate(lang, 'Tracing {glyph}', { glyph: 'A' }));
      expect(star('Memory cards')).toBe(WORDS['Memory cards']);
      for (const text of [
        '10 Lessons Champion',
        'Completed 10 learning activities!',
        '7 Day Streak',
        'Learned 7 days in a row!',
        'Level up: advanced',
        'Stepped up to advanced difficulty!',
      ])
        expect(rewardText(text, lang, INITIAL_LESSONS)).not.toMatch(LATIN_WORD);
    });
    it('leaves English as it was', () => {
      expect(starName({ reward_name: 'Apple Star' }, 'en', INITIAL_LESSONS)).toBe('Apple');
      expect(rewardText('7 Day Streak', 'en', INITIAL_LESSONS)).toBe('7 Day Streak');
    });
  });
});

it('translates the same texts into every language', () => {
  const [first, ...rest] = Object.values(PACKS).map((p) => Object.keys(p.screen).sort());
  for (const keys of rest) expect(keys).toEqual(first);
});
