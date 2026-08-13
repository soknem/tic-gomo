import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// POST: resize the board mid-game. Blocked (with a clear warning) if shrinking
// would cut off existing marks — the user must clear the board first.
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { rows, cols } = await req.json();

  if (typeof rows !== "number" || typeof cols !== "number" || rows < 10 || rows > 100 || cols < 10 || cols > 100) {
    return NextResponse.json({ error: "Board size must be between 10 and 100" }, { status: 400 });
  }

  const room = await prisma.room.findUnique({ where: { id: params.roomId }, include: { members: true, moves: true } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  const me = room.members.find((m) => m.userId === userId);
  if (!me) return NextResponse.json({ error: "You are not in this room" }, { status: 403 });

  const outOfBounds = room.moves.some((m) => m.row >= rows || m.col >= cols);
  if (outOfBounds) {
    return NextResponse.json(
      { error: "That size would cut off existing marks. Clear the board first, or pick a size that fits everything already on it." },
      { status: 409 }
    );
  }

  await prisma.room.update({ where: { id: room.id }, data: { rows, cols } });
  await pusherServer.trigger(roomChannel(room.id), RoomEvents.RESIZED, { rows, cols });

  return NextResponse.json({ success: true });
}
