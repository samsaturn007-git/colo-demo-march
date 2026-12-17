# Equator Marketing Studio

Turn product images into campaign assets, landing pages and lead forms. The Next.js dashboard also includes project analytics and a creative editor.

## Local setup

1. Run `npm ci`.
2. In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Keep provider secrets such as `GEMINI_API_KEY` and `RUNWAY_API_KEY` server-side.
3. Run `npm run dev` and open [the studio](http://127.0.0.1:3100).

See [the Supabase migrations](supabase/migrations/) for the database schema. Generation and deployment features require the corresponding provider accounts.
