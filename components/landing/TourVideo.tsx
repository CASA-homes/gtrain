'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** "Watch the 30-second tour": a play button on the homepage that opens the promo video over the page. */
export function TourVideo() {
  const [open, setOpen] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    vid.current?.play().catch(() => {});
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="kl-tour" onClick={() => setOpen(true)}>
        <span className="kl-tour-play" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 1.5v9l7-4.5z" fill="currentColor" /></svg></span>
        Watch the 30-second tour
      </button>
      {open && createPortal(
        <div className="kl-tour-bg" role="dialog" aria-modal="true" aria-label="Keeper HQ tour" onClick={() => setOpen(false)}>
          <div className="kl-tour-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="kl-tour-x" onClick={() => setOpen(false)} aria-label="Close">×</button>
            <video ref={vid} src="/landing/keeperhq-tour.mp4" poster="/landing/keeperhq-tour.jpg" controls playsInline autoPlay muted preload="metadata" />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
