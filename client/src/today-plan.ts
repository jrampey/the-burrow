import type {SkyData} from './api.ts';

type Row = SkyData['rows']['Tasks'][number];

// The monthly calendar needs historical events, the portal agenda starts today.
export function agendaRows(data:SkyData) {
  const start = data.date;
  if (!start) return data.rows.Calendar;
  const end = new Date(Date.parse(start) + 29 * 86400000).toISOString().slice(0,10);
  return data.rows.Calendar.filter(e => e.date && e.date <= end && (e.end || e.date) >= start);
}

export function tasksForDay(rows:Row[], day:string, today:string) {
  return rows.filter(t => t.date === day ||
    (day === today && (!t.date || (t.date < today && !t.done))))
    .sort((a,b) => Number(!!a.done)-Number(!!b.done)
      || (a.date || day).localeCompare(b.date || day)
      || (a.time || '24:00').localeCompare(b.time || '24:00'));
}

export function todayProfiles(data:SkyData) {
  const profiles = new Map<string,Row>();
  for (const row of [...data.rows.Tasks,...data.rows.Rewards]) {
    if (row.person && row.owner && !profiles.has(row.person)) profiles.set(row.person,row);
  }
  return [...profiles.values()];
}

// A name is only a convenience for choosing a view in the shared household.
// A duplicate or unmatched name defaults to the family overview.
export function suggestedProfile(data:SkyData, name:string) {
  const normalize = (s:string) => s.trim().toLowerCase();
  const matches = todayProfiles(data).filter(p => normalize(p.owner!) === normalize(name));
  return matches.length === 1 ? matches[0].person : undefined;
}

export function todayPlan(data:SkyData, person?:string) {
  const {date,rows} = data;
  if (!date) return;
  const profiles = todayProfiles(data);
  const selected = profiles.find(p => p.person === person);
  if (person && !selected) return;

  const tasks = tasksForDay(rows.Tasks,date,date).filter(t => !person || (!t.pool && t.person === person));
  const events = rows.Calendar.filter(e =>
    e.date && e.date <= date && (e.end || e.date) >= date &&
    (!person || !e.people?.length || e.people.includes(person)));
  const rewards = profiles.filter(p => !person || p.person === person).flatMap(profile => {
    const items = rows.Rewards.filter(r => r.person === profile.person);
    const balance = items.find(r => r.balance != null)?.balance;
    const next = items.filter(r => r.balance == null && !r.done && r.points != null)
      .sort((a,b) => a.points! - b.points!)[0];
    if (!next && balance == null) return [];
    const remaining = next && balance != null ? Math.max(0,next.points! - balance) : undefined;
    return [{profile,balance,next,remaining}];
  });
  return {date,selected,tasks,done:tasks.filter(t => t.done).length,events,rewards};
}
