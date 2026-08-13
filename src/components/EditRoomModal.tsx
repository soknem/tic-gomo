"use client";
import { useEffect, useState } from "react";

export default function EditRoomModal({
  roomId, onClose, onSaved
}: { roomId: string; onClose: () => void; onSaved: () => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "FRIEND" | "PRIVATE">("PUBLIC");
  const [clearMode, setClearMode] = useState<"BOTH_TEAMS" | "EITHER_TEAM">("BOTH_TEAMS");
  const [undoEnabled, setUndoEnabled] = useState(true);
  const [turnTimeLimitSeconds, setTurnTimeLimitSeconds] = useState<number | null>(null);

  useEffect(() => {
    fetch(`/api/rooms/${roomId}`).then((r) => r.json()).then((room) => {
      setName(room.name);
      setVisibility(room.visibility);
      setClearMode(room.clearMode);
      setUndoEnabled(room.undoEnabled);
      setTurnTimeLimitSeconds(room.turnTimeLimitSeconds);
      setLoading(false);
    });
  }, [roomId]);

  async function save() {
    setSaving(true); setError("");
    const res = await fetch(`/api/rooms/${roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, visibility, clearMode, undoEnabled, turnTimeLimitSeconds })
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setError(d.error || "Could not save"); return; }
    onSaved(); onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-extrabold mb-4">Edit room</h2>
        {loading ? (
          <p className="text-neutral-500 text-sm">Loading…</p>
        ) : (
          <>
            <label className="block text-sm text-neutral-400 mb-1">Room name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full mb-4 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2" />

            <label className="block text-sm text-neutral-400 mb-1">Visibility</label>
            <div className="flex gap-2 mb-4">
              {(["PUBLIC", "FRIEND", "PRIVATE"] as const).map((v) => (
                <button key={v} onClick={() => setVisibility(v)} className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${visibility === v ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}>
                  {v === "PUBLIC" ? "🌐 Public" : v === "FRIEND" ? "👥 Friends" : "🔒 Private"}
                </button>
              ))}
            </div>

            <label className="block text-sm text-neutral-400 mb-1">Time limit per move</label>
            <div className="flex gap-2 mb-4 flex-wrap">
              {[{ label: "No limit", value: null }, { label: "10s", value: 10 }, { label: "30s", value: 30 }, { label: "45s", value: 45 }, { label: "60s", value: 60 }, { label: "90s", value: 90 }].map((opt) => (
                <button key={opt.label} onClick={() => setTurnTimeLimitSeconds(opt.value)} className={`px-3 py-2 rounded-lg text-xs font-semibold border ${turnTimeLimitSeconds === opt.value ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}>
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-3 mb-5">
              <label className="flex items-center justify-between text-sm">
                <span>Allow undo (one per team)</span>
                <input type="checkbox" checked={undoEnabled} onChange={(e) => setUndoEnabled(e.target.checked)} className="w-5 h-5" />
              </label>
              <div>
                <span className="text-sm block mb-1">Clear board requires</span>
                <div className="flex gap-2">
                  <button onClick={() => setClearMode("BOTH_TEAMS")} className={`flex-1 py-2 rounded-lg text-xs font-semibold border ${clearMode === "BOTH_TEAMS" ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}>Both teams confirm</button>
                  <button onClick={() => setClearMode("EITHER_TEAM")} className={`flex-1 py-2 rounded-lg text-xs font-semibold border ${clearMode === "EITHER_TEAM" ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}>Either side, instantly</button>
                </div>
              </div>
            </div>

            {error && <p className="text-red-400 text-sm mb-3">{error}</p>}
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-neutral-700 text-neutral-300">Cancel</button>
              <button onClick={save} disabled={saving} className="flex-1 py-2.5 rounded-lg bg-tagyellow text-black font-bold disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
