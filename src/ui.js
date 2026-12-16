// Shared Tailwind class recipes. Anything used on more than one screen lives here.
export const cx = (...parts) => parts.filter(Boolean).join(' ');

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

export const btn = `inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-[12px] font-bold transition duration-150 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 ${focusRing}`;
export const btnPrimary = `${btn} bg-ink text-white hover:bg-[#292b2e]`;
export const btnSecondary = `${btn} border border-line bg-white text-ink hover:bg-soft`;
export const btnLarge = 'min-h-[46px]';

export const iconBtn = `grid size-9 shrink-0 place-items-center rounded-lg bg-soft text-ink transition duration-150 hover:bg-line/60 active:scale-90 ${focusRing}`;
export const iconAction = `grid size-8 place-items-center rounded-lg border border-line bg-white text-ink transition duration-150 hover:bg-soft active:scale-90 ${focusRing} [&_svg]:size-4`;
export const iconActionDanger = `${iconAction} !text-danger hover:!bg-[#ffdad5]`;

// text fields
export const field = 'h-[34px] w-full min-w-0 rounded-lg border border-line bg-white px-2.5 text-[12px] font-normal text-ink outline-none transition placeholder:text-[#8b8887] focus:border-gold focus:bg-white disabled:opacity-60';
export const fieldLabel = 'flex flex-col gap-1 text-[11px] font-medium';
// a bordered shell that holds an icon + bare input and shows the focus ring itself
export const fieldShell = 'flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 transition focus-within:border-gold focus-within:bg-white';

export const card = 'rounded-[14px] border border-line bg-white';
export const eyebrow = 'text-[10px] font-bold uppercase leading-[14px] tracking-[.08em] text-gold-dark';
export const muted = 'text-[12px] leading-[19px] text-muted';
export const mono = 'tabular-nums';

export const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold';
