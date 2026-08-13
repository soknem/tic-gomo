"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { getPusherClient } from "@/lib/pusherClient";
import { RoomEvents, roomChannel } from "@/lib/roomEvents";
import GameBoard, { Mark } from "./GameBoard";
import CompactTeamBadge from "./CompactTeamBadge";
import TurnTimer from "./TurnTimer";
import InvitePanel from "./InvitePanel";
import ResizeModal from "./ResizeModal";
import ConsensusPopup from "./ConsensusPopup";
import EditRoomModal from "./EditRoomModal";
import DropdownMenu from "./DropdownMenu";

type Team = "X" | "O";

export default function RoomClient({ roomId, inviteToken, user }: { roomId: string; inviteToken?: string; user: any }) {
  const [room, setRoom] = useState<any>(null);
  const [moves, setMoves] = useState<Map<string, Mark>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [showResize, setShowResize] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [muted, setMuted] = useState(false);
  const [clearPending, setClearPending] = useState<{ acceptedX: boolean; acceptedO: boolean } | null>(null);
  const [undoPending, setUndoPending] = useState<{ acceptedX: boolean; acceptedO: boolean } | null>(null);
  const celebratedRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const myMember = room?.members?.find((m: any) => m.userId === user.id);
  const myTeam: Team | null = myMember ? myMember.team : null;

  const load = useCallback(async () => {
    const res = await fetch(`/api/rooms/${roomId}`);
    if (!res.ok) { const d = await res.json(); setError(d.error || "Could not load room"); setLoading(false); return; }
    const data = await res.json();
    setRoom(data);
    const m = new Map<string, Mark>();
    for (const mv of data.moves) m.set(`${mv.row},${mv.col}`, mv.team);
    setMoves(m);
    setLoading(false);
  }, [roomId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const pusher = getPusherClient();
    const channel = pusher.subscribe(roomChannel(roomId));

    channel.bind(RoomEvents.MOVE, (payload: any) => {
      setMoves((prev) => {
        const key = `${payload.row},${payload.col}`;
        if (prev.has(key)) return prev; // already applied optimistically
        const next = new Map(prev);
        next.set(key, payload.team);
        return next;
      });
      setRoom((prev: any) => prev ? { ...prev, currentTurn: payload.nextTurn, gameOver: payload.gameOver, winnerTeam: payload.winnerTeam, winLine: payload.winLine, turnStartedAt: payload.turnStartedAt } : prev);
      if (payload.userId !== user.id) playTick();
    });

    channel.bind(RoomEvents.CLEARED, () => {
      setMoves(new Map());
      setClearPending(null);
      celebratedRef.current = false;
      load();
    });

    channel.bind(RoomEvents.UNDONE, (payload: any) => {
      setMoves((prev) => {
        const next = new Map(prev);
        next.delete(`${payload.row},${payload.col}`);
        return next;
      });
      setUndoPending(null);
      load();
    });

    channel.bind(RoomEvents.CLEAR_REQUESTED, () => load().then(() => setClearPending({ acceptedX: false, acceptedO: false })));
    channel.bind(RoomEvents.CLEAR_UPDATED, (p: any) => setClearPending(p));
    channel.bind(RoomEvents.UNDO_REQUESTED, () => load().then(() => setUndoPending({ acceptedX: false, acceptedO: false })));
    channel.bind(RoomEvents.UNDO_UPDATED, (p: any) => setUndoPending(p));
    channel.bind(RoomEvents.RESIZED, () => load());
    channel.bind(RoomEvents.TEAM_CHANGED, () => load());
    channel.bind(RoomEvents.MEMBER_JOINED, () => load());
    channel.bind(RoomEvents.ROOM_UPDATED, () => load());
    channel.bind(RoomEvents.TURN_TIMEOUT, () => load());

    return () => { pusher.unsubscribe(roomChannel(roomId)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    if (room?.gameOver && room?.winnerTeam && !celebratedRef.current) {
      celebratedRef.current = true;
      celebrate();
    }
  }, [room?.gameOver, room?.winnerTeam]);

  function getAudioCtx() {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  }

  function playTick() {
    if (muted) return;
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = 520; gain.gain.value = 0.06;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.stop(ctx.currentTime + 0.16);
    } catch {}
  }

  function celebrate() {
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.5 } });
    if (muted) return;
    try {
      const ctx = getAudioCtx();
      [523, 659, 784, 1047].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = freq; gain.gain.value = 0.08;
        osc.connect(gain); gain.connect(ctx.destination);
        const t = ctx.currentTime + i * 0.12;
        osc.start(t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.stop(t + 0.32);
      });
    } catch {}
  }

  // Optimistic move: place the mark and flip the turn locally right away,
  // so the board feels instant. The Pusher MOVE event that comes back just
  // confirms it (no-op if already applied). On failure, we roll back.
  async function handleCellClick(row: number, col: number) {
    if (!myMember) { flash("Join a team first"); return; }
    if (!room || room.gameOver || room.status !== "ACTIVE") return;
    if (myTeam !== room.currentTurn) { flash(`It's ${room.currentTurn}'s turn`); return; }
    const key = `${row},${col}`;
    if (moves.has(key)) return;

    const prevMoves = moves;
    const prevRoom = room;
    const nextTurn = myTeam === "X" ? "O" : "X";

    setMoves((prev) => { const n = new Map(prev); n.set(key, myTeam as Mark); return n; });
    setRoom((prev: any) => prev ? { ...prev, currentTurn: nextTurn, turnStartedAt: new Date().toISOString() } : prev);
    playTick();

    const res = await fetch(`/api/rooms/${roomId}/move`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ row, col })
    });
    if (!res.ok) {
      setMoves(prevMoves);
      setRoom(prevRoom);
      const d = await res.json();
      flash(d.error || "Move failed");
    }
  }

  function flash(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 1600);
  }

  async function handleJoin(team: Team) {
    const res = await fetch(`/api/rooms/${roomId}/join`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team, inviteToken })
    });
    if (res.ok) load();
  }

  async function handleSwap(team: Team) {
    const res = await fetch(`/api/rooms/${roomId}/team`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team })
    });
    if (!res.ok) { const d = await res.json(); flash(d.error); }
    else load();
  }

  async function handleClearClick() {
    const res = await fetch(`/api/rooms/${roomId}/clear`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request" })
    });
    const d = await res.json();
    if (d.cleared) { setMoves(new Map()); celebratedRef.current = false; load(); }
  }

  async function handleUndoClick() {
    const res = await fetch(`/api/rooms/${roomId}/undo`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request" })
    });
    if (!res.ok) { const d = await res.json(); flash(d.error); }
  }

  async function handleTimeout() {
    await fetch(`/api/rooms/${roomId}/timeout`, { method: "POST" });
  }

  if (loading) return <div className="h-dvh flex items-center justify-center text-neutral-500">Loading room…</div>;
  if (error) return <div className="h-dvh flex items-center justify-center text-red-400">{error}</div>;

  const xMembers = room.members.filter((m: any) => m.team === "X");
  const oMembers = room.members.filter((m: any) => m.team === "O");
  const isCreator = room.createdById === user.id;

  const creatorMenuItems = isCreator
    ? [
        { label: "✏️ Edit room", onClick: () => setShowEdit(true) },
        { label: "↔️ Resize board", onClick: () => setShowResize(true) },
        { label: room.status === "ACTIVE" ? "⏸ Deactivate room" : "▶️ Activate room", onClick: () => fetch(`/api/rooms/${roomId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: room.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) }).then(load) },
        { label: "🗑 Delete room", danger: true, onClick: async () => { if (confirm("Delete this room permanently?")) { await fetch(`/api/rooms/${roomId}`, { method: "DELETE" }); window.location.href = "/home"; } } }
      ]
    : [{ label: "↔️ Resize board", onClick: () => setShowResize(true) }];

  return (
    <div className="h-dvh flex flex-col bg-[#111] overflow-hidden">
      {/* Top app bar */}
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-neutral-900 shrink-0">
        <Link href="/home" className="text-neutral-400 text-sm shrink-0">&larr;</Link>
        <h1 className="font-extrabold text-sm truncate flex-1 text-center">{room.name}</h1>
        <div className="flex items-center gap-1 shrink-0">
          <InvitePanel roomId={roomId} />
          <DropdownMenu items={creatorMenuItems} />
        </div>
      </header>

      {/* Compact match bar — stays pinned, no scrolling needed to see it */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-neutral-900 shrink-0">
        <CompactTeamBadge team="X" members={xMembers} isActive={room.currentTurn === "X" && !room.gameOver} myTeam={myTeam} onJoin={() => handleJoin("X")} onSwap={() => handleSwap("X")} />
        <div className="flex flex-col items-center leading-none">
          <TurnTimer turnStartedAt={room.turnStartedAt} limitSeconds={room.turnTimeLimitSeconds} onExpire={handleTimeout} />
          <span className="text-[10px] text-neutral-600 mt-0.5">{moves.size} moves</span>
        </div>
        <CompactTeamBadge team="O" members={oMembers} isActive={room.currentTurn === "O" && !room.gameOver} myTeam={myTeam} onJoin={() => handleJoin("O")} onSwap={() => handleSwap("O")} />
      </div>

      {statusMsg || room.gameOver ? (
        <div className="text-center font-hand text-base text-tagyellow py-0.5 shrink-0">
          {statusMsg || (room.winnerTeam ? `Team ${room.winnerTeam} wins!` : "It's a draw!")}
        </div>
      ) : null}

      <GameBoard
        rows={room.rows}
        cols={room.cols}
        moves={moves}
        winLine={room.winLine}
        disabled={room.gameOver || room.status !== "ACTIVE" || !myTeam || myTeam !== room.currentTurn}
        onCellClick={handleCellClick}
      />

      {/* Sticky bottom controls — always visible, never requires scrolling the board first */}
      <div className="flex items-center justify-center gap-3 px-3 py-2 border-t border-neutral-900 shrink-0 bg-[#111]">
        <button onClick={handleClearClick} title="Clear & replay" className="w-10 h-10 rounded-full border-2 border-neutral-700 text-neutral-200 flex items-center justify-center text-lg hover:border-tagyellow">↻</button>
        {room.undoEnabled && (
          <button onClick={handleUndoClick} title="Request undo" className="w-10 h-10 rounded-full border-2 border-neutral-700 text-neutral-200 flex items-center justify-center text-lg hover:border-tagyellow">↶</button>
        )}
        <button onClick={() => setMuted((m) => !m)} title={muted ? "Unmute" : "Mute"} className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-lg ${muted ? "border-marko text-marko" : "border-neutral-700 text-neutral-200 hover:border-tagyellow"}`}>
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      {showResize && <ResizeModal roomId={roomId} currentRows={room.rows} currentCols={room.cols} onClose={() => setShowResize(false)} onDone={load} />}
      {showEdit && <EditRoomModal roomId={roomId} onClose={() => setShowEdit(false)} onSaved={load} />}
      {clearPending && myTeam && (
        <ConsensusPopup
          title="Clear the board?"
          accepted={clearPending}
          myTeam={myTeam}
          onAccept={async () => {
            const res = await fetch(`/api/rooms/${roomId}/clear`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "accept" }) });
            const d = await res.json();
            if (d.cleared) { setMoves(new Map()); celebratedRef.current = false; setClearPending(null); load(); }
          }}
          onDismiss={() => setClearPending(null)}
        />
      )}
      {undoPending && myTeam && (
        <ConsensusPopup
          title="Undo the last move?"
          accepted={undoPending}
          myTeam={myTeam}
          onAccept={async () => {
            const res = await fetch(`/api/rooms/${roomId}/undo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "accept" }) });
            const d = await res.json();
            if (d.undone) setUndoPending(null);
          }}
          onDismiss={() => setUndoPending(null)}
        />
      )}
    </div>
  );
}
