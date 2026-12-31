// Every moment of the night, in seconds relative to midnight (0 = 2027).
export const TARGET = new Date(2027, 0, 1, 0, 0, 0).getTime();

export const BELL_GAP = 3;
export const BELLS = Array.from({ length: 12 }, (_, i) => (i - 11) * BELL_GAP); // -33 … 0
export const QUARTS = [-51, -47, -43, -39];

export const BEAT = 0.5;
export const BAR = 4 * BEAT;
export const MUSIC_1 = { start: 4, bars: 16 };    // Mica photos, 4 → 36
export const SPECTRO = { start: 36.5, dur: 9 };   // Mica hidden in the sound
export const MUSIC_2 = { start: 46, bars: 72 };   // Mica grapes, 46 → 190
export const MUSIC_END = MUSIC_2.start + MUSIC_2.bars * BAR;
