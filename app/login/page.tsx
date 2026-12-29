"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { Field } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    const { error } = await supabase().auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) setMsg(
      error.message === "Invalid login credentials" ? "Wrong email or password."
        : error.message === "Email not confirmed" ? "Please open the link we emailed you first."
        : error.message);
    else router.push("/feed");
  }

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see what your circles shared."
      footer={<>New to Circle? <Link href="/signup">Create account</Link></>}>
      <form onSubmit={onSubmit}>
        <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <Field label="Password" name="password" type="password" placeholder="Your password" autoComplete="current-password" required />
        <Link href="/forgot" className="forgot">Forgot password?</Link>
        <button className="big" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="msg" role="alert">{msg}</p>
    </AuthShell>
  );
}
