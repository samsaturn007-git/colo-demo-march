export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  credits_remaining: number;
  plan: "free" | "pro";
  created_at: string;
}

export interface BrandData {
  colors: string[];
  style: string;
  product_description: string;
  industry: string;
  target_audience: string;
  tone: string;
  business_name: string;
  usps: string[];
  product_features: string[];
  mood: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  brand_data: BrandData | null;
  uploaded_images: string[];
  chat_context: ChatMessage[];
  created_at: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface LandingPage {
  id: string;
  project_id: string;
  title: string;
  slug: string;
  html_content: string;
  css_content: string;
  meta_data: Record<string, string>;
  status: "draft" | "published";
  created_at: string;
}

export interface AdCreative {
  id: string;
  project_id: string;
  type: "image" | "video" | "text";
  platform: "meta" | "tiktok" | "linkedin" | "x";
  format: "square" | "portrait" | "landscape" | "story";
  content: {
    headline: string;
    primary_text: string;
    cta: string;
    description?: string;
  };
  creative_html?: string;
  image_url: string | null;
  status: "draft" | "approved";
  created_at: string;
}

export interface Campaign {
  id: string;
  project_id: string;
  name: string;
  platform: string;
  objective: "traffic" | "leads" | "awareness";
  target_audience: {
    age_range: string;
    gender: string;
    interests: string[];
    locations: string[];
    description: string;
  };
  budget: number;
  bid_strategy: "cpc" | "cpm" | "cpa";
  start_date: string | null;
  end_date: string | null;
  creatives: string[];
  landing_page_id: string | null;
  status: "draft" | "active" | "paused";
  created_at: string;
}

export interface Lead {
  id: string;
  project_id: string;
  landing_page_id: string | null;
  campaign_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  score: number;
  quality: "hot" | "warm" | "cold";
  notes: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  metadata: Record<string, string>;
  created_at: string;
}

export interface Generation {
  id: string;
  user_id: string;
  type: "landing_page" | "creative" | "copy";
  credits_used: number;
  prompt: string;
  created_at: string;
}
