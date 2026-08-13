"use client";
import { useEffect, useRef, useState } from "react";

export type Mark = "X" | "O";

interface Props {
  rows: number;
  cols: number;
  moves: Map<string, Mark>;
  winLine: { row: number; col: number }[] | null;
  winnerTeam: Mark | null;
  disabled: boolean;
  onCellClick: (row: number, col: number) => void;
}

const CELL = 40;

function seededRand(r: number, c: number, salt: number) {
  const x = Math.sin(r * 928371 + c * 12931 + salt * 71.3) * 10000;
  return x - Math.floor(x);
}

export default function GameBoard({ rows, cols, moves, winLine, winnerTeam, disabled, onCellClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const W = cols * CELL;
  const H = rows * CELL;
  const scaledW = W * zoom;
  const scaledH = H * zoom;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, (scaledW - el.clientWidth) / 2);
    el.scrollTop = Math.max(0, (scaledH - el.clientHeight) / 2);
  }, [scaledW, scaledH]);

  function cx(c: number) { return c * CELL + CELL / 2; }
  function cy(r: number) { return r * CELL + CELL / 2; }

  function handleClick(e: React.MouseEvent) {
    if (disabled || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);
    if (row >= 0 && row < rows && col >= 0 && col < cols) onCellClick(row, col);
  }

  const winSet = new Set((winLine || []).map((p) => `${p.row},${p.col}`));
  const winColor = winnerTeam === "X" ? "#1a1a1a" : "#c73a2e";

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#fbfbfa]">
      <div
        ref={scrollRef}
        className="h-full w-full overflow-auto overscroll-contain bg-[#fbfbfa]"
      >
        <div style={{ width: scaledW, height: scaledH, minWidth: "100%", minHeight: "100%" }}>
          <svg
            ref={svgRef}
            width={scaledW}
            height={scaledH}
            viewBox={`0 0 ${W} ${H}`}
            onClick={handleClick}
            style={{ display: "block", cursor: disabled ? "default" : "crosshair", touchAction: "none" }}
          >
            <rect x="0" y="0" width={W} height={H} fill="#fbfbfa" />
            {Array.from({ length: rows + 1 }, (_, r) => (
              <line key={`h-${r}`} x1="0" y1={r * CELL} x2={W} y2={r * CELL} stroke="#bfe1f5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {Array.from({ length: cols + 1 }, (_, c) => (
              <line key={`v-${c}`} x1={c * CELL} y1="0" x2={c * CELL} y2={H} stroke="#bfe1f5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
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
                    <path d={`M ${cxp - size} ${cyp - size} Q ${cxp + jitter * 0.3} ${cyp} ${cxp + size} ${cyp + size}`} stroke={highlighted ? winColor : "#1a1a1a"} strokeWidth={6.2} strokeLinecap="round" fill="none" />
                    <path d={`M ${cxp + size} ${cyp - size} Q ${cxp - jitter * 0.3} ${cyp} ${cxp - size} ${cyp + size}`} stroke={highlighted ? winColor : "#1a1a1a"} strokeWidth={6.2} strokeLinecap="round" fill="none" />
                  </g>
                );
              }
              const cxp = cx(c), cyp = cy(r);
              const rot = (seededRand(r, c, 5) - 0.5) * 12;
              return (
                <ellipse key={key} cx={cxp} cy={cyp} rx={CELL * 0.32} ry={CELL * 0.32}
                  transform={`rotate(${rot} ${cxp} ${cyp})`} stroke={highlighted ? winColor : "#c73a2e"}
                  strokeWidth={highlighted ? 7 : 5.6} fill="none" />
              );
            })}
            {winLine && winLine.length >= 2 && (
              <line
                x1={cx(winLine[0].col)} y1={cy(winLine[0].row)}
                x2={cx(winLine[winLine.length - 1].col)} y2={cy(winLine[winLine.length - 1].row)}
                stroke={winColor} strokeWidth={4} strokeLinecap="round" opacity={0.85}
              />
            )}
          </svg>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 flex overflow-hidden rounded-full border border-neutral-300/80 bg-white/90 shadow-lg backdrop-blur">
        <button onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))} className="grid h-9 w-9 place-items-center text-lg text-neutral-800" aria-label="Zoom out">−</button>
        <span className="grid h-9 min-w-12 place-items-center border-x border-neutral-200 px-2 text-[11px] font-bold text-neutral-600">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))} className="grid h-9 w-9 place-items-center text-lg text-neutral-800" aria-label="Zoom in">+</button>
      </div>
    </div>
  );
}
