"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { Field } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";

export default function Signup() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    const { data, error } = await supabase().auth.signUp({
      email: String(f.get("email")),
      password: String(f.get("password")),
      options: {
        data: { username: String(f.get("username")).toLowerCase() },
        emailRedirectTo: `${location.origin}/profile`,
      },
    });
    setBusy(false);
    if (error) setMsg(
      error.message.includes("Database error") ? "That username is taken. Try another."
        : error.message.includes("rate limit") ? "Too many sign-ups right now. Please try again in an hour."
        : error.message);
    else if (data.session) router.push("/profile");
    else setMsg("Check your email to confirm your account.");
  }

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute."
      footer={<>Already have an account? <Link href="/login">Log in</Link></>}>
      <form onSubmit={onSubmit}>
        <Field label="Username" name="username" placeholder="yourname" pattern="[a-zA-Z0-9_]{3,20}" autoComplete="username" autoCapitalize="none" spellCheck={false} hint="3 to 20 letters, numbers or _" required />
        <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Field label="Password" name="password" type="password" placeholder="Create a password" minLength={8} autoComplete="new-password" hint="At least 8 characters" required />
        <button className="big" disabled={busy}>{busy ? "Creating account…" : "Sign up"}</button>
      </form>
      <p className="msg" role="alert">{msg}</p>
      <p className="terms">By signing up you agree to our <Link href="/privacy">Privacy Policy</Link>.</p>
    </AuthShell>
  );
}
