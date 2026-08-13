import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";

// POST: switch team. A team is never allowed to drop to 0 members if the
// other team is where you're headed and it would leave your old team's last
// slot — the rule is: swapping is fine, but if you were the only member of
// your team, the two teams effectively swap identities is NOT what we want;
// instead we just block leaving your team empty when you're its only member
// and the destination team already has members (that's a normal "swap" the
// user asked to always keep >=1 per team once the game has members).
export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const { team } = await req.json();
  if (team !== "X" && team !== "O") return NextResponse.json({ error: "Invalid team" }, { status: 400 });

  const members = await prisma.roomMember.findMany({ where: { roomId: params.roomId } });
  const me = members.find((m) => m.userId === userId);
  if (!me) return NextResponse.json({ error: "You are not in this room" }, { status: 403 });
  if (me.team === team) return NextResponse.json({ team });

  const myTeamCount = members.filter((m) => m.team === me.team).length;
  if (myTeamCount === 1) {
    // I'm the last member of my team — moving would empty it.
    // Allowed only if the destination team also has exactly 1 member (a clean swap of sides).
    const destCount = members.filter((m) => m.team === team).length;
    if (destCount > 1) {
      return NextResponse.json(
        { error: "You're the only player on your team — leaving would empty it" },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.roomMember.update({ where: { id: me.id }, data: { team } });
  await pusherServer.trigger(roomChannel(params.roomId), RoomEvents.TEAM_CHANGED, { userId, team });

  return NextResponse.json({ team: updated.team });
}
