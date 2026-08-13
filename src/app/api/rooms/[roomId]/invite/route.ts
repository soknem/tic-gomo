import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { nanoid } from "nanoid";

// POST: creates a shareable invite token for a room (used for private rooms,
// and as a friendlier link for public ones too).
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const invite = await prisma.roomInvite.create({
    data: { roomId: room.id, token: nanoid(12) }
  });

  const url = `${process.env.NEXT_PUBLIC_APP_URL}/room/${room.id}?invite=${invite.token}`;
  return NextResponse.json({ url, token: invite.token });
}
