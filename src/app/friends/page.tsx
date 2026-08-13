import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import FriendsClient from "@/components/FriendsClient";

export const metadata = { title: "Friends" };

export default async function FriendsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  return <FriendsClient user={session.user as any} />;
}
