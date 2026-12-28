"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace("/feed"); });
  }, [router]);

  return (
    <div className="hero card">
      <h1>Share with your Circles</h1>
      <p>Posts, loops and chat for the people you choose.</p>
      <div className="actions">
        <Link href="/signup" className="chip">Create account</Link>
        <Link href="/login" className="chip">Log in</Link>
      </div>
    </div>
  );
}
