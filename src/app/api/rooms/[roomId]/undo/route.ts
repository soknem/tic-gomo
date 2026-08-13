import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// Undo rules (configurable per room via `undoEnabled`):
// - If undoEnabled is false, nobody can undo, period.
// - If true, undo needs one acceptance from a member of X AND one from O (same
//   consensus flow as clear), and each team gets at most ONE undo per game
//   (tracked by room.undosUsedX / undosUsedO).
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { action } = await req.json();

  const room = await prisma.room.findUnique({
    where: { id: params.roomId },
    include: { members: true, moves: { orderBy: { moveIndex: "desc" }, take: 1 } }
  });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (!room.undoEnabled) return NextResponse.json({ error: "Undo is disabled in this room" }, { status: 400 });

  const me = room.members.find((m) => m.userId === userId);
  if (!me) return NextResponse.json({ error: "You are not in this room" }, { status: 403 });

  const lastMove = room.moves[0];
  if (!lastMove) return NextResponse.json({ error: "Nothing to undo" }, { status: 400 });

  const usedForTeam = lastMove.team === "X" ? room.undosUsedX : room.undosUsedO;
  if (usedForTeam >= 1) {
    return NextResponse.json({ error: `Team ${lastMove.team} has already used its undo` }, { status: 400 });
  }

  async function doUndo() {
    await prisma.$transaction([
      prisma.move.delete({ where: { id: lastMove.id } }),
      prisma.pendingAction.deleteMany({ where: { roomId: room!.id, type: "UNDO" } }),
      prisma.room.update({
        where: { id: room!.id },
        data: {
          currentTurn: lastMove.team,
          gameOver: false,
          winnerTeam: null,
          winLine: Prisma.JsonNull,
          turnStartedAt: new Date(),
          ...(lastMove.team === "X" ? { undosUsedX: { increment: 1 } } : { undosUsedO: { increment: 1 } })
        }
      })
    ]);
    await pusherServer.trigger(roomChannel(room!.id), RoomEvents.UNDONE, { row: lastMove.row, col: lastMove.col, team: lastMove.team });
  }

  if (action === "request") {
    const pending = await prisma.pendingAction.create({
      data: {
        roomId: room.id,
        type: "UNDO",
        requestedByUserId: userId,
        requestedByTeam: me.team,
        acceptedX: me.team === "X",
        acceptedO: me.team === "O"
      }
    });
    await pusherServer.trigger(roomChannel(room.id), RoomEvents.UNDO_REQUESTED, { id: pending.id, requestedByTeam: me.team });
    return NextResponse.json({ pendingId: pending.id, undone: false });
  }

  if (action === "accept") {
    const pending = await prisma.pendingAction.findFirst({
      where: { roomId: room.id, type: "UNDO" },
      orderBy: { createdAt: "desc" }
    });
    if (!pending) return NextResponse.json({ error: "No pending undo request" }, { status: 400 });

    const data: Record<string, boolean> = {};
    if (me.team === "X") data.acceptedX = true;
    if (me.team === "O") data.acceptedO = true;
    const updated = await prisma.pendingAction.update({ where: { id: pending.id }, data });

    if (updated.acceptedX && updated.acceptedO) {
      await doUndo();
      return NextResponse.json({ undone: true });
    }

    await pusherServer.trigger(roomChannel(room.id), RoomEvents.UNDO_UPDATED, {
      acceptedX: updated.acceptedX,
      acceptedO: updated.acceptedO
    });
    return NextResponse.json({ undone: false, acceptedX: updated.acceptedX, acceptedO: updated.acceptedO });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
