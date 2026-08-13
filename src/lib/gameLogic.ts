export type Cell = { row: number; col: number };
export type TeamMark = "X" | "O";

/** Checks whether placing at (row, col) completes 5-in-a-row for `team`. */
export function checkWin(
  moves: Map<string, TeamMark>,
  row: number,
  col: number,
  team: TeamMark
): Cell[] | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];
  const get = (r: number, c: number) => moves.get(`${r},${c}`);

  for (const [dr, dc] of dirs) {
    const line: Cell[] = [{ row, col }];
    let r = row + dr,
      c = col + dc;
    while (get(r, c) === team) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
    r = row - dr;
    c = col - dc;
    while (get(r, c) === team) {
      line.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }
    if (line.length >= 5) return line;
  }
  return null;
}

export function isAdjacentToAnyStone(
  moves: Map<string, TeamMark>,
  row: number,
  col: number
): boolean {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      if (moves.has(`${row + dr},${col + dc}`)) return true;
    }
  }
  return false;
}

/** Simple, general scoring rule applied when a room's game ends. */
export const SCORE_RULES = {
  WIN: 25,
  DRAW: 10,
  LOSS: 5 // participation points
};
