import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  userScalable: true
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Five in a Row — Team Battle",
    template: "%s · Five in a Row"
  },
  description:
    "Play team-based Five in a Row (Gomoku) live with friends — form X or O teams, invite by link or QR code, and battle it out in real time.",
  openGraph: {
    title: "Five in a Row — Team Battle",
    description: "Play team-based Five in a Row live with friends. Create a room, invite your squad, and battle for the board.",
    images: ["/og-default.png"],
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "Five in a Row — Team Battle",
    description: "Play team-based Five in a Row live with friends."
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-body">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
