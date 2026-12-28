"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Forgot() {
  const [msg, setMsg] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
    setMsg(error ? error.message : "If that account exists, a reset link is on its way.");
  }

  return (
    <>
      <h1>Forgot password</h1>
      <form onSubmit={onSubmit}>
        <input name="email" type="email" placeholder="Email" required />
        <button>Send reset link</button>
      </form>
      <p className="msg">{msg}</p>
      <p><Link href="/login">Back to log in</Link></p>
    </>
  );
}
