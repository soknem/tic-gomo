import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, roomChannel, RoomEvents } from "@/lib/pusher";
import { checkWin, isAdjacentToAnyStone, SCORE_RULES } from "@/lib/gameLogic";
import { isTurnExpired, applyTurnTimeout } from "@/lib/turnTimer";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function POST(req: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;

  const { row, col } = await req.json();
  if (
    typeof row !== "number" ||
    typeof col !== "number" ||
    !Number.isInteger(row) ||
    !Number.isInteger(col)
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  // Quick pre-check for an expired turn clock — outside the transaction since
  // applyTurnTimeout does its own write + broadcast.
  const preRoom = await prisma.room.findUnique({
    where: { id: params.roomId },
    select: { turnTimeLimitSeconds: true, turnStartedAt: true, gameOver: true }
  });
  if (preRoom && isTurnExpired(preRoom)) {
    await applyTurnTimeout(params.roomId);
    return NextResponse.json({ error: "Time's up — turn was skipped to the other team" }, { status: 408 });
  }

  try {
    // Everything below runs in one transaction. The critical piece is the
    // `updateMany` turn-claim: it only succeeds if `currentTurn` still equals
    // this player's team at the moment it runs. If two members of the same
    // team both click nearly simultaneously, Postgres serializes the two
    // updates on the Room row — whichever commits first flips currentTurn,
    // and the second one's WHERE clause no longer matches (count: 0), so it
    // cleanly aborts instead of letting the same team move twice in a row.
    const result = await prisma.$transaction(async (tx) => {
      const room = await tx.room.findUnique({
        where: { id: params.roomId },
        include: { members: true, moves: true }
      });
      if (!room) throw new ApiError(404, "Room not found");
      if (room.status !== "ACTIVE") throw new ApiError(400, "This room is inactive");
      if (room.gameOver) throw new ApiError(400, "Game is already over — clear the board to replay");
      if (row < 0 || row >= room.rows || col < 0 || col >= room.cols) {
        throw new ApiError(400, "Out of bounds");
      }

      const member = room.members.find((m) => m.userId === userId);
      if (!member) throw new ApiError(403, "You are not in this room");
      if (member.team !== room.currentTurn) {
        throw new ApiError(409, `It's ${room.currentTurn}'s turn`);
      }

      const moveMap = new Map<string, "X" | "O">();
      for (const m of room.moves) moveMap.set(`${m.row},${m.col}`, m.team as "X" | "O");

      if (moveMap.has(`${row},${col}`)) throw new ApiError(400, "Cell already taken");
      if (room.strictPlacement && room.moves.length > 0 && !isAdjacentToAnyStone(moveMap, row, col)) {
        throw new ApiError(400, "Strict rule: must place next to an existing mark");
      }

      moveMap.set(`${row},${col}`, member.team as "X" | "O");
      const winLine = checkWin(moveMap, row, col, member.team as "X" | "O");
      const isDraw = !winLine && room.moves.length + 1 >= room.rows * room.cols;
      const nextTurn = member.team === "X" ? "O" : "X";

      const updateData: Record<string, any> = { currentTurn: nextTurn, turnStartedAt: new Date() };
      if (winLine) {
        updateData.gameOver = true;
        updateData.winnerTeam = member.team;
        updateData.winLine = winLine;
      } else if (isDraw) {
        updateData.gameOver = true;
        updateData.winnerTeam = null;
      }

      // Atomic turn claim — see comment above.
      const claim = await tx.room.updateMany({
        where: { id: room.id, currentTurn: member.team, gameOver: false },
        data: updateData
      });
      if (claim.count === 0) {
        throw new ApiError(409, "A teammate already moved just now — wait for the other team's turn");
      }

      const move = await tx.move.create({
        data: { roomId: room.id, userId, team: member.team, row, col, moveIndex: room.moves.length }
      });

      return { move, winLine, isDraw, member, nextTurn, members: room.members, turnStartedAt: updateData.turnStartedAt };
    });

    if (result.winLine || result.isDraw) {
      const winners = result.members.filter((m) => result.winLine && m.team === result.member.team);
      const losers = result.members.filter((m) => result.winLine && m.team !== result.member.team);

      if (result.winLine) {
        await prisma.$transaction([
          ...winners.map((w) =>
            prisma.user.update({ where: { id: w.userId }, data: { score: { increment: SCORE_RULES.WIN }, wins: { increment: 1 } } })
          ),
          ...losers.map((l) =>
            prisma.user.update({ where: { id: l.userId }, data: { score: { increment: SCORE_RULES.LOSS }, losses: { increment: 1 } } })
          )
        ]);
      } else {
        await prisma.$transaction(
          result.members.map((m) =>
            prisma.user.update({ where: { id: m.userId }, data: { score: { increment: SCORE_RULES.DRAW }, draws: { increment: 1 } } })
          )
        );
      }
    }

    await pusherServer.trigger(roomChannel(params.roomId), RoomEvents.MOVE, {
      row,
      col,
      team: result.member.team,
      moveIndex: result.move.moveIndex,
      userId,
      nextTurn: result.nextTurn,
      gameOver: !!(result.winLine || result.isDraw),
      winnerTeam: result.winLine ? result.member.team : null,
      winLine: result.winLine || null,
      isDraw: result.isDraw,
      turnStartedAt: result.turnStartedAt
    });

    return NextResponse.json({
      success: true,
      move: {
        id: result.move.id,
        row: result.move.row,
        col: result.move.col,
        team: result.move.team,
        moveIndex: result.move.moveIndex,
        userId
      },
      currentTurn: result.nextTurn,
      gameOver: !!(result.winLine || result.isDraw),
      winnerTeam: result.winLine ? result.member.team : null,
      winLine: result.winLine || null,
      isDraw: result.isDraw,
      turnStartedAt: result.turnStartedAt
    });
  } catch (err: any) {
    if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err?.code === "P2002") return NextResponse.json({ error: "That cell was just taken by another player" }, { status: 409 });
    console.error(err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
