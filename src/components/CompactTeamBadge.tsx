"use client";
import Image from "next/image";

interface Member {
  userId: string;
  team: "X" | "O";
  user: { name: string | null; nickname: string | null; image: string | null };
}

export default function CompactTeamBadge({
  team, members, isActive, myTeam, onJoin, onSwap
}: {
  team: "X" | "O";
  members: Member[];
  isActive: boolean;
  myTeam: "X" | "O" | null;
  onJoin: () => void;
  onSwap: () => void;
}) {
  const ring = team === "X" ? "ring-white/80" : "ring-marko";
  const label = team === "X" ? "text-white" : "text-marko";
  const shown = members.slice(0, 3);
  const extra = members.length - shown.length;

  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${isActive ? `${ring} border-2` : "border border-neutral-800"} bg-neutral-900 shrink-0`}>
      <span className={`font-hand text-lg leading-none ${label}`}>{team}</span>
      <div className="flex -space-x-2">
        {shown.map((m) =>
          m.user.image ? (
            <Image key={m.userId} src={m.user.image} alt="" width={18} height={18} className="rounded-full ring-2 ring-neutral-900" />
          ) : (
            <div key={m.userId} className="w-[18px] h-[18px] rounded-full bg-neutral-700 ring-2 ring-neutral-900" />
          )
        )}
        {extra > 0 && <span className="text-[9px] text-neutral-400 pl-1">+{extra}</span>}
        {members.length === 0 && <span className="text-[10px] text-neutral-600">empty</span>}
      </div>
      {myTeam === null ? (
        <button onClick={onJoin} className="text-[10px] font-bold text-tagyellow ml-0.5">Join</button>
      ) : myTeam !== team ? (
        <button onClick={onSwap} className="text-[10px] text-neutral-400 ml-0.5">Switch</button>
      ) : null}
    </div>
  );
}
