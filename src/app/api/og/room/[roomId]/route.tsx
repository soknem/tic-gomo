import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// Dynamic OG image so shared room links show a real preview card instead of
// a bare URL — pulls room name + live score into a generated 1200x630 image.
export async function GET(req: Request, { params }: { params: { roomId: string } }) {
  const room = await prisma.room.findUnique({
    where: { id: params.roomId },
    include: { moves: true }
  });

  const name = room?.name || "Five in a Row";
  const moveCount = room?.moves.length || 0;

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          color: "#fbfbfa",
          fontFamily: "sans-serif"
        }}
      >
        <div style={{ fontSize: 28, color: "#f4d34a", marginBottom: 12 }}>Five in a Row — Team Battle</div>
        <div style={{ fontSize: 64, fontWeight: 800, display: "flex" }}>{name}</div>
        <div style={{ fontSize: 26, color: "#bbbbbb", marginTop: 20, display: "flex" }}>
          {moveCount > 0 ? `${moveCount} moves played — join the match` : "Come play a live match"}
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 40, fontSize: 40 }}>
          <div style={{ color: "#1a1a1a", background: "#fff", borderRadius: 12, padding: "10px 24px", display: "flex" }}>X</div>
          <div style={{ color: "#c73a2e", background: "#fff", borderRadius: "50%", padding: "8px 22px", display: "flex" }}>O</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
