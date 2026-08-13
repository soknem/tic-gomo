"use client";
import Image from "next/image";

interface Member {
  userId: string;
  team: "X" | "O";
  user: { name: string | null; nickname: string | null; image: string | null };
}

export default function TeamPanel({
  team,
  members,
  isActive,
  myTeam,
  onJoin,
  onSwap
}: {
  team: "X" | "O";
  members: Member[];
  isActive: boolean;
  myTeam: "X" | "O" | null;
  onJoin: () => void;
  onSwap: () => void;
}) {
  const color = team === "X" ? "border-white/80" : "border-marko";
  const label = team === "X" ? "text-white" : "text-marko";

  return (
    <div className={`rounded-xl border-2 ${isActive ? color : "border-neutral-800"} bg-neutral-900 p-3 flex-1 min-w-0 transition`}>
      <div className={`font-hand text-2xl mb-2 ${label}`}>Team {team}</div>
      <div className="flex flex-wrap gap-2 mb-3 min-h-[36px]">
        {members.length === 0 && <span className="text-xs text-neutral-500">No players yet</span>}
        {members.map((m) => (
          <div key={m.userId} className="flex items-center gap-1.5 bg-neutral-800 rounded-full pl-1 pr-2 py-1">
            {m.user.image ? (
              <Image src={m.user.image} alt="" width={20} height={20} className="rounded-full" />
            ) : (
              <div className="w-5 h-5 rounded-full bg-neutral-700" />
            )}
            <span className="text-xs text-neutral-200 truncate max-w-[80px]">{m.user.nickname || m.user.name}</span>
          </div>
        ))}
      </div>
      {myTeam === null ? (
        <button onClick={onJoin} className="w-full text-xs font-semibold py-1.5 rounded-lg bg-tagyellow text-black">Join Team {team}</button>
      ) : myTeam !== team ? (
        <button onClick={onSwap} className="w-full text-xs font-semibold py-1.5 rounded-lg border border-neutral-700 text-neutral-300">Switch here</button>
      ) : (
        <div className="w-full text-xs text-center py-1.5 rounded-lg bg-neutral-800 text-neutral-400">Your team</div>
      )}
    </div>
  );
}
