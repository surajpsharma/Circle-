# Circle

Social app: posts, reels and chat, shared with the circles you choose.

Stack: Next.js, Supabase (auth, database, realtime), Cloudinary (media), Vercel.

## Setup

1. Create a new Supabase project and run `supabase/migrations/0001_profiles.sql`.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. Run `supabase/migrations/0002_posts.sql` , `0003_reels.sql` , `0004_chat.sql` , `0005_chat_status.sql` , `0006_profiles_social.sql` , `0007_time_capsule.sql` , `0008_circles.sql` , `0009_admin.sql` and `0010_chat_media.sql`.
4. Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` (server only).
5. `npm install && npm run dev`

## Phases

1. Signup, login, profile (this one)
2. Posts, likes, comments, follow
3. Reels (Cloudinary)
4. One-to-one and group chat
5. Circles, mood filter, notifications
6. Safety and launch
