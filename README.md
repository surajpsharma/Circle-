<div align="center">

# ⭕ Circle

**A social app where you choose which circle sees each post.**

[![Test](https://github.com/surajpsharma/Circle-/actions/workflows/test.yml/badge.svg)](https://github.com/surajpsharma/Circle-/actions/workflows/test.yml)
![License](https://img.shields.io/badge/license-MIT-green)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?logo=cloudinary&logoColor=white)

### [Open the live app →](https://circle-teal-tau.vercel.app)

<img src="docs/screenshots/welcome.png" width="200" alt="Welcome page"> <img src="docs/screenshots/signup.png" width="200" alt="Sign up"> <img src="docs/screenshots/chat.png" width="200" alt="Chat"> <img src="docs/screenshots/admin.png" width="200" alt="Admin dashboard">

<sub>Screenshots use test data.</sub>

</div>

## Features

| | |
|---|---|
| 👥 **Circles** | Share with Everyone, Friends, Family or College |
| ⏳ **Time Capsule** | A post stays locked until the date you pick |
| 🖼️ **Orbit and Loops** | Photo feed and full-screen short videos |
| 💬 **Talk** | One-to-one and group chat, voice messages, photos, videos, replies, reactions, unsend, read receipts, typing and online status |
| 👤 **Profiles** | Photo, bio, follow, saved posts, activity and suggestions |
| 🛟 **Support** | A direct chat between each person and the admin |
| 🛡️ **Admin** | Block or delete accounts, remove content, handle reports, audit log |

## Architecture

```mermaid
flowchart LR
  B[Phone browser] -->|pages and API routes| V[Next.js on Vercel]
  B -->|data, auth, realtime| S[(Supabase Postgres + RLS)]
  V -->|upload signature, file deletion| C[Cloudinary]
  B -->|signed upload and delivery| C
```

The database enforces who can see and change what. The screens only reflect it. See [SECURITY.md](SECURITY.md).

## Project layout

```
app/                  pages and API routes
components/           shared UI
lib/                  data helpers
supabase/migrations/  database schema, run in order
supabase/tests/       access-rule tests (rolled back after running)
tests/ui.py           phone-screen browser test
```

## Run it yourself

You need Node 22+, a [Supabase](https://supabase.com) project and a [Cloudinary](https://cloudinary.com) account.

1. Clone and install: `git clone https://github.com/surajpsharma/Circle-.git && cd Circle- && npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. In the Supabase SQL editor, run the files in `supabase/migrations/` in number order.
4. Start: `npm run dev`

**Admin account:** sign up and confirm your email, put that email in `0009_admin.sql`, then run it. If `0009` already ran, run only its `insert into private.admins` line.

## Tests

```bash
export NEXT_PUBLIC_SUPABASE_URL=https://mock.supabase.co NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test
npm run build && npm start &
pip install playwright && playwright install chromium
npm run test:ui
```

The browser test uses a fake backend, so it needs no accounts. GitHub Actions runs it on every push. Files in `supabase/tests/` are run by hand in the SQL editor.

## Deploy

Import the repository into Vercel and add the five variables from `.env.example`. Each push to `main` deploys.

## Roadmap

- [ ] Audio and video calls
- [ ] Stories and mood filter
- [ ] Push notifications
- [ ] Own email service for sign-up and password reset

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
