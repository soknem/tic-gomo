"use client";
import { useEffect } from "react";

export default function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(onClose, 2600);
    return () => window.clearTimeout(id);
  }, [message, onClose]);

  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-3 sm:top-5">
      <div className="pointer-events-auto flex max-w-[min(92vw,420px)] items-center gap-2 rounded-full border border-white/10 bg-neutral-900/95 px-4 py-2.5 text-sm font-semibold text-white shadow-2xl backdrop-blur-md">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-tagyellow text-[11px] text-black">✓</span>
        <span className="break-words">{message}</span>
      </div>
    </div>
  );
}
