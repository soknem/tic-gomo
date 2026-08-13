"use client";
import { useState } from "react";
import ShareRoomModal from "./ShareRoomModal";

export default function InvitePanel({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-neutral-700 text-neutral-300 hover:border-tagyellow">
        Invite
      </button>
      {open && <ShareRoomModal roomId={roomId} onClose={() => setOpen(false)} />}
    </>
  );
}
