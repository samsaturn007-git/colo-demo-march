-- Add logo_url column to projects table
alter table public.projects add column if not exists logo_url text;
