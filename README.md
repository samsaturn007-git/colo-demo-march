# Equator · Marketing Studio

A Next.js workspace that starts with a product photo and carries the same brand context into advertising, landing pages and lead capture.

![New project flow with steps to upload brand assets, provide context and review the project](docs/screenshots/brand-assets.png)

*Local preview of the project wizard before any assets are uploaded. No provider requests or customer data are needed for this view.*

## Follow a project

1. **Collect the inputs.** The [project wizard](src/app/%28dashboard%29/projects/new/page.tsx) gathers images and context, then lets the user review the brand brief.
2. **Review the creative.** [Chat components](src/components/chat/) render copy variants, previews and decisions. The [logo editor](src/components/logo-maker/) gives visual assets a separate editing surface.
3. **Connect the campaign.** Inspect the [landing page editor](src/components/landing-pages/) alongside the [leads view](src/app/%28dashboard%29/leads/) to see where visitors enter the funnel.

## Local setup

1. Run `npm ci`.
2. In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Keep provider secrets such as `GEMINI_API_KEY` and `RUNWAY_API_KEY` server-side.
3. Run `npm run dev` and open [the studio](http://127.0.0.1:3100).

See [the Supabase migrations](supabase/migrations/) for the database schema. Generation and deployment features require the corresponding provider accounts.

Use a development Supabase project and test media. Live media generation and publishing can incur provider charges.
