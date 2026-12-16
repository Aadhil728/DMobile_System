import React, { useState } from 'react';
import { Barcode, Eye, EyeSlash, Package, SignOut } from '@phosphor-icons/react';
import Brand from './Brand';
import { api } from '../api';
import { btnLarge, btnPrimary, cx, eyebrow, muted } from '../ui';

const input = 'h-[46px] w-full rounded-lg border border-line bg-white px-3 text-[13px] font-normal text-ink outline-none transition placeholder:text-[#8b8887] focus:border-gold focus:bg-white';
const label = 'flex flex-col gap-[7px] text-[12px] font-normal';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try { onLogin((await api.login(email.trim(), password, remember)).user); }
    catch (failure) { setError(failure.status === 401 ? 'Invalid email or password.' : failure.status === 400 ? 'Enter a valid email and a password of at least 8 characters.' : 'Cannot reach the server. Check that the API is running.'); setLoading(false); }
  };
  return <div className="grid min-h-dvh grid-cols-2 max-[980px]:grid-cols-[42%_58%] max-[720px]:block">
    <section className="flex min-h-dvh flex-col justify-between bg-ink p-10 text-white max-[720px]:hidden">
      <Brand inverse />
      <div className="max-w-[620px]">
        <span className="mb-6 block h-1 w-11 bg-gold" />
        <h1 className="mb-[22px] text-[clamp(34px,4.1vw,58px)] font-bold leading-[1.08] tracking-[-2px]">Precision control for every device at the counter.</h1>
        <p className="max-w-[540px] text-[15px] leading-[1.7] text-[#c9c9c9]">Manage sales, live IMEI stock, repairs, and customer orders from one secure workspace.</p>
      </div>
      <div className="flex gap-8 border-t border-[#343638] pt-6 max-[980px]:flex-col max-[980px]:gap-[15px]">
        {[[<Barcode size={24} />, 'Scanner ready', 'Fast barcode and IMEI entry'], [<Package size={24} />, 'Live inventory', 'Every unit accounted for']].map(([icon, title, text]) => <div key={title} className="flex items-center gap-3 [&_svg]:text-gold">{icon}<span className="flex flex-col"><b>{title}</b><small className="mt-[3px] text-[#aaa]">{text}</small></span></div>)}
      </div>
    </section>
    <main className="grid place-items-center bg-white p-10 max-[720px]:min-h-dvh max-[720px]:p-6">
      <form className="flex w-[min(420px,100%)] flex-col gap-5" onSubmit={submit}>
        <div className="hidden max-[720px]:mb-5 max-[720px]:block"><Brand /></div>
        <div><p className={eyebrow}>Secure staff access</p><h2 className="mb-2 mt-1 text-[26px] font-bold leading-tight">Staff sign in</h2><p className={muted}>Enter your staff account to open the POS.</p></div>
        <label className={label}>Email address<input className={input} type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@dmobile.store" required autoFocus autoComplete="username" /></label>
        <label className={label}>Password<span className="relative flex items-center"><input className={input} type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} required autoComplete="current-password" /><button type="button" className="absolute right-2 p-1.5 text-muted" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeSlash /> : <Eye />}</button></span></label>
        <div className="flex items-center justify-between text-[11px] max-[430px]:items-start max-[430px]:gap-2.5">
          <label className="flex items-center gap-1.5"><input className="size-[15px] accent-ink" type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /> Keep me signed in</label>
          <button type="button" className="font-bold text-gold-dark">Forgot password?</button>
        </div>
        {error && <p className="rounded-lg bg-[#ffe9e5] px-3 py-2.5 text-[12px] text-[#8a1111]" role="alert">{error}</p>}
        <button className={cx(btnPrimary, btnLarge)} disabled={loading}>{loading ? 'Signing in...' : <><SignOut weight="bold" /> Sign in to POS</>}</button>
        <p className="text-center text-[11px] text-muted">Need access? Contact your store administrator.</p>
      </form>
    </main>
  </div>;
}
