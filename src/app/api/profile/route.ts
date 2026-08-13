import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH: update nickname / avatar image url
export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const { nickname, image } = await req.json();

  if (nickname) {
    const taken = await prisma.user.findFirst({ where: { nickname, NOT: { id: userId } } });
    if (taken) return NextResponse.json({ error: "That nickname is taken" }, { status: 400 });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(nickname ? { nickname } : {}),
        ...(image ? { image } : {})
      }
    });
    return NextResponse.json({ nickname: updated.nickname, image: updated.image });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "That nickname was just taken by someone else — try another" }, { status: 400 });
    }
    throw err;
  }
}
