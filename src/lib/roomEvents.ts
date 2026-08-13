// Client-safe event name constants (no server-only imports here, so this
// file can be bundled into the browser bundle).
export const RoomEvents = {
  MOVE: "move",
  CLEAR_REQUESTED: "clear-requested",
  CLEAR_UPDATED: "clear-updated",
  CLEARED: "cleared",
  UNDO_REQUESTED: "undo-requested",
  UNDO_UPDATED: "undo-updated",
  UNDONE: "undone",
  RESIZED: "resized",
  TEAM_CHANGED: "team-changed",
  MEMBER_JOINED: "member-joined",
  ROOM_UPDATED: "room-updated",
  TURN_TIMEOUT: "turn-timeout",
  TEAM_SWITCH_REQUESTED: "team-switch-requested",
  TEAM_SWITCH_UPDATED: "team-switch-updated"
} as const;

export function roomChannel(roomId: string) {
  return `room-${roomId}`;
}
