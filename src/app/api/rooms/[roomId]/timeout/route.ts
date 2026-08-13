import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { applyTurnTimeout } from "@/lib/turnTimer";

// POST: any member of the room can call this once their local countdown
// hits zero. The server independently re-checks elapsed time against
// turnStartedAt before doing anything, so a stale/malicious call can't skip
// a turn early — it's just a trigger, not a trusted timer.
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const updated = await applyTurnTimeout(room.id);
  return NextResponse.json({ skipped: !!updated });
}
