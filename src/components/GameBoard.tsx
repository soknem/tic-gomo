"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.5;

function seededRand(r: number, c: number, salt: number) {
  const x = Math.sin(r * 928371 + c * 12931 + salt * 71.3) * 10000;
  return x - Math.floor(x);
}

function distance(a: PointerEvent, b: PointerEvent) {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

function midpoint(a: PointerEvent, b: PointerEvent) {
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2
  };
}

export default function GameBoard({
  rows,
  cols,
  moves,
  winLine,
  winnerTeam,
  disabled,
  onCellClick
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointersRef = useRef(new Map<number, PointerEvent>());
  const gestureRef = useRef<{
    mode: "tap" | "pan" | "pinch";
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startDistance: number;
    startZoom: number;
    focalX: number;
    focalY: number;
  }>({
    mode: "tap",
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startDistance: 0,
    startZoom: 1,
    focalX: 0,
    focalY: 0
  });

  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const [baseCell, setBaseCell] = useState(MIN_CELL);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Small boards fill the available width. Larger boards keep a comfortable
  // cell size and can be panned with one finger or the mouse.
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

  function clampZoom(value: number) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
  }

  const keepPointCentered = useCallback((nextZoom: number, clientX?: number, clientY?: number) => {
    const el = scrollRef.current;
    if (!el) return;

    const oldZoom = zoomRef.current;
    const rect = el.getBoundingClientRect();
    const localX = (clientX ?? rect.left + rect.width / 2) - rect.left;
    const localY = (clientY ?? rect.top + rect.height / 2) - rect.top;
    const boardX = (el.scrollLeft + localX) / oldZoom;
    const boardY = (el.scrollTop + localY) / oldZoom;

    zoomRef.current = nextZoom;
    setZoom(nextZoom);

    requestAnimationFrame(() => {
      const current = scrollRef.current;
      if (!current) return;
      current.scrollLeft = Math.max(0, boardX * nextZoom - localX);
      current.scrollTop = Math.max(0, boardY * nextZoom - localY);
    });
  }, []);

  function resetView() {
    zoomRef.current = 1;
    setZoom(1);
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollLeft = Math.max(0, (W - el.clientWidth) / 2);
      el.scrollTop = Math.max(0, (H - el.clientHeight) / 2);
    });
  }

  // Keep the board centered when its dimensions change, but do not fight a
  // user's current pan/zoom gesture.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const frame = requestAnimationFrame(() => {
      if (el.scrollWidth <= el.clientWidth) el.scrollLeft = 0;
      if (el.scrollHeight <= el.clientHeight) el.scrollTop = 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [scaledW, scaledH]);

  function cellFromClient(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const x = (clientX - rect.left) * (W / rect.width);
    const y = (clientY - rect.top) * (H / rect.height);
    const col = Math.floor(x / cell);
    const row = Math.floor(y / cell);

    if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
    return { row, col };
  }

  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const native = e.nativeEvent;
    pointersRef.current.set(e.pointerId, native);

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        mode: "tap",
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        startDistance: 0,
        startZoom: zoomRef.current,
        focalX: e.clientX,
        focalY: e.clientY
      };
    } else if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const mid = midpoint(a, b);
      gestureRef.current = {
        ...gestureRef.current,
        mode: "pinch",
        startDistance: distance(a, b),
        startZoom: zoomRef.current,
        focalX: mid.x,
        focalY: mid.y,
        lastX: mid.x,
        lastY: mid.y
      };
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  }

  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, e.nativeEvent);

    const gesture = gestureRef.current;
    const el = scrollRef.current;
    if (!el) return;

    if (pointersRef.current.size >= 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const currentDistance = distance(a, b);
      const mid = midpoint(a, b);

      if (gesture.startDistance > 0) {
        const nextZoom = clampZoom(
          gesture.startZoom * (currentDistance / gesture.startDistance)
        );
        const rect = el.getBoundingClientRect();
        const localX = mid.x - rect.left;
        const localY = mid.y - rect.top;

        const oldZoom = zoomRef.current;
        const boardX = (el.scrollLeft + localX) / oldZoom;
        const boardY = (el.scrollTop + localY) / oldZoom;

        zoomRef.current = nextZoom;
        setZoom(nextZoom);

        requestAnimationFrame(() => {
          const current = scrollRef.current;
          if (!current) return;
          current.scrollLeft = Math.max(0, boardX * nextZoom - localX);
          current.scrollTop = Math.max(0, boardY * nextZoom - localY);
        });
      }

      gestureRef.current.lastX = mid.x;
      gestureRef.current.lastY = mid.y;
      return;
    }

    if (gesture.mode === "tap" || gesture.mode === "pan") {
      const dx = e.clientX - gesture.lastX;
      const dy = e.clientY - gesture.lastY;
      const moved = Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY);

      if (moved > 8) gesture.mode = "pan";
      if (gesture.mode === "pan") {
        el.scrollLeft -= dx;
        el.scrollTop -= dy;
      }

      gesture.lastX = e.clientX;
      gesture.lastY = e.clientY;
    }
  }

  function onPointerUp(e: React.PointerEvent<SVGSVGElement>) {
    const gesture = gestureRef.current;
    const wasSinglePointer = pointersRef.current.size === 1;
    const moved = Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY);

    pointersRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    // A short one-finger touch is a move; dragging/pinching is navigation only.
    if (
      wasSinglePointer &&
      gesture.mode === "tap" &&
      moved <= 8 &&
      e.pointerType !== "mouse"
    ) {
      const target = cellFromClient(e.clientX, e.clientY);
      if (target) onCellClick(target.row, target.col);
    }

    // Mouse clicks are handled here too, so the board has one coordinate path.
    if (
      wasSinglePointer &&
      gesture.mode === "tap" &&
      moved <= 8 &&
      e.pointerType === "mouse"
    ) {
      const target = cellFromClient(e.clientX, e.clientY);
      if (target) onCellClick(target.row, target.col);
    }

    if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      gestureRef.current.mode = "pan";
      gestureRef.current.lastX = remaining.clientX;
      gestureRef.current.lastY = remaining.clientY;
    }
  }

  function onPointerCancel(e: React.PointerEvent<SVGSVGElement>) {
    pointersRef.current.delete(e.pointerId);
    gestureRef.current.mode = "pan";
  }

  function onWheel(e: React.WheelEvent<HTMLDivElement>) {
    // Trackpads and desktop Ctrl+wheel can zoom the board. Regular wheel still
    // scrolls the board normally.
    if (e.ctrlKey) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.01);
      keepPointCentered(
        clampZoom(zoomRef.current * factor),
        e.clientX,
        e.clientY
      );
    }
  }

  const winSet = new Set((winLine || []).map((p) => `${p.row},${p.col}`));
  const winColor = winnerTeam === "X" ? "#1a1a1a" : "#c73a2e";

  return (
    <div className="relative min-h-0 w-full min-w-0 flex-1 overflow-hidden bg-[#fbfbfa]">
      <div
        ref={scrollRef}
        className="h-full w-full min-w-0 overflow-auto overscroll-contain bg-[#fbfbfa]"
        onWheel={onWheel}
        style={{
          WebkitOverflowScrolling: "touch",
          touchAction: "none",
          overscrollBehavior: "contain"
        }}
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
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            style={{
              display: "block",
              maxWidth: "none",
              cursor: disabled ? "default" : "crosshair",
              touchAction: "none",
              userSelect: "none"
            }}
            aria-label="Game board. Tap a cell to place your mark. Drag to pan. Use two fingers to pinch zoom."
          >
            <rect x="0" y="0" width={W} height={H} fill="#fbfbfa" />

            {Array.from({ length: rows + 1 }, (_, r) => (
              <line
                key={`h-${r}`}
                x1="0"
                y1={r * cell}
                x2={W}
                y2={r * cell}
                stroke="#bfe1f5"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {Array.from({ length: cols + 1 }, (_, c) => (
              <line
                key={`v-${c}`}
                x1={c * cell}
                y1="0"
                x2={c * cell}
                y2={H}
                stroke="#bfe1f5"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {Array.from(moves.entries()).map(([key, mark]) => {
              const [r, c] = key.split(",").map(Number);
              const highlighted = winSet.has(key);
              const cxp = c * cell + cell / 2;
              const cyp = r * cell + cell / 2;

              if (mark === "X") {
                const jitter = (seededRand(r, c, 1) - 0.5) * cell * 0.25;
                const size = cell * 0.34;
                const rot = (seededRand(r, c, 2) - 0.5) * 14;
                const stroke = highlighted ? winColor : "#1a1a1a";

                return (
                  <g key={key} transform={`rotate(${rot} ${cxp} ${cyp})`}>
                    <path
                      d={`M ${cxp - size} ${cyp - size} Q ${cxp + jitter * 0.3} ${cyp} ${cxp + size} ${cyp + size}`}
                      stroke={stroke}
                      strokeWidth={Math.max(4, cell * 0.155)}
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d={`M ${cxp + size} ${cyp - size} Q ${cxp - jitter * 0.3} ${cyp} ${cxp - size} ${cyp + size}`}
                      stroke={stroke}
                      strokeWidth={Math.max(4, cell * 0.155)}
                      strokeLinecap="round"
                      fill="none"
                    />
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
                  strokeWidth={
                    highlighted
                      ? Math.max(5, cell * 0.175)
                      : Math.max(4, cell * 0.14)
                  }
                  fill="none"
                />
              );
            })}

            {winLine && winLine.length >= 2 && (
              <line
                x1={winLine[0].col * cell + cell / 2}
                y1={winLine[0].row * cell + cell / 2}
                x2={winLine[winLine.length - 1].col * cell + cell / 2}
                y2={winLine[winLine.length - 1].row * cell + cell / 2}
                stroke={winColor}
                strokeWidth={Math.max(3, cell * 0.1)}
                strokeLinecap="round"
                opacity={0.85}
              />
            )}
          </svg>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 z-10 flex overflow-hidden rounded-full border border-neutral-300/80 bg-white/90 shadow-lg backdrop-blur">
        <button
          onClick={() => keepPointCentered(Math.max(MIN_ZOOM, +(zoomRef.current - 0.15).toFixed(2)))}
          className="grid h-9 w-9 place-items-center text-lg text-neutral-800"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          onClick={resetView}
          className="grid h-9 min-w-12 place-items-center border-x border-neutral-200 px-2 text-[11px] font-bold text-neutral-600"
          aria-label="Reset board zoom"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => keepPointCentered(Math.min(MAX_ZOOM, +(zoomRef.current + 0.15).toFixed(2)))}
          className="grid h-9 w-9 place-items-center text-lg text-neutral-800"
          aria-label="Zoom in"
        >
          +
        </button>
      </div>

      <div className="pointer-events-none absolute left-3 bottom-3 z-10 hidden rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white/80 sm:block">
        Drag to pan · pinch to zoom
      </div>
    </div>
  );
}
