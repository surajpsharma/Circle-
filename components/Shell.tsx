"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Avatar from "./Avatar";
import { supabase } from "@/lib/supabase";

const TABS = [
  { href: "/feed", icon: "◎", label: "Orbit" },
  { href: "/reels", icon: "∞", label: "Loops" },
  { href: "/new", icon: "＋", label: "Share" },
  { href: "/chat", icon: "❝", label: "Talk" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [userId, setUserId] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const inRoom = path.startsWith("/chat/");
  const immersive = path === "/reels";
  const [me, setMe] = useState<{ username: string; avatar_url: string | null } | null>(null);

  useEffect(() => {
    if (!userId) return setMe(null);
    supabase().from("profiles").select("username, avatar_url").eq("id", userId).single()
      .then(({ data }) => setMe(data));
  }, [userId, path]);

  const [status, setStatus] = useState<{ admin: boolean; blocked: boolean; reason: string | null } | null>(null);
  useEffect(() => {
    if (!userId) return setStatus(null);
    supabase().rpc("my_status").then(({ data }) => setStatus(data));
  }, [userId, path]);
  const shut = !!userId && !!status?.blocked && path !== "/support" && path !== "/privacy";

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
      {!inRoom && !immersive && !["/", "/login", "/signup", "/forgot", "/reset"].includes(path) && (
        <header>
          <Link href={userId ? "/feed" : "/"} className="logo">circle</Link>
          {userId ? (
            <div className="actions">
              {status?.admin && <Link href="/admin" className="pill">🛡</Link>}
              <Link href="/people" className="pill">⌕ Find</Link>
              <Link href="/activity" className="pill">✦ Pulse</Link>
            </div>
          ) : <Link href="/login" className="pill">Log in</Link>}
        </header>
      )}
      <main>
        {shut ? (
          <div className="hero card">
            <h1>Account blocked</h1>
            {status?.reason && <p>{status.reason}</p>}
            <p>If you think this is a mistake, write to Support.</p>
            <div className="actions">
              <Link href="/support" className="chip">Contact Support</Link>
              <button className="ghost" onClick={() => supabase().auth.signOut().then(() => location.assign("/login"))}>Log out</button>
            </div>
          </div>
        ) : children}
      </main>
      {userId && !inRoom && !status?.blocked && (
        <nav className="dock">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={path.startsWith(t.href) ? "active" : ""}>
              <b>{t.icon}</b>
              <span>{t.label}</span>
              {t.href === "/chat" && unread > 0 && <i className="badge">{unread > 99 ? "99+" : unread}</i>}
            </Link>
          ))}
          {me && (
            <Link href={`/u/${me.username}`} className={path === `/u/${me.username}` ? "active" : ""}>
              <Avatar name={me.username} url={me.avatar_url} size={28} />
              <span>You</span>
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
