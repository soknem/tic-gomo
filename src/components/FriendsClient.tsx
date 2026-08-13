"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Toast from "./Toast";

export default function FriendsClient({ user }: { user: any }) {
  const [data, setData] = useState<any>({ friends: [], incomingRequests: [], outgoingRequests: [] });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [toast, setToast] = useState("");
  const router = useRouter();

  async function load() {
    const res = await fetch("/api/friends");
    if (res.ok) setData(await res.json());
  }
  useEffect(() => { load(); }, []);

  async function findUsers(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) { setResults([]); return; }
    const res = await fetch(`/api/friends?q=${encodeURIComponent(q)}`);
    const d = await res.json();
    if (!res.ok) setToast(d.error || "Could not search");
    else setResults(d.results || []);
  }

  async function addFriend(targetUserId: string) {
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: targetUserId })
    });
    const d = await res.json();
    if (!res.ok) setToast(d.error || "Could not send request");
    else { setToast("Friend request sent"); setResults((prev) => prev.map((u) => u.id === targetUserId ? { ...u, relation: "EXISTS" } : u)); load(); }
  }

  async function accept(id: string) {
    const res = await fetch(`/api/friends/${id}`, { method: "PATCH" });
    if (res.ok) { setToast("Friend added"); load(); }
  }
  async function remove(id: string) {
    const res = await fetch(`/api/friends/${id}`, { method: "DELETE" });
    if (res.ok) { setToast("Friend removed"); load(); }
  }

  async function playWith(friendId: string, friendName: string) {
    const res = await fetch("/api/rooms", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `vs ${friendName}`, visibility: "PRIVATE", creatorTeam: "X", directOpponentId: friendId })
    });
    const room = await res.json();
    if (!res.ok) { setToast(room.error || "Could not start the game"); return; }
    router.push(`/room/${room.id}`);
  }

  return (
    <main className="min-h-dvh max-w-2xl mx-auto px-4 py-5 sm:py-8">
      <Toast message={toast} onClose={() => setToast("")} />
      <Link href="/home" className="text-neutral-400 text-sm">← Home</Link>
      <h1 className="text-2xl font-extrabold mt-2 mb-5">Friends</h1>

      <form onSubmit={findUsers} className="relative mb-7 flex gap-2">
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setResults([]); }}
          placeholder="Search name or username"
          className="min-w-0 flex-1 rounded-xl bg-neutral-800 border border-neutral-700 px-3 py-2.5 text-sm outline-none focus:border-tagyellow"
        />
        <button type="submit" className="rounded-xl bg-tagyellow text-black font-bold px-4 py-2.5 text-sm">Find</button>
      </form>

      {results.length > 0 && (
        <div className="mb-7 -mt-4 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 shadow-xl">
          {results.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-b border-neutral-800 px-3 py-3 last:border-0">
              {r.image ? <Image src={r.image} alt="" width={34} height={34} className="rounded-full" /> : <div className="h-[34px] w-[34px] rounded-full bg-neutral-700" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{r.nickname || r.name}</div>
                {r.nickname && r.name && <div className="truncate text-xs text-neutral-500">{r.name}</div>}
              </div>
              {r.relation === "NONE" ? (
                <button onClick={() => addFriend(r.id)} className="rounded-full bg-tagyellow px-3 py-1.5 text-xs font-bold text-black">Add</button>
              ) : (
                <span className="text-xs text-neutral-500">Already connected</span>
              )}
            </div>
          ))}
        </div>
      )}

      {data.incomingRequests.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-neutral-400 mb-2">Requests</h2>
          <div className="space-y-2">
            {data.incomingRequests.map((r: any) => (
              <div key={r.friendshipId} className="flex items-center justify-between gap-3 bg-neutral-900 rounded-xl px-4 py-2">
                <span className="min-w-0 truncate text-sm">{r.user.nickname || r.user.name}</span>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => accept(r.friendshipId)} className="text-xs bg-tagyellow text-black px-3 py-1 rounded-full font-semibold">Accept</button>
                  <button onClick={() => remove(r.friendshipId)} className="text-xs text-neutral-500 px-3 py-1">Decline</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold text-neutral-400 mb-2">Your friends</h2>
        {data.friends.length === 0 ? (
          <p className="text-sm text-neutral-500">No friends yet — search above to add someone.</p>
        ) : (
          <div className="space-y-2">
            {data.friends.map((f: any) => (
              <div key={f.id} className="flex items-center justify-between gap-3 bg-neutral-900 rounded-xl px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  {f.image ? <Image src={f.image} alt="" width={28} height={28} className="rounded-full" /> : <div className="w-7 h-7 rounded-full bg-neutral-700" />}
                  <div className="min-w-0">
                    <div className="truncate text-sm">{f.nickname || f.name}</div>
                    <div className="text-xs text-neutral-500">{f.score} pts</div>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => playWith(f.id, f.nickname || f.name)} className="text-xs bg-tagyellow text-black px-3 py-1.5 rounded-full font-semibold">Play</button>
                  <button onClick={() => remove(f.friendshipId || "")} className="text-xs border border-neutral-700 text-neutral-400 px-3 py-1.5 rounded-full">Unfriend</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
