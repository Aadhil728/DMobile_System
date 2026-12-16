import React from 'react';
import { cx } from '../ui';
import { useShop } from '../utils/shop';

/** Logo + wordmark. size="lg" for the login page, "sm" in the sidebar, "mark" shows only the logo. */
export default function Brand({ inverse = false, size = 'lg' }) {
  const shop = useShop();
  const mark = size === 'mark';
  return <div className={cx('flex items-center gap-2.5', inverse ? 'text-white' : 'text-ink', mark && 'size-[38px] justify-center overflow-hidden')}>
    <img src={shop.logo} alt={shop.name} className={cx('shrink-0 rounded-lg bg-white object-contain', size === 'lg' ? 'size-[46px]' : size === 'sm' ? 'size-9' : 'size-[38px] scale-[1.35]')} />
    {!mark && <span className="flex flex-col"><b className={cx('font-extrabold tracking-[-.5px]', size === 'lg' ? 'text-[17px]' : 'text-[13px] leading-[18px]')}>{shop.name}</b><small className={cx('font-bold text-gold', size === 'lg' ? 'text-[9px]' : 'text-[8px] leading-3')}>POS & Stock</small></span>}
  </div>;
}
