-- Add deployed_url column for tracking externally hosted landing pages
-- The deployed_url is also stored in meta_data.deployed_url, but having a column
-- makes querying simpler and allows indexing.

ALTER TABLE public.landing_pages
  ADD COLUMN IF NOT EXISTS deployed_url text;

-- Allow public read access to published landing pages (for the /p/[slug] route)
-- This ensures published pages are visible even without authentication
CREATE POLICY "Anyone can view published landing pages" ON public.landing_pages
  FOR SELECT USING (status = 'published');
