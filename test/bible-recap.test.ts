import { expect, test } from 'bun:test';
import { bibleRecapDay } from '../shared/bible-recap.ts';
import { dayOf } from '../server/modules/calendar/time.ts';

test('Bible Recap counts calendar dates including leap day', () => {
  expect(bibleRecapDay('2026-01-01')).toBe(1);
  expect(bibleRecapDay('2026-12-12')).toBe(346);
  expect(bibleRecapDay('2028-02-29')).toBe(60);
  expect(bibleRecapDay('2028-12-31')).toBe(366);
  expect(bibleRecapDay('2029-01-01')).toBe(1);
});

test('Bible Recap changes at the house midnight', () => {
  const eastern = 'America/New_York';
  expect(bibleRecapDay(dayOf(Date.parse('2026-12-12T04:59:59Z'), eastern))).toBe(345);
  expect(bibleRecapDay(dayOf(Date.parse('2026-12-12T05:00:00Z'), eastern))).toBe(346);
});

import { planDay } from '../shared/bible-recap.ts';
import { chapters, readingFor, references, verses, videoFor, spokenWords, selectVerse, verseList, fitObservation } from '../server/family-reading.ts';

test('the wall uses the 365-day plan and never shows a day 366 link', () => {
  expect(planDay('2026-12-16')).toBe(350);
  expect(planDay('2028-12-31')).toBe(365);
  expect(planDay('2029-01-01')).toBe(1);
  expect(readingFor(350)?.reference).toBe('Ephesians 1–6');
  expect(readingFor(350)?.observation).toContain('Paul');
  expect(readingFor(351)?.reference).toBe('Philippians 1–4');
});

test('reading references preserve chapter gaps, remove duplicates and exclude study notes', () => {
  const html = [1,2,2,4].map(n => `<a href="/bible/111/EPH.${n}.NIV"><p class="title">Ephesians ${n}</p></a>`).join('');
  expect(references(chapters(html))).toBe('Ephesians 1–2, Ephesians 4');
  expect(verses('<span data-usfm="EPH.1.1"><span class="js_content">A verse</span><span class="js_note">Note</span></span>', 'EPH.1')).toBe('A verse');
  expect(() => chapters('<p>Unavailable</p>')).toThrow();
});

test('all 365 kids links use the daily videos, excluding playlist roundups', () => {
  const urls = Array.from({ length: 365 }, (_, i) => videoFor(i + 1));
  expect(new Set(urls).size).toBe(365);
  for (const url of urls) expect(url).toMatch(/^https:\/\/www.youtube.com\/watch\?v=[\w-]{11}&list=PLkgWIAVOhHuDdRhCMUqwn2cx3ro6Pf2dI$/);
  expect(videoFor(350)).toContain('ou2FMNZZnlA');
});
test('each reviewed SOAP devotional has an ESV verse and a roughly 90-second spoken length', () => {
  for (const day of [350,351,352,353]) {
    const reading = readingFor(day)!;
    expect(reading.verseUrl).toContain('.ESV');
    expect(reading.prayer).toEndWith('Amen.');
    expect(spokenWords(reading)).toBeGreaterThanOrEqual(165);
    expect(spokenWords(reading)).toBeLessThanOrEqual(205);
    console.log('Day', day, spokenWords(reading), 'words');
  }
});
test('Scripture comes from the original numbered verse without cross references', () => {
  const html = '<span data-usfm="EPH.4.32"><span class="x_content">Be kind </span><span class="x_note">Note</span><span class="x_content">to one another</span></span>';
  expect(selectVerse([{ chapter: { label: 'Ephesians 4', id: 'EPH.4' }, rows: verseList(html,'EPH.4') }])).toEqual({
    verse: 'Ephesians 4:32', scripture: 'Be kind to one another', verseUrl: 'https://www.bible.com/bible/59/EPH.4.32.ESV'
  });
});


test('duration adjustment preserves the verse, action and prayer', () => {
  const reading = readingFor(350)!;
  const extra = Array.from({length: 14}, (_,i) => 'Example ' + i + ' has a short sentence about the reading today.').join(' ');
  for (const observation of ['A short thought.', reading.observation + ' ' + extra]) {
    const fitted = fitObservation({ ...reading, observation }, extra);
    expect(spokenWords(fitted)).toBeGreaterThanOrEqual(165);
    expect(spokenWords(fitted)).toBeLessThanOrEqual(205);
    expect(fitted.scripture).toBe(reading.scripture);
    expect(fitted.application).toBe(reading.application);
    expect(fitted.prayer).toBe(reading.prayer);
  }
});

import { recapHistory } from '../server/family-reading.ts';
test('history spans exactly ten previous household dates with matching SOAP readings and videos', () => {
  const history = recapHistory('2026-12-16');
  expect(history).toHaveLength(10);
  expect(history[0].date).toBe('2026-12-15');
  expect(history[9].date).toBe('2026-12-06');
  for (const [i, entry] of history.entries()) {
    expect(entry.day).toBe(349 - i);
    expect(entry.reading?.day).toBe(entry.day);
    expect(entry.reading?.video).toBe(videoFor(entry.day));
    expect(entry.reading?.verseUrl).toContain('.ESV');
  }
});
test('history follows calendar dates across year, daylight saving and leap boundaries', () => {
  expect(recapHistory('2027-01-01')[0]).toMatchObject({date:'2026-12-31',day:365});
  expect(recapHistory('2028-03-01')[0].date).toBe('2028-02-29');
  expect(recapHistory('2026-03-09')[1].date).toBe('2026-03-07');
  expect(recapHistory('2026-11-02')[1].date).toBe('2026-10-31');
});
