import { cx } from '../ui';
import React, { useEffect, useRef, useState } from 'react';
import { ImageSquare, UploadSimple, X } from '@phosphor-icons/react';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 640;

// Downscale to a compact data URL so the image survives a page refresh (blob: URLs do not).
export const toDataUrl = file => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    const webp = canvas.toDataURL('image/webp', 0.85);
    resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
  img.src = url;
});

/**
 * Drag & drop / click / paste image uploader.
 * `value` is an image URL; `onChange(url)` receives an object URL, or '' when removed.
 */
export default function ImageDropzone({ value, onChange, label = 'Product photography' }) {
  const inputRef = useRef(null);
  const zoneRef = useRef(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [fileInfo, setFileInfo] = useState(null);

  const accept = file => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) { setError('Unsupported file. Use a PNG, JPG or WebP image.'); return; }
    if (file.size > MAX_BYTES) { setError('Image is larger than 5MB. Choose a smaller file.'); return; }
    setError('');
    setFileInfo({ name: file.name, size: file.size });
    toDataUrl(file).then(onChange, () => setError('Could not read that image. Try another file.'));
  };

  const drop = event => {
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    accept([...event.dataTransfer.files].find(file => file.type.startsWith('image/')) || event.dataTransfer.files[0]);
  };

  // Allow pasting a copied image while the zone has focus.
  const paste = event => {
    const item = [...(event.clipboardData?.items || [])].find(entry => entry.type.startsWith('image/'));
    if (item) { event.preventDefault(); accept(item.getAsFile()); }
  };

  // Stop the browser from navigating to a file dropped just outside the zone.
  useEffect(() => {
    const block = event => { if (event.dataTransfer?.types?.includes('Files') && !zoneRef.current?.contains(event.target)) event.preventDefault(); };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => { window.removeEventListener('dragover', block); window.removeEventListener('drop', block); };
  }, []);

  const remove = event => {
    event.stopPropagation();
    onChange('');
    setFileInfo(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return <div
    ref={zoneRef}
    className={cx('my-3 flex cursor-pointer items-center gap-3 rounded-[10px] border-[1.5px] border-dashed p-3 transition max-[720px]:my-2 max-[720px]:gap-2.5 max-[720px]:p-2 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-gold/30',
      error ? 'border-danger bg-[#fff6f4]' : dragging ? 'border-gold bg-[#fff8e6] [&_*]:pointer-events-none' : 'border-[#b9b5b3] bg-soft hover:border-[#8b8887] hover:bg-white')}
    role="button"
    tabIndex={0}
    aria-label={`${label}: drop an image here or press Enter to browse`}
    onClick={() => inputRef.current?.click()}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click(); } }}
    onPaste={paste}
    onDragEnter={event => { event.preventDefault(); depth.current += 1; setDragging(true); }}
    onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
    onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }}
    onDrop={drop}
  >
    <span className="grid size-16 max-[720px]:size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white text-muted">{value ? <img className="size-full object-contain" src={value} alt="Product preview" /> : <ImageSquare className="size-6" />}</span>
    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
      <b className="text-[12px] font-normal">{dragging ? 'Release to upload' : value ? 'Image ready' : label}</b>
      <small className={cx('truncate text-[11px]', error ? 'whitespace-normal font-normal text-danger' : 'text-muted')}>{error || (fileInfo ? `${fileInfo.name} · ${(fileInfo.size / 1024).toFixed(0)} KB` : value ? 'Drop a new image to replace it' : <><span className="max-[720px]:hidden">Drag & drop an image here, or click to browse</span><span className="min-[721px]:hidden">Tap to add a photo</span></>)}</small>
      <small className="text-[10px] text-[#8b8887] max-[720px]:hidden">PNG, JPG or WebP · up to 5MB · you can also paste</small>
    </span>
    <span className="flex shrink-0 items-center gap-1.5">
      <span className="inline-flex items-center gap-[5px] rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-bold [&_svg]:size-3.5"><UploadSimple /> <span className="max-[720px]:hidden">{value ? 'Replace' : 'Browse'}</span></span>
      {value && <button type="button" className="grid size-7 place-items-center rounded-lg border border-line bg-white text-danger transition hover:bg-[#ffdad5]" onClick={remove} aria-label="Remove image"><X /></button>}
    </span>
    <input ref={inputRef} type="file" accept={ACCEPTED.join(',')} hidden onClick={event => event.stopPropagation()} onChange={event => { accept(event.target.files?.[0]); event.target.value = ''; }} />
  </div>;
}
