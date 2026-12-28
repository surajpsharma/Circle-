export type Post = {
  id: string;
  author_id: string;
  image_url: string; // media URL: photo or video
  media_type: "image" | "video";
  caption: string;
  author: { username: string };
  likes: { user_id: string }[];
  comments: { id: string; body: string; created_at: string; author: { username: string } }[];
};

export const POST_SELECT =
  "id, author_id, image_url, media_type, caption, author:profiles!posts_author_id_fkey(username), likes(user_id), comments(id, body, created_at, author:profiles!comments_user_id_fkey(username))";

/** Cloudinary returns the first frame of a video when asked for a .jpg. */
export const posterOf = (url: string) => url.replace(/\.(mp4|webm|mov)$/i, ".jpg");
