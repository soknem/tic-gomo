"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { signOut } from "next-auth/react";
import RoomCard from "./RoomCard";
import CreateRoomModal from "./CreateRoomModal";
import type { RoomSummary } from "@/types";

export default function HomeClient({ user }: { user: any }) {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "MINE">("ALL");

  useEffect(() => {
    reload();
  }, []);

  function reload() {
    setLoading(true);
    fetch("/api/rooms")
      .then((r) => r.json())
      .then((data) => setRooms(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }

  const visible = filter === "MINE" ? rooms.filter((r) => r.createdById === user.id) : rooms;

  return (
    <main className="min-h-screen max-w-5xl mx-auto px-4 py-6">
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-hand text-white">X</span>
          <span className="text-2xl font-hand text-marko">O</span>
          <span className="ml-1 font-extrabold hidden sm:inline">Five in a Row</span>
        </div>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/friends" className="text-neutral-300 hover:text-tagyellow">Friends</Link>
          <Link href="/profile" className="text-neutral-300 hover:text-tagyellow">Profile</Link>
          <div className="flex items-center gap-2 pl-2 border-l border-neutral-800">
            {user.image && <Image src={user.image} alt="" width={28} height={28} className="rounded-full" />}
            <span className="hidden sm:inline text-neutral-300">{user.nickname || user.name}</span>
            <button onClick={() => signOut({ callbackUrl: "/login" })} className="text-neutral-500 hover:text-neutral-300">Sign out</button>
          </div>
        </nav>
      </header>

      <div className="flex items-center justify-between mb-5">
        <div className="flex gap-2">
          <button onClick={() => setFilter("ALL")} className={`px-3 py-1.5 rounded-full text-sm font-semibold ${filter === "ALL" ? "bg-tagyellow text-black" : "bg-neutral-900 text-neutral-400"}`}>All rooms</button>
          <button onClick={() => setFilter("MINE")} className={`px-3 py-1.5 rounded-full text-sm font-semibold ${filter === "MINE" ? "bg-tagyellow text-black" : "bg-neutral-900 text-neutral-400"}`}>My rooms</button>
        </div>
        <button onClick={() => setShowCreate(true)} className="bg-tagyellow text-black font-bold px-4 py-2 rounded-xl text-sm hover:brightness-95">
          + Create room
        </button>
      </div>

      {loading ? (
        <p className="text-neutral-500">Loading rooms…</p>
      ) : visible.length === 0 ? (
        <div className="text-center py-20 text-neutral-500">
          <p className="mb-2">No rooms yet.</p>
          <p className="text-sm">Create one to start a match with friends.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((room) => (
            <RoomCard key={room.id} room={room} currentUserId={user.id} onChanged={reload} />
          ))}
        </div>
      )}

      {showCreate && <CreateRoomModal onClose={() => setShowCreate(false)} />}
    </main>
  );
}
