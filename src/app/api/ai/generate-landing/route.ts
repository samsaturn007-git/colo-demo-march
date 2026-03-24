import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

interface CreativeAssetInput {
  id?: string;
  type?: "image" | "video" | "text";
  platform?: string;
  format?: string;
  image_url?: string | null;
  content?: {
    headline?: string;
    primary_text?: string;
    cta?: string;
    description?: string;
  };
}

function buildProductImageInstructions(productImages: string[]): string {
  if (!productImages || productImages.length === 0) return "";

  return `
PRODUCT IMAGES — USE PLACEHOLDER TOKENS (they will be replaced with real URLs automatically):
${productImages.map((_, i) => `  Image ${i + 1}: Use src="{{PRODUCT_IMAGE_${i + 1}}}" in your <img> tag`).join("\n")}

CRITICAL IMAGE RULES:
- You MUST use <img> tags with the exact placeholder tokens above (e.g. src="{{PRODUCT_IMAGE_1}}")
- For the hero section: use {{PRODUCT_IMAGE_1}} as the main hero visual (large, prominent)
- For features section: use product images to showcase different angles/features
- Apply these Tailwind classes to product images for premium presentation:
  * Hero: "w-full max-w-lg rounded-3xl shadow-2xl ring-1 ring-white/10" with a subtle gradient backdrop
  * Feature cards: "w-full h-64 object-cover rounded-2xl shadow-lg"
  * Floating product: "absolute -right-10 -bottom-10 w-72 rotate-3 rounded-2xl shadow-2xl opacity-90"
- Add decorative elements AROUND images: gradient blurs, dot patterns, floating shapes
- NEVER use placehold.co when real product images are available
- NEVER try to write the actual URL — always use the {{PRODUCT_IMAGE_N}} token
`;
}

function buildCreativeAssetInstructions(creativeAssets: CreativeAssetInput[] | null | undefined): string {
  if (!creativeAssets || creativeAssets.length === 0) {
    return `
NO CREATIVE ASSETS WERE PROVIDED FROM THE CREATIVES PAGE.
- Lean on uploaded product images and generated decorative assets instead.
- Keep the page visual-first, but do not invent campaign assets that were not supplied.
`;
  }

  const usableAssets = creativeAssets.filter(
    (asset) =>
      Boolean(asset.image_url) ||
      Boolean(asset.content?.headline) ||
      Boolean(asset.content?.primary_text)
  );

  if (usableAssets.length === 0) return "";

  return `
CREATIVE ASSETS FROM THE CREATIVES PAGE (MANDATORY):
- Use EVERY asset below at least once across the landing page.
- Do not ignore supplied creative media or replace it with fake placeholder campaigns.
- Image creatives must be embedded with <img loading="lazy"> using the placeholder token provided.
- Video creatives must be embedded with <video autoplay muted loop playsinline> using the placeholder token provided.
- Reuse the real creative headlines, supporting copy, and CTA language as captions, pull-quotes, labels, or section microcopy.
- Arrange the assets beautifully: gallery walls, floating cards, layered device frames, spotlight panels, or cinematic strips.
- This should feel like a polished product showcase built from real campaign material.
- NEVER try to write the actual URL — always use the {{CREATIVE_N}} or {{CREATIVE_VIDEO_N}} token.

${usableAssets.map((asset, index) => {
    const headline = asset.content?.headline || "Untitled creative";
    const primaryText = asset.content?.primary_text || "No supporting copy provided";
    const cta = asset.content?.cta || "Learn More";
    const description = asset.content?.description || "";
    const assetType = asset.type || "image";
    const token = assetType === "video" ? `{{CREATIVE_VIDEO_${index + 1}}}` : `{{CREATIVE_${index + 1}}}`;

    return `Asset ${index + 1}
- Type: ${assetType}
- Platform: ${asset.platform || "unknown"}
- Format: ${asset.format || "unknown"}
- Headline: ${headline}
- Primary text: ${primaryText}
- CTA: ${cta}
${description ? `- Description: ${description}\n` : ""}- Media token: Use src="${token}" in your ${assetType === "video" ? "<video>" : "<img>"} tag${!asset.image_url ? " (media not available — use copy/caption only)" : ""}`;
  }).join("\n\n")}
`;
}

function buildGeneratedImageInstructions(generatedAssets: Record<string, string> | null): string {
  if (!generatedAssets || Object.keys(generatedAssets).length === 0) return "";

  // Only include actual image URLs (not SVGs) in the prompt — SVGs are injected post-generation
  const imageEntries = Object.entries(generatedAssets).filter(
    ([, v]) => v.startsWith("http")
  );

  if (imageEntries.length === 0) return "";

  return `
GENERATED IMAGE ASSETS — USE PLACEHOLDER TOKENS (they will be replaced with real URLs automatically):
${imageEntries.map(([key]) => `  ${key}: Use src="{{GENERATED_${key.toUpperCase().replace(/-/g, "_")}}}" in your <img> tag`).join("\n")}

ASSET USAGE RULES (MANDATORY — embed these as <img> tags using the tokens above):
- "hero-background": Add as an <img src="{{GENERATED_HERO_BACKGROUND}}" with class="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none" inside the hero section (behind text content)
- "feature-icons": Add as an <img src="{{GENERATED_FEATURE_ICONS}}" inside a feature card, class="w-full h-48 object-contain rounded-xl"
- "cta-background": Add as an <img src="{{GENERATED_CTA_BACKGROUND}}" with class="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none" inside the CTA section
- "trust-badges": Add as an <img src="{{GENERATED_TRUST_BADGES}}" inside the trust-bar section, class="h-12 object-contain"
- All images: loading="lazy" and descriptive alt text
`;
}

/**
 * Post-process generated HTML to replace image placeholder tokens
 * (e.g. {{PRODUCT_IMAGE_1}}, {{CREATIVE_2}}, {{GENERATED_HERO_BACKGROUND}})
 * with the actual URLs. This avoids LLMs mangling long URLs.
 */
function replaceImageTokens(
  html: string,
  productImages: string[],
  creativeAssets: CreativeAssetInput[],
  generatedAssets: Record<string, string> | null
): string {
  // Replace product image tokens: {{PRODUCT_IMAGE_1}}, {{PRODUCT_IMAGE_2}}, etc.
  if (productImages?.length > 0) {
    for (let i = 0; i < productImages.length; i++) {
      const token = `{{PRODUCT_IMAGE_${i + 1}}}`;
      html = html.split(token).join(productImages[i]);
    }
  }

  // Replace creative asset tokens: {{CREATIVE_1}}, {{CREATIVE_VIDEO_1}}, etc.
  if (creativeAssets?.length > 0) {
    const usable = creativeAssets.filter(
      (a) => Boolean(a.image_url) || Boolean(a.content?.headline)
    );
    for (let i = 0; i < usable.length; i++) {
      const url = usable[i].image_url || "";
      const assetType = usable[i].type || "image";
      const token = assetType === "video"
        ? `{{CREATIVE_VIDEO_${i + 1}}}`
        : `{{CREATIVE_${i + 1}}}`;
      html = html.split(token).join(url);
    }
  }

  // Replace generated asset tokens: {{GENERATED_HERO_BACKGROUND}}, etc.
  if (generatedAssets) {
    for (const [key, url] of Object.entries(generatedAssets)) {
      if (url.startsWith("http")) {
        const token = `{{GENERATED_${key.toUpperCase().replace(/-/g, "_")}}}`;
        html = html.split(token).join(url);
      }
    }
  }

  return html;
}

/**
 * Post-process all <img> tags to add onerror fallback handlers.
 * When an image fails to load, it is replaced with a styled gradient
 * placeholder div so users never see broken image icons.
 */
function addImageFallbacks(html: string, primaryColor: string, secondaryColor: string): string {
  // Fix common placeholder URL issues: remove '#' from hex colors in placehold.co URLs
  html = html.replace(
    /https?:\/\/placehold\.co\/([^"'\s]*)/g,
    (match) => match.replace(/%23/g, "").replace(/#/g, "")
  );

  // Add onerror handler to all <img> tags that don't already have one
  html = html.replace(
    /<img\b(?![^>]*onerror)([^>]*?)(\s*\/?>)/gi,
    (match, attrs, closing) => {
      const onerror = `onerror="this.style.display='none';var d=document.createElement('div');d.className=this.className;d.style.cssText='background:linear-gradient(135deg,${primaryColor}22,${secondaryColor}22);min-height:200px;display:flex;align-items:center;justify-content:center;border-radius:1rem;';d.innerHTML='<svg width=\\'48\\' height=\\'48\\' viewBox=\\'0 0 24 24\\' fill=\\'none\\' stroke=\\'${primaryColor}\\' stroke-width=\\'1.5\\' stroke-linecap=\\'round\\' stroke-linejoin=\\'round\\'><rect x=\\'3\\' y=\\'3\\' width=\\'18\\' height=\\'18\\' rx=\\'2\\'/><circle cx=\\'8.5\\' cy=\\'8.5\\' r=\\'1.5\\'/><path d=\\'M21 15l-5-5L5 21\\'/></svg>';this.parentNode.insertBefore(d,this);"`;
      return `<img ${onerror}${attrs}${closing}`;
    }
  );

  return html;
}

function injectSVGAssets(
  html: string,
  svgAssets: Record<string, string> | null
): string {
  if (!svgAssets) return html;

  const heroDecoration = svgAssets["svg-hero-decoration"] || "";
  const ctaDecoration = svgAssets["svg-cta-decoration"] || "";
  const sectionDivider = svgAssets["svg-section-divider"] || "";
  // Inject hero decoration
  if (heroDecoration) {
    html = html.replace(
      /(<section\s+data-section-type=["']hero["'][^>]*>)/i,
      `$1\n${heroDecoration}`
    );
  }

  // Inject CTA decoration
  if (ctaDecoration) {
    html = html.replace(
      /(<section\s+data-section-type=["']cta["'][^>]*>)/i,
      `$1\n${ctaDecoration}`
    );
  }

  // Inject section dividers between major sections
  if (sectionDivider) {
    const dividerHtml = `\n<div class="w-full overflow-hidden">${sectionDivider}</div>\n`;
    // Add divider after trust-bar and before features
    html = html.replace(
      /(<\/section>\s*<section\s+data-section-type=["']features["'])/i,
      `</section>${dividerHtml}<section data-section-type="features"`
    );
    // Add divider before CTA
    html = html.replace(
      /(<\/section>\s*<section\s+data-section-type=["']cta["'])/i,
      `</section>${dividerHtml}<section data-section-type="cta"`
    );
  }

  return html;
}

function buildDesignSystemPrompt(template: string, brandColors: string[]): string {
  const primaryColor = brandColors?.[0] || "#6366f1";
  const secondaryColor = brandColors?.[1] || "#ec4899";

  const templateDesigns: Record<string, string> = {
    "Product Spotlight": `
DESIGN DIRECTION: Premium product-detail landing page for modern D2C brands
- Typography: Use Google Font "Inter" with bold, crisp headlines and clean body text. Hero headline text-5xl md:text-7xl font-black tracking-tight. Use restrained uppercase eyebrow labels in text-[${primaryColor}].
- Layout: Product-first composition with a large hero visual, side-by-side value framing, and roomy cards for benefits, details, and proof.
- Effects: Soft spotlight gradients, elevated product frames, rounded-3xl surfaces, and subtle glass accents only where they support the product image.
- Hero Pattern: Split hero with the product visual in a premium framed card, headline + subcopy + CTA opposite, plus 2-3 quick proof chips under the CTA.
- Color Usage: Use clean neutrals with ${primaryColor} and ${secondaryColor} as accent colors for buttons, dividers, and badges.
- Background: Light but not flat. Use layered gradients, tint blocks, and subtle spotlight glows behind hero and CTA.
- Text Colors: Headlines in text-[#0f172a], body in text-[#475569], accent text in text-[${primaryColor}].
- Special: Add small proof modules like shipping, guarantee, best-seller, ingredient, or material chips. Make it feel like a premium product page, not a corporate website.
- Social Proof: Do NOT use fake testimonials. Use proof-of-product modules, UGC callouts, ingredient/material highlights, or creator asset captions.
- CTA: High-clarity product CTA with strong contrast and supporting trust copy below.
- Icons: Use refined inline SVG icons with rounded containers and subtle tint backgrounds.`,

    "Editorial Spotlight": `
DESIGN DIRECTION: High-fashion editorial product campaign
- Typography: Use Google Font "Playfair Display" for headlines and "Inter" for body copy. Make the typography dramatic, elegant, and spacious.
- Layout: Editorial whitespace, asymmetric image crops, gallery-like pacing, and tall product panels with text blocks that feel art directed.
- Effects: Fine divider lines, framed imagery, thin accent borders, subtle fades, and very deliberate negative space.
- Hero Pattern: Large editorial headline with a premium product image composition, plus supporting microcopy positioned like a magazine spread.
- Color Usage: Deep inky neutrals, warm off-white surfaces, and ${primaryColor} as the accent for rules, buttons, and highlighted phrases.
- Background: Use cream, blush, or paper-like sections with occasional dark editorial contrast bands.
- Text Colors: Headlines in deep charcoal, body in muted slate, accents in ${primaryColor}.
- Special: Add product detail callouts like texture notes, scent notes, craftsmanship notes, or collection cues. Showcase photography beautifully.
- Social Proof: Replace testimonials with editorial evidence sections, campaign captions, ingredient or material stories, and polished creative asset placements.
- CTA: Understated luxury. Use pill or framed buttons with refined hover states.
- Icons: If icons are needed, keep them thin-stroke, elegant, and minimal.`,

    "Clinical Conversion": `
DESIGN DIRECTION: Evidence-led product trust with clean clinical authority
- Typography: Use Google Font "Inter" for everything. Headlines should feel sharp, clear, and precise. Body copy must prioritize readability and trust.
- Layout: Structured grids, white or mist-toned cards, strong section rhythm, and clear before/after or claim/support patterns.
- Effects: Crisp borders, low-noise shadows, gentle teal/green trust tints, and clean spacing around every proof block.
- Hero Pattern: Product centered in a crisp white or pale-tint frame with supporting trust badges, key efficacy claims, or ingredient highlights nearby.
- Color Usage: Mostly bright clean surfaces, with ${primaryColor} driving trust states, highlights, and CTA emphasis.
- Background: Use white, pale tint, and subtle gradient washes. Keep it clinically calm and premium.
- Text Colors: Headlines in dark slate, body in cool gray, trust accents in ${primaryColor}.
- Special: Use proof modules like certifications, routines, ingredient tables, result snapshots, dermatologist-style notes, or how-it-works steps.
- Social Proof: No fake reviews. Use proof-of-formulation, lab-style explanation blocks, usage steps, or concrete product evidence instead.
- CTA: Clean, reassuring, and low-friction. Pair strong CTA buttons with short trust copy.
- Icons: Use precise inline SVG icons such as shield, droplet, check, molecule, or routine-step markers.`,

    "Creator Storefront": `
DESIGN DIRECTION: Social-commerce storefront built from creator energy
- Typography: Use Google Font "Inter" with bold, expressive headlines and concise supporting copy. Keep rhythm tight and thumb-stopping.
- Layout: Layered cards, stacked reels-inspired sections, floating product shots, and mobile-first compositions that still feel premium on desktop.
- Effects: Gradient surfaces, playful overlaps, rounded-3xl panels, sticker-like badges, and motion-friendly framing.
- Hero Pattern: High-energy hero with stacked creator/product visuals, bold product promise, and CTA areas that feel like a polished commerce reel cover.
- Color Usage: Saturated gradients from ${primaryColor} to ${secondaryColor}, balanced by clean white or soft neutral content sections.
- Background: Use gradient transitions, floating cards, and section backgrounds that feel alive instead of flat.
- Text Colors: High-contrast white on gradient sections, dark charcoal on light sections, accents in ${primaryColor}.
- Special: Showcase supplied creative assets as a layered storefront, not a standard gallery. Use tags, captions, creator pull-outs, and commerce cues.
- Social Proof: Use creator asset captions, campaign outcomes, product moments, and real media placements instead of testimonials.
- CTA: Bold gradient CTA blocks with urgency, creator momentum, and product confidence.
- Icons: Use playful but polished inline SVG icons and badges; avoid generic enterprise iconography.`,

    "Launch Drop": `
DESIGN DIRECTION: Product-drop launch page with bold release energy
- Typography: Use Google Font "Inter" with punchy, high-contrast headlines. Use condensed-feeling spacing and short bursts of copy.
- Layout: Strong hero, bold asymmetry, drop-day announcement strips, statement cards, and launch-specific conversion moments.
- Effects: Contrast-heavy panels, angled image framing, bold highlight bars, countdown or availability-style chips, and kinetic gradient accents.
- Hero Pattern: Dark or high-contrast launch hero with a floating product card, sharp headline, and CTA stack that feels like a release event.
- Color Usage: Deep dark bases with ${primaryColor} and ${secondaryColor} used for urgency, highlights, and launch accents.
- Background: Use dark canvas sections mixed with warm accent hits, gradient glows, and merch-drop energy.
- Text Colors: White on dark launch surfaces, charcoal on supporting light sections, accent text in ${primaryColor} or ${secondaryColor}.
- Special: Use modules like release notes, limited-edition features, collection breakdowns, bundle callouts, or what-makes-this-drop-special cards.
- Social Proof: Avoid testimonials. Use proof-of-drop elements like creator assets, launch messaging, product shots, collection visuals, or availability cues.
- CTA: Loud, direct, and release-focused with supportive stock, shipping, or launch-time microcopy.
- Icons: Use bold inline SVG icons, status chips, and accent marks with strong contrast.`,

    "Tactile Ritual": `
DESIGN DIRECTION: Warm, sensory product storytelling with crafted calm
- Typography: Use Google Font "Cormorant Garamond" or "Playfair Display" for headlines and "Inter" for body text. The tone should feel intimate and elevated.
- Layout: Flowing sections, soft asymmetry, rounded forms, and generous spacing that lets ingredients, textures, or rituals breathe.
- Effects: Creamy gradients, warm shadows, rounded containers, and soft spotlight moments around product imagery.
- Hero Pattern: Warm centered or offset hero with the product in a tactile frame, plus ingredient notes or ritual cues surrounding it.
- Color Usage: Cream, sand, amber, clay, and warm neutrals, with ${primaryColor} as the guiding accent for buttons and highlighted details.
- Background: Use layered warm surfaces, gentle tonal shifts, and occasional organic divider shapes.
- Text Colors: Rich browns or warm charcoal for headlines, softened brown/slate for body, accent in ${primaryColor}.
- Special: Add ingredient story blocks, sensory notes, texture cues, care ritual steps, or material craftsmanship sections.
- Social Proof: Use product-making evidence, ingredient transparency, behind-the-scenes cues, or creative captions instead of testimonials.
- CTA: Reassuring and warm, with rounded buttons and intimate supporting copy.
- Icons: Use organic inline SVG icons such as leaf, flame, drop, grain, or handcrafted detail marks.`,

    "Midnight Pulse": `
DESIGN DIRECTION: Dark premium product stage with cinematic glow
- Typography: Use Google Font "Inter" with high-contrast weight and slightly tighter tracking. Headlines should feel expensive, not gamer-ish.
- Layout: Dark layered panels, spotlighted product frames, neon-edged accents, and moody negative space.
- Effects: Glows, reflective surfaces, subtle grid textures, and luminous borders that frame the product without overwhelming it.
- Hero Pattern: Dark immersive hero with a spotlighted product visual, glowing accent text, and compact proof chips near the CTA.
- Color Usage: Near-black backgrounds with ${primaryColor} and ${secondaryColor} driving glow, edge light, and small high-intensity detail moments.
- Background: Use dark tonal gradients, subtle texture, and premium contrast blocks instead of flat black.
- Text Colors: Bright white for primary copy, cool gray for supporting text, accent in ${primaryColor} or ${secondaryColor}.
- Special: Use spec cards, collector-detail callouts, premium feature grids, or technical spotlight modules.
- Social Proof: Use product evidence, spec callouts, creator asset crops, or launch visuals rather than fake customer praise.
- CTA: High-contrast, luminous, and premium. Make the CTA block feel like the final spotlight moment.
- Icons: Use sleek inline SVG icons with glow-friendly strokes and minimal fill.`,

    "Editorial Luxe": `
DESIGN DIRECTION: High-fashion editorial product campaign
- Follow the same art direction as "Editorial Spotlight" with premium whitespace, dramatic typography, and product-led storytelling.`,

    "Clinical Clean": `
DESIGN DIRECTION: Evidence-led product trust with clean clinical authority
- Follow the same art direction as "Clinical Conversion" with trust modules, clean spacing, and proof-driven product presentation.`,

    "Story Reel": `
DESIGN DIRECTION: Social-commerce storefront built from creator energy
- Follow the same art direction as "Creator Storefront" with layered creator assets, scrollable energy, and product-led commerce framing.`,

    "Bold Startup": `
DESIGN DIRECTION: Product-drop launch page with bold release energy
- Follow the same art direction as "Launch Drop". Keep it product-first and avoid generic SaaS startup motifs.`,

    "Warm Organic": `
DESIGN DIRECTION: Warm, sensory product storytelling with crafted calm
- Follow the same art direction as "Tactile Ritual" with ingredient storytelling, warm palettes, and tactile product framing.`,

    "Neon Night": `
DESIGN DIRECTION: Dark premium product stage with cinematic glow
- Follow the same art direction as "Midnight Pulse" with moody contrast, premium glow, and product spotlight composition.`,
  };

  return templateDesigns[template] || templateDesigns["Product Spotlight"];
}

function buildSectionDirective(sectionType: string): string {
  const sectionDirectives: Record<string, string> = {
    hero: `Make the hero feel like the brand's main stage moment. Pair a sharp statement of product aim with a premium arrangement of the strongest product or creative assets.`,
    "creative-showcase": `This section must showcase every creative asset that exists for the project. Use image mosaics, floating cards, and motion panels so the asset usage feels intentional and beautiful.`,
    "product-aim": `Focus on what the product is for, who it is for, and why it exists. Use real brand language and avoid hype.`,
    "design-highlights": `Lean into expressive art direction, playful composition, design details, and product personality. This is the fun visual playground section.`,
    "search-presence": `Write clean, SEO-aware supporting copy with real product language, natural keyword usage, and descriptive subheadings. No fake claims, no fluff.`,
    cta: `Build a bottom-of-page enquiry section with a real form that sends leads into the app CRM. Include name, email, phone (optional), and message (optional).`,
    features: `Use feature cards to explain the product's strongest qualities with real supporting visuals and copy.`,
    "how-it-works": `Explain the product journey or workflow in a grounded, easy-to-scan way using real information.`,
    "social-proof": `Do NOT use testimonials or reviews. Turn this into a proof-of-work or brand-evidence section using real creative assets, product visuals, and concrete positioning.`,
    pricing: `Do NOT create pricing tables unless pricing is explicitly provided. Use this section for value framing or a before/after transformation narrative grounded in real product information.`,
    footer: `Keep it minimal and brand-led. No heavy navigation, no legal link farms, and no generic corporate footer patterns.`,
  };

  return sectionDirectives[sectionType] || "Keep the section visual, product-focused, and grounded in real brand information.";
}

export async function POST(request: NextRequest) {
  try {
    const {
      brandData,
      template,
      preferences,
      model: modelId,
      sectionOnly,
      sectionType,
      sectionContext,
      analyticsPixels,
      productImages,
      generatedAssets,
      creativeAssets,
    } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });
    const images: string[] = productImages || brandData?.uploaded_images || [];
    const brandColors: string[] = brandData?.colors || [];
    const primaryColor = brandColors?.[0] || "#6366f1";
    const secondaryColor = brandColors?.[1] || "#ec4899";
    const projectCreatives: CreativeAssetInput[] = Array.isArray(creativeAssets) ? creativeAssets : [];

    // --- Single section regeneration ---
    if (sectionOnly && sectionType) {
      const sectionPrompt = `You are a world-class landing page designer creating award-winning, conversion-optimized web pages. Regenerate ONLY the "${sectionType}" section.

Brand Information:
${JSON.stringify(brandData, null, 2)}

${buildProductImageInstructions(images)}
${buildCreativeAssetInstructions(projectCreatives)}
${buildGeneratedImageInstructions(generatedAssets)}

Section Type: ${sectionType}
Template Style: ${template || "Product Spotlight"}
${buildDesignSystemPrompt(template || "Product Spotlight", brandColors)}

${sectionContext ? `Context about the full page: ${sectionContext}` : ""}
${preferences ? `Additional Preferences: ${preferences}` : ""}

DESIGN EXCELLENCE REQUIREMENTS:
1. Use Tailwind CSS classes (Tailwind CDN is loaded). Google Fonts are loaded: Inter (sans-serif) and Playfair Display (serif).
2. Use ACTUAL brand color hex values in Tailwind arbitrary classes like bg-[${primaryColor}], text-[${primaryColor}], border-[${primaryColor}], etc.
3. DO NOT use generic Tailwind color names like bg-pink-500 or text-blue-600. ALWAYS use the exact hex values with arbitrary value syntax.
4. Return a single complete section wrapped in a <section data-section-type="${sectionType}"> tag
5. Make it fully responsive with mobile-first approach
6. If it's a form/CTA section: the form must POST to "/api/leads" with name, email, phone, and an optional message field. Make it feel like a high-intent enquiry form that routes into the app CRM.
7. ${images.length > 0 ? "Use the {{PRODUCT_IMAGE_N}} and {{CREATIVE_N}} placeholder tokens provided — NEVER write actual URLs, they will be replaced automatically" : "Use https://placehold.co/600x400/hex/white format with brand colors (hex digits ONLY, no # symbol, e.g. placehold.co/600x400/6366f1/white)"}
8. Add micro-interactions: hover:scale-105, hover:shadow-xl, transition-all duration-300
9. Use modern spacing: py-20 to py-32 for sections, generous padding
10. Include inline SVG decorative elements: icons, shapes, dividers — do NOT rely on external icon libraries
11. All text must have proper contrast ratios — light text on dark backgrounds, dark text on light backgrounds
12. NEVER use fake testimonials, fake reviews, star ratings, fake customer counts, made-up logos, or invented social proof.
13. NEVER build a link-heavy website nav or footer. This is a product showcase landing page, not a generic corporate site.
14. Use semantic headings and copy that naturally supports SEO around the product, audience, and use-case.
15. Section-specific direction: ${buildSectionDirective(sectionType)}

Return ONLY the HTML section element. No markdown. No code fences.`;

      const result = await model.generateContent(sectionPrompt);
      let html = result.response.text();
      html = html.replace(/```html\n?/g, "").replace(/```\n?/g, "").trim();
      html = replaceImageTokens(html, images, projectCreatives, generatedAssets);
      html = addImageFallbacks(html, primaryColor, secondaryColor);

      return NextResponse.json({ html, sectionType });
    }

    // --- Full page generation with premium design ---
    const prompt = `You are a world-class landing page designer who creates STUNNING, award-winning, high-converting landing pages. Your designs rival Stripe, Linear, Vercel, and Apple.

Brand Information:
${JSON.stringify(brandData, null, 2)}

${buildProductImageInstructions(images)}
${buildCreativeAssetInstructions(projectCreatives)}
${buildGeneratedImageInstructions(generatedAssets)}

Template Style: ${template || "Product Spotlight"}
${buildDesignSystemPrompt(template || "Product Spotlight", brandColors)}

${preferences ? `Additional Preferences: ${preferences}` : ""}

COLOR SYSTEM — CRITICAL:
Primary brand color: ${primaryColor}
Secondary brand color: ${secondaryColor}
- ALWAYS use exact hex values with Tailwind arbitrary value syntax: bg-[${primaryColor}], text-[${primaryColor}], border-[${primaryColor}], from-[${primaryColor}], to-[${secondaryColor}], shadow-[${primaryColor}]/25, ring-[${primaryColor}]
- NEVER use generic Tailwind colors like bg-pink-500, text-blue-600, etc. for brand elements
- For neutral text/backgrounds, you may use: text-white, text-gray-600, text-gray-900, bg-white, bg-gray-50, bg-slate-950, etc.
- Create tints using opacity: bg-[${primaryColor}]/5, bg-[${primaryColor}]/10, bg-[${primaryColor}]/20
- Gradient example: bg-gradient-to-r from-[${primaryColor}] to-[${secondaryColor}]

TYPOGRAPHY SYSTEM:
- Google Fonts "Inter" and "Playfair Display" are loaded via <link> in the page <head>
- For sans-serif body: font-family: 'Inter', system-ui, sans-serif (default, applied to body)
- For serif display headlines: style="font-family: 'Playfair Display', Georgia, serif"
- Hero headline: text-5xl md:text-7xl font-black tracking-tight leading-[1.1]
- Section headline: text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight
- Section label/eyebrow: text-sm font-semibold uppercase tracking-[0.15em] text-[${primaryColor}]
- Body text: text-lg text-gray-600 leading-relaxed (or text-gray-300 on dark backgrounds)
- Card title: text-xl font-bold
- Small/meta text: text-sm text-gray-500

INLINE SVG ICONS — REQUIRED:
- Do NOT use external icon libraries or Font Awesome
- Use inline <svg> elements for ALL icons with these styles:
  * Feature icons: <svg class="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="${primaryColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  * Small UI icons (arrows, checks): <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
  * Decorative shapes: Use <svg> with gradient <defs> for background shapes
- Common icon paths to use:
  * Checkmark: <path d="M5 13l4 4L19 7"/>
  * Arrow right: <path d="M5 12h14M12 5l7 7-7 7"/>
  * Star: <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14 2 9.27l6.91-1.01L12 2z" fill="currentColor"/>
  * Shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  * Lightning: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
  * Heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  * Users: <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  * Chart/analytics: <path d="M18 20V10M12 20V4M6 20v-6"/>

STRICT CONTENT RULES:
- This landing page is a PRODUCT SHOWCASE and SEO BOOSTER, not a generic corporate website.
- NEVER use testimonials, reviews, star ratings, fake customer quotes, fake brand logos, fake counters, or invented case studies.
- NEVER add navigation menus, footer link farms, legal link columns, newsletter signups, or placeholder marketing fluff.
- NEVER invent pricing, discounts, awards, statistics, or guarantees that were not supplied in the brand data.
- Use real product language, real creative assets, and real brand positioning only.
- Use semantic HTML structure with one clear H1 and descriptive H2/H3 hierarchy for search visibility.
- Alt text, section copy, and headings should naturally include the product name, audience, and use-case language from the brand data.

GENERATE EXACTLY 6 SECTIONS with data-section-type attributes:

1. <section data-section-type="hero"> — SHOWSTOPPER HERO
   - Dramatic headline about the PRODUCT AIM, vision, or transformation
   - Compelling subheadline (text-xl max-w-3xl)
   - Two buttons maximum: primary enquiry CTA + secondary scroll CTA. No nav links.
   - ${images.length > 0 || projectCreatives.length > 0 ? "Feature the strongest product or creative asset prominently using {{PRODUCT_IMAGE_1}} or {{CREATIVE_1}} tokens with premium framing, motion, glow, and layered composition. You MUST include at least one <img> tag with a token." : "Use abstract gradient shapes or mesh gradient background using inline SVGs."}
   - Add floating decorative elements: inline SVG gradient circles, geometric shapes, layered frames
   - Minimum height: min-h-[90vh] with flex centering
   - Make it feel bold, editorial, and memorable

2. <section data-section-type="creative-showcase"> — REAL ASSET SHOWCASE
   - This section MUST include every creative asset provided from the creatives page
   - Use a premium gallery composition: editorial collage, staggered masonry, reel strip, floating stack, device wall, or art-directed grid
   - Image creatives: <img loading="lazy" ...>
   - Video creatives: <video autoplay muted loop playsinline ...>
   - Add concise captions using the real creative headline / primary text / CTA
   - Make the section feel playful, skillful, and design-forward

3. <section data-section-type="product-aim"> — PRODUCT AIM / BRAND NARRATIVE
   - Explain what the product is, why it exists, and who it is for
   - Use 3-4 rich content blocks or a layered narrative layout
   - Ground all copy in the actual brand data, value proposition, target audience, and product description
   - No fake metrics, no fake customer proof

4. <section data-section-type="design-highlights"> — DESIGN PLAYGROUND / SIGNATURE DETAILS
   - Create the "fun design" section with expressive composition and movement
   - Use bento cards, overlapping panels, oversized typography, orbiting badges, or layered frames
   - Showcase product features, brand style, mood, and visual language with real assets or uploaded product imagery
   - Use inline SVG accents, gradients, and playful motion cues

5. <section data-section-type="search-presence"> — SEO-READY DISCOVERY COPY
   - Build an SEO-supportive section with semantic headings and descriptive copy blocks or grounded FAQs
   - Use natural keyword phrasing around the product, audience, industry, and core use-cases
   - Include scannable subheads and concrete language that helps search engines understand the product
   - No fake review snippets, no made-up comparisons, no keyword stuffing

6. <section data-section-type="cta"> — ENQUIRY CTA / CRM CAPTURE
   - Dramatic background: bg-gradient-to-br from-[${primaryColor}] to-[${secondaryColor}] (or dark: bg-[#0f172a])
   - Compelling headline (text-3xl md:text-5xl font-bold text-white) inviting the visitor to enquire or request access
   - Subheadline explaining what happens next and why the enquiry matters
   - FORM with method="POST" action="/api/leads":
     * Name input: <input type="text" name="name" placeholder="Your full name" required class="w-full rounded-xl border-0 bg-white/10 backdrop-blur-sm text-white placeholder-white/50 px-5 py-4 text-lg focus:ring-2 focus:ring-white/30 focus:outline-none">
     * Email input: <input type="email" name="email" placeholder="your@email.com" required class="w-full rounded-xl border-0 bg-white/10 backdrop-blur-sm text-white placeholder-white/50 px-5 py-4 text-lg focus:ring-2 focus:ring-white/30 focus:outline-none">
     * Phone input: <input type="tel" name="phone" placeholder="Phone number" class="w-full rounded-xl border-0 bg-white/10 backdrop-blur-sm text-white placeholder-white/50 px-5 py-4 text-lg focus:ring-2 focus:ring-white/30 focus:outline-none">
     * Optional message field: <textarea name="message" placeholder="Tell us what you're looking for" class="w-full rounded-2xl border-0 bg-white/10 backdrop-blur-sm text-white placeholder-white/50 px-5 py-4 text-base focus:ring-2 focus:ring-white/30 focus:outline-none min-h-[140px]"></textarea>
     * Submit button: <button type="submit" class="w-full md:w-auto bg-white text-[${primaryColor}] font-bold text-lg px-10 py-4 rounded-xl hover:bg-gray-100 hover:scale-105 transition-all duration-300 shadow-xl">Send Enquiry</button>
   - Form layout: max-w-xl mx-auto, flex flex-col gap-4
   - Add a small reassurance row below the form:
     * Inline SVG mail icon + "We'll reply by email"
     * Inline SVG check icon + "No fake waitlist theatrics"
     * Inline SVG arrow/check icon + "Enquiries go straight into the team CRM queue"
   - Add decorative floating shapes (inline SVG circles with opacity-10)

CRITICAL DESIGN REQUIREMENTS:
1. Use Tailwind CSS classes only (CDN loaded). Google Fonts loaded: Inter + Playfair Display.
2. ALWAYS use exact brand color hex values with arbitrary Tailwind syntax: bg-[${primaryColor}], text-[${secondaryColor}], etc.
3. Each section is INDEPENDENTLY styled — no CSS dependencies between sections
4. FULLY RESPONSIVE: mobile-first, test at 375px, 768px, 1280px breakpoints
5. ${images.length > 0 || projectCreatives.length > 0 ? "Use ALL provided {{PRODUCT_IMAGE_N}}, {{CREATIVE_N}}, and {{GENERATED_*}} placeholder tokens in <img> tags. NEVER write actual URLs. No fake placeholder campaigns." : "Use https://placehold.co/WxH/hex/white (hex digits ONLY, no # symbol, e.g. placehold.co/600x400/6366f1/white) for image placeholders"}
6. INLINE SVG for ALL icons — no external icon libraries, no Font Awesome, no emoji for functional icons
7. PREMIUM WHITESPACE: py-24 lg:py-32 for sections, generous internal padding
8. SMOOTH INTERACTIONS: transition-all duration-300 on all interactive elements, hover:scale-[1.02] on cards
9. Use overflow-hidden on sections to contain decorative elements
10. All images must have loading="lazy" and descriptive alt text
11. PROPER TEXT CONTRAST: Always ensure text is readable against its background
12. Use max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 for consistent content width
13. The CTA form MUST work for lead capture — proper input names (name, email, phone, message), method="POST", action="/api/leads"
14. This page should feel like a cinematic brand landing page that showcases the product aim, design taste, and real creative output.
15. Avoid generic SaaS cliches. No dashboards for the sake of it unless the brand is actually software.

Return ONLY the HTML (all 6 sections concatenated). No <html>, <head>, or <body> tags. No markdown. No code fences. Start directly with the first <section> tag.`;

    const result = await model.generateContent(prompt);
    let html = result.response.text();
    html = html.replace(/```html\n?/g, "").replace(/```\n?/g, "").trim();

    // --- Post-process: replace image placeholder tokens with real URLs ---
    html = replaceImageTokens(html, images, projectCreatives, generatedAssets);

    // --- Post-process: inject SVG assets into the generated HTML ---
    const svgAssets = generatedAssets
      ? (Object.fromEntries(
          Object.entries(generatedAssets)
            .filter(([k, v]) => k.startsWith("svg-") && typeof v === "string")
        ) as Record<string, string>)
      : null;
    if (svgAssets && Object.keys(svgAssets).length > 0) {
      html = injectSVGAssets(html, svgAssets);
    }

    // --- Post-process: add image fallback handlers for broken/missing images ---
    html = addImageFallbacks(html, primaryColor, secondaryColor);

    // --- Generate SEO metadata ---
    const seoPrompt = `Generate SEO metadata for a landing page.

Brand: ${brandData?.business_name || "Brand"}
Industry: ${brandData?.industry || ""}
Product: ${brandData?.product_description || ""}
Target Audience: ${brandData?.target_audience || ""}

Focus on search intent around the product aim, audience, and use-cases.
Do NOT mention fake reviews, ratings, or unsupported claims.

Return JSON:
{
  "title": "SEO-optimized page title (50-60 chars)",
  "description": "Meta description (150-160 chars)",
  "og_title": "Open Graph title",
  "og_description": "Open Graph description",
  "og_image_alt": "Description of what the OG image should show",
  "keywords": "comma, separated, keywords",
  "structured_data": {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "...",
    "description": "...",
    "brand": { "@type": "Brand", "name": "..." }
  }
}

Return ONLY JSON, no markdown.`;

    let metaData: Record<string, unknown> = {};
    try {
      const seoResult = await model.generateContent(seoPrompt);
      const seoText = seoResult.response.text();
      const cleanedSeo = seoText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      metaData = JSON.parse(cleanedSeo);
    } catch {
      metaData = {
        title: `${brandData?.business_name || "Brand"} | ${brandData?.industry || "Landing Page"}`,
        description: brandData?.product_description?.slice(0, 160) || "",
      };
    }

    // --- Inject analytics pixels if provided ---
    let analyticsSnippet = "";
    if (analyticsPixels) {
      if (analyticsPixels.metaPixelId) {
        analyticsSnippet += `
<!-- Meta Pixel Code -->
<script>
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${analyticsPixels.metaPixelId}');
fbq('track', 'PageView');
</script>
<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${analyticsPixels.metaPixelId}&ev=PageView&noscript=1"/></noscript>
<!-- End Meta Pixel Code -->\n`;
      }

      if (analyticsPixels.ga4Id) {
        analyticsSnippet += `
<!-- Google Analytics 4 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${analyticsPixels.ga4Id}"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${analyticsPixels.ga4Id}');
</script>
<!-- End GA4 -->\n`;
      }

      if (analyticsPixels.tiktokPixelId) {
        analyticsSnippet += `
<!-- TikTok Pixel Code -->
<script>
!function (w, d, t) {
w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
ttq.load('${analyticsPixels.tiktokPixelId}');
ttq.page();
}(window, document, 'ttq');
</script>
<!-- End TikTok Pixel Code -->\n`;
      }
    }

    return NextResponse.json({
      html,
      metaData,
      analyticsSnippet,
    });
  } catch (error) {
    console.error("Landing page generation error:", error);
    return NextResponse.json({ error: "Generation failed" }, { status: 500 });
  }
}
