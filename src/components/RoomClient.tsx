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
import TeamSwitchPopup from "./TeamSwitchPopup";
import EditRoomModal from "./EditRoomModal";
import DropdownMenu from "./DropdownMenu";
import Toast from "./Toast";

type Team = "X" | "O";

export default function RoomClient({ roomId, inviteToken, user }: { roomId: string; inviteToken?: string; user: any }) {
  const [room, setRoom] = useState<any>(null);
  const [moves, setMoves] = useState<Map<string, Mark>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showResize, setShowResize] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [muted, setMuted] = useState(false);
  const [clearPending, setClearPending] = useState<any>(null);
  const [undoPending, setUndoPending] = useState<any>(null);
  const [switchPending, setSwitchPending] = useState<any>(null);
  const [deletePending, setDeletePending] = useState(false);
  const celebratedRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pendingMoveRef = useRef(false);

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
    const pending = data.pendingActions?.find((a: any) => a.type === "SWITCH_TEAM");
    if (pending) setSwitchPending(pending);
    setLoading(false);
  }, [roomId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const pusher = getPusherClient();
    const channel = pusher.subscribe(roomChannel(roomId));

    channel.bind(RoomEvents.MOVE, (payload: any) => {
      setMoves((prev) => {
        const key = `${payload.row},${payload.col}`;
        if (prev.has(key)) return prev;
        const next = new Map(prev); next.set(key, payload.team); return next;
      });
      setRoom((prev: any) => prev ? { ...prev, currentTurn: payload.nextTurn, gameOver: payload.gameOver, winnerTeam: payload.winnerTeam, winLine: payload.winLine, turnStartedAt: payload.turnStartedAt } : prev);
      if (payload.userId !== user.id) playTick();
    });
    channel.bind(RoomEvents.CLEARED, () => { setMoves(new Map()); setClearPending(null); celebratedRef.current = false; load(); });
    channel.bind(RoomEvents.UNDONE, (payload: any) => { setMoves((prev) => { const n = new Map(prev); n.delete(`${payload.row},${payload.col}`); return n; }); setUndoPending(null); load(); });
    channel.bind(RoomEvents.CLEAR_REQUESTED, () => load().then(() => setClearPending({ acceptedX: false, acceptedO: false })));
    channel.bind(RoomEvents.CLEAR_UPDATED, (p: any) => setClearPending(p));
    channel.bind(RoomEvents.UNDO_REQUESTED, () => load().then(() => setUndoPending({ acceptedX: false, acceptedO: false })));
    channel.bind(RoomEvents.UNDO_UPDATED, (p: any) => setUndoPending(p));
    channel.bind(RoomEvents.RESIZED, () => load());
    channel.bind(RoomEvents.TEAM_CHANGED, () => { setSwitchPending(null); load(); });
    channel.bind(RoomEvents.MEMBER_JOINED, () => load());
    channel.bind(RoomEvents.ROOM_UPDATED, () => load());
    channel.bind(RoomEvents.TURN_TIMEOUT, (p: any) => {
      setRoom((prev: any) => prev ? { ...prev, gameOver: true, winnerTeam: p.winnerTeam, turnStartedAt: null } : prev);
      setToast(`Time's up — Team ${p.skippedTeam} loses`);
    });
    channel.bind(RoomEvents.TEAM_SWITCH_REQUESTED, (p: any) => setSwitchPending(p));
    channel.bind(RoomEvents.TEAM_SWITCH_UPDATED, (p: any) => setSwitchPending((prev: any) => ({ ...(prev || {}), ...p })));

    return () => { pusher.unsubscribe(roomChannel(roomId)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    if (room?.gameOver && room?.winnerTeam && !celebratedRef.current) {
      celebratedRef.current = true; celebrate();
    }
  }, [room?.gameOver, room?.winnerTeam]);

  function getAudioCtx() {
    if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    return audioCtxRef.current;
  }
  function playTick() {
    if (muted) return;
    try {
      const ctx = getAudioCtx(), osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = 520; gain.gain.value = 0.06;
      osc.connect(gain); gain.connect(ctx.destination); osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15); osc.stop(ctx.currentTime + 0.16);
    } catch {}
  }
  function celebrate() {
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.5 } });
    if (muted) return;
    try {
      const ctx = getAudioCtx();
      [523, 659, 784, 1047].forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = freq; gain.gain.value = 0.08;
        osc.connect(gain); gain.connect(ctx.destination);
        const t = ctx.currentTime + i * 0.12; osc.start(t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3); osc.stop(t + 0.32);
      });
    } catch {}
  }

  async function handleCellClick(row: number, col: number) {
    if (pendingMoveRef.current) return;
    if (!myMember) { setToast("Join a team first"); return; }
    if (!room) return;
    if (room.status !== "ACTIVE") { setToast("This room is inactive"); return; }
    if (room.gameOver) { setToast("This round is over — clear the board to replay"); return; }
    if (myTeam !== room.currentTurn) { setToast(`Not your turn — Team ${room.currentTurn} plays now`); return; }

    const key = `${row},${col}`;
    if (moves.has(key)) { setToast("That spot is already taken"); return; }

    // Do not optimistically flip the turn anymore. The server is authoritative
    // and another member of the same team may have moved at almost the same
    // time. Optimistic state could make the screen disagree with the database
    // and cause confusing 409 conflicts on the next tap.
    pendingMoveRef.current = true;
    try {
      const res = await fetch(`/api/rooms/${roomId}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ row, col })
      });
      const d = await res.json().catch(() => ({}));

      if (!res.ok) {
        setToast(d.error || "Move failed");
        // Reconcile immediately after a conflict, timeout, or stale client state.
        await load();
        return;
      }

      setMoves((prev) => {
        const next = new Map(prev);
        next.set(key, d.move.team as Mark);
        return next;
      });
      setRoom((prev: any) =>
        prev
          ? {
              ...prev,
              currentTurn: d.currentTurn,
              gameOver: d.gameOver,
              winnerTeam: d.winnerTeam,
              winLine: d.winLine,
              turnStartedAt: d.turnStartedAt
            }
          : prev
      );
      playTick();
    } catch {
      setToast("Network error — syncing the board");
      await load();
    } finally {
      pendingMoveRef.current = false;
    }
  }

  async function handleJoin(team: Team) {
    const res = await fetch(`/api/rooms/${roomId}/join`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team, inviteToken })
    });
    const d = await res.json();
    if (res.ok) { setToast(`Joined Team ${team}`); load(); } else setToast(d.error || "Could not join");
  }

  async function handleSwap(team: Team) {
    const xCount = room.members.filter((m: any) => m.team === "X").length;
    const oCount = room.members.filter((m: any) => m.team === "O").length;
    if (xCount === 0 || oCount === 0) {
      const res = await fetch(`/api/rooms/${roomId}/team`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team })
      });
      const d = await res.json();
      if (!res.ok) setToast(d.error || "Could not switch team"); else { setToast(`Switched to Team ${team}`); load(); }
      return;
    }

    const res = await fetch(`/api/rooms/${roomId}/team`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ team })
    });
    const d = await res.json();
    if (!res.ok) setToast(d.error || "Could not request switch");
    else setSwitchPending(d);
  }

  async function handleAcceptSwitch() {
    if (!switchPending?.targetTeam) return;
    const res = await fetch(`/api/rooms/${roomId}/team`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team: switchPending.targetTeam, action: "accept" })
    });
    const d = await res.json();
    if (!res.ok) setToast(d.error || "Could not confirm switch");
    else if (d.switched) { setSwitchPending(null); setToast(`Team switch confirmed`); load(); }
    else setSwitchPending((p: any) => ({ ...p, ...d }));
  }

  async function handleClearClick() {
    const res = await fetch(`/api/rooms/${roomId}/clear`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request" }) });
    const d = await res.json();
    if (!res.ok) setToast(d.error || "Could not clear board");
    else if (d.cleared) { setMoves(new Map()); celebratedRef.current = false; load(); }
  }
  async function handleUndoClick() {
    const res = await fetch(`/api/rooms/${roomId}/undo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request" }) });
    if (!res.ok) { const d = await res.json(); setToast(d.error || "Could not request undo"); }
  }
  async function handleTimeout() { await fetch(`/api/rooms/${roomId}/timeout`, { method: "POST" }); }

  if (loading) return <div className="h-dvh flex items-center justify-center text-neutral-500">Loading room…</div>;
  if (error) return <div className="h-dvh flex items-center justify-center text-red-400">{error}</div>;

  const xMembers = room.members.filter((m: any) => m.team === "X");
  const oMembers = room.members.filter((m: any) => m.team === "O");
  const isCreator = room.createdById === user.id;
  const pendingRequester = switchPending?.requestedByUserId === user.id;
  const creatorMenuItems = isCreator
    ? [
        { label: "✏️ Edit room", onClick: () => setShowEdit(true) },
        { label: "↔️ Resize board", onClick: () => setShowResize(true) },
        { label: room.status === "ACTIVE" ? "⏸ Deactivate room" : "▶️ Activate room", onClick: () => fetch(`/api/rooms/${roomId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: room.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }) }).then(() => { setToast(room.status === "ACTIVE" ? "Room deactivated" : "Room activated"); load(); }) },
        { label: "🗑 Delete room", danger: true, onClick: () => setDeletePending(true) }
      ]
    : [{ label: "↔️ Resize board", onClick: () => setShowResize(true) }];

  return (
    <div className="h-[100dvh] min-h-[100svh] flex flex-col bg-[#111] overflow-hidden">
      <Toast
        message={deletePending ? "Delete this room permanently? This cannot be undone." : toast}
        onClose={() => deletePending ? setDeletePending(false) : setToast("")}
        secondaryLabel={deletePending ? "Cancel" : undefined}
        onSecondary={deletePending ? () => setDeletePending(false) : undefined}
        actionLabel={deletePending ? "Delete" : undefined}
        onAction={deletePending ? async () => {
          const res = await fetch(`/api/rooms/${roomId}`, { method: "DELETE" });
          if (!res.ok) {
            const d = await res.json().catch(() => ({}));
            setDeletePending(false);
            setToast(d.error || "Could not delete room");
            return;
          }
          setDeletePending(false);
          setToast("Room deleted");
          window.setTimeout(() => { window.location.href = "/home"; }, 800);
        } : undefined}
      />

      <header className="safe-top flex min-h-12 items-center justify-between gap-2 border-b border-neutral-900 bg-[#111] px-3 py-2 shrink-0">
        <Link href="/home" className="text-neutral-400 text-sm shrink-0">←</Link>
        <h1 className="font-extrabold text-sm truncate flex-1 text-center">{room.name}</h1>
        <div className="flex items-center gap-1 shrink-0"><InvitePanel roomId={roomId} /><DropdownMenu items={creatorMenuItems} /></div>
      </header>

      <div className="pointer-events-none absolute left-1/2 top-[3.25rem] z-30 w-[calc(100vw-0.75rem)] max-w-[calc(100vw-0.75rem)] -translate-x-1/2 sm:top-12">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-950/90 px-2 py-1 shadow-xl backdrop-blur">
          <CompactTeamBadge team="X" members={xMembers} isActive={room.currentTurn === "X" && !room.gameOver} myTeam={myTeam} onJoin={() => handleJoin("X")} onSwap={() => handleSwap("X")} />
          <div className="flex min-w-12 flex-col items-center justify-center gap-0.5 leading-none">
            <span className="text-[8px] font-extrabold uppercase tracking-wide text-neutral-500">{room.currentTurn} turn</span>
            <TurnTimer turnStartedAt={room.turnStartedAt} limitSeconds={room.turnTimeLimitSeconds} onExpire={handleTimeout} />
            <span className="text-[8px] text-neutral-600">{moves.size} moves</span>
          </div>
          <CompactTeamBadge team="O" members={oMembers} isActive={room.currentTurn === "O" && !room.gameOver} myTeam={myTeam} onJoin={() => handleJoin("O")} onSwap={() => handleSwap("O")} />
        </div>
      </div>

      {room.gameOver && (
        <div className="pointer-events-none absolute left-1/2 top-[5.5rem] z-20 max-w-[calc(100vw-1rem)] -translate-x-1/2 whitespace-nowrap rounded-full bg-neutral-950/90 px-3 py-1 font-hand text-base text-tagyellow shadow-lg">
          {room.winnerTeam ? `Team ${room.winnerTeam} wins!` : "It's a draw!"}
        </div>
      )}

      <GameBoard
        rows={room.rows}
        cols={room.cols}
        moves={moves}
        winLine={room.winLine}
        winnerTeam={room.winnerTeam}
        disabled={!myTeam}
        onCellClick={handleCellClick}
      />

      <div className="safe-bottom flex items-center justify-center gap-3 border-t border-neutral-900 bg-[#111] px-3 py-2 shrink-0">
        <button onClick={handleClearClick} title="Clear & replay" className="h-10 w-10 rounded-full border-2 border-neutral-700 text-neutral-200">↻</button>
        {room.undoEnabled && <button onClick={handleUndoClick} title="Request undo" className="h-10 w-10 rounded-full border-2 border-neutral-700 text-neutral-200">↶</button>}
        <button onClick={() => setMuted((m) => !m)} title={muted ? "Unmute" : "Mute"} className={`h-10 w-10 rounded-full border-2 flex items-center justify-center text-lg ${muted ? "border-marko text-marko" : "border-neutral-700 text-neutral-200"}`}>{muted ? "🔇" : "🔊"}</button>
      </div>

      {showResize && <ResizeModal roomId={roomId} currentRows={room.rows} currentCols={room.cols} onClose={() => setShowResize(false)} onDone={load} />}
      {showEdit && <EditRoomModal roomId={roomId} onClose={() => setShowEdit(false)} onSaved={load} />}
      {clearPending && myTeam && <ConsensusPopup title="Clear the board?" accepted={clearPending} myTeam={myTeam} onAccept={async () => {
        const res = await fetch(`/api/rooms/${roomId}/clear`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "accept" }) });
        const d = await res.json();
        if (d.cleared) { setMoves(new Map()); celebratedRef.current = false; setClearPending(null); load(); }
        else if (!res.ok) setToast(d.error || "Could not clear board");
      }} onDismiss={() => setClearPending(null)} />}

      {undoPending && myTeam && <ConsensusPopup title="Undo the last move?" accepted={undoPending} myTeam={myTeam} onAccept={async () => {
        const res = await fetch(`/api/rooms/${roomId}/undo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "accept" }) });
        const d = await res.json();
        if (d.undone) setUndoPending(null); else if (!res.ok) setToast(d.error || "Could not undo");
      }} onDismiss={() => setUndoPending(null)} />}

      {switchPending && myTeam && (
        <TeamSwitchPopup
          targetTeam={switchPending.targetTeam}
          acceptedX={!!switchPending.acceptedX}
          acceptedO={!!switchPending.acceptedO}
          myTeam={myTeam}
          isRequester={pendingRequester}
          onAccept={handleAcceptSwitch}
          onDismiss={() => setSwitchPending(null)}
        />
      )}
    </div>
  );
}
