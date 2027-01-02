import { PHOTO_NAMES } from './photoNames';

/** Pictures that have a real photo. Every other picture is still drawn. */
export const PHOTOS = new Set(PHOTO_NAMES);

/** A real thing to show next to each shape and colour, matching what the lesson says. */
export const REAL_EXAMPLE: Record<string, string> = {
  circle: 'clock',
  square: 'real_window',
  rectangle: 'door',
  triangle: 'real_pizza',
  star: 'real_star',
  oval: 'real_egg',
  red: 'apple',
  blue: 'real_sky',
  green: 'real_leaf',
  yellow: 'banana',
  orange: 'orange_fruit',
  purple: 'grapes',
  black: 'real_night',
  white: 'cloud',
};
