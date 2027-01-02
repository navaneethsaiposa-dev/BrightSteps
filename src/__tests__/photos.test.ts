import { describe, expect, it } from 'vitest';
import { PHOTO_NAMES } from '../data/photoNames';
import { PHOTOS, REAL_EXAMPLE } from '../data/photos';
import { INITIAL_LESSONS } from '../data/seedLessons';

const files = Object.keys(import.meta.glob('/public/photos/*.webp'));

describe('photos', () => {
  it('has a file for every photo name', () => {
    expect(PHOTO_NAMES.filter((n) => !files.includes(`/public/photos/${n}.webp`))).toEqual([]);
  });

  it('shows a real photo in every lesson about a real thing', () => {
    const wanted = INITIAL_LESSONS.filter((l) => ['alphabets', 'objects', 'daily_life'].includes(l.category)).flatMap((l) => [
      l.lesson_content.visualKey,
      ...(l.lesson_content.steps || []).map((s) => s.visualKey),
    ]);
    expect(wanted.length).toBeGreaterThan(90);
    expect([...new Set([...wanted, ...Object.values(REAL_EXAMPLE)])].filter((k) => !PHOTOS.has(k))).toEqual([]);
  });
});
