import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import HomeClient from "@/components/HomeClient";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  return <HomeClient user={session.user as any} />;
}
