"use client";
import { useEffect, useState } from "react";

export default function TurnTimer({
  turnStartedAt,
  limitSeconds,
  onExpire
}: {
  turnStartedAt: string | null;
  limitSeconds: number | null;
  onExpire: () => void;
}) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!limitSeconds || !turnStartedAt) { setRemaining(null); return; }
    const start = new Date(turnStartedAt).getTime();
    let firedExpire = false;

    const tick = () => {
      const elapsed = (Date.now() - start) / 1000;
      const left = Math.max(0, Math.ceil(limitSeconds - elapsed));
      setRemaining(left);
      if (left <= 0 && !firedExpire) {
        firedExpire = true;
        onExpire();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnStartedAt, limitSeconds]);

  if (!limitSeconds || remaining === null) return null;

  const urgent = remaining <= 5;
  return (
    <div className={`font-hand text-2xl tabular-nums ${urgent ? "text-marko animate-pulse" : "text-tagyellow"}`}>
      {remaining}s
    </div>
  );
}
