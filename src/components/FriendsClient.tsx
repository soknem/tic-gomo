"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";

export default function FriendsClient({ user }: { user: any }) {
  const [data, setData] = useState<any>({ friends: [], incomingRequests: [], outgoingRequests: [] });
  const [nickname, setNickname] = useState("");
  const [msg, setMsg] = useState("");
  const router = useRouter();

  async function load() {
    const res = await fetch("/api/friends");
    if (res.ok) setData(await res.json());
  }
  useEffect(() => { load(); }, []);

  async function addFriend(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/friends", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nickname }) });
    const d = await res.json();
    if (!res.ok) setMsg(d.error);
    else { setMsg("Friend request sent!"); setNickname(""); load(); }
  }

  async function accept(id: string) {
    await fetch(`/api/friends/${id}`, { method: "PATCH" });
    load();
  }
  async function remove(id: string) {
    await fetch(`/api/friends/${id}`, { method: "DELETE" });
    load();
  }

  async function playWith(friendId: string, friendName: string) {
    const res = await fetch("/api/rooms", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `vs ${friendName}`, visibility: "PRIVATE", creatorTeam: "X", directOpponentId: friendId })
    });
    const room = await res.json();
    router.push(`/room/${room.id}`);
  }

  return (
    <main className="min-h-screen max-w-2xl mx-auto px-4 py-6">
      <Link href="/home" className="text-neutral-400 text-sm">&larr; Home</Link>
      <h1 className="text-2xl font-extrabold mt-2 mb-6">Friends</h1>

      <form onSubmit={addFriend} className="flex gap-2 mb-8">
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="Add by nickname" className="flex-1 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm" />
        <button className="bg-tagyellow text-black font-bold px-4 py-2 rounded-lg text-sm">Add</button>
      </form>
      {msg && <p className="text-sm text-neutral-400 -mt-6 mb-6">{msg}</p>}

      {data.incomingRequests.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-neutral-400 mb-2">Requests</h2>
          <div className="space-y-2">
            {data.incomingRequests.map((r: any) => (
              <div key={r.friendshipId} className="flex items-center justify-between bg-neutral-900 rounded-xl px-4 py-2">
                <span className="text-sm">{r.user.nickname || r.user.name}</span>
                <div className="flex gap-2">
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
          <p className="text-sm text-neutral-500">No friends yet — add someone by nickname above.</p>
        ) : (
          <div className="space-y-2">
            {data.friends.map((f: any) => (
              <div key={f.id} className="flex items-center justify-between bg-neutral-900 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2">
                  {f.image ? <Image src={f.image} alt="" width={28} height={28} className="rounded-full" /> : <div className="w-7 h-7 rounded-full bg-neutral-700" />}
                  <div>
                    <div className="text-sm">{f.nickname || f.name}</div>
                    <div className="text-xs text-neutral-500">{f.score} pts</div>
                  </div>
                </div>
                <button onClick={() => playWith(f.id, f.nickname || f.name)} className="text-xs bg-tagyellow text-black px-3 py-1.5 rounded-full font-semibold">Play</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
