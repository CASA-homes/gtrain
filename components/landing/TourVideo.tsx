'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** "30-second tour": a link on the homepage that opens the promo video over the page. */
export function TourVideo({ className }: { className?: string }) {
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
      <button type="button" className={className} onClick={() => setOpen(true)}>30-second tour</button>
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
