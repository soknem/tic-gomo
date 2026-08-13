"use client";
import { useEffect, useRef, useState } from "react";

export interface MenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
}

export default function DropdownMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-800 text-neutral-300 text-lg leading-none"
        aria-label="More actions"
      >
        ⋮
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-44 bg-neutral-900 border border-neutral-800 rounded-xl shadow-xl overflow-hidden z-30">
          {items.map((item) => (
            <button
              key={item.label}
              onClick={() => { setOpen(false); item.onClick(); }}
              className={`w-full text-left px-3 py-2.5 text-sm hover:bg-neutral-800 transition ${item.danger ? "text-red-400" : "text-neutral-200"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
