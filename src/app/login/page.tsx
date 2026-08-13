import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import LoginButtons from "@/components/LoginButtons";
import EmailAuthForms from "@/components/EmailAuthForms";

export const metadata = { title: "Login" };

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session?.user) redirect("/home");

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="flex items-center justify-center gap-3 mb-2">
          <span className="text-4xl font-hand text-tagyellow">X</span>
          <span className="text-4xl font-hand text-marko">O</span>
        </div>
        <h1 className="text-2xl font-extrabold mb-1">Five in a Row</h1>
        <p className="text-sm text-neutral-400 mb-8">Team battle Gomoku, live with friends.</p>
        <LoginButtons />

        <div className="flex items-center gap-3 my-6">
          <div className="flex-1 h-px bg-neutral-800" />
          <span className="text-xs text-neutral-500">or use email</span>
          <div className="flex-1 h-px bg-neutral-800" />
        </div>

        <EmailAuthForms />

        <p className="text-xs text-neutral-500 mt-8">
          By continuing you agree this is a for-fun project between friends. No spam, promise.
        </p>
      </div>
    </main>
  );
}
