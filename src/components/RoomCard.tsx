"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RoomSummary } from "@/types";
import DropdownMenu from "./DropdownMenu";
import ShareRoomModal from "./ShareRoomModal";
import EditRoomModal from "./EditRoomModal";
import Toast from "./Toast";

export default function RoomCard({ room, currentUserId, onChanged }: { room: RoomSummary; currentUserId: string; onChanged: () => void }) {
  const [showShare, setShowShare] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [toast, setToast] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  const router = useRouter();
  const isCreator = room.createdById === currentUserId;

  async function toggleVisibility() {
    await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: room.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC" })
    });
    onChanged();
  }

  async function toggleStatus() {
    await fetch(`/api/rooms/${room.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: room.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })
    });
    onChanged();
  }

  function handleDelete() {
    setDeletePending(true);
  }

  async function confirmDelete() {
    const res = await fetch(`/api/rooms/${room.id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setDeletePending(false);
      setToast(d.error || "Could not delete room");
      return;
    }
    setDeletePending(false);
    setToast("Room deleted");
    onChanged();
  }

  const menuItems = [
    { label: "🔗 Share link / QR", onClick: () => setShowShare(true) },
    ...(isCreator
      ? [
          { label: "✏️ Edit room", onClick: () => setShowEdit(true) },
          { label: room.visibility === "PUBLIC" ? "🔒 Make private" : "🌐 Make public", onClick: toggleVisibility },
          { label: room.status === "ACTIVE" ? "⏸ Deactivate" : "▶️ Activate", onClick: toggleStatus },
          { label: "🗑 Delete room", onClick: handleDelete, danger: true }
        ]
      : [])
  ];

  return (
    <div className="relative rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-tagyellow/60 transition p-5 group">
      <div className="absolute top-3 right-3 z-20">
        <DropdownMenu items={menuItems} />
      </div>

      <Link href={`/room/${room.id}`} className="block">
        <div className="flex items-start justify-between mb-3 pr-8">
          <h3 className="font-extrabold text-lg leading-tight group-hover:text-tagyellow transition">{room.name}</h3>
          <span className={`text-[10px] uppercase tracking-wide font-bold px-2 py-1 rounded-full ${room.status === "ACTIVE" ? "bg-green-900 text-green-300" : "bg-neutral-800 text-neutral-500"}`}>
            {room.status}
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-neutral-400 mb-4">
          <span className="px-2 py-0.5 rounded bg-neutral-800">{room.visibility === "PUBLIC" ? "🌐 Public" : room.visibility === "FRIEND" ? "👥 Friends" : "🔒 Private"}</span>
          <span>{room.rows}×{room.cols}</span>
          <span>·</span>
          <span>{room.memberCount} players</span>
        </div>
        {room.gameOver && (
          <div className="text-xs font-hand text-lg text-tagyellow">
            {room.winnerTeam ? `${room.winnerTeam} won last round` : "Last round was a draw"}
          </div>
        )}
      </Link>

      {showShare && <ShareRoomModal roomId={room.id} onClose={() => setShowShare(false)} />}
      {showEdit && <EditRoomModal roomId={room.id} onClose={() => setShowEdit(false)} onSaved={onChanged} />}
      <Toast
        message={deletePending ? `Delete "${room.name}" permanently?` : toast}
        onClose={() => deletePending ? setDeletePending(false) : setToast("")}
        secondaryLabel={deletePending ? "Cancel" : undefined}
        onSecondary={deletePending ? () => setDeletePending(false) : undefined}
        actionLabel={deletePending ? "Delete" : undefined}
        onAction={deletePending ? confirmDelete : undefined}
      />
    </div>
  );
}
