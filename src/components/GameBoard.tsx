"use client";
import { useEffect, useRef } from "react";

export type Mark = "X" | "O";

interface Props {
  rows: number;
  cols: number;
  moves: Map<string, Mark>;
  winLine: { row: number; col: number }[] | null;
  disabled: boolean;
  onCellClick: (row: number, col: number) => void;
}

const CELL = 40;

function seededRand(r: number, c: number, salt: number) {
  const x = Math.sin(r * 928371 + c * 12931 + salt * 71.3) * 10000;
  return x - Math.floor(x);
}

export default function GameBoard({ rows, cols, moves, winLine, disabled, onCellClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = cols * CELL;
  const H = rows * CELL;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ left: (W - el.clientWidth) / 2, top: (H - el.clientHeight) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cx(c: number) { return c * CELL + CELL / 2; }
  function cy(r: number) { return r * CELL + CELL / 2; }

  function handleClick(e: React.MouseEvent) {
    if (disabled || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    onCellClick(Math.floor(y / CELL), Math.floor(x / CELL));
  }

  const winSet = new Set((winLine || []).map((p) => `${p.row},${p.col}`));

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-auto relative"
      style={{
        background: "#fbfbfa",
        backgroundImage:
          "linear-gradient(#bfe1f5 1px, transparent 1px), linear-gradient(90deg, #bfe1f5 1px, transparent 1px)",
        backgroundSize: `${CELL}px ${CELL}px`,
        backgroundAttachment: "local"
      }}
    >
      <svg ref={svgRef} width={W} height={H} viewBox={`0 0 ${W} ${H}`} onClick={handleClick} style={{ display: "block", cursor: disabled ? "default" : "crosshair" }}>
        {Array.from(moves.entries()).map(([key, mark]) => {
          const [r, c] = key.split(",").map(Number);
          const highlighted = winSet.has(key);
          if (mark === "X") {
            const jitter = (seededRand(r, c, 1) - 0.5) * 10;
            const size = CELL * 0.34;
            const cxp = cx(c), cyp = cy(r);
            const rot = (seededRand(r, c, 2) - 0.5) * 14;
            return (
              <g key={key} transform={`rotate(${rot} ${cxp} ${cyp})`}>
                <path d={`M ${cxp - size} ${cyp - size} Q ${cxp + jitter * 0.3} ${cyp} ${cxp + size} ${cyp + size}`} stroke={highlighted ? "#c73a2e" : "#1a1a1a"} strokeWidth={6.2} strokeLinecap="round" fill="none" />
                <path d={`M ${cxp + size} ${cyp - size} Q ${cxp - jitter * 0.3} ${cyp} ${cxp - size} ${cyp + size}`} stroke={highlighted ? "#c73a2e" : "#1a1a1a"} strokeWidth={6.2} strokeLinecap="round" fill="none" />
              </g>
            );
          }
          const cxp = cx(c), cyp = cy(r);
          const rot = (seededRand(r, c, 5) - 0.5) * 12;
          return (
            <ellipse key={key} cx={cxp} cy={cyp} rx={CELL * 0.32} ry={CELL * 0.32} transform={`rotate(${rot} ${cxp} ${cyp})`} stroke="#c73a2e" strokeWidth={highlighted ? 7 : 5.6} fill="none" />
          );
        })}
        {winLine && winLine.length >= 2 && (
          <line
            x1={cx(winLine[0].col)} y1={cy(winLine[0].row)}
            x2={cx(winLine[winLine.length - 1].col)} y2={cy(winLine[winLine.length - 1].row)}
            stroke="#c73a2e" strokeWidth={4} strokeLinecap="round" opacity={0.85}
          />
        )}
      </svg>
    </div>
  );
}
