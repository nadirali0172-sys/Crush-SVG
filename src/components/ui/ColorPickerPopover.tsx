"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface ColorPreset {
  name: string;
  hex: string;
}

interface ColorPickerPopoverProps {
  color: string;
  onChange: (color: string) => void;
  label: string;
  disabled?: boolean;
  presets?: ColorPreset[];
  className?: string;
  compact?: boolean;
}

interface HSV {
  h: number;
  s: number;
  v: number;
}

interface Position {
  top: number;
  left: number;
}

interface PointerPoint {
  x: number;
  y: number;
}

const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;

function normalizeHex(value: string): string | null {
  const match = value.trim().match(HEX_PATTERN);
  return match ? `#${match[1].toUpperCase()}` : null;
}

function hexToRgb(hex: string) {
  const normalized = normalizeHex(hex) ?? "#000000";
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((channel) => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, "0"))
    .join("")}`.toUpperCase();
}

function rgbToHsv(hex: string): HSV {
  const { r: red, g: green, b: blue } = hexToRgb(hex);
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;

  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

function hsvToHex({ h, s, v }: HSV): string {
  const chroma = v * s;
  const section = h / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const offset = v - chroma;
  let rgb: [number, number, number];

  if (section < 1) rgb = [chroma, secondary, 0];
  else if (section < 2) rgb = [secondary, chroma, 0];
  else if (section < 3) rgb = [0, chroma, secondary];
  else if (section < 4) rgb = [0, secondary, chroma];
  else if (section < 5) rgb = [secondary, 0, chroma];
  else rgb = [chroma, 0, secondary];

  return rgbToHex((rgb[0] + offset) * 255, (rgb[1] + offset) * 255, (rgb[2] + offset) * 255);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getSampleCardPosition(point: PointerPoint): Position {
  const cardWidth = Math.min(392, window.innerWidth - 24);
  const narrowViewport = window.innerWidth < 640;
  const left = narrowViewport
    ? 12
    : point.x + 22 + cardWidth <= window.innerWidth - 12
      ? point.x + 22
      : point.x - cardWidth - 22;
  const top = narrowViewport
    ? window.innerHeight - 116
    : point.y + 126 <= window.innerHeight - 12
      ? point.y + 22
      : point.y - 126;

  return {
    left: clamp(left, 12, Math.max(12, window.innerWidth - cardWidth - 12)),
    top: clamp(top, 12, Math.max(12, window.innerHeight - 116)),
  };
}

function cssColorToHex(value: string): string | null {
  if (!value || value === "transparent") return null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000000";
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
  return alpha === 0 ? null : rgbToHex(r, g, b);
}

function samplePageColor(x: number, y: number): string | null {
  const hitElements = document.elementsFromPoint(x, y).filter(
    (element): element is HTMLElement => element instanceof HTMLElement,
  );
    const candidates: HTMLElement[] = [];
    const seen = new Set<HTMLElement>();
    for (const hit of hitElements) {
      let current: HTMLElement | null = hit;
      while (current && !seen.has(current)) {
        seen.add(current);
        candidates.push(current);
        current = current.parentElement;
      }
    }

    for (const element of candidates) {
      if (element instanceof HTMLCanvasElement) {
        try {
          const rect = element.getBoundingClientRect();
          const pixel = element.getContext("2d", { willReadFrequently: true })?.getImageData(
            Math.floor((x - rect.left) * (element.width / rect.width)),
            Math.floor((y - rect.top) * (element.height / rect.height)),
            1,
            1,
          ).data;
          if (pixel?.[3]) return rgbToHex(pixel[0], pixel[1], pixel[2]);
        } catch {
          // A tainted canvas cannot be sampled; continue with its CSS colors.
        }
      }
      if (element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0) {
        try {
          const rect = element.getBoundingClientRect();
          const sourceX = Math.floor((x - rect.left) * (element.naturalWidth / rect.width));
          const sourceY = Math.floor((y - rect.top) * (element.naturalHeight / rect.height));
          const canvas = document.createElement("canvas");
          canvas.width = 1;
          canvas.height = 1;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context?.drawImage(element, sourceX, sourceY, 1, 1, 0, 0, 1, 1);
          const pixel = context?.getImageData(0, 0, 1, 1).data;
          if (pixel?.[3]) return rgbToHex(pixel[0], pixel[1], pixel[2]);
        } catch {
          // Cross-origin images cannot be read; fall through to CSS colors.
        }
      }
    }

    for (const element of candidates) {
      const styles = window.getComputedStyle(element);
      const background = cssColorToHex(styles.backgroundColor);
      if (background) return background;

      if (element.namespaceURI === "http://www.w3.org/2000/svg") {
        const fill = cssColorToHex(styles.fill);
        if (fill) return fill;
        const stroke = cssColorToHex(styles.stroke);
        if (stroke) return stroke;
      }

      const gradientColor = styles.backgroundImage.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i)?.[0];
      if (gradientColor) {
        const parsed = cssColorToHex(gradientColor);
        if (parsed) return parsed;
      }
    }

    for (const element of candidates) {
      const textColor = cssColorToHex(window.getComputedStyle(element).color);
      if (textColor) return textColor;
    }
  return null;
}

export function ColorPickerPopover({
  color,
  onChange,
  label,
  disabled = false,
  presets = [],
  className = "",
  compact = false,
}: ColorPickerPopoverProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const samplingCardRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSampling, setIsSampling] = useState(false);
  const [sampledColorPreview, setSampledColorPreview] = useState(normalizeHex(color) ?? "#FFFFFF");
  const [samplePointer, setSamplePointer] = useState({ x: 12, y: 12 });
  const samplingFrameRef = useRef<number | null>(null);
  const pendingSampleRef = useRef({ x: 0, y: 0 });
  const [position, setPosition] = useState<Position>({ top: 0, left: 0 });
  const hsv = rgbToHsv(color);
  const normalizedColor = normalizeHex(color) ?? "#FFFFFF";
  const rgb = hexToRgb(normalizedColor);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popoverWidth = 288;
    const popoverHeight = presets.length ? 390 : 344;
    const rightLimit = Math.max(12, window.innerWidth - popoverWidth - 12);
    const left = clamp(rect.left, 12, rightLimit);
    const below = rect.bottom + 8;
    const top = below + popoverHeight <= window.innerHeight - 12
      ? below
      : clamp(rect.top - popoverHeight - 8, 12, Math.max(12, window.innerHeight - popoverHeight - 12));
    setPosition({ top, left });
  }, [presets.length]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isSampling) return;
    const originalCursor = document.body.style.cursor;
    document.body.style.cursor = 'url("/eyedropper-cursor.svg") 2 23, crosshair';

    const isOverSampleCard = (x: number, y: number) => {
      const card = samplingCardRef.current?.getBoundingClientRect();
      return !!card && x >= card.left && x <= card.right && y >= card.top && y <= card.bottom;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (isOverSampleCard(event.clientX, event.clientY)) return;
      const point = { x: event.clientX, y: event.clientY };
      pendingSampleRef.current = point;
      if (samplingFrameRef.current !== null) return;
      samplingFrameRef.current = window.requestAnimationFrame(() => {
        const latestPoint = pendingSampleRef.current;
        setSamplePointer(latestPoint);
        const nextColor = samplePageColor(latestPoint.x, latestPoint.y);
        if (nextColor) setSampledColorPreview(nextColor);
        samplingFrameRef.current = null;
      });
    };

    const handlePointerDown = (event: PointerEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isOverSampleCard(event.clientX, event.clientY)) return;

      const selectedColor = samplePageColor(event.clientX, event.clientY);
      if (selectedColor) {
        setSampledColorPreview(selectedColor);
        onChange(selectedColor);
      }
      setIsSampling(false);
      setIsOpen(true);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSampling(false);
        setIsOpen(true);
      }
    };
    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleEscape);
      if (samplingFrameRef.current !== null) {
        window.cancelAnimationFrame(samplingFrameRef.current);
        samplingFrameRef.current = null;
      }
      document.body.style.cursor = originalCursor;
    };
  }, [isSampling, onChange]);

  const chooseFromPlane = (clientX: number, clientY: number) => {
    const rect = planeRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = clamp((clientX - rect.left) / rect.width, 0, 1);
    const v = 1 - clamp((clientY - rect.top) / rect.height, 0, 1);
    onChange(hsvToHex({ h: hsv.h, s, v }));
  };

  const commitRgbDraft = () => {
    const channels = { r: rgb.r, g: rgb.g, b: rgb.b };
    popoverRef.current?.querySelectorAll<HTMLInputElement>("[data-color-channel]").forEach((input) => {
      const channel = input.dataset.colorChannel as keyof typeof channels | undefined;
      if (channel) channels[channel] = Number(input.value);
    });
    onChange(rgbToHex(channels.r, channels.g, channels.b));
  };

  const triggerSize = compact
    ? "h-9 w-9 rounded-lg"
    : "h-9 min-w-[112px] rounded-lg px-3";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
        className={`inline-flex shrink-0 items-center justify-center gap-2 border border-[#E2D8D1] bg-white text-xs font-medium text-[#202427] shadow-sm transition-colors hover:border-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-50 ${triggerSize} ${className}`}
      >
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 rounded border border-black/15"
          style={{ backgroundColor: normalizedColor }}
        />
        {!compact && <span className="font-mono uppercase">{normalizedColor}</span>}
      </button>

      {isOpen && typeof document !== "undefined" && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`${label} color picker`}
          className="fixed z-[1000] w-[min(288px,calc(100vw-24px))] rounded-xl border border-[#E8DED7] bg-white p-3 shadow-[0_16px_48px_rgba(32,36,39,0.2)]"
          style={{ top: position.top, left: position.left }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-6 w-6 shrink-0 rounded-md border border-black/10" style={{ backgroundColor: normalizedColor }} />
              <span className="truncate font-mono text-xs font-semibold uppercase text-[#202427]">{normalizedColor}</span>
            </div>
            <button
              type="button"
              title="Pick a color from this page"
              aria-label="Pick a color from this page"
              onClick={() => {
                setIsOpen(false);
                setIsSampling(true);
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#E2D8D1] px-2 text-[11px] font-medium text-[#475569] transition-colors hover:border-brand-primary hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 5 4 4M13 7l4 4M5 19l8.5-8.5a2.8 2.8 0 0 0-4-4L1 15v4h4Z" />
                <path d="m3 17 4 4" />
              </svg>
              Eyedropper
            </button>
          </div>
          <div
            ref={planeRef}
            role="group"
            aria-label="Saturation and brightness"
            aria-roledescription="color selection area"
            tabIndex={0}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              chooseFromPlane(event.clientX, event.clientY);
            }}
            onPointerMove={(event) => {
              if (event.buttons === 1) chooseFromPlane(event.clientX, event.clientY);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 0.05 : 0.01;
              const next = { ...hsv };
              if (event.key === "ArrowRight") next.s = clamp(next.s + step, 0, 1);
              else if (event.key === "ArrowLeft") next.s = clamp(next.s - step, 0, 1);
              else if (event.key === "ArrowUp") next.v = clamp(next.v + step, 0, 1);
              else if (event.key === "ArrowDown") next.v = clamp(next.v - step, 0, 1);
              else return;
              event.preventDefault();
              onChange(hsvToHex(next));
            }}
            className="relative h-[156px] w-full touch-none cursor-crosshair overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            style={{
              backgroundColor: `hsl(${hsv.h} 100% 50%)`,
              backgroundImage: "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span className="w-8 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Hue</span>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={Math.round(hsv.h)}
              aria-label="Hue"
              onChange={(event) => onChange(hsvToHex({ ...hsv, h: Number(event.target.value) }))}
              className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#D94A1E]"
              style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
            />
          </div>

          {presets.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Preset colors">
              {presets.map((preset) => (
                <button
                  key={`${preset.name}-${preset.hex}`}
                  type="button"
                  aria-label={`${preset.name} preset`}
                  title={preset.name}
                  onClick={() => onChange(normalizeHex(preset.hex) ?? normalizedColor)}
                  className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${normalizedColor === normalizeHex(preset.hex) ? "border-brand-primary ring-2 ring-brand-primary/25" : "border-black/15"}`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
            </div>
          )}

          <div className="mt-3 grid grid-cols-[1fr_repeat(3,52px)] gap-1.5">
            <label className="flex min-w-0 flex-col gap-1 text-[9px] font-semibold uppercase tracking-wide text-[#64748B]">
              HEX
              <input
                key={normalizedColor}
                type="text"
                defaultValue={normalizedColor}
                maxLength={7}
                spellCheck={false}
                aria-label="Hex color value"
                onChange={(event) => {
                  const normalized = normalizeHex(event.currentTarget.value);
                  if (normalized) onChange(normalized);
                }}
                onBlur={(event) => {
                  event.currentTarget.value = normalizeHex(event.currentTarget.value) ?? normalizedColor;
                }}
                className="h-8 w-full min-w-0 rounded-md border border-[#E2D8D1] px-2 font-mono text-xs font-medium uppercase text-[#202427] outline-none focus:border-brand-primary"
              />
            </label>
            {(["r", "g", "b"] as const).map((channel) => (
              <label key={channel} className="flex min-w-0 flex-col gap-1 text-[9px] font-semibold uppercase tracking-wide text-[#64748B]">
                {channel}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  key={`${channel}-${normalizedColor}`}
                  defaultValue={String(rgb[channel])}
                  data-color-channel={channel}
                  aria-label={`${channel.toUpperCase()} color value`}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!/^\d{0,3}$/.test(value)) event.currentTarget.value = String(rgb[channel]);
                  }}
                  onBlur={commitRgbDraft}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                  className="h-8 w-full min-w-0 rounded-md border border-[#E2D8D1] px-1 text-center font-mono text-xs font-medium text-[#202427] outline-none focus:border-brand-primary"
                />
              </label>
            ))}
          </div>
        </div>,
        document.body,
      )}

      {isSampling && typeof document !== "undefined" && createPortal(
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1100]">
          <div
            ref={samplingCardRef}
            className="pointer-events-auto fixed z-[1101] flex h-[104px] w-[min(392px,calc(100vw-24px))] cursor-default items-center gap-4 rounded-[24px] border border-white/10 bg-[#2B2B2B] p-3 text-left shadow-[0_12px_38px_rgba(0,0,0,0.38)]"
            style={getSampleCardPosition(samplePointer)}
          >
            <span
              className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-white/10"
              style={{ backgroundColor: sampledColorPreview }}
            >
              <span className="h-[16px] w-[16px] rounded-[4px] border-[2px] border-white shadow-[0_1px_5px_rgba(0,0,0,0.7)]" />
            </span>
            <span className="flex min-w-0 flex-col gap-2">
              <span className="flex items-center gap-2 text-[16px] font-semibold leading-none text-white">
                <span className="h-[22px] w-[22px] shrink-0 rounded-[6px] border border-white/15" style={{ backgroundColor: sampledColorPreview }} />
                <span className="font-mono uppercase">{sampledColorPreview}</span>
              </span>
              <span className="flex items-center gap-2 text-[15px] font-medium text-[#B9B9B9]">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="2.5" />
                  <path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12m0-14.14-2.12 2.12m-9.9 9.9-2.12 2.12" />
                </svg>
                Click to sample
              </span>
            </span>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
