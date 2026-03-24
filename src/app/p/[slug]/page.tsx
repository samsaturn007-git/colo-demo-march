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

  const meta = data.meta_data as Record<string, string> | null;

  return {
    title: meta?.title || data.title,
    description: meta?.description || data.title,
    keywords: meta?.keywords || "",
    openGraph: {
      title: meta?.og_title || meta?.title || data.title,
      description: meta?.og_description || meta?.description || data.title,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: meta?.og_title || data.title,
      description: meta?.og_description || meta?.description || "",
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

  const meta = page.meta_data as Record<string, string> | null;

  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&display=swap"
          rel="stylesheet"
        />
        <script async src="https://cdn.tailwindcss.com" />
        {meta?.structured_data && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: typeof meta.structured_data === "string"
                ? meta.structured_data
                : JSON.stringify(meta.structured_data),
            }}
          />
        )}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              * { box-sizing: border-box; }
              body {
                margin: 0;
                font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
                text-rendering: optimizeLegibility;
              }
              html { scroll-behavior: smooth; }
              img { max-width: 100%; height: auto; }
              img[src=""] { display: none; }
              img:not([src]) { display: none; }
              section { position: relative; }
              .font-serif, [style*="Playfair"] { font-family: 'Playfair Display', Georgia, serif; }
              /* Ensure form inputs render properly */
              input, textarea, button { font-family: inherit; }
              input:focus, textarea:focus { outline: none; }
              /* Smooth animations */
              @keyframes float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-10px); } }
              .animate-float { animation: float 6s ease-in-out infinite; }
              @keyframes fade-in-up { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
              .animate-fade-in-up { animation: fade-in-up 0.6s ease-out forwards; }
              /* Gradient text fix for all browsers */
              .bg-clip-text { -webkit-background-clip: text; background-clip: text; }
              ${page.css_content || ""}
            `,
          }}
        />
      </head>
      <body>
        <div dangerouslySetInnerHTML={{ __html: page.html_content }} />
        <LeadCaptureScript projectId={page.project_id} pageId={page.id} pageSlug={page.slug} />
      </body>
    </html>
  );
}
