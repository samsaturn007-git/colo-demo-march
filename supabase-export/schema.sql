                       ?column?                       
------------------------------------------------------
 CREATE TABLE public.ad_creatives (                  +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   project_id uuid NOT NULL,                         +
   type text DEFAULT 'image'::text,                  +
   platform text DEFAULT 'meta'::text,               +
   format text DEFAULT 'square'::text,               +
   content jsonb DEFAULT '{}'::jsonb,                +
   image_url text,                                   +
   status text DEFAULT 'draft'::text,                +
   created_at timestamp with time zone DEFAULT now() +
 );                                                  +
 
 CREATE TABLE public.campaigns (                     +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   project_id uuid NOT NULL,                         +
   name text NOT NULL,                               +
   platform text DEFAULT 'meta'::text,               +
   objective text DEFAULT 'traffic'::text,           +
   target_audience jsonb DEFAULT '{}'::jsonb,        +
   budget numeric DEFAULT 0,                         +
   creatives _text[] DEFAULT '{}'::text[],           +
   landing_page_id uuid,                             +
   status text DEFAULT 'draft'::text,                +
   created_at timestamp with time zone DEFAULT now() +
 );                                                  +
 
 CREATE TABLE public.generations (                   +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   user_id uuid NOT NULL,                            +
   type text NOT NULL,                               +
   credits_used integer DEFAULT 1,                   +
   prompt text,                                      +
   created_at timestamp with time zone DEFAULT now() +
 );                                                  +
 
 CREATE TABLE public.landing_pages (                 +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   project_id uuid NOT NULL,                         +
   title text NOT NULL,                              +
   slug text NOT NULL,                               +
   html_content text DEFAULT ''::text,               +
   css_content text DEFAULT ''::text,                +
   meta_data jsonb DEFAULT '{}'::jsonb,              +
   status text DEFAULT 'draft'::text,                +
   created_at timestamp with time zone DEFAULT now(),+
   deployed_url text                                 +
 );                                                  +
 
 CREATE TABLE public.leads (                         +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   project_id uuid NOT NULL,                         +
   landing_page_id uuid,                             +
   campaign_id uuid,                                 +
   name text NOT NULL,                               +
   email text NOT NULL,                              +
   phone text,                                       +
   utm_source text,                                  +
   utm_medium text,                                  +
   utm_campaign text,                                +
   metadata jsonb DEFAULT '{}'::jsonb,               +
   created_at timestamp with time zone DEFAULT now() +
 );                                                  +
 
 CREATE TABLE public.profiles (                      +
   id uuid NOT NULL,                                 +
   email text NOT NULL,                              +
   full_name text,                                   +
   avatar_url text,                                  +
   credits_remaining integer DEFAULT 10,             +
   plan text DEFAULT 'free'::text,                   +
   created_at timestamp with time zone DEFAULT now() +
 );                                                  +
 
 CREATE TABLE public.projects (                      +
   id uuid NOT NULL DEFAULT gen_random_uuid(),       +
   user_id uuid NOT NULL,                            +
   name text NOT NULL,                               +
   brand_data jsonb,                                 +
   uploaded_images _text[] DEFAULT '{}'::text[],     +
   chat_context jsonb DEFAULT '[]'::jsonb,           +
   created_at timestamp with time zone DEFAULT now(),+
   logo_url text                                     +
 );                                                  +
 
(7 rows)

