import { useState, type FormEvent } from 'react';
import { call } from '../api.ts';
import './ask-household.css';

type Note = { title: string; text: string; source: string; href?: string };

export function AskHousehold() {
  const [question, setQuestion] = useState('');
  const [matches, setMatches] = useState<Note[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    setMatches([]);
    setMessage('Searching household notes…');
    try {
      const result = await call<{ matches: Note[] }>('/api/household/search?q=' + encodeURIComponent(question.trim()));
      setMatches(result.matches);
      setMessage(result.matches.length ? '' : 'No matching household notes.');
    } catch {
      setMessage('Local search is unavailable. Try again shortly.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="ask-household">
    <h2>Search household notes</h2>
    <form onSubmit={search}>
      <label htmlFor="household-question">Search the household’s server notes</label>
      <input id="household-question" value={question} onChange={event => setQuestion(event.target.value)}
        maxLength={400} required placeholder="Where are my movies stored?" />
      <button disabled={busy || !question.trim()}>Search notes</button>
    </form>
    <div aria-live="polite">
      {message && <p>{message}</p>}
      {matches.map(note => <article key={note.title}>
        <h3>{note.href ? <a href={note.href}>{note.title}</a> : note.title}</h3>
        <p>{note.text}</p><small>{note.source}</small>
      </article>)}
    </div>
  </section>;
}
