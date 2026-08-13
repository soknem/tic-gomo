import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const q = new URL(req.url).searchParams.get("q")?.trim() || "";

  if (q) {
    const relationships = await prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      select: { userAId: true, userBId: true }
    });
    const related = new Set(relationships.map((f) => f.userAId === userId ? f.userBId : f.userAId));
    const users = await prisma.user.findMany({
      where: {
        id: { not: userId },
        OR: [
          { nickname: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } }
        ]
      },
      select: { id: true, name: true, nickname: true, image: true, score: true },
      take: 12,
      orderBy: [{ nickname: "asc" }, { name: "asc" }]
    });
    return NextResponse.json({
      results: users.map((u) => ({ ...u, relation: related.has(u.id) ? "EXISTS" : "NONE" }))
    });
  }

  const friendships = await prisma.friendship.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    include: {
      userA: { select: { id: true, name: true, nickname: true, image: true, score: true } },
      userB: { select: { id: true, name: true, nickname: true, image: true, score: true } }
    }
  });

  const friends = friendships
    .filter((f) => f.status === "ACCEPTED")
    .map((f) => ({ ...(f.userAId === userId ? f.userB : f.userA), friendshipId: f.id }));
  const incomingRequests = friendships
    .filter((f) => f.status === "PENDING" && f.userBId === userId)
    .map((f) => ({ friendshipId: f.id, user: f.userA }));
  const outgoingRequests = friendships
    .filter((f) => f.status === "PENDING" && f.userAId === userId)
    .map((f) => ({ friendshipId: f.id, user: f.userB }));

  return NextResponse.json({ friends, incomingRequests, outgoingRequests });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { userId: targetUserId, nickname } = await req.json();

  const target = targetUserId
    ? await prisma.user.findUnique({ where: { id: targetUserId } })
    : await prisma.user.findUnique({ where: { nickname } });
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (target.id === userId) return NextResponse.json({ error: "That's you!" }, { status: 400 });

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { userAId: userId, userBId: target.id },
        { userAId: target.id, userBId: userId }
      ]
    }
  });
  if (existing) return NextResponse.json({ error: "A friend request already exists" }, { status: 400 });

  const friendship = await prisma.friendship.create({
    data: { userAId: userId, userBId: target.id, status: "PENDING" }
  });
  return NextResponse.json({ friendshipId: friendship.id });
}
