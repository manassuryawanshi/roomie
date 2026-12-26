import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Face } from './Roomie.jsx';

export const Field = ({ title, sub, children, small }) => (
  <header className={small ? 'field small' : 'field'}>
    <h1>{title}</h1>
    {sub && <p>{sub}</p>}
    {children}
  </header>
);

export const Section = ({ title, action, onAction, children }) => (
  <section>
    <div className="head">
      <h2>{title}</h2>
      {action && <button className="quiet" onClick={onAction}>{action}</button>}
    </div>
    {children}
  </section>
);

export const Row = ({ who, title, sub, onOpen, action, onAction, side }) => (
  <li>
    {onOpen ? <button className="row" onClick={onOpen}><RowIn {...{ who, title, sub, side }} /></button> : <div className="row"><RowIn {...{ who, title, sub, side }} /></div>}
    {action && <button className={/Copy|Undo|Nudge/.test(action) ? 'act plain' : 'act'} onClick={onAction} aria-label={`${action}: ${title}`}>{action}</button>}
  </li>
);
const RowIn = ({ who, title, sub, side }) => (
  <>
    {who && <Face who={who} />}
    <span className="words"><b>{title}</b>{sub && <small>{sub}</small>}</span>
    {side && <span className="side">{side}</span>}
  </>
);

export function Sheet({ title, onClose, children }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    box.current.focus();
    const key = (e) => e.key === 'Escape' && close.current();
    const el = box.current;
    el.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('keydown', key);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="over">
      <button className="shade" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="sheet-top">
          <h2>{title}</h2>
          <button className="round" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Input = ({ label, hint, ...props }) => (
  <label className="input">
    <span>{label}</span>
    <input autoComplete="off" {...props} onChange={(e) => props.onChange(e.target.value)} />
    {hint && <small>{hint}</small>}
  </label>
);

// Pick one or several
export const Chips = ({ label, options, picked, onPick }) => (
  <fieldset className="chips">
    <legend>{label}</legend>
    {options.map((o) => {
      const { value, text, who } = typeof o === 'string' ? { value: o, text: o } : o;
      const on = Array.isArray(picked) ? picked.includes(value) : picked === value;
      return (
        <button type="button" key={value} aria-pressed={on} onClick={() => onPick(value)}>
          {who && <Face who={who} />}{text}
        </button>
      );
    })}
  </fieldset>
);

export const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older phones, and pages that aren't allowed the clipboard
    const box = document.createElement('textarea');
    box.value = text;
    document.body.append(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  }
}
