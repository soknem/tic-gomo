import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: my accepted friends + incoming pending requests
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const friendships = await prisma.friendship.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    include: {
      userA: { select: { id: true, name: true, nickname: true, image: true, score: true } },
      userB: { select: { id: true, name: true, nickname: true, image: true, score: true } }
    }
  });

  const friends = friendships
    .filter((f) => f.status === "ACCEPTED")
    .map((f) => (f.userAId === userId ? f.userB : f.userA));

  const incomingRequests = friendships
    .filter((f) => f.status === "PENDING" && f.userBId === userId)
    .map((f) => ({ friendshipId: f.id, user: f.userA }));

  const outgoingRequests = friendships
    .filter((f) => f.status === "PENDING" && f.userAId === userId)
    .map((f) => ({ friendshipId: f.id, user: f.userB }));

  return NextResponse.json({ friends, incomingRequests, outgoingRequests });
}

// POST: send a friend request by nickname
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { nickname } = await req.json();

  const target = await prisma.user.findUnique({ where: { nickname } });
  if (!target) return NextResponse.json({ error: "No user with that nickname" }, { status: 404 });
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
