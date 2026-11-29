'use client';
import { useEffect } from 'react';

/** Closes open ⓘ info popups (details.cs-info) when you tap anywhere outside them, or press Esc. */
export function InfoAutoClose() {
  useEffect(() => {
    const close = (keep?: Node | null) => document.querySelectorAll<HTMLDetailsElement>('details.cs-info[open]').forEach((d) => { if (!keep || !d.contains(keep)) d.open = false; });
    const onDown = (e: PointerEvent) => close(e.target as Node);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);
  return null;
}
