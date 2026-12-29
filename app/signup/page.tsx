"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
    if (error) setMsg(error.message.includes("Database error") ? "That username is taken. Try another." : error.message);
    else if (data.session) router.push("/profile");
    else setMsg("Check your email to confirm your account.");
  }

  return (
    <>
      <h1>Create account</h1>
      <form onSubmit={onSubmit}>
        <input name="username" placeholder="Username (a-z, 0-9, _)" pattern="[a-zA-Z0-9_]{3,20}" required />
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
        <p className="muted">Chats are not end-to-end encrypted. The admin can review content for safety. <Link href="/privacy">Privacy</Link></p>
        <button disabled={busy}>{busy ? "Please wait…" : "Sign up"}</button>
      </form>
      <p className="msg">{msg}</p>
      <p>Have an account? <Link href="/login">Log in</Link></p>
    </>
  );
}
