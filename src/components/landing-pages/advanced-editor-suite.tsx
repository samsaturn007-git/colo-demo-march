"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Layers3,
  Link2,
  MousePointer2,
  Paintbrush,
  RefreshCw,
  Trash2,
  Type,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  annotateSectionsForPreview,
  buildPreviewDocument,
  duplicateSectionElement,
  getEditorBridgeMessageType,
  getSectionLayerTree,
  inspectSectionElement,
  removeSectionElement,
  stringToPath,
  type EditorElementSnapshot,
  type EditorLayerNode,
  type LandingEditorSection,
  type LandingEditorTheme,
  type LandingMetaState,
  updateElementAttribute,
  updateElementClassName,
  updateElementStyle,
  updateElementText,
  resetElementInlineStyles,
} from "@/lib/landing-page-editor";

type PreviewMode = "desktop" | "tablet" | "mobile";

type AdvancedEditorSuiteProps = {
  sections: LandingEditorSection[];
  setSections: Dispatch<SetStateAction<LandingEditorSection[]>>;
  previewMode: PreviewMode;
  previewBase: string;
  pageTitle: string;
  setPageTitle: Dispatch<SetStateAction<string>>;
  metaData: LandingMetaState;
  setMetaData: Dispatch<SetStateAction<LandingMetaState>>;
  selectedColorTheme: LandingEditorTheme | null;
  regeneratingSection: string | null;
  onMoveSection: (index: number, direction: "up" | "down") => void;
  onDeleteSection: (index: number) => void;
  onDuplicateSection: (index: number) => void;
  onRegenerateSection: (sectionType: string) => void;
  onReplaceSectionsFromHtml: (html: string) => void;
};

type InspectorDraft = {
  textContent: string;
  href: string;
  src: string;
  alt: string;
  className: string;
  styles: Record<string, string>;
};

const STYLE_FIELDS: Array<{ key: string; label: string; placeholder: string }> = [
  { key: "color", label: "Text", placeholder: "#0f172a" },
  { key: "background-color", label: "Background", placeholder: "#ffffff" },
  { key: "font-size", label: "Font Size", placeholder: "56px" },
  { key: "font-weight", label: "Weight", placeholder: "700" },
  { key: "line-height", label: "Line Height", placeholder: "1.1" },
  { key: "letter-spacing", label: "Letter Spacing", placeholder: "-0.03em" },
  { key: "text-align", label: "Align", placeholder: "center" },
  { key: "padding", label: "Padding", placeholder: "24px 32px" },
  { key: "margin", label: "Margin", placeholder: "0 auto" },
  { key: "gap", label: "Gap", placeholder: "16px" },
  { key: "border-radius", label: "Radius", placeholder: "28px" },
  { key: "width", label: "Width", placeholder: "100%" },
  { key: "max-width", label: "Max Width", placeholder: "1200px" },
  { key: "min-height", label: "Min Height", placeholder: "420px" },
  { key: "display", label: "Display", placeholder: "grid" },
  { key: "justify-content", label: "Justify", placeholder: "space-between" },
  { key: "align-items", label: "Align Items", placeholder: "center" },
];

function buildInspectorDraft(snapshot: EditorElementSnapshot | null): InspectorDraft {
  return {
    textContent: snapshot?.canEditText ? snapshot.textContent : "",
    href: snapshot?.attributes.href ?? "",
    src: snapshot?.attributes.src ?? "",
    alt: snapshot?.attributes.alt ?? "",
    className: snapshot?.className ?? "",
    styles: Object.fromEntries(STYLE_FIELDS.map((field) => [field.key, snapshot?.inlineStyles[field.key] ?? ""])),
  };
}

function describeLayer(node: EditorLayerNode): string {
  const label = node.label.trim();
  return label && label !== node.tagName ? label : `<${node.tagName}>`;
}

function LayerTree({
  node,
  depth = 0,
  selectedPathKey,
  onSelect,
}: {
  node: EditorLayerNode;
  depth?: number;
  selectedPathKey: string;
  onSelect: (path: number[]) => void;
}) {
  const pathKey = node.path.length === 0 ? "root" : node.path.join(".");

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => onSelect(node.path)}
        className={cn(
          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition",
          selectedPathKey === pathKey
            ? "bg-pink-50 text-pink-700 ring-1 ring-pink-200 dark:bg-pink-500/10 dark:text-pink-200 dark:ring-pink-500/30"
            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70"
        )}
        style={{ paddingLeft: `${depth * 14 + 10}px` }}
      >
        <Layers3 className="h-3.5 w-3.5 flex-shrink-0" />
        <span className="truncate font-medium">{describeLayer(node)}</span>
        <span className="ml-auto rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.18em] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {node.tagName}
        </span>
      </button>

      {node.children.length > 0 && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <LayerTree
              key={`${pathKey}-${child.path.join(".") || "root"}`}
              node={child}
              depth={depth + 1}
              selectedPathKey={selectedPathKey}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AdvancedEditorSuite({
  sections,
  setSections,
  previewMode,
  previewBase,
  pageTitle,
  setPageTitle,
  metaData,
  setMetaData,
  selectedColorTheme,
  regeneratingSection,
  onMoveSection,
  onDeleteSection,
  onDuplicateSection,
  onRegenerateSection,
  onReplaceSectionsFromHtml,
}: AdvancedEditorSuiteProps) {
  const [activeTab, setActiveTab] = useState("studio");
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [selectedPath, setSelectedPath] = useState<number[]>([]);
  const [sectionCode, setSectionCode] = useState("");
  const [fullPageCode, setFullPageCode] = useState("");
  const [inspectorDraft, setInspectorDraft] = useState<InspectorDraft>(() => buildInspectorDraft(null));

  useEffect(() => {
    if (sections.length === 0) {
      setActiveSectionIndex(0);
      setSelectedPath([]);
      return;
    }

    if (activeSectionIndex >= sections.length) {
      setActiveSectionIndex(sections.length - 1);
      setSelectedPath([]);
    }
  }, [activeSectionIndex, sections.length]);

  const activeSection = sections[activeSectionIndex] ?? null;
  const selectedPathKey = selectedPath.length === 0 ? "root" : selectedPath.join(".");

  const assembledHtml = useMemo(() => sections.map((section) => section.html).join("\n\n"), [sections]);

  useEffect(() => {
    setFullPageCode(assembledHtml);
  }, [assembledHtml]);

  useEffect(() => {
    setSectionCode(activeSection?.html ?? "");
  }, [activeSection]);

  const previewMarkup = useMemo(
    () =>
      annotateSectionsForPreview(
        sections,
        activeSection ? { sectionIndex: activeSectionIndex, path: selectedPath } : null
      ),
    [activeSection, activeSectionIndex, sections, selectedPath]
  );

  const previewDocument = useMemo(
    () =>
      buildPreviewDocument({
        baseHref: previewBase,
        bodyHtml: previewMarkup,
        metaData,
        theme: selectedColorTheme,
        enableEditorBridge: true,
      }),
    [metaData, previewBase, previewMarkup, selectedColorTheme]
  );

  const layerTree = useMemo(() => (activeSection ? getSectionLayerTree(activeSection) : null), [activeSection]);

  const selectedSnapshot = useMemo(
    () => (activeSection ? inspectSectionElement(activeSection, selectedPath) : null),
    [activeSection, selectedPath]
  );

  useEffect(() => {
    setInspectorDraft(buildInspectorDraft(selectedSnapshot));
  }, [selectedSnapshot]);

  useEffect(() => {
    if (!selectedSnapshot) {
      setSelectedPath([]);
    }
  }, [selectedSnapshot]);

  useEffect(() => {
    const messageType = getEditorBridgeMessageType();

    function handleMessage(event: MessageEvent) {
      const payload = event.data as { type?: string; sectionIndex?: number; path?: string } | null;
      if (!payload || payload.type !== messageType) return;
      if (typeof payload.sectionIndex !== "number") return;
      if (payload.sectionIndex < 0 || payload.sectionIndex >= sections.length) return;

      setActiveSectionIndex(payload.sectionIndex);
      setSelectedPath(stringToPath(payload.path ?? "root"));
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sections.length]);

  function updateSectionHtml(nextHtml: string) {
    setSections((prev) => prev.map((section, index) => (index === activeSectionIndex ? { ...section, html: nextHtml } : section)));
  }

  function applyTextUpdate() {
    if (!activeSection || !selectedSnapshot?.canEditText) return;
    updateSectionHtml(updateElementText(activeSection, selectedPath, inspectorDraft.textContent));
  }

  function applyAttributeUpdates() {
    if (!activeSection || !selectedSnapshot) return;

    let nextHtml = activeSection.html;
    const sectionRef = { ...activeSection };

    if (selectedSnapshot.tagName === "a" || selectedSnapshot.attributes.href !== undefined) {
      sectionRef.html = nextHtml;
      nextHtml = updateElementAttribute(sectionRef, selectedPath, "href", inspectorDraft.href);
    }

    if (selectedSnapshot.tagName === "img" || selectedSnapshot.attributes.src !== undefined) {
      sectionRef.html = nextHtml;
      nextHtml = updateElementAttribute(sectionRef, selectedPath, "src", inspectorDraft.src);
      sectionRef.html = nextHtml;
      nextHtml = updateElementAttribute(sectionRef, selectedPath, "alt", inspectorDraft.alt);
    }

    sectionRef.html = nextHtml;
    nextHtml = updateElementClassName(sectionRef, selectedPath, inspectorDraft.className);
    updateSectionHtml(nextHtml);
  }

  function applyStyleUpdates() {
    if (!activeSection || !selectedSnapshot) return;

    let nextHtml = activeSection.html;

    for (const field of STYLE_FIELDS) {
      nextHtml = updateElementStyle({ ...activeSection, html: nextHtml }, selectedPath, field.key, inspectorDraft.styles[field.key] ?? "");
    }

    updateSectionHtml(nextHtml);
  }

  function handleDuplicateElement() {
    if (!activeSection || !selectedSnapshot || selectedPath.length === 0) return;
    updateSectionHtml(duplicateSectionElement(activeSection, selectedPath));
  }

  function handleDeleteElement() {
    if (!activeSection || !selectedSnapshot || selectedPath.length === 0) return;
    updateSectionHtml(removeSectionElement(activeSection, selectedPath));
    setSelectedPath(selectedPath.slice(0, -1));
  }

  function handleResetStyles() {
    if (!activeSection || !selectedSnapshot) return;
    updateSectionHtml(resetElementInlineStyles(activeSection, selectedPath));
  }

  const frameClassName =
    previewMode === "mobile"
      ? "w-[375px] h-[720px] rounded-[2rem] border-[6px] border-slate-900 shadow-2xl"
      : previewMode === "tablet"
        ? "w-[768px] h-[900px] rounded-[1.5rem] border-[6px] border-slate-900 shadow-2xl"
        : "h-[900px] w-full";

  const sectionCountLabel = `${sections.length} ${sections.length === 1 ? "section" : "sections"}`;
  const selectedElementLabel = selectedSnapshot ? describeLayer({
    path: selectedSnapshot.path,
    tagName: selectedSnapshot.tagName,
    label: selectedSnapshot.label,
    className: selectedSnapshot.className,
    childCount: selectedSnapshot.childCount,
    children: [],
  }) : "Nothing selected";

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
          <TabsTrigger value="studio" className="gap-2 rounded-lg">
            <MousePointer2 className="h-4 w-4" />
            Visual Studio
          </TabsTrigger>
          <TabsTrigger value="code" className="gap-2 rounded-lg">
            <Code2 className="h-4 w-4" />
            Code
          </TabsTrigger>
        </TabsList>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Badge variant="outline" className="rounded-full">
            {sectionCountLabel}
          </Badge>
          <Badge variant="outline" className="max-w-[280px] truncate rounded-full">
            {selectedElementLabel}
          </Badge>
        </div>
      </div>

      <TabsContent value="studio" className="mt-0">
        <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)_340px]">
          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/70">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Sections</p>
              <p className="mt-1 text-xs text-slate-500">Reorder the page structure and pick the section you want to inspect.</p>
            </div>

            <ScrollArea className="h-[820px]">
              <div className="space-y-3 p-3">
                {sections.map((section, index) => {
                  const isActive = index === activeSectionIndex;

                  return (
                    <div
                      key={`${section.type}-${index}`}
                      className={cn(
                        "rounded-2xl border p-3 transition",
                        isActive
                          ? "border-pink-200 bg-pink-50/60 shadow-sm dark:border-pink-500/30 dark:bg-pink-500/10"
                          : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionIndex(index);
                          setSelectedPath([]);
                        }}
                        className="w-full text-left"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold capitalize text-slate-900 dark:text-slate-100">
                              {section.type.replaceAll("-", " ")}
                            </p>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                              {section.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "Section content"}
                            </p>
                          </div>
                          <Badge variant="outline" className="rounded-full text-[10px] uppercase tracking-[0.18em]">
                            {index + 1}
                          </Badge>
                        </div>
                      </button>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => {
                            onMoveSection(index, "up");
                            setActiveSectionIndex((current) => {
                              if (current === index) return Math.max(0, current - 1);
                              if (current === index - 1) return current + 1;
                              return current;
                            });
                          }}
                          disabled={index === 0}
                          title="Move up"
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => {
                            onMoveSection(index, "down");
                            setActiveSectionIndex((current) => {
                              if (current === index) return current + 1;
                              if (current === index + 1) return current - 1;
                              return current;
                            });
                          }}
                          disabled={index === sections.length - 1}
                          title="Move down"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => {
                            onDuplicateSection(index);
                            setActiveSectionIndex((current) => (current > index ? current + 1 : current));
                          }}
                          title="Duplicate section"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => onRegenerateSection(section.type)}
                          disabled={regeneratingSection === section.type}
                          title="Regenerate section"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", regeneratingSection === section.type && "animate-spin")} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          onClick={() => {
                            onDeleteSection(index);
                            setSelectedPath([]);
                            setActiveSectionIndex((current) => {
                              if (current === index) return Math.max(0, current - 1);
                              if (current > index) return current - 1;
                              return current;
                            });
                          }}
                          title="Delete section"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}

                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Layers</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click inside the canvas or choose a node here to inspect and edit it.
                  </p>
                </div>

                {layerTree ? (
                  <LayerTree node={layerTree} selectedPathKey={selectedPathKey} onSelect={setSelectedPath} />
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
                    Section layers will appear here once the markup is ready.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-100/80 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Canvas</p>
                <p className="mt-1 text-xs text-slate-500">
                  Click any block, headline, button, image, or wrapper to edit it visually.
                </p>
              </div>
              <Badge variant="outline" className="rounded-full">
                {previewMode}
              </Badge>
            </div>

            <div className={cn("overflow-auto rounded-[28px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950", previewMode !== "desktop" && "flex justify-center bg-slate-200/70 px-6 py-8 dark:bg-slate-900")}>
              <iframe
                srcDoc={previewDocument}
                className={cn("border-0", frameClassName)}
                title="Landing page studio preview"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/70">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Inspector</p>
              <p className="mt-1 text-xs text-slate-500">
                Adjust content, attributes, styles, and page metadata without dropping into raw HTML.
              </p>
            </div>

            <ScrollArea className="h-[820px]">
              <div className="p-4">
                <Tabs defaultValue="content" className="space-y-4">
                  <TabsList className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
                    <TabsTrigger value="content" className="gap-2 rounded-lg">
                      <Type className="h-4 w-4" />
                      Content
                    </TabsTrigger>
                    <TabsTrigger value="design" className="gap-2 rounded-lg">
                      <Paintbrush className="h-4 w-4" />
                      Design
                    </TabsTrigger>
                    <TabsTrigger value="page" className="gap-2 rounded-lg">
                      <Layers3 className="h-4 w-4" />
                      Page
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="content" className="space-y-4">
                    {selectedSnapshot ? (
                      <>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-slate-900 capitalize dark:text-slate-100">
                                {selectedSnapshot.tagName}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">{selectedSnapshot.label}</p>
                            </div>
                            <Badge variant="outline" className="rounded-full">
                              {selectedSnapshot.childCount} children
                            </Badge>
                          </div>
                        </div>

                        {selectedSnapshot.canEditText && (
                          <div className="space-y-2">
                            <Label>Text Content</Label>
                            <Textarea
                              value={inspectorDraft.textContent}
                              onChange={(event) =>
                                setInspectorDraft((prev) => ({ ...prev, textContent: event.target.value }))
                              }
                              rows={5}
                              className="min-h-[120px]"
                            />
                            <Button type="button" variant="outline" className="w-full" onClick={applyTextUpdate}>
                              Apply Text
                            </Button>
                          </div>
                        )}

                        {(selectedSnapshot.tagName === "a" || selectedSnapshot.attributes.href !== undefined) && (
                          <div className="space-y-2">
                            <Label className="flex items-center gap-2">
                              <Link2 className="h-4 w-4" />
                              Link URL
                            </Label>
                            <Input
                              value={inspectorDraft.href}
                              onChange={(event) =>
                                setInspectorDraft((prev) => ({ ...prev, href: event.target.value }))
                              }
                              placeholder="https://example.com"
                            />
                          </div>
                        )}

                        {(selectedSnapshot.tagName === "img" || selectedSnapshot.attributes.src !== undefined) && (
                          <>
                            <div className="space-y-2">
                              <Label>Image Source</Label>
                              <Input
                                value={inspectorDraft.src}
                                onChange={(event) =>
                                  setInspectorDraft((prev) => ({ ...prev, src: event.target.value }))
                                }
                                placeholder="https://..."
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Alt Text</Label>
                              <Input
                                value={inspectorDraft.alt}
                                onChange={(event) =>
                                  setInspectorDraft((prev) => ({ ...prev, alt: event.target.value }))
                                }
                                placeholder="Describe the image"
                              />
                            </div>
                          </>
                        )}

                        <div className="space-y-2">
                          <Label>Classes</Label>
                          <Textarea
                            value={inspectorDraft.className}
                            onChange={(event) =>
                              setInspectorDraft((prev) => ({ ...prev, className: event.target.value }))
                            }
                            rows={4}
                            className="font-mono text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Button type="button" variant="outline" onClick={applyAttributeUpdates}>
                            Apply Attributes
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleDuplicateElement}
                            disabled={selectedPath.length === 0}
                          >
                            Duplicate
                          </Button>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          className="w-full text-rose-600 hover:text-rose-700"
                          onClick={handleDeleteElement}
                          disabled={selectedPath.length === 0}
                        >
                          Remove Selected Element
                        </Button>
                      </>
                    ) : (
                      <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
                        Select something on the canvas to edit it here.
                      </p>
                    )}
                  </TabsContent>

                  <TabsContent value="design" className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {STYLE_FIELDS.map((field) => (
                        <div key={field.key} className="space-y-2">
                          <Label>{field.label}</Label>
                          <Input
                            value={inspectorDraft.styles[field.key] ?? ""}
                            onChange={(event) =>
                              setInspectorDraft((prev) => ({
                                ...prev,
                                styles: {
                                  ...prev.styles,
                                  [field.key]: event.target.value,
                                },
                              }))
                            }
                            placeholder={field.placeholder}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Button type="button" variant="outline" onClick={applyStyleUpdates}>
                        Apply Styles
                      </Button>
                      <Button type="button" variant="outline" onClick={handleResetStyles}>
                        Clear Inline Styles
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="page" className="space-y-4">
                    <div className="space-y-2">
                      <Label>Landing Page Title</Label>
                      <Input value={pageTitle} onChange={(event) => setPageTitle(event.target.value)} placeholder="Product Showcase Landing Page" />
                    </div>

                    <div className="space-y-2">
                      <Label>SEO Title</Label>
                      <Input
                        value={String(metaData.title ?? "")}
                        onChange={(event) =>
                          setMetaData((prev) => ({ ...prev, title: event.target.value || undefined }))
                        }
                        placeholder="SEO title"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>SEO Description</Label>
                      <Textarea
                        value={String(metaData.description ?? "")}
                        onChange={(event) =>
                          setMetaData((prev) => ({ ...prev, description: event.target.value || undefined }))
                        }
                        rows={4}
                        placeholder="Meta description"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Keywords</Label>
                      <Textarea
                        value={String(metaData.keywords ?? "")}
                        onChange={(event) =>
                          setMetaData((prev) => ({ ...prev, keywords: event.target.value || undefined }))
                        }
                        rows={3}
                        placeholder="keyword one, keyword two"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Open Graph Title</Label>
                      <Input
                        value={String(metaData.og_title ?? "")}
                        onChange={(event) =>
                          setMetaData((prev) => ({ ...prev, og_title: event.target.value || undefined }))
                        }
                        placeholder="Social title"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Open Graph Description</Label>
                      <Textarea
                        value={String(metaData.og_description ?? "")}
                        onChange={(event) =>
                          setMetaData((prev) => ({ ...prev, og_description: event.target.value || undefined }))
                        }
                        rows={4}
                        placeholder="Social description"
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </ScrollArea>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="code" className="mt-0">
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Selected Section HTML</p>
              <p className="mt-1 text-xs text-slate-500">
                Keep this as the escape hatch for precision edits while the visual canvas stays primary.
              </p>
            </div>

            <Textarea
              value={sectionCode}
              onChange={(event) => setSectionCode(event.target.value)}
              className="min-h-[520px] font-mono text-xs"
              spellCheck={false}
            />

            <Button
              type="button"
              variant="outline"
              onClick={() => updateSectionHtml(sectionCode)}
              disabled={!activeSection}
            >
              Apply Section HTML
            </Button>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Full Page HTML</p>
              <p className="mt-1 text-xs text-slate-500">
                Replace the current section set in one move. Theme and metadata controls still apply separately.
              </p>
            </div>

            <Textarea
              value={fullPageCode}
              onChange={(event) => setFullPageCode(event.target.value)}
              className="min-h-[520px] font-mono text-xs"
              spellCheck={false}
            />

            <Button type="button" onClick={() => onReplaceSectionsFromHtml(fullPageCode)}>
              Replace Page HTML
            </Button>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
}
