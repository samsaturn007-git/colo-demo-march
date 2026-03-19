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
  /** Structured metadata returned by the AI for rich UI rendering */
  metadata?: ChatMessageMetadata;
}

/** Structured metadata attached to assistant messages for rich UI */
export interface ChatMessageMetadata {
  /** Decision checkpoint: user picks one option to move forward */
  decision?: DecisionCheckpoint;
  /** Smart follow-up suggestions shown as clickable chips */
  suggestions?: string[];
  /** A/B copy variants for the user to choose a tone direction */
  copyVariants?: CopyVariant[];
  /** Brand story canvas fields extracted so far */
  brandCanvas?: BrandCanvas;
  /** Brand story completeness scoring */
  brandScore?: BrandScore;
  /** Inline creative preview (headline + tagline on a mini card) */
  creativePreview?: CreativePreview;
  /** Handoff signal: the AI decided to route to another agent */
  handoff?: HandoffSignal;
  /** Which persona perspective generated this message */
  perspective?: PerspectiveType;
}

export interface DecisionCheckpoint {
  question: string;
  options: DecisionOption[];
}

export interface DecisionOption {
  id: string;
  label: string;
  description: string;
  icon?: string;
}

export interface CopyVariant {
  tone: string;
  headline: string;
  body: string;
}

export interface BrandCanvas {
  archetype?: string;
  emotionalHook?: string;
  originStory?: string;
  valueProposition?: string;
  brandVoice?: string;
  targetAudience?: string;
  visualDirection?: string;
}

export interface BrandScore {
  overall: number;
  clarity: number;
  differentiation: number;
  emotionalAppeal: number;
  feedback: string;
}

export interface CreativePreview {
  headline: string;
  tagline: string;
  cta: string;
  colors: string[];
  style: string;
}

export type PerspectiveType = "strategist" | "customer" | "critic";

export type HandoffType = "landing_page" | "ad_creative" | "campaign" | "icp";

export interface HandoffSignal {
  type: HandoffType;
  reason: string;
  /** Pre-filled params to pass to the target generation agent */
  params: Record<string, unknown>;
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
  ctr: number;
  cvr: number;
  cpa: number;
  spend: number;
  roas: number;
  impressions: number;
  clicks: number;
  conversions: number;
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
  impressions: number;
  clicks: number;
  leads_count: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpl: number;
  roas: number;
  quality_score: number;
  daily_budget: number;
  spend: number;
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
  quality?: "hot" | "warm" | "cold";
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  metadata: Record<string, string>;
  stage: "new" | "qualified" | "follow_up" | "won" | "lost";
  heat: "hot" | "warm" | "cold";
  owner: string | null;
  expected_value: number;
  follow_up_by: string | null;
  notes: string | null;
  tags: string[];
  created_at: string;
}

export interface DailyMetric {
  id: string;
  project_id: string;
  date: string;
  leads: number;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  revenue: number;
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
