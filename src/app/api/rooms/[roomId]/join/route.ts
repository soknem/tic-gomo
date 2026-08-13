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

  if (room.visibility === "PRIVATE") {
    if (!inviteToken) return NextResponse.json({ error: "This room is private — you need an invite link" }, { status: 403 });
    const invite = await prisma.roomInvite.findUnique({ where: { token: inviteToken } });
    if (!invite || invite.roomId !== room.id) {
      return NextResponse.json({ error: "Invalid or expired invite" }, { status: 403 });
    }
  }

  const existing = room.members.find((m) => m.userId === userId);
  if (existing) {
    return NextResponse.json({ team: existing.team, alreadyMember: true });
  }

  const chosenTeam = team === "O" ? "O" : "X";
  const member = await prisma.roomMember.create({ data: { roomId: room.id, userId, team: chosenTeam } });

  await pusherServer.trigger(roomChannel(room.id), RoomEvents.MEMBER_JOINED, { userId, team: chosenTeam });

  return NextResponse.json({ team: member.team, alreadyMember: false });
}
