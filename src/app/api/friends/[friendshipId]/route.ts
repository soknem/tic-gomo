import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH: accept a pending friend request
export async function PATCH(req: Request, { params }: { params: { friendshipId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const friendship = await prisma.friendship.findUnique({ where: { id: params.friendshipId } });
  if (!friendship || friendship.userBId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.friendship.update({ where: { id: params.friendshipId }, data: { status: "ACCEPTED" } });
  return NextResponse.json(updated);
}

// DELETE: remove/decline a friendship
export async function DELETE(req: Request, { params }: { params: { friendshipId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const friendship = await prisma.friendship.findUnique({ where: { id: params.friendshipId } });
  if (!friendship || (friendship.userAId !== userId && friendship.userBId !== userId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.friendship.delete({ where: { id: params.friendshipId } });
  return NextResponse.json({ success: true });
}
