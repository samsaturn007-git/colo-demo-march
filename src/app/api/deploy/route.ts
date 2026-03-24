import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { exec } from "child_process";
import { promisify } from "util";
import { mkdtemp, writeFile, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

const execAsync = promisify(exec);
const CF_API = "https://api.cloudflare.com/client/v4";

/**
 * Deploy a landing page as a standalone static site to Cloudflare Pages.
 * Uses wrangler CLI (bundled via npx) which correctly drives the Pages pipeline.
 *
 * Requires env vars:
 *   CLOUDFLARE_API_TOKEN   – API token with Pages:Edit + Memberships:Read permissions
 *   CLOUDFLARE_ACCOUNT_ID  – Your Cloudflare account ID
 */

function buildStandaloneHtml(
  page: {
    title: string;
    slug: string;
    html_content: string;
    css_content: string;
    meta_data: Record<string, string>;
    project_id: string;
    id: string;
  },
  appUrl: string
): string {
  const meta = page.meta_data || {};
  const ogImage = meta.og_image || "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${meta.title || page.title}</title>
  <meta name="description" content="${meta.description || ""}">
  <meta property="og:title" content="${meta.og_title || meta.title || page.title}">
  <meta property="og:description" content="${meta.og_description || meta.description || ""}">
  ${ogImage ? `<meta property="og:image" content="${ogImage}">` : ""}
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  ${meta.keywords ? `<meta name="keywords" content="${meta.keywords}">` : ""}
  ${meta.structured_data ? `<script type="application/ld+json">${typeof meta.structured_data === "string" ? meta.structured_data : JSON.stringify(meta.structured_data)}</script>` : ""}
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    html { scroll-behavior: smooth; }
    ${page.css_content || ""}
  </style>
</head>
<body>
  ${page.html_content}

  <script>
  document.addEventListener('DOMContentLoaded', function() {
    var SUPABASE_URL = '${process.env.NEXT_PUBLIC_SUPABASE_URL}';
    var SUPABASE_ANON_KEY = '${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}';

    document.querySelectorAll('form').forEach(function(form) {
      form.addEventListener('submit', async function(e) {
        e.preventDefault();
        var fd = new FormData(form);
        var params = new URLSearchParams(window.location.search);
        var message = fd.get('message') || fd.get('notes') || fd.get('inquiry') || '';
        var company = fd.get('company') || fd.get('organisation') || fd.get('organization') || '';
        var btn = form.querySelector('button[type="submit"], input[type="submit"]');
        if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
        try {
          var leadData = {
            project_id: '${page.project_id}',
            landing_page_id: '${page.id}',
            name: fd.get('name') || fd.get('full_name') || '',
            email: fd.get('email') || '',
            phone: (fd.get('phone') || fd.get('tel') || '') || null,
            utm_source: params.get('utm_source') || 'landing-page',
            utm_medium: params.get('utm_medium') || 'crm-enquiry',
            utm_campaign: params.get('utm_campaign') || '${page.slug}',
            metadata: {
              capture_origin: 'externally_deployed_landing_page',
              entry_point: 'landing_page_cta',
              page_slug: '${page.slug}',
              page_url: window.location.href,
              referrer: document.referrer || '',
              company: company,
              message: message,
            },
          };
          if (!leadData.name || !leadData.email) {
            throw new Error('Name and email are required');
          }
          var res = await fetch(SUPABASE_URL + '/rest/v1/leads', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
              'Prefer': 'return=minimal',
            },
            body: JSON.stringify(leadData),
          });
          if (res.ok || res.status === 201) {
            form.innerHTML = '<div class="text-center p-8"><h3 class="text-2xl font-bold text-green-600 mb-2">Thank you!</h3><p class="text-gray-600">We\\'ve received your enquiry and will reply by email soon.</p></div>';
          } else { throw new Error('Failed'); }
        } catch(err) {
          if (btn) { btn.disabled = false; btn.textContent = 'Submit'; }
          alert('Something went wrong. Please try again.');
        }
      });
    });
  });
  </script>
</body>
</html>`;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { pageId } = await request.json();
    if (!pageId) {
      return NextResponse.json({ error: "pageId is required" }, { status: 400 });
    }

    const { data: page, error: pageError } = await supabase
      .from("landing_pages")
      .select("*, projects(id, user_id)")
      .eq("id", pageId)
      .single();

    if (pageError || !page) {
      return NextResponse.json({ error: "Landing page not found" }, { status: 404 });
    }

    if (page.projects?.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const cfToken = process.env.CLOUDFLARE_API_TOKEN;
    const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.headers.get("origin") || request.nextUrl.origin;

    if (!cfToken || !cfAccountId) {
      await supabase.from("landing_pages").update({ status: "published" }).eq("id", pageId);
      return NextResponse.json({
        success: true,
        url: `${appUrl}/p/${page.slug}`,
        hosted: false,
        message: "Published internally. Configure CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID for external hosting.",
      });
    }

    const htmlContent = buildStandaloneHtml(page, appUrl);
    const projectName = `lp-${page.slug}`.slice(0, 58).replace(/[^a-z0-9-]/g, "");

    // Create the Pages project (idempotent — ignore 409 conflict)
    await fetch(`${CF_API}/accounts/${cfAccountId}/pages/projects`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: projectName, production_branch: "main" }),
    });

    // Write HTML to a temp directory and deploy via wrangler CLI
    // wrangler correctly drives the full Pages pipeline unlike the raw REST API
    let tmpDir: string | null = null;
    try {
      tmpDir = await mkdtemp(join(tmpdir(), "lp-deploy-"));
      await writeFile(join(tmpDir, "index.html"), htmlContent, "utf8");

      const { stdout, stderr } = await execAsync(
        `npx --yes wrangler@latest pages deploy "${tmpDir}" --project-name="${projectName}" --branch=main --commit-dirty=true 2>&1`,
        {
          env: {
            ...process.env,
            CLOUDFLARE_API_TOKEN: cfToken,
            CLOUDFLARE_ACCOUNT_ID: cfAccountId,
          },
          timeout: 120_000,
        }
      );

      const output = stdout + stderr;

      // Extract the deployed URL from wrangler output
      // wrangler prints: "✨ Deployment complete! Take a peek over at https://abc123.project.pages.dev"
      const urlMatch = output.match(/https:\/\/[a-z0-9-]+\.pages\.dev/);
      const deployedUrl = urlMatch?.[0] || `https://${projectName}.pages.dev`;

      await supabase
        .from("landing_pages")
        .update({
          status: "published",
          meta_data: {
            ...page.meta_data,
            deployed_url: deployedUrl,
            deployed_at: new Date().toISOString(),
          },
        })
        .eq("id", pageId);

      return NextResponse.json({
        success: true,
        url: deployedUrl,
        hosted: true,
        projectName,
      });
    } catch (wranglerError: unknown) {
      const errMsg = wranglerError instanceof Error ? wranglerError.message : String(wranglerError);
      console.error("Wrangler deploy error:", errMsg);

      // Fall back to internal publishing
      await supabase.from("landing_pages").update({ status: "published" }).eq("id", pageId);
      return NextResponse.json({
        success: true,
        url: `${appUrl}/p/${page.slug}`,
        hosted: false,
        message: `Published internally. Wrangler error: ${errMsg.slice(0, 200)}`,
      });
    } finally {
      if (tmpDir) {
        await rm(tmpDir, { recursive: true, force: true }).catch(() => null);
      }
    }
  } catch (error) {
    console.error("Deploy error:", error);
    return NextResponse.json({ error: "Deployment failed" }, { status: 500 });
  }
}
