import React from 'react';
import { DeviceMobile, Headphones } from '@phosphor-icons/react';
import { cx } from '../ui';

/** Small square product/device thumbnail with an icon fallback when there is no image. */
export default function Thumb({ src, name = '', accessory = false, size = 36, className = '' }) {
  const Icon = accessory ? Headphones : DeviceMobile;
  const fill = size === 'fill';
  return <span
    className={cx('shrink-0 place-items-center overflow-hidden bg-soft text-[#8b8887]', fill ? 'relative grid aspect-[4/3] w-full rounded-[10px]' : 'inline-grid rounded-lg border border-line', className)}
    style={fill ? undefined : { width: size, height: size }}
    aria-hidden={src ? undefined : 'true'}>
    {src ? <img className={cx('block', fill ? 'absolute inset-0 size-full bg-white object-contain p-1.5' : 'size-full object-cover')} src={src} alt={name} loading="lazy" /> : <Icon weight="duotone" size={fill ? 44 : Math.round(size * .55)} />}
  </span>;
}

export const isAccessory = product => product.condition === 'Accessory' || /accessor/i.test(product.category || '') || /^ACC-/i.test(product.code || '') || (product.codes || []).some(code => /^ACC-/i.test(code));
