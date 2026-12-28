export const MOODS = ['sunny', 'sunset', 'rainy', 'night'] as const;

export type MoodName = (typeof MOODS)[number];

export const MOOD_LABEL: Record<MoodName, string> = {
  sunny: 'Sunny',
  sunset: 'Sunset',
  rainy: 'Rainy',
  night: 'Night',
};

export function parseMood(value: string | null): MoodName | null {
  if (value === 'sunny' || value === 'sunset' || value === 'rainy' || value === 'night') return value;
  return null;
}

/** How long each light holds before the next one, counted from the start of its crossfade. */
export const MOOD_HOLD_MS = 5000;

const CYCLE: MoodName[] = ['rainy', 'sunny', 'sunset', 'night'];

export function nextMood(name: MoodName): MoodName {
  const at = CYCLE.indexOf(name);
  return CYCLE[(at + 1) % CYCLE.length] ?? 'rainy';
}

/** Center of each hold in the 0–1 cycle, before the blend into the next mood. */
export function moodCycle(name: MoodName): number {
  return (MOODS.indexOf(name) + 0.12) / MOODS.length;
}
