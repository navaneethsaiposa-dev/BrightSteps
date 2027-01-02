import { useMemo } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import { Lesson } from '../types/database';
import { localizeLesson, translate } from './index';

/** `t` translates words in the code, `tl` translates a lesson. */
export function useLanguage() {
  const { settings } = useAccessibility();
  const lang = settings.language;
  return useMemo(
    () => ({
      lang,
      t: (text: string, vars?: Record<string, string | number>) => translate(lang, text, vars),
      tl: (lesson: Lesson) => localizeLesson(lesson, lang),
    }),
    [lang]
  );
}
