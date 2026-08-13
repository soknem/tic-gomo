import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { team, action = "request" } = await req.json();
  if (team !== "X" && team !== "O") return NextResponse.json({ error: "Invalid team" }, { status: 400 });

  const room = await prisma.room.findUnique({ where: { id: params.roomId }, include: { members: true } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const me = room.members.find((m) => m.userId === userId);
  if (!me) return NextResponse.json({ error: "You are not in this room" }, { status: 403 });

  if (action === "accept") {
    const pending = await prisma.pendingAction.findFirst({
      where: { roomId: room.id, type: "SWITCH_TEAM" },
      orderBy: { createdAt: "desc" }
    });
    if (!pending || !pending.targetTeam) return NextResponse.json({ error: "This switch request is no longer active" }, { status: 409 });
    if (pending.requestedByUserId === userId) return NextResponse.json({ error: "The other team must confirm" }, { status: 400 });
    if (me.team !== pending.targetTeam) return NextResponse.json({ error: "You are not on the team being asked to confirm" }, { status: 403 });

    const acceptedField = me.team === "X" ? "acceptedX" : "acceptedO";
    await prisma.pendingAction.update({ where: { id: pending.id }, data: { [acceptedField]: true } });
    const refreshed = await prisma.pendingAction.findUnique({ where: { id: pending.id } });

    if (refreshed?.acceptedX && refreshed.acceptedO) {
      const requester = await prisma.roomMember.findFirst({ where: { roomId: room.id, userId: pending.requestedByUserId } });
      if (!requester) return NextResponse.json({ error: "Requester is no longer in the room" }, { status: 409 });
      await prisma.$transaction([
        prisma.roomMember.update({ where: { id: requester.id }, data: { team: pending.targetTeam } }),
        prisma.pendingAction.delete({ where: { id: pending.id } })
      ]);
      await pusherServer.trigger(roomChannel(room.id), RoomEvents.TEAM_CHANGED, { userId: requester.userId, team: pending.targetTeam });
      return NextResponse.json({ team: pending.targetTeam, switched: true });
    }

    await pusherServer.trigger(roomChannel(room.id), RoomEvents.TEAM_SWITCH_UPDATED, {
      acceptedX: refreshed?.acceptedX ?? false,
      acceptedO: refreshed?.acceptedO ?? false,
      targetTeam: pending.targetTeam
    });
    return NextResponse.json({ pending: true });
  }

  if (me.team === team) return NextResponse.json({ team });

  const sourceCount = room.members.filter((m) => m.team === me.team).length;
  const targetCount = room.members.filter((m) => m.team === team).length;

  // If either side is empty, no consensus is needed.
  if (sourceCount === 0 || targetCount === 0) {
    const updated = await prisma.roomMember.update({ where: { id: me.id }, data: { team } });
    await pusherServer.trigger(roomChannel(room.id), RoomEvents.TEAM_CHANGED, { userId, team: updated.team });
    return NextResponse.json({ team: updated.team, switched: true });
  }

  const pending = await prisma.pendingAction.findFirst({
    where: { roomId: room.id, type: "SWITCH_TEAM", requestedByUserId: userId },
    orderBy: { createdAt: "desc" }
  });
  if (pending) return NextResponse.json({ pending: true, acceptedX: pending.acceptedX, acceptedO: pending.acceptedO, targetTeam: pending.targetTeam });

  const acceptedField = me.team === "X" ? "acceptedX" : "acceptedO";
  const created = await prisma.pendingAction.create({
    data: {
      roomId: room.id,
      type: "SWITCH_TEAM",
      requestedByUserId: userId,
      requestedByTeam: me.team,
      targetTeam: team,
      [acceptedField]: true
    }
  });
  await pusherServer.trigger(roomChannel(room.id), RoomEvents.TEAM_SWITCH_REQUESTED, {
    acceptedX: created.acceptedX,
    acceptedO: created.acceptedO,
    targetTeam: team,
    requestedByUserId: userId
  });
  return NextResponse.json({ pending: true, acceptedX: created.acceptedX, acceptedO: created.acceptedO, targetTeam: team });
}
