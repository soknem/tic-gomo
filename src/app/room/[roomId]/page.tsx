import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import RoomClient from "@/components/RoomClient";

export async function generateMetadata({ params }: { params: { roomId: string } }): Promise<Metadata> {
  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  const title = room ? room.name : "Room";
  const description = room
    ? `Join a live Five in a Row match — ${room.rows}×${room.cols} board. Team X vs Team O.`
    : "Join a live Five in a Row match.";
  const ogImage = `/api/og/room/${params.roomId}`;

  return {
    title,
    description,
    openGraph: { title, description, images: [ogImage] },
    twitter: { card: "summary_large_image", title, description, images: [ogImage] }
  };
}

export default async function RoomPage({
  params,
  searchParams
}: {
  params: { roomId: string };
  searchParams: { invite?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const room = await prisma.room.findUnique({ where: { id: params.roomId } });
  if (!room) notFound();

  return <RoomClient roomId={params.roomId} inviteToken={searchParams.invite} user={session.user as any} />;
}
