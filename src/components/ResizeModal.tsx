"use client";
import { useState } from "react";

export default function ResizeModal({
  roomId, currentRows, currentCols, onClose, onDone
}: { roomId: string; currentRows: number; currentCols: number; onClose: () => void; onDone: () => void }) {
  const [rows, setRows] = useState(currentRows);
  const [cols, setCols] = useState(currentCols);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function apply() {
    setLoading(true); setError("");
    const res = await fetch(`/api/rooms/${roomId}/resize`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows, cols })
    });
    setLoading(false);
    if (!res.ok) { const d = await res.json(); setError(d.error); return; }
    onDone(); onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-extrabold mb-4">Resize board</h3>
        <div className="flex gap-2 mb-4">
          <input type="number" min={10} max={100} value={rows} onChange={(e) => setRows(+e.target.value)} className="w-1/2 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2" />
          <input type="number" min={10} max={100} value={cols} onChange={(e) => setCols(+e.target.value)} className="w-1/2 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2" />
        </div>
        {error && <p className="text-red-400 text-xs mb-3">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg border border-neutral-700 text-neutral-300 text-sm">Cancel</button>
          <button onClick={apply} disabled={loading} className="flex-1 py-2 rounded-lg bg-tagyellow text-black font-bold text-sm disabled:opacity-50">Apply</button>
        </div>
      </div>
    </div>
  );
}
