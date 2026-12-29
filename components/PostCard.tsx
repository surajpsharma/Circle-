"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import Comments from "./Comments";
import { isLocked, openDate, timeLeft } from "@/lib/capsule";
import { audienceTag } from "@/lib/circles";
import { report } from "@/lib/report";
import { photo, posterOf } from "@/lib/media";
import { ago, Post, usePost } from "@/lib/posts";

export default function PostCard({ initial, userId }: { initial: Post; userId: string }) {
  const { post, msg, gone, reload, remove, share, toggle, sparked, saved } = usePost(initial, userId);
  const [burst, setBurst] = useState(false);
  const lastTap = useRef(0);
  const [note, setNote] = useState("");
  if (gone) return null;

  function tap() {
    if (Date.now() - lastTap.current < 300) {
      toggle("likes", true);
      setBurst(true);
      setTimeout(() => setBurst(false), 700);
    }
    lastTap.current = Date.now();
  }

  return (
    <article>
      <div className="who">
        <Link href={`/u/${post.author.username}`}><Avatar name={post.author.username} url={post.author.avatar_url} /></Link>
        <div className="grow">
          <Link href={`/u/${post.author.username}`} className="name">@{post.author.username}</Link>
          <div className="muted">{ago(post.published_at)}{post.opens_at && !isLocked(post.opens_at) && " · ⏳ Capsule"}{post.audience !== "all" && ` · ${audienceTag(post.audience)}`}</div>
        </div>
        {post.author_id === userId
          ? <button className="link" onClick={remove}>Delete</button>
          : <button className="link" onClick={async () => setNote(await report(post.author_id, post.id))}>Report</button>}
      </div>
      {isLocked(post.opens_at) && (
        <p className="sealed">🔒 Only you can see this. Opens in {timeLeft(post.opens_at!)} ({openDate(post.opens_at!)})</p>
      )}
      <div className="media" onClick={tap}>
        {post.media_type === "video"
          ? <video src={post.image_url} poster={posterOf(post.image_url)} controls playsInline preload="none" />
          : <img src={photo(post.image_url)} alt={post.caption || "Post"} loading="lazy" />}
        {burst && <span className="burst">✦</span>}
      </div>
      <div className="actions">
        <button className={sparked ? "ghost on" : "ghost"} onClick={() => toggle("likes")}>✦ {post.likes.length}</button>
        <Link href={`/p/${post.id}`} className="chip">❝ {post.comments.length}</Link>
        <button className="ghost" onClick={share}>↗ Share</button>
        <span className="grow" />
        <button className={saved ? "ghost on" : "ghost"} onClick={() => toggle("saves")}>{saved ? "Kept" : "Keep"}</button>
      </div>
      {post.caption && <p className="comment">{post.caption}</p>}
      <Comments post={post} userId={userId} onChange={reload} preview={2} />
      <p className="msg">{note || msg}</p>
    </article>
  );
}
