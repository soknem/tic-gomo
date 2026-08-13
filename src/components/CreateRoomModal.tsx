"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CreateRoomModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "FRIEND" | "PRIVATE">("PUBLIC");
  const [strict, setStrict] = useState(false);
  const [clearMode, setClearMode] = useState<"BOTH_TEAMS" | "EITHER_TEAM">("BOTH_TEAMS");
  const [undoEnabled, setUndoEnabled] = useState(true);
  const [rows, setRows] = useState(30);
  const [cols, setCols] = useState(30);
  const [creatorTeam, setCreatorTeam] = useState<"X" | "O">("X");
  const [turnTimeLimitSeconds, setTurnTimeLimitSeconds] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate() {
    if (!name.trim()) { setError("Give your room a name"); return; }
    setLoading(true);
    setError("");
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, visibility, strictPlacement: strict, clearMode, undoEnabled, rows, cols, creatorTeam, turnTimeLimitSeconds })
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error || "Something went wrong"); return; }
    router.push(`/room/${data.id}`);
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-extrabold mb-4">Create a room</h2>

        <label className="block text-sm text-neutral-400 mb-1">Room name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Friday night showdown"
          className="w-full mb-4 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 outline-none focus:border-tagyellow"
        />

        <label className="block text-sm text-neutral-400 mb-1">Visibility</label>
        <div className="flex gap-2 mb-4">
          {(["PUBLIC", "FRIEND", "PRIVATE"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setVisibility(v)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold border ${
                visibility === v ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"
              }`}
            >
              {v === "PUBLIC" ? "🌐 Public" : v === "FRIEND" ? "👥 Friends" : "🔒 Private"}
            </button>
          ))}
        </div>

        <label className="block text-sm text-neutral-400 mb-1">Board size</label>
        <div className="flex gap-2 mb-4">
          <input type="number" min={10} max={100} value={rows} onChange={(e) => setRows(+e.target.value)} className="w-1/2 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2" />
          <input type="number" min={10} max={100} value={cols} onChange={(e) => setCols(+e.target.value)} className="w-1/2 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2" />
        </div>

        <label className="block text-sm text-neutral-400 mb-1">Your team</label>
        <div className="flex gap-2 mb-4">
          {(["X", "O"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setCreatorTeam(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-bold border ${
                creatorTeam === t ? (t === "X" ? "bg-white text-black border-white" : "bg-marko text-white border-marko") : "border-neutral-700 text-neutral-300"
              }`}
            >
              Team {t}
            </button>
          ))}
        </div>

        <label className="block text-sm text-neutral-400 mb-1">Time limit per move</label>
        <div className="flex gap-2 mb-4 flex-wrap">
          {[
            { label: "No limit", value: null },
            { label: "10s", value: 10 },
            { label: "30s", value: 30 },
            { label: "45s", value: 45 }, { label: "60s", value: 60 }, { label: "90s", value: 90 }
          ].map((opt) => (
            <button
              key={opt.label}
              onClick={() => setTurnTimeLimitSeconds(opt.value)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border ${
                turnTimeLimitSeconds === opt.value ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="space-y-3 mb-5">
          <label className="flex items-center justify-between text-sm">
            <span>Strict placement (must play next to an existing mark)</span>
            <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} className="w-5 h-5" />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Allow undo (one per team)</span>
            <input type="checkbox" checked={undoEnabled} onChange={(e) => setUndoEnabled(e.target.checked)} className="w-5 h-5" />
          </label>
          <div>
            <span className="text-sm block mb-1">Clear board requires</span>
            <div className="flex gap-2">
              <button
                onClick={() => setClearMode("BOTH_TEAMS")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold border ${clearMode === "BOTH_TEAMS" ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}
              >
                Both teams confirm
              </button>
              <button
                onClick={() => setClearMode("EITHER_TEAM")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold border ${clearMode === "EITHER_TEAM" ? "bg-tagyellow text-black border-tagyellow" : "border-neutral-700 text-neutral-300"}`}
              >
                Either side, instantly
              </button>
            </div>
          </div>
        </div>

        {error && <p className="text-red-400 text-sm mb-3">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-neutral-700 text-neutral-300">Cancel</button>
          <button onClick={handleCreate} disabled={loading} className="flex-1 py-2.5 rounded-lg bg-tagyellow text-black font-bold disabled:opacity-50">
            {loading ? "Creating…" : "Create room"}
          </button>
        </div>
      </div>
    </div>
  );
}
