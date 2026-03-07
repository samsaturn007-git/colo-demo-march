import { createServerSupabaseClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import LeadCaptureScript from "./lead-capture-script";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("landing_pages")
    .select("title, meta_data")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) return { title: "Page Not Found" };

  return {
    title: data.title,
    description: data.meta_data?.description || data.title,
    openGraph: {
      title: data.title,
      description: data.meta_data?.description || data.title,
    },
  };
}

export default async function PublicLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: page } = await supabase
    .from("landing_pages")
    .select("*, projects(id)")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!page) {
    notFound();
  }

  return (
    <html>
      <head>
        <script src="https://cdn.tailwindcss.com" />
        <style
          dangerouslySetInnerHTML={{
            __html: `body{margin:0;font-family:system-ui,-apple-system,sans-serif;} ${page.css_content || ""}`,
          }}
        />
      </head>
      <body>
        <div dangerouslySetInnerHTML={{ __html: page.html_content }} />
        <LeadCaptureScript projectId={page.project_id} pageId={page.id} />
      </body>
    </html>
  );
}
