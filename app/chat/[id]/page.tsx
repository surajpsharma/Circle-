"use client";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Conversation, CONVERSATION_SELECT, titleOf } from "@/lib/chat";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Message = { id: string; sender_id: string; body: string; created_at: string };

export default function ChatRoom() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const userId = useUserId();
  const [chat, setChat] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const [c, m] = await Promise.all([
      supabase().from("conversations").select(CONVERSATION_SELECT).eq("id", id).single(),
      supabase().from("messages").select("id, sender_id, body, created_at")
        .eq("conversation_id", id).order("created_at", { ascending: false }).limit(100),
    ]);
    if (c.error) return setMsg("This chat is not available.");
    setChat(c.data as unknown as Conversation);
    setMessages((m.data ?? []).reverse());
    setMsg(m.error?.message ?? "");
  }, [userId, id]);

  useEffect(() => {
    if (!userId) return;
    // Reload once subscribed (also after a reconnect) so no message is missed.
    const channel = supabase().channel(`chat-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        ({ new: row }) => setMessages((list) => list.some((x) => x.id === row.id) ? list : [...list, row as Message]))
      .subscribe((status) => { if (status === "SUBSCRIBED") load(); });
    load();
    return () => { supabase().removeChannel(channel); };
  }, [userId, id, load]);

  useEffect(() => { bottom.current?.scrollIntoView(); }, [messages.length]);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body || sending) return;
    setSending(true);
    const { data, error } = await supabase().from("messages")
      .insert({ conversation_id: id, body }).select("id, sender_id, body, created_at").single();
    setSending(false);
    if (error) return setMsg(error.message);
    setMsg("");
    form.reset();
    setMessages((list) => list.some((x) => x.id === data.id) ? list : [...list, data]);
  }

  async function leave() {
    if (!confirm("Leave this group?")) return;
    const { error } = await supabase().from("conversation_members").delete().eq("conversation_id", id).eq("user_id", userId!);
    if (error) setMsg(error.message);
    else router.push("/chat");
  }

  if (!chat || !userId) return <p>{msg || "Loading…"}</p>;
  const nameOf = (uid: string) => chat.conversation_members.find((m) => m.user_id === uid)?.profile.username ?? "former member";

  return (
    <div className="room">
      <div className="room-head">
        <Link href="/chat">←</Link>
        <strong>{titleOf(chat, userId)}</strong>
        {chat.is_group && <button className="ghost" onClick={leave}>Leave</button>}
      </div>
      {chat.is_group && <small>{chat.conversation_members.map((m) => `@${m.profile.username}`).join(", ")}</small>}
      <div className="messages">
        {messages.map((m) => (
          <div key={m.id} className={m.sender_id === userId ? "bubble mine" : "bubble"}>
            {chat.is_group && m.sender_id !== userId && <small>@{nameOf(m.sender_id)}</small>}
            <span>{m.body}</span>
            <time>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <p className="msg">{msg}</p>
      <form className="row" onSubmit={send}>
        <input name="body" placeholder="Message" maxLength={2000} autoComplete="off" />
        <button disabled={sending}>Send</button>
      </form>
    </div>
  );
}
