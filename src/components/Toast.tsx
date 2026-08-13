"use client";
import { useEffect } from "react";

interface ToastProps {
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export default function Toast({
  message,
  onClose,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: ToastProps) {
  useEffect(() => {
    if (!message || onAction) return;
    const id = window.setTimeout(onClose, 2600);
    return () => window.clearTimeout(id);
  }, [message, onClose, onAction]);

  if (!message) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-3 sm:top-5">
      <div className="pointer-events-auto flex max-w-[min(94vw,460px)] items-center gap-2 rounded-2xl border border-white/10 bg-neutral-900/95 px-3 py-2.5 text-sm font-semibold text-white shadow-2xl backdrop-blur-md">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-tagyellow text-[11px] text-black">✓</span>
        <span className="min-w-0 flex-1 break-words">{message}</span>
        {onSecondary && secondaryLabel && (
          <button onClick={onSecondary} className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold text-neutral-300 hover:bg-white/10">
            {secondaryLabel}
          </button>
        )}
        {onAction && actionLabel && (
          <button onClick={onAction} className="shrink-0 rounded-lg bg-red-500 px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-red-400">
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
