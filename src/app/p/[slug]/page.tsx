import { createServerSupabaseClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Script from "next/script";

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

  const projectId = page.project_id;

  // Inject lead capture script
  const leadScript = `
<script>
  document.addEventListener('DOMContentLoaded', function() {
    const forms = document.querySelectorAll('form');
    forms.forEach(function(form) {
      form.addEventListener('submit', async function(e) {
        e.preventDefault();
        const formData = new FormData(form);
        const params = new URLSearchParams(window.location.search);

        try {
          const res = await fetch('/api/leads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              project_id: '${projectId}',
              landing_page_id: '${page.id}',
              name: formData.get('name') || '',
              email: formData.get('email') || '',
              phone: formData.get('phone') || '',
              utm_source: params.get('utm_source') || '',
              utm_medium: params.get('utm_medium') || '',
              utm_campaign: params.get('utm_campaign') || '',
            }),
          });

          if (res.ok) {
            form.innerHTML = '<div class="text-center p-8"><h3 class="text-2xl font-bold text-green-600 mb-2">Thank you!</h3><p class="text-gray-600">We\\'ll be in touch soon.</p></div>';
          }
        } catch (err) {
          alert('Something went wrong. Please try again.');
        }
      });
    });
  });
</script>`;

  return (
    <html>
      <head>
        <Script src="https://cdn.tailwindcss.com" strategy="beforeInteractive" />
        <style
          dangerouslySetInnerHTML={{
            __html: `body{margin:0;font-family:system-ui,-apple-system,sans-serif;} ${page.css_content || ""}`,
          }}
        />
      </head>
      <body>
        <div dangerouslySetInnerHTML={{ __html: page.html_content }} />
        <div dangerouslySetInnerHTML={{ __html: leadScript }} />
      </body>
    </html>
  );
}
