import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Public endpoint - no auth required for lead capture
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { project_id, landing_page_id, name, email, phone, utm_source, utm_medium, utm_campaign } = body;

    if (!project_id || !email || !name) {
      return NextResponse.json(
        { error: "Name, email, and project_id are required" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from("leads")
      .insert({
        project_id,
        landing_page_id: landing_page_id || null,
        name,
        email,
        phone: phone || null,
        utm_source: utm_source || null,
        utm_medium: utm_medium || null,
        utm_campaign: utm_campaign || null,
        metadata: {},
      })
      .select()
      .single();

    if (error) {
      console.error("Lead capture error:", error);
      return NextResponse.json({ error: "Failed to capture lead" }, { status: 500 });
    }

    return NextResponse.json({ success: true, lead: data });
  } catch (error) {
    console.error("Lead capture error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// Get leads (authenticated)
export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("project_id");

    let query = supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (projectId) {
      query = query.eq("project_id", projectId);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ leads: data });
  } catch (error) {
    console.error("Get leads error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
