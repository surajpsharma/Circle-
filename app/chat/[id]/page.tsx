"use client";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import Avatar from "@/components/Avatar";
import ChatMedia from "@/components/ChatMedia";
import Composer from "@/components/Composer";
import { MEDIA_LABEL, MediaType, REACTIONS } from "@/lib/chatMedia";
import { deleteMedia } from "@/lib/media";
import { Conversation, CONVERSATION_SELECT, avatarOf, titleOf } from "@/lib/chat";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Message = {
  id: string; sender_id: string; body: string; created_at: string;
  media_url?: string | null; media_type?: MediaType | null; reply_to?: string | null;
  reactions?: { user_id: string; emoji: string }[];
  state?: "sending" | "failed";
};
type Member = Conversation["conversation_members"][number];

const COLUMNS = "id, sender_id, body, created_at, media_url, media_type, reply_to, reactions:message_reactions(user_id, emoji)";
const after = (seen: string | null, sent: string) => !!seen && new Date(seen) >= new Date(sent);
const dayOf = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });

/** Adds or replaces messages by id, oldest first. */
function merge(list: Message[], incoming: Message[]) {
  const byId = new Map(list.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

export default function ChatRoom() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const userId = useUserId();
  const [chat, setChat] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [online, setOnline] = useState<string[]>([]);
  const [typing, setTyping] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [msg, setMsg] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const room = useRef<RealtimeChannel | null>(null);
  const lastTyping = useRef(0);

  const loadChat = useCallback(async () => {
    const { data, error } = await supabase().from("conversations").select(CONVERSATION_SELECT).eq("id", id).single();
    if (error) setMsg("This chat is not available.");
    else setChat(data as unknown as Conversation);
  }, [id]);

  const loadMessages = useCallback(async () => {
    const { data, error } = await supabase().from("messages").select(COLUMNS)
      .eq("conversation_id", id).order("created_at", { ascending: false }).limit(100);
    if (error) setMsg(error.message);
    else setMessages((list) => merge(list, data));
  }, [id]);

  // New messages and read receipts.
  useEffect(() => {
    if (!userId) return;
    const filter = `conversation_id=eq.${id}`;
    const channel = supabase().channel(`chat-${id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter },
        ({ new: row }) => setMessages((list) => merge(list, [row as Message])))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" },
        ({ old }) => setMessages((list) => list.filter((m) => m.id !== old.id)))
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => loadMessages())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_members", filter }, () => loadChat())
      .subscribe((status) => { if (status === "SUBSCRIBED") { loadChat(); loadMessages(); } });
    loadChat();
    loadMessages();
    return () => { supabase().removeChannel(channel); };
  }, [userId, id, loadChat, loadMessages]);

  // Who is here and who is typing. The channel is private to members.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let hide: ReturnType<typeof setTimeout>;
    supabase().realtime.setAuth().then(() => {
      if (cancelled) return;
      const channel = supabase().channel(`room:${id}`, { config: { private: true, presence: { key: userId } } });
      channel
        .on("presence", { event: "sync" }, () => setOnline(Object.keys(channel.presenceState())))
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          setTyping(payload.user);
          clearTimeout(hide);
          hide = setTimeout(() => setTyping(null), 2500);
        })
        .subscribe((status) => { if (status === "SUBSCRIBED") channel.track({}); });
      room.current = channel;
    });
    return () => {
      cancelled = true;
      clearTimeout(hide);
      if (room.current) supabase().removeChannel(room.current);
      room.current = null;
    };
  }, [userId, id]);

  // Mark as seen only while this screen is actually visible.
  const newest = [...messages].reverse().find((m) => m.sender_id !== userId)?.id;
  useEffect(() => {
    if (!userId) return;
    const seen = () => { if (document.visibilityState === "visible") supabase().rpc("mark_read", { conv: id }).then(() => {}); };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [userId, id, newest]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, typing]);

  async function deliver(message: Message) {
    setMessages((list) => merge(list, [{ ...message, state: "sending" }]));
    const { data, error } = await supabase().from("messages")
      .insert({
        id: message.id, conversation_id: id, body: message.body,
        ...(message.media_url && { media_url: message.media_url, media_type: message.media_type }),
        ...(message.reply_to && { reply_to: message.reply_to }),
      }).select(COLUMNS).single();
    // 23505 means an earlier attempt did reach the server.
    if (error && error.code !== "23505") {
      setMessages((list) => merge(list, [{ ...message, state: "failed" }]));
    } else if (data) setMessages((list) => merge(list, [data]));
    else loadMessages();
  }

  function send(body: string, media?: { url: string; type: MediaType }) {
    if (!userId) return;
    deliver({
      id: crypto.randomUUID(), sender_id: userId, body, created_at: new Date().toISOString(),
      media_url: media?.url, media_type: media?.type, reply_to: replyTo?.id,
    });
    setReplyTo(null);
  }

  function typed() {
    if (Date.now() - lastTyping.current > 1500) {
      lastTyping.current = Date.now();
      room.current?.send({ type: "broadcast", event: "typing", payload: { user: userId } });
    }
  }

  async function react(m: Message, emoji: string) {
    setSelected(null);
    const same = m.reactions?.some((r) => r.user_id === userId && r.emoji === emoji);
    const table = () => supabase().from("message_reactions");
    let { error } = await table().delete().eq("message_id", m.id).eq("user_id", userId!);
    if (!error && !same) ({ error } = await table().insert({ message_id: m.id, emoji }));
    if (error) setMsg(error.message);
    await loadMessages();
  }

  async function unsend(m: Message) {
    if (!confirm("Delete this message for everyone?")) return;
    const { error } = await supabase().from("messages").delete().eq("id", m.id);
    if (error) return setMsg(error.message);
    setSelected(null);
    setMessages((list) => list.filter((x) => x.id !== m.id));
    if (m.media_url) deleteMedia(m.media_url);
  }

  async function leave() {
    if (!confirm("Leave this group?")) return;
    const { error } = await supabase().from("conversation_members").delete().eq("conversation_id", id).eq("user_id", userId!);
    if (error) setMsg(error.message);
    else router.push("/chat");
  }

  if (!chat || !userId) return msg ? <p className="msg">{msg} <Link href="/chat">Back</Link></p> : <div className="skeleton" />;

  const others: Member[] = chat.conversation_members.filter((m) => m.user_id !== userId);
  const nameOf = (uid: string) => chat.conversation_members.find((m) => m.user_id === uid)?.profile.username ?? "former member";
  const here = others.filter((m) => online.includes(m.user_id));
  const status = chat.is_group
    ? `${chat.conversation_members.length} members${here.length ? ` · ${here.length} here now` : ""}`
    : here.length ? "● here now" : "not in this chat";
  const lastMine = [...messages].reverse().find((m) => m.sender_id === userId && !m.state);

  function quote(messageId: string) {
    const original = messages.find((x) => x.id === messageId);
    return original ? `${original.sender_id === userId ? "You" : "@" + nameOf(original.sender_id)}: ${original.body}` : "Earlier message";
  }

  function tick(m: Message) {
    if (m.state === "sending") return <span title="Sending">🕓</span>;
    if (m.state === "failed") return null;
    if (others.length && others.every((o) => after(o.last_read_at, m.created_at))) return <span className="tick seen" title="Seen">✓✓</span>;
    if (others.length && others.every((o) => after(o.last_delivered_at, m.created_at))) return <span className="tick" title="Delivered">✓✓</span>;
    return <span title="Sent">✓</span>;
  }

  function receipt(m: Message) {
    const read = others.filter((o) => after(o.last_read_at, m.created_at));
    if (chat!.is_group) return read.length ? `Seen by ${read.map((o) => o.profile.username).join(", ")}` : "Not seen yet";
    if (read.length) return "Seen";
    return others.every((o) => after(o.last_delivered_at, m.created_at)) ? "Delivered" : "Sent";
  }

  return (
    <div className="room">
      <div className="room-head">
        <Link href="/chat" className="back" aria-label="Back">‹</Link>
        <Avatar name={titleOf(chat, userId)} url={avatarOf(chat, userId)} online={!chat.is_group && here.length > 0} />
        <div className="grow">
          <strong className="clip">{titleOf(chat, userId)}</strong>
          <div className="muted">{status}</div>
        </div>
        {chat.is_group && <button className="ghost" onClick={leave}>Leave</button>}
      </div>

      <div className="messages">
        {!messages.length && <p className="end">No messages yet. Say hello 👋</p>}
        {messages.map((m, i) => {
          const mine = m.sender_id === userId;
          const previous = messages[i - 1];
          const newDay = !previous || dayOf(previous.created_at) !== dayOf(m.created_at);
          const first = newDay || previous.sender_id !== m.sender_id;
          return (
            <Fragment key={m.id}>
              {newDay && <span className="day">{dayOf(m.created_at)}</span>}
              <div className={mine ? "line mine" : "line"}>
                {!mine && (first ? <Avatar name={nameOf(m.sender_id)} size={28} /> : <span className="spacer" />)}
                <div className="bubble" onClick={(e) => {
                  // Photos, videos and audio keep their own taps.
                  if (!(e.target as HTMLElement).closest("a, video, audio") && !m.state) setSelected(selected === m.id ? null : m.id);
                }}>
                  {!mine && chat.is_group && first && <span className="from">@{nameOf(m.sender_id)}</span>}
                  {m.reply_to && <span className="quote">{quote(m.reply_to)}</span>}
                  {m.media_url && m.media_type && <ChatMedia url={m.media_url} type={m.media_type} />}
                  {(!m.media_type || m.body !== MEDIA_LABEL[m.media_type]) && <span>{m.body}</span>}
                  <span className="meta">
                    {!m.state && <button className="more" aria-label="Message options" onClick={(e) => { e.stopPropagation(); setSelected(selected === m.id ? null : m.id); }}>⋯</button>}
                    {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    {mine && tick(m)}
                  </span>
                </div>
              </div>
              {!!m.reactions?.length && (
                <span className={mine ? "reactions mine" : "reactions"}>
                  {[...new Set(m.reactions.map((r) => r.emoji))].map((x) => {
                    const n = m.reactions!.filter((r) => r.emoji === x).length;
                    return <button key={x} onClick={() => react(m, x)}>{x}{n > 1 && ` ${n}`}</button>;
                  })}
                </span>
              )}
              {selected === m.id && (
                <div className={mine ? "menu mine" : "menu"}>
                  <div>{REACTIONS.map((x) => <button key={x} className="emoji" onClick={() => react(m, x)}>{x}</button>)}</div>
                  <div>
                    <button onClick={() => { setReplyTo(m); setSelected(null); }}>↩ Reply</button>
                    {!m.media_url && <button onClick={() => { navigator.clipboard.writeText(m.body); setSelected(null); }}>⧉ Copy</button>}
                    {mine && <button onClick={() => unsend(m)}>🗑 Delete</button>}
                  </div>
                </div>
              )}
              {m.state === "failed" && <button className="failed" onClick={() => deliver(m)}>Not sent. Tap to retry</button>}
              {m.id === lastMine?.id && i === messages.length - 1 && <span className="receipt">{receipt(m)}</span>}
            </Fragment>
          );
        })}
        <div ref={bottom} />
      </div>

      <div className="typing">{typing && typing !== userId ? `${nameOf(typing)} is typing…` : ""}</div>
      <p className="msg">{msg}</p>
      {replyTo && (
        <div className="replying">
          <span className="grow clip">↩ {quote(replyTo.id)}</span>
          <button className="link" onClick={() => setReplyTo(null)} aria-label="Cancel reply">✕</button>
        </div>
      )}
      <Composer onText={send} onMedia={(url, type) => send(MEDIA_LABEL[type], { url, type })} onType={typed} />
    </div>
  );
}
