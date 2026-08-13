import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// GET full room state: config, members, moves
export async function GET(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const room = await prisma.room.findUnique({
    where: { id: params.roomId },
    include: {
      members: { include: { user: { select: { id: true, name: true, nickname: true, image: true } } } },
      moves: { orderBy: { moveIndex: "asc" } },
      createdBy: { select: { id: true, name: true, nickname: true, image: true } },
      pendingActions: { orderBy: { createdAt: "desc" }, take: 10 }
    }
  });

  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const userId = (session.user as any).id;
  const isMember = room.members.some((m) => m.userId === userId);
  if (room.visibility === "PRIVATE" && !isMember && room.createdById !== userId) {
    return NextResponse.json({ error: "This room is private" }, { status: 403 });
  }

  return NextResponse.json(room);
}

// PATCH: room creator can activate/deactivate/rename/toggle rules
export async function PATCH(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.createdById !== userId) return NextResponse.json({ error: "Only the room creator can do this" }, { status: 403 });

  const body = await req.json();
  const allowed: Record<string, boolean> = {
    name: true,
    status: true,
    clearMode: true,
    undoEnabled: true,
    visibility: true,
    turnTimeLimitSeconds: true
  };
  const data: Record<string, any> = {};
  for (const key of Object.keys(body)) {
    if (allowed[key]) data[key] = body[key];
  }

  if (Object.prototype.hasOwnProperty.call(data, "turnTimeLimitSeconds")) {
    const members = await prisma.roomMember.findMany({ where: { roomId: params.roomId }, select: { team: true } });
    const bothTeamsPresent = members.some((m) => m.team === "X") && members.some((m) => m.team === "O");
    if (data.turnTimeLimitSeconds && bothTeamsPresent && !room.gameOver && !room.turnStartedAt) data.turnStartedAt = new Date();
    if (!data.turnTimeLimitSeconds) data.turnStartedAt = null;
  }

  const updated = await prisma.room.update({ where: { id: params.roomId }, data });
  await pusherServer.trigger(roomChannel(params.roomId), RoomEvents.ROOM_UPDATED, { room: updated });

  return NextResponse.json(updated);
}

// DELETE: room creator only
export async function DELETE(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.createdById !== userId) return NextResponse.json({ error: "Only the room creator can do this" }, { status: 403 });

  await prisma.room.delete({ where: { id: params.roomId } });
  return NextResponse.json({ success: true });
}
