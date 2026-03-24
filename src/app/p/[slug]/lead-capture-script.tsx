"use client";

import { useEffect } from "react";

export default function LeadCaptureScript({
  projectId,
  pageId,
  pageSlug,
}: {
  projectId: string;
  pageId: string;
  pageSlug: string;
}) {
  useEffect(() => {
    const forms = document.querySelectorAll("form");

    const handler = async (e: Event) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const formData = new FormData(form);
      const params = new URLSearchParams(window.location.search);
      const message =
        formData.get("message") ||
        formData.get("notes") ||
        formData.get("inquiry") ||
        "";
      const company =
        formData.get("company") ||
        formData.get("organisation") ||
        formData.get("organization") ||
        "";

      const submitBtn = form.querySelector(
        'button[type="submit"], input[type="submit"], button:not([type])'
      ) as HTMLButtonElement | null;

      const originalBtnHtml = submitBtn?.innerHTML || "Submit";

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
          <svg class="animate-spin inline-block w-5 h-5 mr-2" viewBox="0 0 24 24" fill="none">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Submitting...
        `;
      }

      try {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            landing_page_id: pageId,
            name:
              formData.get("name") ||
              formData.get("full_name") ||
              formData.get("fullname") ||
              "",
            email: formData.get("email") || "",
            phone:
              formData.get("phone") || formData.get("tel") || "",
            message,
            utm_source: params.get("utm_source") || "landing-page",
            utm_medium: params.get("utm_medium") || "crm-enquiry",
            utm_campaign: params.get("utm_campaign") || pageSlug,
            metadata: {
              capture_origin: "public_landing_page",
              entry_point: "landing_page_cta",
              page_slug: pageSlug,
              page_url: window.location.href,
              referrer: document.referrer || "",
              company,
            },
          }),
        });

        if (res.ok) {
          // Animate the form transition
          form.style.transition = "opacity 0.3s ease, transform 0.3s ease";
          form.style.opacity = "0";
          form.style.transform = "scale(0.98)";

          setTimeout(() => {
            form.innerHTML = `
              <div class="text-center py-10 px-6" style="animation: fade-in-up 0.5s ease-out forwards;">
                <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
                  <svg class="w-8 h-8 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M5 13l4 4L19 7"/>
                  </svg>
                </div>
                <h3 class="text-2xl font-bold text-white mb-2" style="color: inherit;">Thank you!</h3>
                <p class="text-lg opacity-80">We've received your enquiry and will get back to you by email soon.</p>
              </div>
            `;
            form.style.opacity = "1";
            form.style.transform = "scale(1)";
          }, 300);
        } else {
          throw new Error("Failed");
        }
      } catch {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHtml;

          // Show inline error instead of alert
          const existingError = form.querySelector(".lead-form-error");
          if (existingError) existingError.remove();

          const errorDiv = document.createElement("div");
          errorDiv.className =
            "lead-form-error text-red-400 text-sm mt-2 text-center";
          errorDiv.style.animation = "fade-in-up 0.3s ease-out forwards";
          errorDiv.textContent =
            "Something went wrong. Please try again.";
          submitBtn.parentElement?.appendChild(errorDiv);

          setTimeout(() => errorDiv.remove(), 5000);
        }
      }
    };

    forms.forEach((form) => {
      form.addEventListener("submit", handler);
    });

    // Also handle any forms with action="/api/leads" that might have been missed
    const apiLeadForms = document.querySelectorAll(
      'form[action="/api/leads"]'
    );
    apiLeadForms.forEach((form) => {
      if (!Array.from(forms).includes(form as HTMLFormElement)) {
        form.addEventListener("submit", handler);
      }
    });

    return () => {
      forms.forEach((form) => {
        form.removeEventListener("submit", handler);
      });
      apiLeadForms.forEach((form) => {
        form.removeEventListener("submit", handler);
      });
    };
  }, [projectId, pageId, pageSlug]);

  return null;
}
