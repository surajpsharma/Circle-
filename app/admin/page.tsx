"use client";
import { useCallback, useEffect, useState } from "react";
import ChatMedia from "@/components/ChatMedia";
import type { MediaType } from "@/lib/chatMedia";
import SupportThread from "@/components/SupportThread";
import { photo, posterOf } from "@/lib/media";
import { ago } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type User = { id: string; username: string; full_name: string; email: string; created_at: string; last_sign_in_at: string | null; blocked: boolean; reason: string | null; admin: boolean; posts: number };
type AdminPost = { id: string; image_url: string; media_type: string; caption: string; audience: string; opens_at: string | null; created_at: string; username: string; comments: { id: string; body: string; username: string }[] };
type Chat = { id: string; is_group: boolean; name: string | null; last_message_at: string; members: string; messages: number };
type Message = { id: string; body: string; media_url: string | null; media_type: MediaType | null; created_at: string; username: string };
type Thread = { user_id: string; username: string; body: string; from_admin: boolean; created_at: string };
type Report = { id: string; reason: string; status: string; created_at: string; post_id: string | null; target_user: string; reporter: string; target: string };
type Log = { id: number; action: string; target: string; created_at: string };

const TABS = ["Overview", "Users", "Reports", "Posts", "Chats", "Support", "Log"] as const;
type Tab = (typeof TABS)[number];

/** Loads one admin list and offers a way to load it again. */
function useRpc<T>(name: string, args?: Record<string, string>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const key = JSON.stringify(args ?? {});
  const load = useCallback(async () => {
    const res = await supabase().rpc(name, JSON.parse(key));
    if (res.error) setError(res.error.message);
    else { setError(""); setData(res.data as T); }
  }, [name, key]);
  useEffect(() => { load(); }, [load]);
  return { data, error, load };
}

/** Runs an admin action and reports any failure. */
async function run(name: string, args: Record<string, unknown>) {
  const { error } = await supabase().rpc(name, args);
  if (error) alert(error.message);
  return !error;
}

/** Deletions that also remove files go through our server. */
async function erase(action: "delete_user" | "delete_post", id: string) {
  const { data } = await supabase().auth.getSession();
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: { authorization: `Bearer ${data.session?.access_token}`, "content-type": "application/json" },
    body: JSON.stringify({ action, id }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) alert(body.error ?? "Could not delete.");
  else if (body.warning) alert(body.warning);
}

async function block(id: string, username: string, on: boolean) {
  const why = on ? prompt(`Block @${username}? Write the reason (they will see it).`) : "";
  if (why === null) return false;
  return run("admin_set_block", { target: id, block: on, why });
}

function State({ data, error }: { data: unknown; error: string }) {
  if (error) return <p className="msg">{error}</p>;
  if (!data) return <div className="skeleton small" />;
  if (Array.isArray(data) && !data.length) return <p className="end">Nothing here.</p>;
  return null;
}

function Overview({ open }: { open: (t: Tab) => void }) {
  const { data, error } = useRpc<Record<string, number>>("admin_stats");
  const cards: [string, string, Tab][] = [
    ["users", "Users", "Users"], ["new_week", "New this week", "Users"], ["blocked", "Blocked", "Users"], ["posts", "Posts", "Posts"],
    ["messages", "Messages", "Chats"], ["reports", "Open reports", "Reports"], ["support", "Waiting for reply", "Support"],
  ];
  return (
    <>
      <State data={data} error={error} />
      {data && <div className="stat-grid">
        {cards.map(([key, label, tab]) => <button key={key} className="stat" onClick={() => open(tab)}><b>{data[key]}</b>{label}</button>)}
      </div>}
    </>
  );
}

function Users() {
  const [search, setSearch] = useState("");
  const { data, error, load } = useRpc<User[]>("admin_users", { search });

  async function remove(u: User) {
    if (prompt(`This deletes @${u.username}, their posts and messages for ever.\nType the username to confirm.`) !== u.username) return;
    await erase("delete_user", u.id);
    await load();
  }

  return (
    <>
      <input className="search" placeholder="Search name, username or email" value={search} onChange={(e) => setSearch(e.target.value)} />
      <State data={data} error={error} />
      {data?.map((u) => (
        <div key={u.id} className="card">
          <strong>@{u.username}</strong> {u.admin && <span className="tag">Admin</span>} {u.blocked && <span className="tag bad">Blocked</span>}
          <div className="muted">{u.email}</div>
          <div className="muted">{u.posts} posts · joined {ago(u.created_at)} · last login {u.last_sign_in_at ? ago(u.last_sign_in_at) : "never"}</div>
          {u.reason && <div className="muted">Reason: {u.reason}</div>}
          {!u.admin && (
            <div className="actions">
              <button className="ghost" onClick={async () => { if (await block(u.id, u.username, !u.blocked)) await load(); }}>{u.blocked ? "Unblock" : "Block"}</button>
              <button className="danger" onClick={() => remove(u)}>Delete account</button>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function Reports() {
  const { data, error, load } = useRpc<Report[]>("admin_reports");
  return (
    <>
      <State data={data} error={error} />
      {data?.map((r) => (
        <div key={r.id} className="card">
          <strong>@{r.target}</strong> <span className={r.status === "open" ? "tag bad" : "tag"}>{r.status}</span>
          <p>{r.reason}</p>
          <div className="muted">by @{r.reporter} · {ago(r.created_at)}</div>
          <div className="actions">
            {r.post_id && <button className="danger" onClick={async () => { if (confirm("Delete the reported post?")) { await erase("delete_post", r.post_id!); await load(); } }}>Delete post</button>}
            <button className="ghost" onClick={async () => { await block(r.target_user, r.target, true); }}>Block user</button>
            {r.status === "open" && <button onClick={async () => { if (await run("admin_close_report", { target: r.id })) await load(); }}>Mark done</button>}
          </div>
        </div>
      ))}
    </>
  );
}

function Posts() {
  const { data, error, load } = useRpc<AdminPost[]>("admin_posts");
  return (
    <>
      <State data={data} error={error} />
      {data?.map((p) => (
        <div key={p.id} className="card">
          <strong>@{p.username}</strong>
          <div className="muted">{ago(p.created_at)} · {p.audience === "all" ? "Everyone" : p.audience}{p.opens_at && " · capsule"}</div>
          <a href={p.image_url} target="_blank" rel="noopener noreferrer">
            <img className="thumb" src={p.media_type === "video" ? posterOf(p.image_url, 300) : photo(p.image_url, 300)} alt="Open file" loading="lazy" />
          </a>
          {p.caption && <p>{p.caption}</p>}
          {p.comments.map((c) => (
            <p key={c.id} className="comment">
              <strong>@{c.username}</strong> {c.body}
              <button className="link" onClick={async () => { if (confirm("Delete this reply?") && await run("admin_delete_comment", { target: c.id })) await load(); }}>✕</button>
            </p>
          ))}
          <button className="danger" onClick={async () => { if (confirm("Delete this post for ever?")) { await erase("delete_post", p.id); await load(); } }}>Delete post</button>
        </div>
      ))}
    </>
  );
}

function Messages({ chat, back }: { chat: Chat; back: () => void }) {
  const { data, error, load } = useRpc<Message[]>("admin_messages", { conv: chat.id });
  return (
    <>
      <button className="ghost" onClick={back}>← All chats</button>
      <h2>{chat.name ?? chat.members}</h2>
      <p className="muted">Opening this chat was recorded in the log.</p>
      <State data={data} error={error} />
      {data?.map((m) => (
        <div key={m.id} className="comment">
          <strong>@{m.username}</strong> {m.body} <span className="muted">{ago(m.created_at)}</span>
          <button className="link" onClick={async () => { if (confirm("Delete this message for everyone?") && await run("admin_delete_message", { target: m.id })) await load(); }}>✕</button>
          {m.media_url && m.media_type && <div><ChatMedia url={m.media_url} type={m.media_type} /></div>}
        </div>
      ))}
    </>
  );
}

function Chats() {
  const { data, error } = useRpc<Chat[]>("admin_chats");
  const [open, setOpen] = useState<Chat | null>(null);
  if (open) return <Messages key={open.id} chat={open} back={() => setOpen(null)} />;
  return (
    <>
      <State data={data} error={error} />
      {data?.map((c) => (
        <button key={c.id} className="row-item" onClick={() => setOpen(c)}>
          <strong>{c.is_group ? `👥 ${c.name}` : c.members}</strong>
          <span className="muted">{c.is_group ? `${c.members} · ` : ""}{c.messages} messages · {ago(c.last_message_at)}</span>
        </button>
      ))}
    </>
  );
}

function Support() {
  const { data, error, load } = useRpc<Thread[]>("admin_support");
  const [open, setOpen] = useState<Thread | null>(null);
  if (open) {
    return (
      <>
        <button className="ghost" onClick={() => { setOpen(null); load(); }}>← Inbox</button>
        <h2>@{open.username}</h2>
        <SupportThread key={open.user_id} userId={open.user_id} asAdmin />
      </>
    );
  }
  return (
    <>
      <State data={data} error={error} />
      {data?.map((t) => (
        <button key={t.user_id} className="row-item" onClick={() => setOpen(t)}>
          <strong>@{t.username} {!t.from_admin && <span className="tag bad">Reply</span>}</strong>
          <span className="muted clip">{t.from_admin ? "You: " : ""}{t.body} · {ago(t.created_at)}</span>
        </button>
      ))}
    </>
  );
}

function History() {
  const { data, error } = useRpc<Log[]>("admin_history");
  return (
    <>
      <State data={data} error={error} />
      {data?.map((l) => (
        <p key={l.id} className="comment"><strong>{l.action}</strong> {l.target} <span className="muted">{ago(l.created_at)}</span></p>
      ))}
    </>
  );
}

export default function Admin() {
  const userId = useUserId();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");

  useEffect(() => {
    if (userId) supabase().rpc("my_status").then(({ data }) => setAdmin(!!data?.admin));
  }, [userId]);

  if (admin === null) return <div className="skeleton" />;
  if (!admin) return <p>Page not found.</p>;

  return (
    <div className="admin">
      <h1>Admin</h1>
      <div className="admin-tabs">
        {TABS.map((t) => <button key={t} className={tab === t ? "" : "ghost"} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "Overview" && <Overview open={setTab} />}
      {tab === "Users" && <Users />}
      {tab === "Reports" && <Reports />}
      {tab === "Posts" && <Posts />}
      {tab === "Chats" && <Chats />}
      {tab === "Support" && <Support />}
      {tab === "Log" && <History />}
    </div>
  );
}
