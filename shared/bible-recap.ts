/** The ordinal of a house-local YYYY-MM-DD date, counting January 1 as day 1. */
export function bibleRecapDay(day: string): number {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const january = Date.parse(`${day.slice(0, 4)}-01-01T00:00:00Z`);
  return 1 + (midnight - january) / 86_400_000;
}

export type FamilyReading = {
  day: number;
  reference: string;
  idea: string;
  scripture: string;
  verse: string;
  verseUrl: string;
  observation: string;
  application: string;
  prayer: string;
  video: string;
  question: string;
  source: string;
};

export const planUrl = (day: number) =>
  'https://www.bible.com/reading-plans/42399-the-bible-recap-with-tara-leigh-cobble/day/' + Math.min(365, day);

// The final plan day stays available for reflection on December 31 of leap years.
export function planDay(date: string) {
  return Math.min(365, bibleRecapDay(date));
}

export const recapLookback = 10;
export type RecapEntry = { date: string; day: number; reading: FamilyReading | null };

// Do the arithmetic on calendar dates so daylight saving never skips or repeats a day.
export function recapDate(date: string, offset: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}
