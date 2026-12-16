import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CaretDown, Check } from '@phosphor-icons/react';
import { cx } from '../ui';

const TONES = {
  'Ready for pickup': 'bg-[#c5ffc8]/50 text-[#004418]',
  Completed: 'bg-[#c5ffc8]/50 text-[#004418]',
  Collected: 'bg-[#c5ffc8]/50 text-[#004418]',
  'Awaiting parts': 'bg-[#fff0c8]/50 text-[#684f00]',
  'In repair': 'bg-[#dce9ff]/50 text-[#174978]',
  Diagnosing: 'bg-[#dce9ff]/50 text-[#174978]',
  Received: 'bg-[#eee9ff]/50 text-[#51407a]',
};
const tone = status => TONES[status] || 'bg-[#eee]/50 text-[#454545]';
const chip = 'inline-flex items-center whitespace-nowrap rounded-full text-[9.5px] font-semibold uppercase tracking-[.04em]';
const ITEM_HEIGHT = 32;

/** Coloured status pill that opens a menu to change the status in place. */
export default function StatusSelect({ value, options, onChange, ariaLabel }) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [menu, setMenu] = useState(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const outside = event => {
      if (!buttonRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) close();
    };
    const escape = event => { if (event.key === 'Escape') { close(); buttonRef.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  const toggle = () => {
    if (menu) { setMenu(null); return; }
    const rect = buttonRef.current.getBoundingClientRect();
    const height = options.length * (ITEM_HEIGHT + 2) + 10;
    const openUp = window.innerHeight - rect.bottom < height + 8 && rect.top > height + 8;
    setMenu({ left: rect.left, top: openUp ? rect.top - height - 6 : rect.bottom + 6, minWidth: Math.max(rect.width, 170) });
  };

  const choose = option => {
    setMenu(null);
    if (option !== value) onChange?.(option);
  };

  return <>
    <button ref={buttonRef} type="button" className={cx(chip, tone(value), 'cursor-pointer gap-[5px] py-1 pl-2.5 pr-[7px] transition hover:brightness-[.96] hover:ring-2 hover:ring-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold')} aria-label={`${ariaLabel || 'Status'}: ${value}`} aria-haspopup="listbox" aria-expanded={Boolean(menu)} onClick={toggle}>
      {value}<CaretDown weight="bold" className="size-[9px] opacity-70" />
    </button>
    {menu && createPortal(
      <div ref={menuRef} className="fixed z-[90] flex origin-top-left animate-pop flex-col gap-0.5 rounded-[10px] border border-[#cbc7c5] bg-white p-[5px] shadow-pop" role="listbox" aria-label={ariaLabel || 'Status'} style={menu}>
        {options.map(option => <button type="button" role="option" key={option} aria-selected={option === value} className={cx('flex h-8 items-center justify-between gap-3.5 rounded-md px-2 hover:bg-[#f5f1ee]', option === value && 'bg-[#f5f1ee]')} onClick={() => choose(option)}>
          <span className={cx(chip, tone(option), 'px-[9px] py-[5px]')}>{option}</span>
          {option === value && <Check weight="bold" className="size-[13px] text-ink" />}
        </button>)}
      </div>,
      document.body
    )}
  </>;
}
