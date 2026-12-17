import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import backfill from './recap-history.json';
import { recapDate, recapLookback, type RecapEntry, planDay, planUrl, type FamilyReading } from '../shared/bible-recap.ts';
import { dayOf, houseTimeZone } from './modules/calendar/time.ts';
import videos from './recap-videos.json';

const directory = 'var/family-readings-esv-soap';
const pathFor = (day: number) => directory + '/' + day + '.json';
type Summary = Omit<FamilyReading, 'source' | 'day' | 'video'>;
type Chapter = { id: string; label: string };
const playlist = 'PLkgWIAVOhHuDdRhCMUqwn2cx3ro6Pf2dI';
export function videoFor(day: number) {
  const id = (videos as Record<string, string>)[String(day)];
  return 'https://www.youtube.com/watch?v=' + id + '&list=' + playlist;
}
const esv = (id: string) => 'https://www.bible.com/bible/59/' + id + '.ESV';

const prepared: Record<number, Summary> = {
  ...backfill,
  353: {
    reference: 'Titus 1–3',
    idea: 'Paul reminds Titus that God showed us mercy first. When we see someone who needs help, we can respond with that same kindness.',
    verse: 'Titus 3:14', verseUrl: esv('TIT.3.14'),
    scripture: 'And let our people learn to devote themselves to good works, so as to help cases of urgent need, and not be unfruitful.',
    observation: 'Imagine a tree with shiny leaves and plenty of branches. If it’s an apple tree, what would you hope to find growing there? Paul wanted the people on the island of Crete to have something to show for their faith, too. He asked Titus to teach them to notice when someone needed help right away.\n\nEarlier in the letter, Paul explains where that kindness comes from. God saved us because he is merciful. We could never earn that gift by collecting enough good deeds. Helping someone is like the fruit on the tree. It shows what’s growing inside.',
    application: 'Today, when you see someone struggling, offer one small bit of help right away. If a friend drops a whole box of crayons, get down beside them and start picking up the crayons together.',
    prayer: 'Dear God, thank you for showing us mercy. Help us see when somebody needs a hand and be quick to offer ours. Amen.',
    question: 'What’s one way we could help someone before they even ask?',
  },
  350: {
    reference: 'Ephesians 1–6',
    idea: 'Jesus brings people who were far apart into one family. Paul shows us how forgiveness can change the way we speak to each other.',
    verse: 'Ephesians 4:32', verseUrl: esv('EPH.4.32'),
    scripture: 'Be kind to one another, tenderhearted, forgiving one another, as God in Christ forgave you.',
    observation: 'Imagine two groups of children who always sit at different tables. One day, someone pushes the tables together. Now everyone has a place. Paul tells the Ephesians that Jesus did something even bigger. He brought Jews and Gentiles, people who had been separated for a long time, into one family.\n\nNotice which comes first. God forgave us before we ever got good at forgiving others. Paul calls that grace, a gift we couldn’t earn. He says our words can help build someone up. Even when we’re angry, we can choose words that help repair a friendship instead of hurting it more.',
    application: 'Today, when you feel a sharp reply coming, pause for one breath. Imagine someone knocked down a tower you worked hard to build. Try saying, “I’m upset because that took a long time. Will you help me build it again?”',
    prayer: 'Dear Jesus, thank you for making room for us in your family. When we feel hurt, help us tell the truth kindly and forgive as you forgive us. Amen.',
    question: 'What words would help you feel ready to try again after an argument?',
  },
  351: {
    reference: 'Philippians 1–4',
    idea: 'Paul found joy in Jesus even in prison. He asks us to notice what someone else needs, just as Jesus did.',
    verse: 'Philippians 2:4', verseUrl: esv('PHP.2.4'),
    scripture: 'Let each of you look not only to his own interests, but also to the interests of others.',
    observation: 'Paul was in prison when he wrote to his friends in Philippi. They couldn’t open the prison doors, but they could send someone to help. Their friend Epaphroditus made the trip and brought Paul a gift. Imagine how it felt to see a familiar face in such a lonely place.\n\nPaul wanted his friends to keep looking out for each other. He reminded them that Jesus had every reason to expect people to serve him. Instead, Jesus chose to serve others. Paul had learned that even when he had very little, he could trust Jesus to give him strength.',
    application: 'Today, look for one person who could use a hand. If you’re ready to play and someone is still putting away the dishes, ask, “Which ones can I put away?” Then stay and help until you’re both done.',
    prayer: 'Jesus, thank you for caring about what we need. Help us notice when someone feels left out or tired, and give us willing hands to help. Amen.',
    question: 'When has someone noticed what you needed before you even asked?',
  },
  352: {
    reference: '1 Timothy 1–6',
    idea: 'Paul tells Timothy that even young people can show others how to love God through their words and actions.',
    verse: '1 Timothy 4:12', verseUrl: esv('1TI.4.12'),
    scripture: 'Let no one despise you for your youth, but set the believers an example in speech, in conduct, in love, in faith, in purity.',
    observation: 'Have you ever heard someone say, “You’re too young to help”? Timothy was a young leader in a church. Paul wrote him a letter about caring for the people there. Some people liked to argue about things that didn’t help anyone. Paul wanted Timothy to teach people to love each other.\n\nHow could Timothy teach that lesson? People could listen to his words and watch what he did. Paul asked the church to pray for everyone, care for widows who had no one to help them, and share what they had. Timothy could show them how to begin.',
    application: 'Today, invite one person to join in. Imagine a new kid standing alone at recess. You don’t have to be the oldest kid on the playground to walk over and ask, “Would you like to play with us?”',
    prayer: 'God, thank you that we can show your love at any age. Give us courage to take the first step when someone needs a friend. Amen.',
    question: 'Who has taught you something good just by the way they act?',
  },
};

export function readingFor(day: number): FamilyReading | null {
  try {
    const row: Summary = prepared[day] ?? JSON.parse(readFileSync(pathFor(day), 'utf8'));
    if (valid(row)) return { ...row, day, source: planUrl(day), video: videoFor(day) };
  } catch { /* The background worker prepares missing days. */ }
  return null;
}

export function chapters(html: string): Chapter[] {
  const found = new Map<string, Chapter>();
  for (const match of html.matchAll(/href="\/bible\/\d+\/([A-Z0-9]{3}\.\d+)(?:\.[\d+-]+)?\.[A-Z0-9]+">\s*<p[^>]*>([^<]+)<\/p>/g)) {
    const [, id, label] = match;
    if (!found.has(id)) found.set(id, { id, label: label.trim() });
  }
  if (!found.size || found.size > 30) throw Error('Unexpected reading list');
  return [...found.values()];
}

export function references(list: Chapter[]) {
  const groups: { book: string; start: number; end: number }[] = [];
  for (const { label } of list) {
    const m = /^(.+) (\d+)$/.exec(label);
    if (!m) return list.map(c => c.label).join(', ');
    const last = groups.at(-1);
    if (last && last.book === m[1] && last.end + 1 === Number(m[2])) last.end++;
    else groups.push({ book: m[1], start: Number(m[2]), end: Number(m[2]) });
  }
  return groups.map(g => g.book + ' ' + g.start + (g.end === g.start ? '' : '–' + g.end)).join(', ');
}

async function page(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Error('Scripture unavailable');
  return r.text();
}

type Verse = { number: string; text: string };
export function verseList(html: string, id: string) {
  const entries = new Map<string, string>();
  let number = '';
  new HTMLRewriter().on('span[data-usfm^="' + id + '."]', {
    element(el) { number = (el.getAttribute('data-usfm') ?? '').slice(id.length + 1); },
  }).on('span[data-usfm^="' + id + '."] span[class$="_content"]', {
    text(chunk) { entries.set(number, (entries.get(number) ?? '') + chunk.text); },
  }).transform(html);
  const rows = [...entries].map(([number, text]) => ({ number, text: text.replace(/([.!?:;])(?=[A-Z])/g, '$1 ').replace(/\s+/g, ' ').trim() })).filter(v => v.text);
  if (!rows.length) throw Error('Missing chapter');
  return rows;
}
export function verses(html: string, id: string) {
  return verseList(html, id).map(v => v.text).join(' ');
}
export function spokenWords(row: Summary) {
  return [row.scripture, row.observation, row.application, row.prayer].join(' ').trim().split(/\s+/).length;
}
function valid(row: Summary) {
  return [row.reference, row.verse, row.scripture, row.idea, row.observation, row.application, row.prayer, row.question]
    .every(v => typeof v === 'string' && v.trim().length > 0)
    && /^https:\/\/www\.bible\.com\/bible\/59\/[A-Z0-9]{3}\.\d+\.\d+\.ESV$/.test(row.verseUrl)
    && row.idea.length <= 170 && row.question.length <= 180 && row.question.trim().endsWith('?')
    && spokenWords(row) >= 165 && spokenWords(row) <= 205;
}

// Choose a complete short verse from the source. The model never writes the quotation.
export function selectVerse(chapters: { chapter: Chapter; rows: Verse[] }[]) {
  const choices = chapters.flatMap(({ chapter, rows }) => rows
    .filter(v => /^\d+$/.test(v.number) && v.text.split(/\s+/).length <= 25)
    .map(v => {
      const words = v.text.split(/\s+/).length;
      const score = (/^(To |Paul,|Grace to |Greet )/.test(v.text) ? -10 : 0) + (/^[“A-Z]/.test(v.text) ? 3 : 0) + (/[.!?]”?$/.test(v.text) ? 4 : 0)
        + (words >= 9 ? 3 : 0) + (/\b(love|mercy|peace|faith|trust|grace|kind|wisdom|hope|pray|forgive|compassion|joy)\b/i.test(v.text) ? 5 : 0)
        + (/\b(God|Lord|Jesus)\b/i.test(v.text) ? 2 : 0);
      return { score, scripture: v.text, verse: chapter.label + ':' + v.number, verseUrl: esv(chapter.id + '.' + v.number) };
    }));
  const best = choices.sort((a,b) => b.score - a.score)[0];
  if (!best) throw Error('No short ESV verse');
  return { verse: best.verse, verseUrl: best.verseUrl, scripture: best.scripture };
}

// Keep complete sentences, with the quoted verse, action and prayer intact.
export function fitObservation(row: Summary, extra = '') {
  const sentences = (text: string) => text.trim().split(/(?<=[.!?])\s+/);
  const main = sentences(row.observation);
  while (spokenWords(row) > 205 && main.length > 1) {
    main.pop();
    row.observation = main.join(' ');
  }
  const added: string[] = [];
  for (const sentence of sentences(extra)) {
    if (spokenWords(row) >= 176 || !sentence || row.observation.includes(sentence)) break;
    const candidate = { ...row, observation: row.observation + (added.length ? ' ' : '\n\n') + sentence };
    if (spokenWords(candidate) > 205) break;
    row.observation = candidate.observation;
    added.push(sentence);
  }
  return row;
}

export async function generateReading(day: number): Promise<Summary> {
  const list = chapters(await page(planUrl(day)));
  const reference = references(list);
  const passages = [];
  for (const chapter of list) {
    passages.push({ chapter, rows: verseList(await page(esv(chapter.id)), chapter.id) });
  }
  const selected = selectVerse(passages);
  const scripture = passages.map(p => p.chapter.label + ': ' + p.rows.map(v => v.text).join(' ')).join('\n');

  const options = { temperature: 0.4, num_ctx: 8192, num_predict: 550, num_thread: 2 };
  async function ask(prompt: string, json = false) {
    const response = await fetch(process.env.RECAP_AI + '/api/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(600000),
      body: JSON.stringify({ model: 'qwen2.5:1.5b', stream: false, options, prompt, ...(json ? { format: 'json' } : {}) }),
    });
    if (!response.ok) throw Error('Local model unavailable');
    return String((await response.json()).response);
  }
  const parts: string[] = [];
  for (let i = 0; i < scripture.length; i += 15000) {
    const part = scripture.slice(i, i + 15000);
    parts.push(scripture.length <= 15000 ? part : await ask('Summarize these Bible passages faithfully in 140 words. Include the main people, events and themes.\n' + part));
  }
  const prompt = `Read the ESV passages for ${reference}:\n${parts.join('\n')}
Speak directly to a seven-year-old child listening to a bedtime story. You are talking to the child, never teaching a parent. Give examples from recess, sharing toys or playing with a sibling. Focus on ${selected.verse} — ${selected.scripture}
Use simple language. Stay faithful to the reading. Do not quote the text again or invent dialogue. Avoid graphic details. Return one JSON object with five strings:
"idea": Main idea in one sentence of 15 words.
"observation": 100 words. Tell what happened in this reading, including two concrete details. Explain why the focus verse matters. Use two short paragraphs.
"application": 40 words. Give one specific action for today with an example at home or school.
"prayer": 28 words. Ask God to help us practice this action today. End with Amen.
"question": One short open-ended question about the children's own lives, ending with a question mark.`;
  let advice = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const draft = JSON.parse(await ask(prompt + advice, true));
    const { idea, observation, application, prayer, question } = draft;
    const result = { reference, ...selected, idea, observation, application, prayer, question };
    if (![idea, observation, application, prayer, question].every(v => typeof v === 'string' && v.trim())) continue;
    if (/\b(?:your|our|their) (?:own )?(?:kids|children|grandchildren)\b|as parents/i.test([application, prayer, question].join(' '))) {
      advice = '\nYou are talking to a child. Ask about their friends at school. Never give parenting advice.';
      continue;
    }
    fitObservation(result);
    if (spokenWords(result) < 165) {
      const extra = await ask(`Read this ESV passage:\n${parts.join('\n')}
Our family reading so far: ${observation}
Add one new paragraph explaining the meaning of ${selected.verse} in the context of ${reference}. Mention a detail we haven't discussed. Use 8 simple sentences of 10 to 15 words each, for a child to hear. No heading, dialogue, lists, questions or quotes. Return only the new paragraph.`);
      fitObservation(result, extra);
    }
    if (valid(result)) return result;
    const delta = 183 - spokenWords(result);
    advice = '\nYour previous version was ' + spokenWords(result) + ' words with the Scripture. Make the observation ' +
      Math.max(65, String(observation).split(/\s+/).length + delta) + ' words this time. Keep the idea under 150 characters.';
  }
  throw Error('Reading outside the requested length');
}

export function recapHistory(date: string): RecapEntry[] {
  return Array.from({ length: recapLookback }, (_, i) => {
    const prior = recapDate(date, -i - 1);
    const day = planDay(prior);
    return { date: prior, day, reading: readingFor(day) };
  });
}

export function startReadings() {
  if (!process.env.RECAP_AI) return;
  async function run() {
    try {
      const date = dayOf(Date.now(), houseTimeZone());
      for (const offset of [0, 1, 2, ...Array.from({ length: recapLookback }, (_, i) => -i - 1)]) {
        const day = planDay(recapDate(date, offset));
        if (readingFor(day)) continue;
        try {
          const row = await generateReading(day);
          mkdirSync(directory, { recursive: true });
          writeFileSync(pathFor(day) + '.tmp', JSON.stringify(row));
          renameSync(pathFor(day) + '.tmp', pathFor(day));
        } catch (error) { console.warn('Bible Recap day', day, error instanceof Error ? error.message : 'unavailable'); }
      }
    } finally { setTimeout(run, 3600000).unref(); }
  }
  void run();
}
