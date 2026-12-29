# Contributing

Thanks for helping with Circle.

1. Fork the repository and create a branch from `main`.
2. Follow the setup steps in the [README](README.md).
3. Before opening a pull request, run `npm run typecheck`, `npm run build` and the browser test.
4. For database changes, add a new numbered file in `supabase/migrations/` (never edit an applied one) and a test in `supabase/tests/`.

Never commit keys or `.env.local`. Report security problems privately, as described in [SECURITY.md](SECURITY.md).
