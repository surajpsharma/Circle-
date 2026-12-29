"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell, { Field } from "@/components/AuthShell";
import { supabase } from "@/lib/supabase";

export default function Reset() {
  const router = useRouter();
  const [msg, setMsg] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    const { error } = await supabase().auth.updateUser({ password });
    if (error) setMsg("Open this page from the reset link in your email. " + error.message);
    else router.push("/feed");
  }

  return (
    <AuthShell title="New password" subtitle="Choose one you do not use elsewhere."
      footer={<Link href="/login">Back to log in</Link>}>
      <form onSubmit={onSubmit}>
        <Field label="New password" name="password" type="password" minLength={8} autoComplete="new-password" hint="At least 8 characters" required />
        <button className="big">Save password</button>
      </form>
      <p className="msg" role="alert">{msg}</p>
    </AuthShell>
  );
}
