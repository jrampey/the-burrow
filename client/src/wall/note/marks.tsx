/**
 * The note's line marks (run ISA wall-kit F6): small pictures
 * drawn as hidden SVG in the ink of the control they sit in. The Pi has no
 * emoji font, so none is a glyph, and none says anything alone: the words
 * beside each say what it is.
 */
import type { ReactElement } from 'react';

export type NoteMarkKind = 'close' | 'undo' | 'clear' | 'pen' | 'eraser' | 'tick' | 'saved' | 'owed' | 'plus' | 'arrow';

const PATHS: Record<NoteMarkKind, ReactElement> = {
  close: <path d="M13 13l22 22M35 13L13 35" />,
  undo: <path d="M18 10 6 22l12 12M6 22h22q14 0 14 16" />,
  clear: <path d="M8 12h32M18 12V6h12v6M12 12l2 30h20l2-30M20 20v14m8-14v14" />,
  pen: <><path className="wall-note-pen-body" d="M8 30 32 6l10 10-24 24Z" /><path d="M8 30 6 42l12-2M26 12l10 10" /></>,
  eraser: <><path className="wall-note-eraser-body" d="M8 30l18-18 12 12-18 18H14z" /><path d="M17 21l12 12M10 44h28" /></>,
  tick: <><circle cx="24" cy="24" r="18" /><path d="M15 24l6 6 12-13" /></>,
  saved: <path d="M10 25l9 9 19-20" />,
  owed: <><circle cx="24" cy="24" r="16" /><path d="M24 14v11l7 5" /></>,
  plus: <path d="M24 10v28M10 24h28" />,
  arrow: <path d="M8 24h30M28 14l10 10-10 10" />,
};

export function NoteMark({ kind }: { kind: NoteMarkKind }) {
  return (
    <svg className={`wall-note-mark wall-note-mark-${kind}`} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {PATHS[kind]}
    </svg>
  );
}
