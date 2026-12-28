"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
    if (error) setMsg(error.message);
    else router.push("/feed");
  }

  return (
    <>
      <h1>Log in</h1>
      <form onSubmit={onSubmit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button disabled={busy}>{busy ? "Please wait…" : "Log in"}</button>
      </form>
      <p className="msg">{msg}</p>
      <p><Link href="/forgot">Forgot password?</Link></p>
      <p>New here? <Link href="/signup">Create account</Link></p>
    </>
  );
}
