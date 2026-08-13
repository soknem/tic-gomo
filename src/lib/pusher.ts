import PusherServer from "pusher";
export { RoomEvents, roomChannel } from "./roomEvents";

// Server-side Pusher client used inside API routes to broadcast room events.
export const pusherServer = new PusherServer({
  appId: process.env.PUSHER_APP_ID || "",
  key: process.env.NEXT_PUBLIC_PUSHER_KEY || "",
  secret: process.env.PUSHER_SECRET || "",
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "ap1",
  useTLS: true
});
