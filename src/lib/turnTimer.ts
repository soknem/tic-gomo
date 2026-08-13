import { prisma } from "./prisma";
import { pusherServer, roomChannel, RoomEvents } from "./pusher";
import type { Room } from "@prisma/client";
import { SCORE_RULES } from "./gameLogic";

export function isTurnExpired(room: Pick<Room, "turnTimeLimitSeconds" | "turnStartedAt" | "gameOver">): boolean {
  if (room.gameOver || !room.turnTimeLimitSeconds || !room.turnStartedAt) return false;
  return Date.now() - new Date(room.turnStartedAt).getTime() >= room.turnTimeLimitSeconds * 1000;
}

/** Server-authoritative timeout: the team whose clock expired loses the round. */
export async function applyTurnTimeout(roomId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true } });
    if (!room || room.gameOver || !isTurnExpired(room)) return null;

    const claim = await tx.room.updateMany({
      where: { id: roomId, gameOver: false, currentTurn: room.currentTurn, turnStartedAt: room.turnStartedAt },
      data: {
        gameOver: true,
        winnerTeam: room.currentTurn === "X" ? "O" : "X",
        turnStartedAt: null
      }
    });
    if (!claim.count) return null;

    await Promise.all(room.members.map((m) =>
      tx.user.update({
        where: { id: m.userId },
        data: m.team === room.currentTurn
          ? { score: { increment: SCORE_RULES.LOSS }, losses: { increment: 1 } }
          : { score: { increment: SCORE_RULES.WIN }, wins: { increment: 1 } }
      })
    ));

    return { skippedTeam: room.currentTurn, winnerTeam: room.currentTurn === "X" ? "O" : "X" };
  });

  if (!result) return null;
  await pusherServer.trigger(roomChannel(roomId), RoomEvents.TURN_TIMEOUT, {
    skippedTeam: result.skippedTeam,
    winnerTeam: result.winnerTeam,
    gameOver: true
  });
  return result;
}
