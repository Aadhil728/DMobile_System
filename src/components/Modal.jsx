import React from 'react';
import { cx } from '../ui';

/** Dimmed, blurred full-screen layer that centres a dialog. */
export function Backdrop({ className = '', z = 'z-50', children, ...props }) {
  return <div role="presentation" className={cx('fixed inset-0 grid animate-scrim place-items-center bg-ink/30 p-4 backdrop-blur-[6px] backdrop-saturate-[1.2]', z, className)} {...props}>{children}</div>;
}

/** White rounded dialog surface that springs in. Pass as="form" for form dialogs. */
export function Dialog({ as: Tag = 'div', className = '', children, ...props }) {
  return <Tag className={cx('origin-[50%_60%] animate-sheet rounded-xl bg-white shadow-[0_24px_70px_rgba(0,0,0,.22)]', className)} {...props}>{children}</Tag>;
}
