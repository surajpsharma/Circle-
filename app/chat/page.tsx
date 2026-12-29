"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { Conversation, CONVERSATION_SELECT, avatarOf, titleOf } from "@/lib/chat";
import { MIN_SEARCH, searchTerm, startsWith } from "@/lib/search";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

type Person = { id: string; username: string };
type Summary = { conversation_id: string; last_body: string | null; last_sender: string | null; unread: number };

export default function Chats() {
  const router = useRouter();
  const userId = useUserId();
  const [chats, setChats] = useState<Conversation[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Person[]>([]);
  const [msg, setMsg] = useState("");
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});

  const load = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase().from("conversations")
      .select(CONVERSATION_SELECT).order("last_message_at", { ascending: false }).limit(50);
    if (error) setMsg(error.message);
    else setChats(data as unknown as Conversation[]);
    const { data: rows } = await supabase().rpc("chat_summaries");
    setSummaries(Object.fromEntries(((rows ?? []) as Summary[]).map((r) => [r.conversation_id, r])));
  }, [userId]);

  useEffect(() => {
    load();
    // Refresh the list when a message arrives in any of my chats.
    const channel = supabase().channel(`chat-list-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => load())
      .subscribe();
    return () => { supabase().removeChannel(channel); };
  }, [load]);

  useEffect(() => {
    if (!userId || !picking) return;
    const term = searchTerm(search);
    if (term.length < MIN_SEARCH) return setPeople([]);
    supabase().from("profiles").select("id, username").neq("id", userId)
      .ilike("username", startsWith(term)).order("username").limit(20)
      .then(({ data }) => setPeople(data ?? []));
  }, [userId, picking, search]);

  async function open(rpc: "start_direct" | "create_group", args: object) {
    const { data, error } = await supabase().rpc(rpc, args);
    if (error) setMsg(error.message);
    else router.push(`/chat/${data}`);
  }

  function toggle(p: Person) {
    setPicked((list) => list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [...list, p]);
  }

  function createGroup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    if (name) open("create_group", { group_name: name, member_ids: picked.map((p) => p.id) });
  }

  return (
    <>
      <h1>Talk</h1>
      <button onClick={() => setPicking(!picking)}>{picking ? "Close" : "New chat or group"}</button>
      <p className="msg">{msg}</p>
      <Link href="/support" className="person"><span className="lifebuoy">🛟</span><div className="grow"><strong>Support</strong><span className="muted clip">Chat with the Circle admin</span></div></Link>
      <p className="muted">The admin can review chats for safety. <Link href="/privacy">Read more</Link></p>

      {picking && (
        <>
          <p>Tap <strong>Message</strong> for one person, or <strong>Add</strong> people to make a group.</p>
          <input className="search" placeholder="Search username" value={search} onChange={(e) => setSearch(e.target.value)} />
          {searchTerm(search).length < MIN_SEARCH && <p className="muted">Type a username to find someone.</p>}
          {people.map((p) => (
            <div key={p.id} className="person">
              <Avatar name={p.username} />
              <strong className="grow clip">@{p.username}</strong>
              <div className="actions">
                <button className="ghost" onClick={() => toggle(p)}>{picked.some((x) => x.id === p.id) ? "Added ✓" : "Add"}</button>
                <button onClick={() => open("start_direct", { other: p.id })}>Message</button>
              </div>
            </div>
          ))}
          {picked.length > 0 && (
            <form onSubmit={createGroup}>
              <p>Group with {picked.map((p) => `@${p.username}`).join(", ")}</p>
              <input name="name" placeholder="Group name" maxLength={50} required />
              <button>Create group</button>
            </form>
          )}
        </>
      )}

      <p />
      {!chats && <><div className="skeleton small" /><div className="skeleton small" /></>}
      {chats && !chats.length && <p>No chats yet.</p>}
      {chats && userId && chats.map((c) => {
        const info = summaries[c.id];
        const unread = Number(info?.unread ?? 0);
        return (
          <Link key={c.id} href={`/chat/${c.id}`} className="person">
            <Avatar name={titleOf(c, userId)} url={avatarOf(c, userId)} size={46} />
            <div className="grow">
              <strong>{titleOf(c, userId)}</strong>
              <span className="muted clip">
                {info?.last_body
                  ? `${info.last_sender === userId ? "You: " : ""}${info.last_body}`
                  : c.is_group ? `${c.conversation_members.length} members` : "Say hello 👋"}
              </span>
            </div>
            {unread > 0 && <i className="badge" style={{ position: "static" }}>{unread}</i>}
          </Link>
        );
      })}
    </>
  );
}
