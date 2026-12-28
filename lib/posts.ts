export type Post = {
  id: string;
  author_id: string;
  image_url: string; // media URL: photo or video
  media_type: "image" | "video";
  caption: string;
  created_at: string;
  author: { username: string };
  likes: { user_id: string }[];
  comments: { id: string; body: string; created_at: string; author: { username: string } }[];
};

export const POST_SELECT =
  "id, author_id, image_url, media_type, caption, created_at, author:profiles!posts_author_id_fkey(username), likes(user_id), comments(id, body, created_at, author:profiles!comments_user_id_fkey(username))";

/** Cloudinary returns the first frame of a video when asked for a .jpg. */
export const posterOf = (url: string) => url.replace(/\.(mp4|webm|mov)$/i, ".jpg");

export function ago(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}

/** Flips my spark in a list at once, before the server answers. */
export const withSpark = (list: Post[], id: string, userId: string) =>
  list.map((p) => p.id !== id ? p : {
    ...p,
    likes: p.likes.some((l) => l.user_id === userId)
      ? p.likes.filter((l) => l.user_id !== userId)
      : [...p.likes, { user_id: userId }],
  });
