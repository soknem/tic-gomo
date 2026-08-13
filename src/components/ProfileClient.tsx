"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

export default function ProfileClient({ user }: { user: any }) {
  const [nickname, setNickname] = useState(user.nickname || "");
  const [image, setImage] = useState(user.image || "");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true); setMsg("");
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nickname, image }) });
    const d = await res.json();
    setSaving(false);
    setMsg(res.ok ? "Saved!" : d.error);
  }

  return (
    <main className="min-h-screen max-w-md mx-auto px-4 py-6">
      <Link href="/home" className="text-neutral-400 text-sm">&larr; Home</Link>
      <h1 className="text-2xl font-extrabold mt-2 mb-6">Profile</h1>

      <div className="flex flex-col items-center mb-6">
        {image ? (
          <Image src={image} alt="" width={80} height={80} className="rounded-full mb-3" />
        ) : (
          <div className="w-20 h-20 rounded-full bg-neutral-800 mb-3" />
        )}
        <div className="text-sm text-neutral-500">{user.score ?? 0} points · {user.email}</div>
      </div>

      <label className="block text-sm text-neutral-400 mb-1">Avatar image URL</label>
      <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" className="w-full mb-4 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm" />

      <label className="block text-sm text-neutral-400 mb-1">Nickname</label>
      <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Pick a unique nickname" className="w-full mb-4 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm" />

      {msg && <p className="text-sm text-neutral-400 mb-4">{msg}</p>}

      <button onClick={save} disabled={saving} className="w-full py-2.5 rounded-lg bg-tagyellow text-black font-bold disabled:opacity-50">
        {saving ? "Saving…" : "Save changes"}
      </button>
    </main>
  );
}
