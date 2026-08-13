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

const MIN_CELL = 40;

function seededRand(r: number, c: number, salt: number) {
  const x = Math.sin(r * 928371 + c * 12931 + salt * 71.3) * 10000;
  return x - Math.floor(x);
}

export default function GameBoard({ rows, cols, moves, winLine, winnerTeam, disabled, onCellClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [baseCell, setBaseCell] = useState(MIN_CELL);

  // Keep small boards filling the available width, while large boards keep a
  // comfortable 40px cell size and remain scrollable. This removes the large
  // unused strip on the right for boards such as 10x10.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateCellSize = () => {
      const width = el.clientWidth;
      if (!width || !cols) return;
      setBaseCell(Math.max(MIN_CELL, width / cols));
    };

    updateCellSize();
    const observer = new ResizeObserver(updateCellSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [cols]);

  const cell = baseCell;
  const W = cols * cell;
  const H = rows * cell;
  const scaledW = W * zoom;
  const scaledH = H * zoom;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, (scaledW - el.clientWidth) / 2);
    el.scrollTop = Math.max(0, (scaledH - el.clientHeight) / 2);
  }, [scaledW, scaledH]);

  function cx(c: number) { return c * cell + cell / 2; }
  function cy(r: number) { return r * cell + cell / 2; }

  function handleClick(e: React.MouseEvent) {
    if (disabled || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    const col = Math.floor(x / cell);
    const row = Math.floor(y / cell);
    if (row >= 0 && row < rows && col >= 0 && col < cols) onCellClick(row, col);
  }

  const winSet = new Set((winLine || []).map((p) => `${p.row},${p.col}`));
  const winColor = winnerTeam === "X" ? "#1a1a1a" : "#c73a2e";

  return (
    <div className="relative min-h-0 w-full min-w-0 flex-1 overflow-hidden bg-[#fbfbfa]">
      <div
        ref={scrollRef}
        className="h-full w-full min-w-0 overflow-auto overscroll-contain bg-[#fbfbfa]"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div
          className="relative"
          style={{
            width: Math.max(scaledW, scrollRef.current?.clientWidth || 0),
            height: Math.max(scaledH, scrollRef.current?.clientHeight || 0),
          }}
        >
          <svg
            ref={svgRef}
            width={scaledW}
            height={scaledH}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            onClick={handleClick}
            style={{
              display: "block",
              maxWidth: "none",
              cursor: disabled ? "default" : "crosshair",
              touchAction: "none",
            }}
          >
            {/* Grid, pieces, and winning line all live in the same SVG coordinate
                system so X/O can never visually drift away from their cells. */}
            <rect x="0" y="0" width={W} height={H} fill="#fbfbfa" />
            {Array.from({ length: rows + 1 }, (_, r) => (
              <line key={`h-${r}`} x1="0" y1={r * cell} x2={W} y2={r * cell} stroke="#bfe1f5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {Array.from({ length: cols + 1 }, (_, c) => (
              <line key={`v-${c}`} x1={c * cell} y1="0" x2={c * cell} y2={H} stroke="#bfe1f5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}

            {Array.from(moves.entries()).map(([key, mark]) => {
              const [r, c] = key.split(",").map(Number);
              const highlighted = winSet.has(key);
              const cxp = cx(c);
              const cyp = cy(r);

              if (mark === "X") {
                const jitter = (seededRand(r, c, 1) - 0.5) * cell * 0.25;
                const size = cell * 0.34;
                const rot = (seededRand(r, c, 2) - 0.5) * 14;
                const stroke = highlighted ? winColor : "#1a1a1a";
                return (
                  <g key={key} transform={`rotate(${rot} ${cxp} ${cyp})`}>
                    <path d={`M ${cxp - size} ${cyp - size} Q ${cxp + jitter * 0.3} ${cyp} ${cxp + size} ${cyp + size}`} stroke={stroke} strokeWidth={Math.max(4, cell * 0.155)} strokeLinecap="round" fill="none" />
                    <path d={`M ${cxp + size} ${cyp - size} Q ${cxp - jitter * 0.3} ${cyp} ${cxp - size} ${cyp + size}`} stroke={stroke} strokeWidth={Math.max(4, cell * 0.155)} strokeLinecap="round" fill="none" />
                  </g>
                );
              }

              const rot = (seededRand(r, c, 5) - 0.5) * 12;
              return (
                <ellipse
                  key={key}
                  cx={cxp}
                  cy={cyp}
                  rx={cell * 0.32}
                  ry={cell * 0.32}
                  transform={`rotate(${rot} ${cxp} ${cyp})`}
                  stroke={highlighted ? winColor : "#c73a2e"}
                  strokeWidth={highlighted ? Math.max(5, cell * 0.175) : Math.max(4, cell * 0.14)}
                  fill="none"
                />
              );
            })}

            {winLine && winLine.length >= 2 && (
              <line
                x1={cx(winLine[0].col)} y1={cy(winLine[0].row)}
                x2={cx(winLine[winLine.length - 1].col)} y2={cy(winLine[winLine.length - 1].row)}
                stroke={winColor} strokeWidth={Math.max(3, cell * 0.1)} strokeLinecap="round" opacity={0.85}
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
