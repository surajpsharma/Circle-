"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import AuthShell, { Field } from "@/components/AuthShell";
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
    <AuthShell title="Forgot password?" subtitle="We will email you a link to set a new one."
      footer={<Link href="/login">Back to log in</Link>}>
      <form onSubmit={onSubmit}>
        <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
        <button className="big">Send reset link</button>
      </form>
      <p className="msg" role="alert">{msg}</p>
    </AuthShell>
  );
}
