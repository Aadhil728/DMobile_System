import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { MODEL_BRAND, PHONE_MODELS } from './phoneModels';
import { sField, sLabel } from './parts';
import { cx } from '../ui';

const MAX_RESULTS = 50;

// Highlights the typed words inside a model name.
function Highlight({ name, words }) {
  if (!words.length) return name;
  const pattern = new RegExp(`(${words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return name.split(pattern).map((part, index) => index % 2 ? <mark key={index} className="rounded-sm bg-gold-soft px-0.5 text-ink">{part}</mark> : part);
}

// Searchable dropdown for the phone model. Opens the full list on click; typing filters it.
// The value stays a plain string, so a model that is not listed can still be kept as typed.
export default function ModelPicker({ id, label, value, onChange, error, errorId, placeholder }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false); // false = browsing (show everything), true = filtering by the text
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const input = useRef(null);
  const listRef = useRef(null);
  const text = value.trim();
  const query = typed ? text : '';
  const words = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);

  const matches = useMemo(() => {
    if (!words.length) return PHONE_MODELS;
    return PHONE_MODELS.filter(name => { const low = name.toLowerCase(); return words.every(word => low.includes(word)); }).slice(0, MAX_RESULTS);
  }, [words]);
  const exact = PHONE_MODELS.some(name => name.toLowerCase() === query.toLowerCase());
  const custom = query.length > 0 && !exact;
  const options = custom ? [query, ...matches] : matches;
  const optionId = index => `${listId}-opt-${index}`;

  useEffect(() => { if (open) listRef.current?.querySelector(`[id="${optionId(active)}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const openList = () => { if (!open) { setTyped(false); setActive(0); setOpen(true); } };
  const choose = name => { onChange(name); setTyped(false); setOpen(false); };
  const onKeyDown = event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); if (!open) openList(); else setActive(current => Math.min(current + 1, options.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); if (!open) openList(); else setActive(current => Math.max(current - 1, 0)); }
    else if (event.key === 'Home' && open) { event.preventDefault(); setActive(0); }
    else if (event.key === 'End' && open) { event.preventDefault(); setActive(options.length - 1); }
    else if (event.key === 'Enter' && open) { event.preventDefault(); if (options[active]) choose(options[active]); }
    else if (event.key === 'Escape' && open) { event.preventDefault(); setOpen(false); }
  };
  const onBlur = event => { if (!wrap.current?.contains(event.relatedTarget)) setOpen(false); };
  const showList = open;

  return <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className={sLabel}>{label}</label>
    <div ref={wrap} className="relative" onBlur={onBlur}>
      <input ref={input} id={id} name="device" role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list" aria-haspopup="listbox" aria-activedescendant={showList && options.length ? optionId(active) : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
        className={cx(sField, 'cursor-pointer pe-10')} value={value} placeholder={placeholder || 'Search or pick your phone'} autoComplete="off" autoCapitalize="words" spellCheck={false}
        onChange={event => { onChange(event.target.value); setTyped(true); setActive(0); setOpen(true); }}
        onFocus={event => { openList(); event.target.select(); }} onClick={openList} onKeyDown={onKeyDown} />
      <button type="button" tabIndex={-1} aria-label={open ? 'Close phone model list' : 'Open phone model list'} aria-expanded={open} aria-controls={listId}
        onMouseDown={event => event.preventDefault()} onClick={() => { if (open) setOpen(false); else { input.current?.focus(); openList(); } }}
        className="absolute end-0 top-0 flex h-9 w-10 items-center justify-center text-muted">
        <CaretDown size={18} aria-hidden="true" className={cx('transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {showList && <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-20 mt-1 max-h-[320px] overflow-y-auto overscroll-contain rounded-lg border border-line bg-white p-1">
        {options.length === 0 && <li role="presentation" className="px-3 py-2 text-[14px] text-muted">No match</li>}
        {options.map((name, index) => {
          const isCustom = custom && index === 0;
          const brand = MODEL_BRAND.get(name);
          const prev = options[index - 1];
          const heading = !isCustom && !words.length && brand && (index === 0 || MODEL_BRAND.get(prev) !== brand);
          return <React.Fragment key={`${index}-${name}`}>
            {heading && <li role="presentation" className="sticky top-0 bg-white px-3 pb-1 pt-2 text-[12px] uppercase tracking-wide text-muted">{brand}</li>}
            <li id={optionId(index)} role="option" aria-selected={index === active}
              onMouseDown={event => event.preventDefault()} onClick={() => choose(name)} onMouseMove={() => { if (active !== index) setActive(index); }}
              className={cx('flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-[14px] text-ink', index === active && 'bg-soft', isCustom && 'border-b border-line', name === value && !isCustom && index !== active && 'bg-gold-soft')}>
              {isCustom ? <span>Use &lsquo;{name}&rsquo; (not in the list)</span> : <span><Highlight name={name} words={words} /></span>}
              {words.length > 0 && !isCustom && brand && <span className="shrink-0 text-[12px] text-muted">{brand}</span>}
            </li>
          </React.Fragment>;
        })}
        {words.length > 0 && matches.length === MAX_RESULTS && <li role="presentation" className="px-3 py-2 text-[12px] text-muted">Showing the first {MAX_RESULTS}. Keep typing to narrow down</li>}
        {words.length > 0 && matches.length > 0 && matches.length < MAX_RESULTS && <li role="presentation" className="px-3 py-2 text-[12px] text-muted">{matches.length} {matches.length === 1 ? 'match' : 'matches'}</li>}
      </ul>}
    </div>
    {error}
  </div>;
}
