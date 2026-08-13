"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function EmailAuthForms() {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) { setError("Wrong email or password"); return; }
    router.push("/home");
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) { setError("Passwords don't match"); return; }
    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, confirmPassword })
    });
    const data = await res.json();
    if (!res.ok) { setLoading(false); setError(data.error || "Something went wrong"); return; }

    const signinRes = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (signinRes?.error) { setError("Account created — please sign in"); setMode("signin"); return; }
    router.push("/home");
  }

  return (
    <div className="w-full">
      <div className="flex mb-4 rounded-lg overflow-hidden border border-neutral-700 text-sm">
        <button
          onClick={() => { setMode("signin"); setError(""); }}
          className={`flex-1 py-2 ${mode === "signin" ? "bg-tagyellow text-black font-semibold" : "bg-neutral-900 text-neutral-400"}`}
        >
          Sign in
        </button>
        <button
          onClick={() => { setMode("register"); setError(""); }}
          className={`flex-1 py-2 ${mode === "register" ? "bg-tagyellow text-black font-semibold" : "bg-neutral-900 text-neutral-400"}`}
        >
          Create account
        </button>
      </div>

      <form onSubmit={mode === "signin" ? handleSignIn : handleRegister} className="flex flex-col gap-3">
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-tagyellow"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Password (min 8 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-tagyellow"
        />
        {mode === "register" && (
          <input
            type="password"
            required
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-tagyellow"
          />
        )}
        {error && <p className="text-red-400 text-xs">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="mt-1 bg-tagyellow text-black font-bold rounded-lg py-2.5 text-sm disabled:opacity-50"
        >
          {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
      <p className="text-[11px] text-neutral-500 mt-2">
        Email verification (OTP) is coming soon — accounts are usable right away for now.
      </p>
    </div>
  );
}
