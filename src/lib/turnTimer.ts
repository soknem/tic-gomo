import { prisma } from "./prisma";
import { pusherServer, roomChannel, RoomEvents } from "./pusher";
import type { Room } from "@prisma/client";

export function isTurnExpired(room: Pick<Room, "turnTimeLimitSeconds" | "turnStartedAt" | "gameOver">): boolean {
  if (room.gameOver || !room.turnTimeLimitSeconds || !room.turnStartedAt) return false;
  const elapsedMs = Date.now() - new Date(room.turnStartedAt).getTime();
  return elapsedMs >= room.turnTimeLimitSeconds * 1000;
}

/** Skips the current team's turn because their clock ran out. Idempotent-ish:
 * callers should re-check isTurnExpired right before calling this. */
export async function applyTurnTimeout(roomId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room || room.gameOver) return null;
  if (!isTurnExpired(room)) return null;

  const nextTurn = room.currentTurn === "X" ? "O" : "X";
  const updated = await prisma.room.update({
    where: { id: roomId },
    data: { currentTurn: nextTurn, turnStartedAt: new Date() }
  });

  await pusherServer.trigger(roomChannel(roomId), RoomEvents.TURN_TIMEOUT, {
    skippedTeam: room.currentTurn,
    nextTurn
  });

  return updated;
}
