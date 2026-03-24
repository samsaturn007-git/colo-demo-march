"use client";

import { forwardRef } from "react";
import { LogoIcon } from "./logo-icon";
import type { LogoTemplate } from "@/types";

interface LogoPreviewProps {
  template: LogoTemplate;
  projectName: string;
  scale?: number;
}

function logoMonogram(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const LogoPreview = forwardRef<HTMLDivElement, LogoPreviewProps>(
  function LogoPreview({ template: t, projectName, scale = 1 }, ref) {
    const mono = logoMonogram(projectName);

    const baseStyle: React.CSSProperties = {
      backgroundColor: t.backgroundColor,
      borderRadius: t.borderRadius,
      padding: t.padding * scale,
      borderWidth: t.borderWidth,
      borderStyle: t.borderWidth > 0 ? "solid" : "none",
      borderColor: t.borderColor,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 10 * scale,
      flexDirection: t.layout === "icon-top" || t.layout === "seal" || t.layout === "emblem" ? "column" : "row",
    };

    const textStyle: React.CSSProperties = {
      fontFamily: `"${t.fontFamily}", sans-serif`,
      fontWeight: t.fontWeight,
      fontSize: t.fontSize * scale,
      letterSpacing: t.letterSpacing * scale,
      color: t.textColor,
      lineHeight: 1.1,
      whiteSpace: "nowrap",
    };

    const taglineStyle: React.CSSProperties = {
      fontFamily: `"${t.fontFamily}", sans-serif`,
      fontWeight: 400,
      fontSize: (t.taglineFontSize || 11) * scale,
      letterSpacing: 1.5 * scale,
      color: t.textColor,
      opacity: 0.7,
      lineHeight: 1.2,
      textTransform: "uppercase" as const,
      whiteSpace: "nowrap",
      marginTop: 2 * scale,
    };

    if (t.layout === "wordmark") {
      return (
        <div ref={ref} style={baseStyle}>
          <div style={{ textAlign: "center" }}>
            <div style={textStyle}>{projectName}</div>
            {t.tagline && <div style={taglineStyle}>{t.tagline}</div>}
          </div>
        </div>
      );
    }

    if (t.layout === "monogram") {
      return (
        <div ref={ref} style={{ ...baseStyle, flexDirection: "column" }}>
          <div style={{ ...textStyle, fontSize: t.fontSize * 1.3 * scale }}>{mono}</div>
          {t.tagline && <div style={taglineStyle}>{t.tagline}</div>}
        </div>
      );
    }

    if (t.layout === "seal") {
      return (
        <div
          ref={ref}
          style={{
            ...baseStyle,
            borderRadius: 999,
            borderWidth: Math.max(t.borderWidth, 2),
            borderStyle: "solid",
            borderColor: t.borderColor || t.iconColor,
            flexDirection: "column",
            gap: 4 * scale,
            padding: t.padding * 1.2 * scale,
          }}
        >
          <LogoIcon name={t.icon} size={t.iconSize * scale} color={t.iconColor} />
          <div style={{ ...textStyle, fontSize: t.fontSize * 0.65 * scale, letterSpacing: Math.max(t.letterSpacing, 2) * scale, textTransform: "uppercase" }}>
            {projectName}
          </div>
          {t.tagline && <div style={{ ...taglineStyle, fontSize: (t.taglineFontSize || 9) * 0.85 * scale }}>{t.tagline}</div>}
        </div>
      );
    }

    if (t.layout === "emblem") {
      return (
        <div
          ref={ref}
          style={{
            ...baseStyle,
            flexDirection: "column",
            gap: 6 * scale,
          }}
        >
          <div
            style={{
              width: (t.iconSize + 20) * scale,
              height: (t.iconSize + 20) * scale,
              borderRadius: t.borderRadius * 0.6,
              backgroundColor: t.iconColor + "1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LogoIcon name={t.icon} size={t.iconSize * scale} color={t.iconColor} />
          </div>
          <div style={{ ...textStyle, textAlign: "center" }}>{projectName}</div>
          {t.tagline && <div style={taglineStyle}>{t.tagline}</div>}
        </div>
      );
    }

    // icon-left and icon-top
    return (
      <div ref={ref} style={baseStyle}>
        <LogoIcon name={t.icon} size={t.iconSize * scale} color={t.iconColor} />
        <div style={{ textAlign: t.layout === "icon-top" ? "center" : "left" }}>
          <div style={textStyle}>{projectName}</div>
          {t.tagline && <div style={taglineStyle}>{t.tagline}</div>}
        </div>
      </div>
    );
  }
);
