import { INITIAL_LESSONS } from '../data/seedLessons';
import { Lesson } from '../types/database';

type GameText = [question: string, audio: string, hint: string];

/**
 * Everything a language needs for the built-in lessons and their games.
 * The letters stay English, because that subject teaches the English alphabet;
 * each word is shown with its meaning.
 */
export interface LessonWords {
  letters: Record<string, [meaning: string, hint: string]>;
  /** One to twenty. */
  numbers: string[];
  shapes: Record<string, [name: string, like: string, text: string]>;
  colours: Record<string, [name: string, like: string, text: string]>;
  objects: Record<string, [name: string, text: string]>;
  daily: Record<string, { title: string; text: string; steps: Array<[title: string, instruction: string]> }>;
  say: {
    letterTitle: (letter: string, word: string) => string;
    letter: (letter: string, word: string, meaning: string, hint: string) => string;
    countText: (n: number) => string;
    count: (n: number, word: string) => string;
    shape: (name: string, like: string, text: string) => string;
    colour: (name: string, text: string) => string;
    /** A name followed by a sentence, with a pause between them. */
    named: (name: string, text: string) => string;
    stepCount: (n: number) => string;
    step: (n: number, title: string) => string;
  };
  games: {
    order: (title: string) => GameText;
    count: (n: number) => GameText;
    /** The hint is the lesson's own sentence. */
    whatIsThis: [question: string, audio: string];
    add: (a: string, b: string) => GameText;
    firstLetter: (word: string, letter: string) => GameText;
    findShape: (name: string) => [question: string, audio: string];
    findColour: (name: string) => [question: string, audio: string];
  };
  /** For screen readers; an empty name means a colour the teacher mixed. */
  shapeLabel: (name: string) => string;
  colourLabel: (name: string) => string;
}

export function translateLesson(lesson: Lesson, words: LessonWords, screen: Record<string, string>): Lesson {
  const c = lesson.lesson_content;
  const { say } = words;
  const make = (title: string, primary: string, secondary: string, text: string, audio: string): Lesson => ({
    ...lesson,
    title,
    description: text,
    audio_reference: audio,
    lesson_content: { ...c, primaryLabel: primary, secondaryLabel: secondary, oneLineExplanation: text },
  });
  switch (lesson.category) {
    case 'alphabets': {
      const [meaning, hint] = words.letters[c.primaryLabel];
      const word = `${c.exampleWord} (${meaning})`;
      return make(
        say.letterTitle(c.primaryLabel, word),
        c.primaryLabel,
        word,
        hint,
        say.letter(c.primaryLabel, c.exampleWord!, meaning, hint)
      );
    }
    case 'numbers': {
      const n = c.numericValue!;
      const word = words.numbers[n - 1];
      return make(`${n} — ${word}`, String(n), word, say.countText(n), say.count(n, word));
    }
    case 'shapes': {
      const [name, like, text] = words.shapes[c.visualKey];
      return make(name, name, like, text, say.shape(name, like, text));
    }
    case 'colours': {
      const [name, like, text] = words.colours[c.visualKey];
      return make(name, name, like, text, say.colour(name, text));
    }
    case 'objects': {
      const [name, text] = words.objects[lesson.id.replace('lesson-', '')];
      return make(name, name, screen[c.subCategory!], text, say.named(name, text));
    }
    case 'daily_life': {
      const d = words.daily[lesson.id.replace('lesson-daily-', '')];
      const done = make(d.title, d.title, say.stepCount(d.steps.length), d.text, say.named(d.title, d.text));
      done.lesson_content.steps = c.steps!.map((s, i) => ({
        ...s,
        title: d.steps[i][0],
        instruction: d.steps[i][1],
        audioText: say.step(s.stepNumber, d.steps[i][0]),
      }));
      return done;
    }
  }
}

export const ENGLISH_BY_ID = new Map(INITIAL_LESSONS.map((l) => [l.id, l]));
