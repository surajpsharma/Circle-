"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const FEATURES = [
  { icon: "👥", title: "Circles", text: "Choose who sees each post: Friends, Family or College." },
  { icon: "⏳", title: "Time Capsule", text: "Seal a memory today. It opens on the date you pick." },
  { icon: "∞", title: "Loops", text: "Full-screen short videos." },
  { icon: "❝", title: "Talk", text: "One-to-one and group chats with read receipts." },
];

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => { if (data.session) router.replace("/feed"); });
  }, [router]);

  return (
    <div className="landing">
      <div className="orbit" aria-hidden>
        <span className="core">circle</span>
        <i className="ring one"><b>📸</b></i>
        <i className="ring two"><b>⏳</b><b>💬</b></i>
      </div>
      <h1>Share with <em>your Circles</em></h1>
      <p className="lead">Posts, loops and chat for the people you choose.</p>
      <div className="cta">
        <Link href="/signup" className="primary">Create account</Link>
        <Link href="/login" className="secondary">Log in</Link>
      </div>
      <div className="features">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <span>{f.icon}</span>
            <strong>{f.title}</strong>
            <p>{f.text}</p>
          </div>
        ))}
      </div>
      <p className="legal"><Link href="/privacy">Privacy Policy</Link></p>
    </div>
  );
}
