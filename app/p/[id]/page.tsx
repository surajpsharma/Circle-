"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Capsules from "@/components/Capsules";
import PostCard from "@/components/PostCard";
import { Post, POST_SELECT } from "@/lib/posts";
import { supabase } from "@/lib/supabase";
import { useUserId } from "@/lib/useUserId";

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const userId = useUserId();
  const [post, setPost] = useState<Post | null | undefined>();

  const load = useCallback(() => {
    supabase().from("posts").select(POST_SELECT).eq("id", id).maybeSingle()
      .then(({ data }) => setPost(data as unknown as Post | null));
  }, [id]);

  useEffect(() => { if (userId) load(); }, [userId, load]);

  if (post === null && userId) return <Capsules userId={userId} postId={id} onOpen={load} empty={<p>This post is no longer available.</p>} />;
  if (!post || !userId) return <div className="skeleton" />;
  return <PostCard initial={post} userId={userId} />;
}
