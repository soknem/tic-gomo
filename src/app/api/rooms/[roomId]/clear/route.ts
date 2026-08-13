import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// POST body: { action: "request" | "accept" }
// Rules:
// - clearMode = EITHER_TEAM: the requester's own confirmation is enough — board clears immediately.
//   (The room still shows a lightweight "are you sure" only to the person clicking, handled client-side.)
// - clearMode = BOTH_TEAMS: needs one acceptance from a member of team X AND one from team O
//   (the requester's own team auto-counts as accepted). Everyone else gets a popup via Pusher.
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { action } = await req.json();

  const room = await prisma.room.findUnique({ where: { id: params.roomId }, include: { members: true } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  const me = room.members.find((m) => m.userId === userId);
  if (!me) return NextResponse.json({ error: "You are not in this room" }, { status: 403 });

  async function doClear() {
    await prisma.$transaction([
      prisma.move.deleteMany({ where: { roomId: room!.id } }),
      prisma.pendingAction.deleteMany({ where: { roomId: room!.id, type: "CLEAR" } }),
      prisma.room.update({
        where: { id: room!.id },
        data: { gameOver: false, winnerTeam: null, winLine: Prisma.JsonNull, currentTurn: "X", undosUsedX: 0, undosUsedO: 0, turnStartedAt: new Date() }
      })
    ]);
    await pusherServer.trigger(roomChannel(room!.id), RoomEvents.CLEARED, {});
  }

  if (action === "request") {
    if (room.clearMode === "EITHER_TEAM") {
      await doClear();
      return NextResponse.json({ cleared: true });
    }

    const pending = await prisma.pendingAction.create({
      data: {
        roomId: room.id,
        type: "CLEAR",
        requestedByUserId: userId,
        requestedByTeam: me.team,
        acceptedX: me.team === "X",
        acceptedO: me.team === "O"
      }
    });

    await pusherServer.trigger(roomChannel(room.id), RoomEvents.CLEAR_REQUESTED, {
      id: pending.id,
      requestedByUserId: userId,
      requestedByTeam: me.team
    });

    return NextResponse.json({ pendingId: pending.id, cleared: false });
  }

  if (action === "accept") {
    const pending = await prisma.pendingAction.findFirst({
      where: { roomId: room.id, type: "CLEAR" },
      orderBy: { createdAt: "desc" }
    });
    if (!pending) return NextResponse.json({ error: "No pending clear request" }, { status: 400 });

    const data: Record<string, boolean> = {};
    if (me.team === "X") data.acceptedX = true;
    if (me.team === "O") data.acceptedO = true;

    const updated = await prisma.pendingAction.update({ where: { id: pending.id }, data });

    if (updated.acceptedX && updated.acceptedO) {
      await doClear();
      return NextResponse.json({ cleared: true });
    }

    await pusherServer.trigger(roomChannel(room.id), RoomEvents.CLEAR_UPDATED, {
      acceptedX: updated.acceptedX,
      acceptedO: updated.acceptedO
    });
    return NextResponse.json({ cleared: false, acceptedX: updated.acceptedX, acceptedO: updated.acceptedO });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
