"use client";

export type LandingEditorSection = {
  type: string;
  html: string;
};

export type LandingMetaState = {
  title?: string;
  description?: string;
  og_title?: string;
  og_description?: string;
  og_image_alt?: string;
  keywords?: string;
  structured_data?: Record<string, unknown> | string;
  [key: string]: unknown;
};

export type LandingEditorTheme = {
  name: string;
  primary: string;
  secondary: string;
  bg: string;
  text: string;
};

export type EditorSelection = {
  sectionIndex: number;
  path: number[];
};

export type EditorLayerNode = {
  path: number[];
  tagName: string;
  label: string;
  className: string;
  childCount: number;
  children: EditorLayerNode[];
};

export type EditorElementSnapshot = {
  path: number[];
  tagName: string;
  label: string;
  textContent: string;
  className: string;
  childCount: number;
  canEditText: boolean;
  attributes: Record<string, string>;
  inlineStyles: Record<string, string>;
};

const EDITOR_BRIDGE_MESSAGE = "equator:landing-editor-selection";

const INLINE_STYLE_KEYS = [
  "color",
  "background",
  "background-color",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-align",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "gap",
  "border-radius",
  "width",
  "max-width",
  "min-height",
  "display",
  "justify-content",
  "align-items",
];

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeHtmlAttribute(value: string): string {
  return escapeHtml(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function parseDocument(markup: string): Document | null {
  if (typeof window === "undefined") return null;
  return new DOMParser().parseFromString(markup, "text/html");
}

function ensureSectionRoot(doc: Document, section: LandingEditorSection): HTMLElement | null {
  const firstElement = doc.body.firstElementChild as HTMLElement | null;

  if (firstElement && doc.body.childElementCount === 1) {
    if (!firstElement.hasAttribute("data-section-type")) {
      firstElement.setAttribute("data-section-type", section.type);
    }
    return firstElement;
  }

  const wrapper = doc.createElement("section");
  wrapper.setAttribute("data-section-type", section.type);
  wrapper.innerHTML = section.html;
  return wrapper;
}

function getElementChildren(element: Element): HTMLElement[] {
  return Array.from(element.children) as HTMLElement[];
}

function findNodeByPath(root: HTMLElement, path: number[]): HTMLElement | null {
  let current: HTMLElement | null = root;

  for (const index of path) {
    if (!current) return null;
    current = getElementChildren(current)[index] ?? null;
  }

  return current;
}

function toTagName(element: HTMLElement): string {
  return element.tagName.toLowerCase();
}

function buildElementLabel(element: HTMLElement): string {
  const sectionType = element.getAttribute("data-section-type");
  const text = element.textContent?.replace(/\s+/g, " ").trim();
  const src = element.getAttribute("src");
  const href = element.getAttribute("href");
  const alt = element.getAttribute("alt");
  const ariaLabel = element.getAttribute("aria-label");
  const id = element.getAttribute("id");

  if (sectionType && toTagName(element) === "section") {
    return sectionType.replaceAll("-", " ");
  }

  if (ariaLabel) return ariaLabel;
  if (alt) return alt;
  if (text) return text.slice(0, 42);
  if (src) return src.slice(0, 42);
  if (href) return href.slice(0, 42);
  if (id) return `#${id}`;

  return toTagName(element);
}

function readInlineStyles(element: HTMLElement): Record<string, string> {
  return Object.fromEntries(
    INLINE_STYLE_KEYS.map((key) => [key, element.style.getPropertyValue(key).trim()]).filter(([, value]) => Boolean(value))
  );
}

function describeElement(element: HTMLElement, path: number[]): EditorElementSnapshot {
  return {
    path,
    tagName: toTagName(element),
    label: buildElementLabel(element),
    textContent: element.textContent?.trim() ?? "",
    className: element.className,
    childCount: element.childElementCount,
    canEditText: element.childElementCount === 0 && !["img", "video"].includes(toTagName(element)),
    attributes: Object.fromEntries(
      Array.from(element.attributes)
        .filter((attribute) => !attribute.name.startsWith("data-eq-"))
        .map((attribute) => [attribute.name, attribute.value])
    ),
    inlineStyles: readInlineStyles(element),
  };
}

function createLayerNode(element: HTMLElement, path: number[]): EditorLayerNode {
  const children = getElementChildren(element).map((child, index) => createLayerNode(child, [...path, index]));

  return {
    path,
    tagName: toTagName(element),
    label: buildElementLabel(element),
    className: element.className,
    childCount: children.length,
    children,
  };
}

function annotateElement(
  element: HTMLElement,
  path: number[],
  sectionIndex: number,
  selectedPath: string | null
): void {
  const serializedPath = pathToString(path);

  element.setAttribute("data-eq-path", serializedPath);
  element.setAttribute("data-eq-section-index", String(sectionIndex));
  element.setAttribute("data-eq-tag", toTagName(element));

  if (selectedPath === serializedPath) {
    element.setAttribute("data-eq-selected", "true");
  } else {
    element.removeAttribute("data-eq-selected");
  }

  getElementChildren(element).forEach((child, index) => annotateElement(child, [...path, index], sectionIndex, selectedPath));
}

export function pathToString(path: number[]): string {
  return path.length === 0 ? "root" : path.join(".");
}

export function stringToPath(value: string): number[] {
  if (!value || value === "root") return [];

  return value
    .split(".")
    .map((part) => Number(part))
    .filter((part) => Number.isInteger(part) && part >= 0);
}

export function buildColorThemeCss(theme: LandingEditorTheme): string {
  return `
    [data-section-type] .bg-primary,
    [data-section-type] [class*="bg-pink"],
    [data-section-type] [class*="bg-rose"],
    [data-section-type] [class*="bg-blue"],
    [data-section-type] [class*="bg-violet"],
    [data-section-type] [class*="bg-teal"] {
      background-color: ${theme.primary} !important;
    }

    [data-section-type] .text-primary,
    [data-section-type] [class*="text-pink"],
    [data-section-type] [class*="text-rose"] {
      color: ${theme.primary} !important;
    }

    [data-section-type] button,
    [data-section-type] [class*="btn"] {
      background-color: ${theme.primary} !important;
    }
  `;
}

export function applyColorTheme(html: string, theme: LandingEditorTheme): string {
  return `<style>${buildColorThemeCss(theme)}</style>${html}`;
}

export function stripScriptsForPreview(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
}

export function annotateSectionsForPreview(
  sections: LandingEditorSection[],
  selection: EditorSelection | null
): string {
  if (typeof window === "undefined") {
    return stripScriptsForPreview(sections.map((section) => section.html).join("\n\n"));
  }

  return sections
    .map((section, sectionIndex) => {
      const doc = parseDocument(section.html);
      if (!doc) return stripScriptsForPreview(section.html);

      const root = ensureSectionRoot(doc, section);
      if (!root) return stripScriptsForPreview(section.html);

      annotateElement(
        root,
        [],
        sectionIndex,
        selection?.sectionIndex === sectionIndex ? pathToString(selection.path) : null
      );

      return stripScriptsForPreview(root.outerHTML);
    })
    .join("\n\n");
}

export function buildPreviewDocument({
  baseHref,
  bodyHtml,
  metaData,
  theme,
  enableEditorBridge = false,
}: {
  baseHref: string;
  bodyHtml: string;
  metaData?: LandingMetaState;
  theme?: LandingEditorTheme | null;
  enableEditorBridge?: boolean;
}): string {
  const structuredData = metaData?.structured_data
    ? typeof metaData.structured_data === "string"
      ? metaData.structured_data
      : JSON.stringify(metaData.structured_data)
    : null;

  const editorBridgeScript = enableEditorBridge
    ? `
      <script>
        (function () {
          var selector = "[data-eq-path]";
          var hovered = null;

          function clearHovered() {
            if (!hovered) return;
            hovered.removeAttribute("data-eq-hover");
            hovered = null;
          }

          document.addEventListener("mouseover", function (event) {
            var target = event.target instanceof Element ? event.target.closest(selector) : null;
            if (!target || target === hovered) return;
            clearHovered();
            hovered = target;
            hovered.setAttribute("data-eq-hover", "true");
          }, true);

          document.addEventListener("mouseout", function (event) {
            var related = event.relatedTarget instanceof Element ? event.relatedTarget.closest(selector) : null;
            if (related === hovered) return;
            clearHovered();
          }, true);

          document.addEventListener("click", function (event) {
            var target = event.target instanceof Element ? event.target.closest(selector) : null;
            if (!target) return;

            event.preventDefault();
            event.stopPropagation();

            window.parent.postMessage({
              type: "${EDITOR_BRIDGE_MESSAGE}",
              sectionIndex: Number(target.getAttribute("data-eq-section-index") || 0),
              path: target.getAttribute("data-eq-path") || "root"
            }, "*");
          }, true);

          document.addEventListener("submit", function (event) {
            event.preventDefault();
          }, true);
        })();
      </script>
    `
    : "";

  const themeCss = theme ? buildColorThemeCss(theme) : "";

  return `<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <base href="${escapeHtmlAttribute(baseHref)}" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&display=swap"
          rel="stylesheet"
        />
        <script src="https://cdn.tailwindcss.com"></script>
        ${metaData?.title ? `<title>${escapeHtml(String(metaData.title))}</title>` : ""}
        ${metaData?.description ? `<meta name="description" content="${escapeHtmlAttribute(String(metaData.description))}" />` : ""}
        ${metaData?.og_title ? `<meta property="og:title" content="${escapeHtmlAttribute(String(metaData.og_title))}" />` : ""}
        ${metaData?.og_description ? `<meta property="og:description" content="${escapeHtmlAttribute(String(metaData.og_description))}" />` : ""}
        ${metaData?.keywords ? `<meta name="keywords" content="${escapeHtmlAttribute(String(metaData.keywords))}" />` : ""}
        ${structuredData ? `<script type="application/ld+json">${structuredData}</script>` : ""}
        <style>
          * { box-sizing: border-box; }
          html { scroll-behavior: smooth; }
          body {
            margin: 0;
            font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            text-rendering: optimizeLegibility;
            background: #ffffff;
          }
          img { max-width: 100%; height: auto; }
          img[src=""] { display: none; }
          img:not([src]) { display: none; }
          section { position: relative; }
          .font-serif, [style*="Playfair"] { font-family: 'Playfair Display', Georgia, serif; }
          input, textarea, button, select { font-family: inherit; }
          input:focus, textarea:focus { outline: none; }
          .bg-clip-text { -webkit-background-clip: text; background-clip: text; }
          @keyframes float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-10px); }
          }
          .animate-float { animation: float 6s ease-in-out infinite; }
          [data-eq-path] {
            cursor: pointer;
            transition: outline-color 160ms ease, box-shadow 160ms ease;
          }
          [data-eq-hover="true"] {
            outline: 1px dashed rgba(236, 72, 153, 0.75);
            outline-offset: 2px;
          }
          [data-eq-selected="true"] {
            outline: 2px solid rgba(236, 72, 153, 0.95);
            outline-offset: 2px;
            box-shadow: 0 0 0 4px rgba(236, 72, 153, 0.12);
          }
          ${themeCss}
        </style>
      </head>
      <body>
        ${bodyHtml}
        ${editorBridgeScript}
      </body>
    </html>`;
}

export function getSectionLayerTree(section: LandingEditorSection): EditorLayerNode | null {
  const doc = parseDocument(section.html);
  if (!doc) return null;

  const root = ensureSectionRoot(doc, section);
  if (!root) return null;

  return createLayerNode(root, []);
}

export function inspectSectionElement(
  section: LandingEditorSection,
  path: number[]
): EditorElementSnapshot | null {
  const doc = parseDocument(section.html);
  if (!doc) return null;

  const root = ensureSectionRoot(doc, section);
  if (!root) return null;

  const node = findNodeByPath(root, path);
  if (!node) return null;

  return describeElement(node, path);
}

export function updateSectionElement(
  section: LandingEditorSection,
  path: number[],
  mutate: (element: HTMLElement, doc: Document) => void
): string {
  const doc = parseDocument(section.html);
  if (!doc) return section.html;

  const root = ensureSectionRoot(doc, section);
  if (!root) return section.html;

  const node = findNodeByPath(root, path);
  if (!node) return section.html;

  mutate(node, doc);
  return root.outerHTML;
}

export function duplicateSectionElement(section: LandingEditorSection, path: number[]): string {
  return updateSectionElement(section, path, (element) => {
    const clone = element.cloneNode(true);
    element.parentNode?.insertBefore(clone, element.nextSibling);
  });
}

export function removeSectionElement(section: LandingEditorSection, path: number[]): string {
  if (path.length === 0) return section.html;

  return updateSectionElement(section, path, (element) => {
    element.remove();
  });
}

export function updateElementText(section: LandingEditorSection, path: number[], value: string): string {
  return updateSectionElement(section, path, (element) => {
    element.textContent = value;
  });
}

export function updateElementAttribute(
  section: LandingEditorSection,
  path: number[],
  attribute: string,
  value: string
): string {
  return updateSectionElement(section, path, (element) => {
    if (!value.trim()) {
      element.removeAttribute(attribute);
      return;
    }

    element.setAttribute(attribute, value);
  });
}

export function updateElementClassName(section: LandingEditorSection, path: number[], value: string): string {
  return updateSectionElement(section, path, (element) => {
    if (!value.trim()) {
      element.removeAttribute("class");
      return;
    }

    element.setAttribute("class", value);
  });
}

export function updateElementStyle(
  section: LandingEditorSection,
  path: number[],
  property: string,
  value: string
): string {
  return updateSectionElement(section, path, (element) => {
    if (!value.trim()) {
      element.style.removeProperty(property);
      return;
    }

    element.style.setProperty(property, value);
  });
}

export function resetElementInlineStyles(section: LandingEditorSection, path: number[]): string {
  return updateSectionElement(section, path, (element) => {
    element.removeAttribute("style");
  });
}

export function getEditorBridgeMessageType(): string {
  return EDITOR_BRIDGE_MESSAGE;
}
