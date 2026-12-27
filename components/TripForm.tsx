'use client';

import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Copy } from '../lib/copy.ts';
import { PLACES, STATIONS } from '../lib/network.ts';

const NAMES = [...new Set([...STATIONS, ...PLACES].map(({ name }) => name))].sort((a, b) => a.localeCompare(b, 'fr'));

export interface TripFormProps {
  copy: Copy;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  onSubmit: () => void;
}

export function TripForm({ copy, from, to, onChange, onSubmit }: TripFormProps) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (from.trim() && to.trim()) {
      onSubmit();
    }
  };
  return (
    <form className="trip-form" onSubmit={submit} noValidate>
      <div className="fields">
        <label htmlFor={`${id}-from`}>{copy.from}</label>
        <input id={`${id}-from`} list={`${id}-names`} value={from} placeholder={copy.fromHint} autoComplete="off"
          aria-invalid={touched && !from.trim()} onChange={(event) => onChange(event.target.value, to)} />
        <label htmlFor={`${id}-to`}>{copy.to}</label>
        <input id={`${id}-to`} list={`${id}-names`} value={to} placeholder={copy.toHint} autoComplete="off"
          aria-invalid={touched && !to.trim()} onChange={(event) => onChange(from, event.target.value)} />
        <button type="button" className="swap" aria-label={copy.swap} title={copy.swap} onClick={() => onChange(to, from)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3v13m0 0-3-3m3 3 3-3M14 17V4m0 0-3 3m3-3 3 3" /></svg>
        </button>
      </div>
      <button type="submit" className="go">{copy.go}</button>
      <datalist id={`${id}-names`}>{NAMES.map((name) => <option key={name} value={name} />)}</datalist>
    </form>
  );
}
