"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

const TABS = [
  { href: "/feed", icon: "◎", label: "Orbit" },
  { href: "/reels", icon: "∞", label: "Loops" },
  { href: "/new", icon: "＋", label: "Share" },
  { href: "/chat", icon: "❝", label: "Talk" },
  { href: "/people", icon: "⚇", label: "People" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [userId, setUserId] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const inRoom = path.startsWith("/chat/");

  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await supabase().rpc("chat_summaries");
    setUnread((data ?? []).reduce((n: number, c: { unread: number }) => n + Number(c.unread), 0));
  }, []);

  // Wherever you are in the app, incoming messages are marked as delivered.
  useEffect(() => {
    if (!userId) return;
    const delivered = () => supabase().rpc("mark_delivered").then(() => refresh());
    delivered();
    const channel = supabase().channel(`inbox-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (e) => {
        if (e.new.sender_id !== userId) delivered();
      })
      .subscribe();
    return () => { supabase().removeChannel(channel); };
  }, [userId, refresh]);

  useEffect(() => { if (userId) refresh(); }, [path, userId, refresh]);

  return (
    <>
      {!inRoom && (
        <header>
          <Link href={userId ? "/feed" : "/"} className="logo">circle</Link>
          {userId ? <Link href="/profile" className="pill">My profile</Link> : <Link href="/login" className="pill">Log in</Link>}
        </header>
      )}
      <main>{children}</main>
      {userId && !inRoom && (
        <nav className="dock">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={path.startsWith(t.href) ? "active" : ""}>
              <b>{t.icon}</b>
              <span>{t.label}</span>
              {t.href === "/chat" && unread > 0 && <i className="badge">{unread > 99 ? "99+" : unread}</i>}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
