export type Team = "X" | "O";

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  visibility: "PUBLIC" | "FRIEND" | "PRIVATE";
  status: "ACTIVE" | "INACTIVE";
  rows: number;
  cols: number;
  gameOver: boolean;
  winnerTeam: Team | null;
  createdAt: string;
  memberCount: number;
  createdById: string;
}

export interface MoveDTO {
  row: number;
  col: number;
  team: Team;
  moveIndex: number;
  userId: string;
}
