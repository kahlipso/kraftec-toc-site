'use client';

import { useId, useMemo, useState } from 'react';
import type { Match, QuoteRow } from '../types/quote';
import { rankServices, resolveMatch, suggestions, type Candidate } from './matching';

type Props = {
  row: QuoteRow;
  index: number;
  catalog: Candidate[];
  field: string;
  onChange: (item: string, serviceId?: string) => void;
};

export default function ServiceInput({ row, index, catalog, field, onChange }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ranked = useMemo(() => rankServices(row.item, catalog), [row.item, catalog]);
  const choices = useMemo(() => suggestions(row.item, catalog, ranked), [row.item, catalog, ranked]);
  const match = resolveMatch(ranked, row.serviceId) ?? resolveMatch(ranked);
  const visible = open && choices.length > 0;

  function choose(choice: Match) {
    // Complete fragments, but keep the contractor's wording on full matches.
    onChange(choice.confidence ? row.item : choice.name, choice.id);
    setOpen(false);
    setActive(-1);
  }

  return (
    <>
      <div className="relative col-span-3 min-w-0 sm:col-span-1">
        <label htmlFor={id} className="block text-sm font-medium text-zinc-700">
          Service description <span className="sr-only">item {index + 1}</span>
        </label>
        <input id={id} className={field} required maxLength={200} placeholder="Describe the work"
          role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={visible}
          aria-controls={visible ? id + '-list' : undefined} aria-describedby={id + '-match'}
          aria-activedescendant={visible && active >= 0 ? id + '-' + active : undefined}
          value={row.item}
          onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); setActive(-1); }}
          onChange={e => { onChange(e.target.value); setActive(-1); setOpen(true); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') { setOpen(false); setActive(-1); }
            if (!choices.length) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              const next = e.key === 'ArrowDown' ? (active + 1) % choices.length
                : active <= 0 ? choices.length - 1 : active - 1;
              setActive(next);
              requestAnimationFrame(() => document.getElementById(id + '-' + next)?.scrollIntoView({ block: 'nearest' }));
            }
            if (visible && e.key === 'Enter') {
              e.preventDefault();
              if (active >= 0) choose(choices[active]);
              else setOpen(false);
            }
          }} />
      </div>
      {visible && (
          <ul id={id + '-list'} role="listbox" aria-label="Suggested services"
            className="order-last col-span-full max-h-56 w-full overflow-auto rounded-lg border border-zinc-200 bg-white p-1">
            {choices.map((choice, i) => (
              <li key={choice.id} id={id + '-' + i} role="option" aria-selected={active === i}
                className={'cursor-pointer rounded-lg px-3 py-2 text-sm hover:bg-zinc-100 ' + (i === active ? 'bg-zinc-100' : '')}
                onMouseDown={e => e.preventDefault()} onClick={() => choose(choice)}>
                <span className="block font-medium">{choice.name}</span>
                <span className="text-xs text-zinc-600">{choice.category}
                  {match?.id === choice.id && <span className="ml-2 font-semibold text-[#be1010]">Closest match</span>}
                </span>
              </li>
            ))}
          </ul>
      )}
      <div id={id + '-match'} aria-live="polite"
        className="order-last col-span-full text-sm text-zinc-600 empty:hidden">
        {!visible && match && <><span className="font-semibold text-black">{row.serviceId ? 'Selected' : 'Closest match'}</span> · {match.name}</>}
      </div>
    </>
  );
}
