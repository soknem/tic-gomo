import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { nanoid } from "nanoid";

// GET: list rooms the current user can see -> their own rooms + public rooms
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const friendLinks = await prisma.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ userAId: userId }, { userBId: userId }]
    },
    select: { userAId: true, userBId: true }
  });
  const friendIds = friendLinks.map((f) => f.userAId === userId ? f.userBId : f.userAId);

  const rooms = await prisma.room.findMany({
    where: {
      OR: [
        { createdById: userId },
        { members: { some: { userId } } },
        { visibility: "PUBLIC", status: "ACTIVE" },
        { visibility: "FRIEND", status: "ACTIVE", createdById: { in: friendIds } }
      ]
    },
    include: { members: true },
    orderBy: { createdAt: "desc" },
    take: 60
  });

  return NextResponse.json(
    rooms.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      visibility: r.visibility,
      status: r.status,
      rows: r.rows,
      cols: r.cols,
      gameOver: r.gameOver,
      winnerTeam: r.winnerTeam,
      createdAt: r.createdAt,
      memberCount: r.members.length,
      createdById: r.createdById
    }))
  );
}

// POST: create a room. Creator immediately joins the team they choose.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const body = await req.json();
  const {
    name,
    visibility = "PUBLIC",
    strictPlacement = false,
    clearMode = "BOTH_TEAMS",
    undoEnabled = true,
    rows = 30,
    cols = 30,
    creatorTeam = "X",
    turnTimeLimitSeconds = null, // null/0 = no limit; otherwise seconds per move, set once at creation and editable by the room creator later
    directOpponentId = null // when set (from the Friends page "Play" button), that user is auto-added to the opposite team
  } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Room name is required" }, { status: 400 });
  }
  if (rows < 10 || rows > 100 || cols < 10 || cols > 100) {
    return NextResponse.json({ error: "Board size must be between 10 and 100" }, { status: 400 });
  }
  if (!["PUBLIC", "FRIEND", "PRIVATE"].includes(visibility)) {
    return NextResponse.json({ error: "Invalid visibility" }, { status: 400 });
  }

  let directMatchKey: string | null = null;
  if (directOpponentId && directOpponentId !== userId) {
    const ids = [userId, directOpponentId].sort();
    directMatchKey = `${ids[0]}:${ids[1]}`;
    const existing = await prisma.room.findFirst({
      where: {
        directMatchKey,
        status: "ACTIVE"
      }
    });
    if (existing) return NextResponse.json({ id: existing.id, code: existing.code, reused: true });
  }

  const room = await prisma.room.create({
    data: {
      name: name.trim(),
      code: nanoid(8),
      visibility,
      strictPlacement,
      clearMode,
      undoEnabled,
      rows,
      cols,
      turnTimeLimitSeconds: turnTimeLimitSeconds && turnTimeLimitSeconds > 0 ? turnTimeLimitSeconds : null,
      turnStartedAt: directOpponentId && directOpponentId !== userId ? new Date() : null,
      createdById: userId,
      directMatchKey,
      members: {
        create: [
          { userId, team: (creatorTeam === "O" ? "O" : "X") as "X" | "O" },
          ...(directOpponentId && directOpponentId !== userId
            ? [{ userId: directOpponentId, team: (creatorTeam === "O" ? "X" : "O") as "X" | "O" }]
            : [])
        ]
      }
    }
  });

  return NextResponse.json({ id: room.id, code: room.code });
}
