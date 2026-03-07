"use client";

import { useEffect } from "react";

export default function LeadCaptureScript({
  projectId,
  pageId,
}: {
  projectId: string;
  pageId: string;
}) {
  useEffect(() => {
    const forms = document.querySelectorAll("form");

    const handler = async (e: Event) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const formData = new FormData(form);
      const params = new URLSearchParams(window.location.search);

      const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]') as HTMLButtonElement | null;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            landing_page_id: pageId,
            name: formData.get("name") || formData.get("full_name") || formData.get("fullname") || "",
            email: formData.get("email") || "",
            phone: formData.get("phone") || formData.get("tel") || "",
            utm_source: params.get("utm_source") || "",
            utm_medium: params.get("utm_medium") || "",
            utm_campaign: params.get("utm_campaign") || "",
          }),
        });

        if (res.ok) {
          form.innerHTML =
            '<div class="text-center p-8"><h3 class="text-2xl font-bold text-green-600 mb-2">Thank you!</h3><p class="text-gray-600">We\'ll be in touch soon.</p></div>';
        } else {
          throw new Error("Failed");
        }
      } catch {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit";
        }
        alert("Something went wrong. Please try again.");
      }
    };

    forms.forEach((form) => {
      form.addEventListener("submit", handler);
    });

    return () => {
      forms.forEach((form) => {
        form.removeEventListener("submit", handler);
      });
    };
  }, [projectId, pageId]);

  return null;
}
