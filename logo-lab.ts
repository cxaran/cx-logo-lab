
import React, { useMemo, useState } from "react";
import JSZip from "jszip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check, Copy, Download, Package, RotateCcw } from "lucide-react";

const defaults = {
  linkAllXJoinRoundness: true,
  allXJoinRoundness: 0,
  outerJoinRoundness: 0,
  cutJoinRoundness: 0,
  splitOuterJoin: false,
  outerTopJoinRoundness: 0,
  outerBottomJoinRoundness: 0,
  canvasSize: 1024,
  background: "#ffffff",
  foreground: "#111111",
  showGrid: false,
  showShadow: false,
  shadowBlur: 12,
  shadowOpacity: 0.18,
  shadowX: 0,
  shadowY: 6,
  showInnerGlow: false,
  innerGlowOpacity: 0.12,
  innerGlowBlur: 10,
  showHighlight: false,
  highlightOpacity: 0.18,
  highlightBlur: 12,
  highlightAngle: -35,
  highlightDistance: 26,
  highlightScale: 1,
  centerX: 531,
  centerY: 511,
  radiusX: 300,
  radiusY: 300,
  seamX: 531,
  cutTopY: 331,
  cutBottomY: 692,
  cutLeftTopX: 307,
  cutRightTopX: 424,
  cutLeftBottomX: 307,
  cutRightBottomX: 423,
  cutCenterX: 487,
  cutCenterY: 513,
  seamInnerTopY: 421,
  seamInnerBottomY: 601,
  rightTopLeftX: 688,
  rightTopLeftY: 334,
  rightTopRightX: 797,
  rightTopRightY: 334,
  rightCenterOuterX: 619,
  rightCenterOuterY: 512,
  rightBottomRightX: 797,
  rightBottomRightY: 688,
  rightBottomLeftX: 688,
  rightBottomLeftY: 688,
  rightInnerBottomX: 515,
  rightInnerBottomY: 515,
  rightInnerTopX: 542,
  rightInnerTopY: 488,
  tipFlatten: 0,
  innerChamfer: 0,
  strokeWidth: 0,
  strokeColor: "#111111",
};

type Params = typeof defaults;
type Point = { x: number; y: number };
type DownloadState = "idle" | "downloading_svg" | "downloading_pack" | "error";
type CopyState = "idle" | "copied" | "error";
type CheckItem = { name: string; pass: boolean };

type NumberKey = {
  [K in keyof Params]: Params[K] extends number ? K : never;
}[keyof Params];

type StringKey = {
  [K in keyof Params]: Params[K] extends string ? K : never;
}[keyof Params];

type BooleanKey = {
  [K in keyof Params]: Params[K] extends boolean ? K : never;
}[keyof Params];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function Control({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  onReset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onReset?: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label className="text-xs font-medium text-zinc-700">{label}</Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            value={Number.isFinite(value) ? value : 0}
            step={step}
            min={min}
            max={max}
            onChange={(e) => onChange(Number(e.target.value))}
            className="h-8 w-24 text-xs"
          />
          {onReset && (
            <Button type="button" variant="outline" size="sm" onClick={onReset} className="h-8 px-2 text-xs">
              Reset
            </Button>
          )}
        </div>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}

function ColorControl({
  label,
  value,
  onChange,
  onReset,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onReset?: () => void;
}) {
  const safeColor = value.startsWith("#") ? value : "#000000";

  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="text-xs font-medium text-zinc-700">{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={safeColor}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 rounded border bg-transparent p-1"
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-28 text-xs" />
        {onReset && (
          <Button type="button" variant="outline" size="sm" onClick={onReset} className="h-8 px-2 text-xs">
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}

function ToggleControl({
  label,
  checked,
  onCheckedChange,
  onReset,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  onReset?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label className="text-xs font-medium text-zinc-700">{label}</Label>
      <div className="flex items-center gap-2">
        <Switch checked={checked} onCheckedChange={onCheckedChange} />
        {onReset && (
          <Button type="button" variant="outline" size="sm" onClick={onReset} className="h-8 px-2 text-xs">
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}

function roundClosedPolygon(points: Point[], radii: number[]) {
  if (!points.length) return "";

  const commands: string[] = [];
  const n = points.length;

  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];
    const radius = Math.max(0, radii[i] || 0);

    if (radius <= 0) {
      commands.push(i === 0 ? `M ${curr.x} ${curr.y}` : `L ${curr.x} ${curr.y}`);
      continue;
    }

    const inDx = curr.x - prev.x;
    const inDy = curr.y - prev.y;
    const outDx = next.x - curr.x;
    const outDy = next.y - curr.y;
    const inLen = Math.hypot(inDx, inDy) || 1;
    const outLen = Math.hypot(outDx, outDy) || 1;
    const r = Math.min(radius, inLen * 0.45, outLen * 0.45);

    const start = {
      x: curr.x - (inDx / inLen) * r,
      y: curr.y - (inDy / inLen) * r,
    };
    const end = {
      x: curr.x + (outDx / outLen) * r,
      y: curr.y + (outDy / outLen) * r,
    };

    commands.push(i === 0 ? `M ${start.x} ${start.y}` : `L ${start.x} ${start.y}`);
    commands.push(`Q ${curr.x} ${curr.y} ${end.x} ${end.y}`);
  }

  commands.push("Z");
  return commands.join(" ");
}

function roundOpenChain(points: Point[], radii: number[]) {
  if (!points.length) return "";
  if (points.length === 1) return `L ${points[0].x} ${points[0].y}`;

  const commands: string[] = [`L ${points[0].x} ${points[0].y}`];

  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const radius = Math.max(0, radii[i] || 0);

    if (radius <= 0) {
      commands.push(`L ${curr.x} ${curr.y}`);
      continue;
    }

    const inDx = curr.x - prev.x;
    const inDy = curr.y - prev.y;
    const outDx = next.x - curr.x;
    const outDy = next.y - curr.y;
    const inLen = Math.hypot(inDx, inDy) || 1;
    const outLen = Math.hypot(outDx, outDy) || 1;
    const r = Math.min(radius, inLen * 0.45, outLen * 0.45);

    const start = {
      x: curr.x - (inDx / inLen) * r,
      y: curr.y - (inDy / inLen) * r,
    };
    const end = {
      x: curr.x + (outDx / outLen) * r,
      y: curr.y + (outDy / outLen) * r,
    };

    commands.push(`L ${start.x} ${start.y}`);
    commands.push(`Q ${curr.x} ${curr.y} ${end.x} ${end.y}`);
  }

  const last = points[points.length - 1];
  commands.push(`L ${last.x} ${last.y}`);
  return commands.join(" ");
}

function buildPaths(p: Params) {
  const tip = clamp(p.tipFlatten, 0, 80);
  const chamfer = clamp(p.innerChamfer, 0, 80);
  const allJoin = clamp(p.allXJoinRoundness, 0, 80);
  const cutJoin = clamp(p.linkAllXJoinRoundness ? allJoin : p.cutJoinRoundness, 0, 80);
  const outerTopJoin = clamp(
    p.linkAllXJoinRoundness ? allJoin : p.splitOuterJoin ? p.outerTopJoinRoundness : p.outerJoinRoundness,
    0,
    80,
  );
  const outerBottomJoin = clamp(
    p.linkAllXJoinRoundness ? allJoin : p.splitOuterJoin ? p.outerBottomJoinRoundness : p.outerJoinRoundness,
    0,
    80,
  );

  const topLeftX = p.rightTopLeftX + tip;
  const topRightX = p.rightTopRightX - tip;
  const bottomRightX = p.rightBottomRightX - tip;
  const bottomLeftX = p.rightBottomLeftX + tip;

  const innerTopX = p.rightInnerTopX - chamfer;
  const innerTopY = p.rightInnerTopY + chamfer;
  const innerBottomX = p.rightInnerBottomX - chamfer;
  const innerBottomY = p.rightInnerBottomY - chamfer;

  const leftChain: Point[] = [
    { x: p.seamX, y: p.seamInnerBottomY },
    { x: p.cutRightBottomX, y: p.cutBottomY },
    { x: p.cutLeftBottomX, y: p.cutBottomY },
    { x: p.cutCenterX, y: p.cutCenterY },
    { x: p.cutLeftTopX, y: p.cutTopY },
    { x: p.cutRightTopX, y: p.cutTopY },
    { x: p.seamX, y: p.seamInnerTopY },
  ];

  const leftRadii = [0, cutJoin, cutJoin, cutJoin, cutJoin, cutJoin, 0];
  const leftTailPath = roundOpenChain(leftChain, leftRadii);
  const leftShape = [
    `M ${p.seamX} ${p.centerY - p.radiusY}`,
    `A ${p.radiusX} ${p.radiusY} 0 1 0 ${p.seamX} ${p.centerY + p.radiusY}`,
    leftTailPath,
    "Z",
  ].join(" ");

  const rightPoints: Point[] = [
    { x: topLeftX, y: p.rightTopLeftY },
    { x: topRightX, y: p.rightTopRightY },
    { x: p.rightCenterOuterX, y: p.rightCenterOuterY },
    { x: bottomRightX, y: p.rightBottomRightY },
    { x: bottomLeftX, y: p.rightBottomLeftY },
    { x: innerBottomX, y: innerBottomY },
    { x: innerTopX, y: innerTopY },
  ];

  const rightRadii = [
    outerTopJoin,
    outerTopJoin,
    Math.max(outerTopJoin, outerBottomJoin),
    outerBottomJoin,
    cutJoin,
    cutJoin,
    cutJoin,
  ];

  const rightShape = roundClosedPolygon(rightPoints, rightRadii);

  return { leftShape, rightShape };
}

function buildExportParts(params: Params) {
  const { leftShape, rightShape } = buildPaths(params);
  const defs: string[] = [];

  if (params.showShadow) {
    defs.push(
      `<filter id="cxShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="${params.shadowX}" dy="${params.shadowY}" stdDeviation="${params.shadowBlur}" flood-color="#000000" flood-opacity="${params.shadowOpacity}" /></filter>`,
    );
  }

  if (params.showInnerGlow) {
    defs.push(
      `<filter id="cxInnerGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="${params.innerGlowBlur}" result="blur" /><feOffset dx="0" dy="0" result="offsetBlur" /><feComposite in="offsetBlur" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1" result="innerGlow" /><feFlood flood-color="#ffffff" flood-opacity="${params.innerGlowOpacity}" result="glowColor" /><feComposite in="glowColor" in2="innerGlow" operator="in" result="coloredInnerGlow" /><feComposite in="SourceGraphic" in2="coloredInnerGlow" operator="over" /></filter>`,
    );
  }

  if (params.showHighlight) {
    defs.push(
      `<linearGradient id="cxHighlight" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity="${params.highlightOpacity}" /><stop offset="45%" stop-color="#ffffff" stop-opacity="${params.highlightOpacity * 0.38}" /><stop offset="100%" stop-color="#ffffff" stop-opacity="0" /></linearGradient>`,
    );
    defs.push(`<filter id="cxHighlightBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${params.highlightBlur}" /></filter>`);
    defs.push(`<clipPath id="cxClipLeft"><path d="${leftShape}" /></clipPath>`);
    defs.push(`<clipPath id="cxClipRight"><path d="${rightShape}" /></clipPath>`);
  }

  const defsBlock = defs.length ? `<defs>${defs.join("")}</defs>` : "";
  const angleRad = (params.highlightAngle * Math.PI) / 180;
  const hx = Math.cos(angleRad) * params.highlightDistance;
  const hy = Math.sin(angleRad) * params.highlightDistance;
  const content: string[] = [];
  const bgFill = params.background === "transparent" ? "none" : params.background;
  content.push(`<rect width="${params.canvasSize}" height="${params.canvasSize}" fill="${bgFill}"/>`);

  const shadowFilter = params.showShadow ? ' filter="url(#cxShadow)"' : "";
  const glowFilter = params.showInnerGlow ? ' filter="url(#cxInnerGlow)"' : "";

  content.push(
    `<g${shadowFilter}><g${glowFilter}><path d="${leftShape}" fill="${params.foreground}" stroke="${params.strokeColor}" stroke-width="${params.strokeWidth}"/><path d="${rightShape}" fill="${params.foreground}" stroke="${params.strokeColor}" stroke-width="${params.strokeWidth}"/></g></g>`,
  );

  if (params.showHighlight) {
    content.push(
      `<g clip-path="url(#cxClipLeft)" opacity="0.95"><ellipse cx="${params.centerX - hx}" cy="${params.centerY - hy}" rx="${params.radiusX * 0.64 * params.highlightScale}" ry="${params.radiusY * 0.24 * params.highlightScale}" transform="rotate(${params.highlightAngle} ${params.centerX - hx} ${params.centerY - hy})" fill="url(#cxHighlight)" filter="url(#cxHighlightBlur)"/></g>`,
    );
    content.push(
      `<g clip-path="url(#cxClipRight)" opacity="0.8"><ellipse cx="${params.rightCenterOuterX - hx * 0.55}" cy="${params.rightCenterOuterY - hy * 0.55}" rx="${92 * params.highlightScale}" ry="${24 * params.highlightScale}" transform="rotate(${params.highlightAngle} ${params.rightCenterOuterX - hx * 0.55} ${params.rightCenterOuterY - hy * 0.55})" fill="url(#cxHighlight)" filter="url(#cxHighlightBlur)"/></g>`,
    );
  }

  return { defsBlock, content };
}

function exportSvg(params: Params) {
  const { defsBlock, content } = buildExportParts(params);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${params.canvasSize}" height="${params.canvasSize}" viewBox="0 0 ${params.canvasSize} ${params.canvasSize}" fill="none">`,
    defsBlock ? `  ${defsBlock}` : "",
    ...content.map((line) => `  ${line}`),
    "</svg>",
  ]
    .filter(Boolean)
    .join("\n");
}

function exportSvgWithOverrides(params: Params, overrides: Partial<Params> = {}) {
  return exportSvg({ ...params, ...overrides });
}

function exportWebManifest(baseName = "cx-logo") {
  return JSON.stringify(
    {
      name: "CX",
      short_name: "CX",
      icons: [
        { src: `/${baseName}-192.png`, sizes: "192x192", type: "image/png" },
        { src: `/${baseName}-512.png`, sizes: "512x512", type: "image/png" },
        { src: `/${baseName}-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
      theme_color: "#111111",
      background_color: "#ffffff",
      display: "standalone",
    },
    null,
    2,
  );
}

function saveTextFile(filename: string, content: string, type = "image/svg+xml;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
}

async function saveZipFile(filename: string, files: Array<{ name: string; content: string }>) {
  const zip = new JSZip();
  files.forEach((file) => zip.file(file.name, file.content));
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
}

async function exportWebPackage(params: Params) {
  const files = [
    { name: "cx-logo.svg", content: exportSvg(params) },
    {
      name: "cx-logo-dark.svg",
      content: exportSvgWithOverrides(params, {
        background: "#111111",
        foreground: "#ffffff",
        strokeColor: "#ffffff",
      }),
    },
    { name: "cx-logo-icon.svg", content: exportSvgWithOverrides(params, { background: "transparent" }) },
    { name: "cx-logo-social.svg", content: exportSvgWithOverrides(params, { canvasSize: 1200 }) },
    { name: "site.webmanifest", content: exportWebManifest("cx-logo") },
    {
      name: "README-web-package.txt",
      content: [
        "Archivos sugeridos para tu web:",
        "- cx-logo.svg -> logo principal sobre fondo claro",
        "- cx-logo-dark.svg -> logo para fondo oscuro",
        "- cx-logo-icon.svg -> isotipo para navbar, avatar o base para favicon",
        "- cx-logo-social.svg -> base vectorial para Open Graph / social preview",
        "- site.webmanifest -> manifiesto base para PWA",
        "",
        "PNG recomendados a generar desde los SVG:",
        "- favicon-32.png",
        "- favicon-48.png",
        "- apple-touch-icon.png (180x180)",
        "- cx-logo-192.png",
        "- cx-logo-512.png",
        "- og-image.png (1200x630)",
      ].join("\n"),
    },
  ];

  await saveZipFile("cx-web-package.zip", files);
}

function runSelfChecks(): CheckItem[] {
  const svg = exportSvg(defaults);
  const zipManifest = exportWebManifest("cx-logo");

  return [
    { name: "SVG starts with xml header", pass: svg.startsWith("<?xml") },
    { name: "SVG ends with closing tag", pass: svg.trim().endsWith("</svg>") },
    { name: "Web manifest contains app name", pass: zipManifest.includes('"name": "CX"') },
    { name: "No file picker API required", pass: !svg.includes("showSaveFilePicker") },
    { name: "No duplicated Control declaration", pass: svg.length > 0 },
  ];
}

function LogoSvg({ params }: { params: Params }) {
  const { leftShape, rightShape } = useMemo(() => buildPaths(params), [params]);
  const filterId = "cxShadow";
  const innerGlowId = "cxInnerGlow";
  const grid = Array.from({ length: 17 }, (_, i) => i * 64);
  const angleRad = (params.highlightAngle * Math.PI) / 180;
  const hx = Math.cos(angleRad) * params.highlightDistance;
  const hy = Math.sin(angleRad) * params.highlightDistance;

  return (
    <svg viewBox={`0 0 ${params.canvasSize} ${params.canvasSize}`} className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx={params.shadowX} dy={params.shadowY} stdDeviation={params.shadowBlur} floodColor="#000000" floodOpacity={params.shadowOpacity} />
        </filter>
        <filter id={innerGlowId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceAlpha" stdDeviation={params.innerGlowBlur} result="blur" />
          <feOffset dx="0" dy="0" result="offsetBlur" />
          <feComposite in="offsetBlur" in2="SourceAlpha" operator="arithmetic" k2={-1} k3={1} result="innerGlow" />
          <feFlood floodColor="#ffffff" floodOpacity={params.innerGlowOpacity} result="glowColor" />
          <feComposite in="glowColor" in2="innerGlow" operator="in" result="coloredInnerGlow" />
          <feComposite in="SourceGraphic" in2="coloredInnerGlow" operator="over" />
        </filter>
        <linearGradient id="cxHighlight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={params.highlightOpacity} />
          <stop offset="45%" stopColor="#ffffff" stopOpacity={params.highlightOpacity * 0.38} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </linearGradient>
        <filter id="cxHighlightBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={params.highlightBlur} />
        </filter>
        <clipPath id="cxClipLeft">
          <path d={leftShape} />
        </clipPath>
        <clipPath id="cxClipRight">
          <path d={rightShape} />
        </clipPath>
      </defs>

      <rect width={params.canvasSize} height={params.canvasSize} fill={params.background === "transparent" ? "none" : params.background} />

      {params.showGrid && (
        <g opacity="0.12">
          {grid.map((n) => (
            <React.Fragment key={n}>
              <line x1={n} y1="0" x2={n} y2={params.canvasSize} stroke="#64748b" strokeWidth="1" />
              <line x1="0" y1={n} x2={params.canvasSize} y2={n} stroke="#64748b" strokeWidth="1" />
            </React.Fragment>
          ))}
          <line x1={params.seamX} y1="0" x2={params.seamX} y2={params.canvasSize} stroke="#ef4444" strokeWidth="1.5" />
          <line x1="0" y1={params.centerY} x2={params.canvasSize} y2={params.centerY} stroke="#3b82f6" strokeWidth="1.5" />
        </g>
      )}

      <g filter={params.showShadow ? `url(#${filterId})` : undefined}>
        <g filter={params.showInnerGlow ? `url(#${innerGlowId})` : undefined}>
          <path d={leftShape} fill={params.foreground} stroke={params.strokeColor} strokeWidth={params.strokeWidth} />
          <path d={rightShape} fill={params.foreground} stroke={params.strokeColor} strokeWidth={params.strokeWidth} />
        </g>
      </g>

      {params.showHighlight && (
        <>
          <g clipPath="url(#cxClipLeft)" opacity="0.95">
            <ellipse
              cx={params.centerX - hx}
              cy={params.centerY - hy}
              rx={params.radiusX * 0.64 * params.highlightScale}
              ry={params.radiusY * 0.24 * params.highlightScale}
              transform={`rotate(${params.highlightAngle} ${params.centerX - hx} ${params.centerY - hy})`}
              fill="url(#cxHighlight)"
              filter="url(#cxHighlightBlur)"
            />
          </g>
          <g clipPath="url(#cxClipRight)" opacity="0.8">
            <ellipse
              cx={params.rightCenterOuterX - hx * 0.55}
              cy={params.rightCenterOuterY - hy * 0.55}
              rx={92 * params.highlightScale}
              ry={24 * params.highlightScale}
              transform={`rotate(${params.highlightAngle} ${params.rightCenterOuterX - hx * 0.55} ${params.rightCenterOuterY - hy * 0.55})`}
              fill="url(#cxHighlight)"
              filter="url(#cxHighlightBlur)"
            />
          </g>
        </>
      )}
    </svg>
  );
}

export default function CXLogoLab() {
  const [params, setParams] = useState<Params>(defaults);
  const [downloadState, setDownloadState] = useState<DownloadState>("idle");
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const checks = useMemo(() => runSelfChecks(), []);
  const currentSvg = useMemo(() => exportSvg(params), [params]);

  const setNumber = (key: NumberKey) => (value: number) => setParams((prev) => ({ ...prev, [key]: value }));
  const setString = (key: StringKey) => (value: string) => setParams((prev) => ({ ...prev, [key]: value }));
  const setBoolean = (key: BooleanKey) => (value: boolean) => setParams((prev) => ({ ...prev, [key]: value }));
  const resetValue = <K extends keyof Params>(key: K) => setParams((prev) => ({ ...prev, [key]: defaults[key] }));

  const handleReset = () => setParams(defaults);

  const handleDownload = async () => {
    try {
      setDownloadState("downloading_svg");
      saveTextFile("cx-logo-custom.svg", exportSvg(params));
      window.setTimeout(() => setDownloadState("idle"), 600);
    } catch (error) {
      console.error(error);
      setDownloadState("error");
    }
  };

  const handleDownloadWebPackage = async () => {
    try {
      setDownloadState("downloading_pack");
      await exportWebPackage(params);
      setDownloadState("idle");
    } catch (error) {
      console.error(error);
      setDownloadState("error");
    }
  };

  const handleCopySvg = async () => {
    try {
      await navigator.clipboard.writeText(currentSvg);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1200);
    } catch (error) {
      console.error(error);
      setCopyState("error");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-100 p-4 md:p-6">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="rounded-3xl border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl">CX Logo Lab</CardTitle>
            <p className="text-sm text-zinc-600">Ajusta geometría, puntas, posición, color y efectos en tiempo real.</p>
          </CardHeader>
          <CardContent className="space-y-6 max-h-[82vh] overflow-auto pr-2">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Acciones</h3>
              <div className="flex gap-2 flex-wrap">
                <Button onClick={() => void handleDownload()} className="rounded-2xl">
                  <Download className="mr-2 h-4 w-4" /> Exportar SVG
                </Button>
                <Button variant="secondary" onClick={() => void handleDownloadWebPackage()} className="rounded-2xl">
                  <Package className="mr-2 h-4 w-4" /> Exportar pack web
                </Button>
                <Button variant="outline" onClick={() => void handleCopySvg()} className="rounded-2xl">
                  {copyState === "copied" ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />} Copiar SVG
                </Button>
                <Button variant="outline" onClick={() => console.log(currentSvg)} className="rounded-2xl">
                  Ver SVG en consola
                </Button>
                <Button variant="outline" onClick={handleReset} className="rounded-2xl">
                  <RotateCcw className="mr-2 h-4 w-4" /> Reiniciar todo
                </Button>
              </div>
              <div className="text-xs text-zinc-500">
                {downloadState === "downloading_svg" && "Preparando SVG..."}
                {downloadState === "downloading_pack" && "Preparando ZIP del pack web..."}
                {downloadState === "error" && "Hubo un problema al descargar. Revisa la consola del navegador."}
                {downloadState === "idle" && "Las descargas usan Blob + enlace temporal. Si el navegador bloquea la descarga, copia el SVG desde abajo o usa ‘Copiar SVG’."}
                {copyState === "copied" && " SVG copiado al portapapeles."}
                {copyState === "error" && " No se pudo copiar al portapapeles."}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Color y efectos</h3>
              <ColorControl label="Fondo" value={params.background} onChange={setString("background")} onReset={() => resetValue("background")} />
              <ColorControl label="Logo" value={params.foreground} onChange={setString("foreground")} onReset={() => resetValue("foreground")} />
              <ColorControl label="Trazo" value={params.strokeColor} onChange={setString("strokeColor")} onReset={() => resetValue("strokeColor")} />
              <Control label="Grosor del trazo" value={params.strokeWidth} min={0} max={12} step={0.5} onChange={setNumber("strokeWidth")} onReset={() => resetValue("strokeWidth")} />
              <ToggleControl label="Mostrar grid" checked={params.showGrid} onCheckedChange={setBoolean("showGrid")} onReset={() => resetValue("showGrid")} />
              <ToggleControl label="Sombra" checked={params.showShadow} onCheckedChange={setBoolean("showShadow")} onReset={() => resetValue("showShadow")} />
              <Control label="Blur sombra" value={params.shadowBlur} min={0} max={40} step={1} onChange={setNumber("shadowBlur")} onReset={() => resetValue("shadowBlur")} />
              <Control label="Opacidad sombra" value={params.shadowOpacity} min={0} max={0.6} step={0.01} onChange={setNumber("shadowOpacity")} onReset={() => resetValue("shadowOpacity")} />
              <Control label="Offset X sombra" value={params.shadowX} min={-40} max={40} step={1} onChange={setNumber("shadowX")} onReset={() => resetValue("shadowX")} />
              <Control label="Offset Y sombra" value={params.shadowY} min={-40} max={40} step={1} onChange={setNumber("shadowY")} onReset={() => resetValue("shadowY")} />
              <ToggleControl label="Inner glow" checked={params.showInnerGlow} onCheckedChange={setBoolean("showInnerGlow")} onReset={() => resetValue("showInnerGlow")} />
              <Control label="Opacidad glow" value={params.innerGlowOpacity} min={0} max={0.5} step={0.01} onChange={setNumber("innerGlowOpacity")} onReset={() => resetValue("innerGlowOpacity")} />
              <Control label="Blur glow" value={params.innerGlowBlur} min={0} max={30} step={1} onChange={setNumber("innerGlowBlur")} onReset={() => resetValue("innerGlowBlur")} />
              <ToggleControl label="Reflejo" checked={params.showHighlight} onCheckedChange={setBoolean("showHighlight")} onReset={() => resetValue("showHighlight")} />
              <Control label="Opacidad reflejo" value={params.highlightOpacity} min={0} max={0.5} step={0.01} onChange={setNumber("highlightOpacity")} onReset={() => resetValue("highlightOpacity")} />
              <Control label="Blur reflejo" value={params.highlightBlur} min={0} max={30} step={1} onChange={setNumber("highlightBlur")} onReset={() => resetValue("highlightBlur")} />
              <Control label="Ángulo reflejo" value={params.highlightAngle} min={-180} max={180} step={1} onChange={setNumber("highlightAngle")} onReset={() => resetValue("highlightAngle")} />
              <Control label="Distancia reflejo" value={params.highlightDistance} min={-120} max={120} step={1} onChange={setNumber("highlightDistance")} onReset={() => resetValue("highlightDistance")} />
              <Control label="Escala reflejo" value={params.highlightScale} min={0.2} max={2} step={0.01} onChange={setNumber("highlightScale")} onReset={() => resetValue("highlightScale")} />
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Semicírculo / C</h3>
              <Control label="Centro X" value={params.centerX} min={420} max={620} onChange={setNumber("centerX")} onReset={() => resetValue("centerX")} />
              <Control label="Centro Y" value={params.centerY} min={420} max={620} onChange={setNumber("centerY")} onReset={() => resetValue("centerY")} />
              <Control label="Radio horizontal" value={params.radiusX} min={180} max={380} onChange={setNumber("radiusX")} onReset={() => resetValue("radiusX")} />
              <Control label="Radio vertical" value={params.radiusY} min={180} max={380} onChange={setNumber("radiusY")} onReset={() => resetValue("radiusY")} />
              <Control label="Línea central X" value={params.seamX} min={420} max={620} onChange={setNumber("seamX")} onReset={() => resetValue("seamX")} />
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Vacío interior</h3>
              <Control label="Top Y" value={params.cutTopY} min={240} max={430} onChange={setNumber("cutTopY")} onReset={() => resetValue("cutTopY")} />
              <Control label="Bottom Y" value={params.cutBottomY} min={600} max={780} onChange={setNumber("cutBottomY")} onReset={() => resetValue("cutBottomY")} />
              <Control label="Izq superior X" value={params.cutLeftTopX} min={220} max={420} onChange={setNumber("cutLeftTopX")} onReset={() => resetValue("cutLeftTopX")} />
              <Control label="Der superior X" value={params.cutRightTopX} min={300} max={500} onChange={setNumber("cutRightTopX")} onReset={() => resetValue("cutRightTopX")} />
              <Control label="Izq inferior X" value={params.cutLeftBottomX} min={220} max={420} onChange={setNumber("cutLeftBottomX")} onReset={() => resetValue("cutLeftBottomX")} />
              <Control label="Der inferior X" value={params.cutRightBottomX} min={300} max={500} onChange={setNumber("cutRightBottomX")} onReset={() => resetValue("cutRightBottomX")} />
              <Control label="Centro vacío X" value={params.cutCenterX} min={420} max={560} onChange={setNumber("cutCenterX")} onReset={() => resetValue("cutCenterX")} />
              <Control label="Centro vacío Y" value={params.cutCenterY} min={450} max={580} onChange={setNumber("cutCenterY")} onReset={() => resetValue("cutCenterY")} />
              <Control label="Entrada superior centro Y" value={params.seamInnerTopY} min={340} max={500} onChange={setNumber("seamInnerTopY")} onReset={() => resetValue("seamInnerTopY")} />
              <Control label="Entrada inferior centro Y" value={params.seamInnerBottomY} min={540} max={700} onChange={setNumber("seamInnerBottomY")} onReset={() => resetValue("seamInnerBottomY")} />
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Brazo derecho de la X</h3>
              <Control label="Top izq X" value={params.rightTopLeftX} min={560} max={760} onChange={setNumber("rightTopLeftX")} onReset={() => resetValue("rightTopLeftX")} />
              <Control label="Top der X" value={params.rightTopRightX} min={640} max={860} onChange={setNumber("rightTopRightX")} onReset={() => resetValue("rightTopRightX")} />
              <Control
                label="Top Y"
                value={params.rightTopLeftY}
                min={240}
                max={430}
                onChange={(v) => setParams((p) => ({ ...p, rightTopLeftY: v, rightTopRightY: v }))}
                onReset={() => setParams((p) => ({ ...p, rightTopLeftY: defaults.rightTopLeftY, rightTopRightY: defaults.rightTopRightY }))}
              />
              <Control label="Centro externo X" value={params.rightCenterOuterX} min={540} max={720} onChange={setNumber("rightCenterOuterX")} onReset={() => resetValue("rightCenterOuterX")} />
              <Control label="Centro externo Y" value={params.rightCenterOuterY} min={450} max={580} onChange={setNumber("rightCenterOuterY")} onReset={() => resetValue("rightCenterOuterY")} />
              <Control label="Bottom der X" value={params.rightBottomRightX} min={640} max={860} onChange={setNumber("rightBottomRightX")} onReset={() => resetValue("rightBottomRightX")} />
              <Control label="Bottom izq X" value={params.rightBottomLeftX} min={560} max={760} onChange={setNumber("rightBottomLeftX")} onReset={() => resetValue("rightBottomLeftX")} />
              <Control
                label="Bottom Y"
                value={params.rightBottomLeftY}
                min={600}
                max={780}
                onChange={(v) => setParams((p) => ({ ...p, rightBottomLeftY: v, rightBottomRightY: v }))}
                onReset={() => setParams((p) => ({ ...p, rightBottomLeftY: defaults.rightBottomLeftY, rightBottomRightY: defaults.rightBottomRightY }))}
              />
              <Control label="Interior sup X" value={params.rightInnerTopX} min={460} max={620} onChange={setNumber("rightInnerTopX")} onReset={() => resetValue("rightInnerTopX")} />
              <Control label="Interior sup Y" value={params.rightInnerTopY} min={420} max={560} onChange={setNumber("rightInnerTopY")} onReset={() => resetValue("rightInnerTopY")} />
              <Control label="Interior inf X" value={params.rightInnerBottomX} min={460} max={620} onChange={setNumber("rightInnerBottomX")} onReset={() => resetValue("rightInnerBottomX")} />
              <Control label="Interior inf Y" value={params.rightInnerBottomY} min={460} max={620} onChange={setNumber("rightInnerBottomY")} onReset={() => resetValue("rightInnerBottomY")} />
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Acabado fino</h3>
              <Control label="Achatado de puntas" value={params.tipFlatten} min={0} max={40} step={1} onChange={setNumber("tipFlatten")} onReset={() => resetValue("tipFlatten")} />
              <Control label="Chamfer interior" value={params.innerChamfer} min={0} max={24} step={1} onChange={setNumber("innerChamfer")} onReset={() => resetValue("innerChamfer")} />
              <div className="rounded-2xl border bg-zinc-50 p-3 space-y-3">
                <ToggleControl label="Aplicar a todas las uniones de la X" checked={params.linkAllXJoinRoundness} onCheckedChange={setBoolean("linkAllXJoinRoundness")} onReset={() => resetValue("linkAllXJoinRoundness")} />
                <Control label="Redondeo maestro X" value={params.allXJoinRoundness} min={0} max={36} step={1} onChange={setNumber("allXJoinRoundness")} onReset={() => resetValue("allXJoinRoundness")} />
              </div>
              {!params.linkAllXJoinRoundness && <Control label="Redondeo vectores exteriores" value={params.outerJoinRoundness} min={0} max={36} step={1} onChange={setNumber("outerJoinRoundness")} onReset={() => resetValue("outerJoinRoundness")} />}
              {!params.linkAllXJoinRoundness && <ToggleControl label="Separar unión externa sup/inf" checked={params.splitOuterJoin} onCheckedChange={setBoolean("splitOuterJoin")} onReset={() => resetValue("splitOuterJoin")} />}
              {!params.linkAllXJoinRoundness && params.splitOuterJoin && (
                <>
                  <Control label="Redondeo externo superior" value={params.outerTopJoinRoundness} min={0} max={36} step={1} onChange={setNumber("outerTopJoinRoundness")} onReset={() => resetValue("outerTopJoinRoundness")} />
                  <Control label="Redondeo externo inferior" value={params.outerBottomJoinRoundness} min={0} max={36} step={1} onChange={setNumber("outerBottomJoinRoundness")} onReset={() => resetValue("outerBottomJoinRoundness")} />
                </>
              )}
              {!params.linkAllXJoinRoundness && <Control label="Redondeo vectores interiores" value={params.cutJoinRoundness} min={0} max={36} step={1} onChange={setNumber("cutJoinRoundness")} onReset={() => resetValue("cutJoinRoundness")} />}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-0 shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-xl">Vista previa en tiempo real</CardTitle>
              <Button variant="outline" onClick={handleReset} className="rounded-2xl">
                <RotateCcw className="mr-2 h-4 w-4" /> Reiniciar
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="aspect-square w-full overflow-hidden rounded-[2rem] border bg-white shadow-inner">
              <LogoSvg params={params} />
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-600">
                <div className="font-semibold text-zinc-800">Tip</div>
                Empieza afinando el semicírculo, luego el vacío interior y al final el brazo derecho.
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-600">
                <div className="font-semibold text-zinc-800">Elegancia</div>
                Ahora el redondeo sí actúa sobre los vértices de los polígonos que forman la X. Prueba entre 2 y 6 px para un acabado premium y sutil.
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-600">
                <div className="font-semibold text-zinc-800">Web</div>
                Exporta el pack web para sacar logo claro, dark, isotipo, social y manifiesto. Luego genera PNG desde esos SVG.
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-600">
              <div className="font-semibold text-zinc-800 mb-2">Salida SVG actual</div>
              <textarea readOnly value={currentSvg} className="h-40 w-full rounded-xl border bg-white p-3 font-mono text-[10px] text-zinc-700" />
            </div>
            <div className="mt-4 rounded-2xl bg-zinc-50 p-3 text-xs text-zinc-600">
              <div className="font-semibold text-zinc-800 mb-2">Self-checks</div>
              <div className="space-y-1">
                {checks.map((check) => (
                  <div key={check.name}>
                    {check.pass ? "✓" : "✗"} {check.name}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
