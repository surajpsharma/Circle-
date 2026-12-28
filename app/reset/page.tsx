"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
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
    <>
      <h1>New password</h1>
      <form onSubmit={onSubmit}>
        <input name="password" type="password" placeholder="New password (8+ characters)" minLength={8} required />
        <button>Save password</button>
      </form>
      <p className="msg">{msg}</p>
    </>
  );
}
