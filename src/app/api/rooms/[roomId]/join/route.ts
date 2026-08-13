import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// POST: join a room (public, or private via invite token) onto a chosen team
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const { team, inviteToken } = await req.json();

  const room = await prisma.room.findUnique({ where: { id: params.roomId }, include: { members: true } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const existing = room.members.find((m) => m.userId === userId);
  if (existing) {
    return NextResponse.json({ team: existing.team, alreadyMember: true });
  }

  if (room.visibility === "PRIVATE") {
    return NextResponse.json({ error: "This room is private — no new players can join" }, { status: 403 });
  }

  if (room.visibility === "FRIEND") {
    const friendship = await prisma.friendship.findFirst({
      where: {
        status: "ACCEPTED",
        OR: [
          { userAId: room.createdById, userBId: userId },
          { userAId: userId, userBId: room.createdById }
        ]
      }
    });
    if (!friendship) return NextResponse.json({ error: "This room is for the owner's friends only" }, { status: 403 });
  }

  if (room.status !== "ACTIVE") return NextResponse.json({ error: "This room is inactive" }, { status: 403 });

  const chosenTeam = team === "O" ? "O" : "X";
  const member = await prisma.roomMember.create({ data: { roomId: room.id, userId, team: chosenTeam } });

  // Start the first turn timer as soon as both teams have a player.
  // Rooms with no time limit remain untimed.
  const hasX = room.members.some((m) => m.team === "X") || chosenTeam === "X";
  const hasO = room.members.some((m) => m.team === "O") || chosenTeam === "O";
  if (room.turnTimeLimitSeconds && hasX && hasO && !room.turnStartedAt) {
    await prisma.room.update({ where: { id: room.id }, data: { turnStartedAt: new Date() } });
  }

  await pusherServer.trigger(roomChannel(room.id), RoomEvents.MEMBER_JOINED, { userId, team: chosenTeam });

  return NextResponse.json({ team: member.team, alreadyMember: false });
}
