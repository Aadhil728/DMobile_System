import React, { useCallback, useRef, useState } from 'react';
import { Bell } from '@phosphor-icons/react';
import NotificationPanel from './NotificationPanel';
import { useNotifications } from '../utils/notifications';
import { cx } from '../ui';

/** Bell button with an unread badge. Sits in each page header and opens the notification panel under it. */
export default function NotificationBell({ className = '', buttonClass = '' }) {
  const n = useNotifications();
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (!n) return null;
  const label = n.unread ? `Notifications, ${n.unread} unread` : 'Notifications';
  return <span className={cx('relative inline-flex', className)}>
    <button ref={buttonRef} type="button" data-notification-toggle onClick={() => setOpen(value => !value)} aria-label={label} aria-expanded={open} title="Notifications"
      className={cx('relative grid size-10 place-items-center rounded-full border border-line bg-white text-ink transition duration-150 hover:bg-soft active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold', open && 'bg-soft', buttonClass)}>
      <Bell size={20} weight={n.unread ? 'fill' : 'regular'} />
      {n.unread > 0 && <i className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-danger px-1 text-[9px] font-bold not-italic leading-none text-white">{n.unread > 9 ? '9+' : n.unread}</i>}
    </button>
    <NotificationPanel open={open} onClose={close} anchorRef={buttonRef} items={n.items} unread={n.unread} lowLimit={n.lowLimit}
      canEdit={n.canEdit} onSaveLimit={n.onSaveLimit} onReadAll={n.onReadAll} onOpenItem={item => { setOpen(false); n.onOpenItem(item); }} />
  </span>;
}
