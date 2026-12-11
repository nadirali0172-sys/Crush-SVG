"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";

import { Button } from "@/components/ui/Button";
import { SignupPromptModal } from "@/components/modals/SignupPromptModal";
import { useAuth, type AuthStatus } from "@/lib/client/auth-context";
import { svgToDataUrl } from "@/lib/client/converter";
import type { QualityLevel, TracingMode, PaletteLevel } from "@/lib/png-to-svg";
import { getAccessToken, ApiError, authFetch } from "@/lib/client/http";
import { getUsage, trackConversionUsage } from "@/lib/client/sessions";
import { hasQuotaLimitReached, refreshUsage, resolveQuotaDisplay } from "@/lib/client/quota";
import type { UsageInfo } from "@/lib/shared/shared-types";
import { showToast } from "@/lib/client/toast-bridge";
import { trackConversion } from "@/lib/client/analytics";
import { IMAGES } from "@/lib/shared/images";
import { useTranslations } from "next-intl";
import { ColorPickerPopover } from "@/components/ui/ColorPickerPopover";

const STORAGE_KEY = "crush_vectorizer_state";
const STORAGE_KEY_IMAGE = "crush_vectorizer_image";
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PERSISTED_RESULT_CHARS = 1_500_000;

interface DropdownOption {
  value: string;
  label: string;
  desc: string;
}

const QUALITY_OPTIONS: DropdownOption[] = [
  { value: "standard", label: "Standard", desc: "Balanced detail & file size" },
  { value: "max", label: "High", desc: "Maximum detail & sharp edges" },
  { value: "draft", label: "Low", desc: "Smooth, lightweight paths" },
];

const BG_MAP: Record<string, "preserve" | "transparent" | "custom"> = {
  Preserve: "preserve",
  Transparent: "transparent",
  Custom: "custom",
};

const MODE_MAP: Record<string, TracingMode> = {
  auto: "auto",
  logo: "logo",
  "line-art": "line-art",
  photo: "photo",
};

const PALETTE_MAP: Record<string, PaletteLevel | undefined> = {
  Auto: undefined,
  "8": "8",
  "24": "24",
  "48": "48",
  "96": "96",
};

function normalizeHex(input: string): string {
  let hex = input.trim();
  if (!hex.startsWith("#")) hex = "#" + hex;
  if (hex.length === 4) {
    hex = "#" + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex.toUpperCase();
  return "#FFFFFF";
}

const COLOR_OPTIONS: DropdownOption[] = [
  { value: "Auto", label: "Auto", desc: "Engine picks the best palette" },
  { value: "8", label: "Limited (8)", desc: "Flat palette for icons & logos" },
  { value: "24", label: "Rich (24)", desc: "More colors for detailed graphics" },
  { value: "48", label: "Full (48)", desc: "High color depth for photos" },
  { value: "96", label: "Maximum (96)", desc: "More tonal detail for photos" },
];

const MODE_OPTIONS: DropdownOption[] = [
  { value: "auto", label: "Auto", desc: "Detect logo, line art, or photo" },
  { value: "logo", label: "Logo / Icon", desc: "Posterized color shapes" },
  { value: "line-art", label: "Line Art", desc: "Monochrome vector outlines" },
  { value: "photo", label: "Photo", desc: "Preserve the original colors and transparency in the SVG" },
];

const BACKGROUND_OPTIONS: DropdownOption[] = [
  { value: "Preserve", label: "Preserve", desc: "Keep original image background" },
  { value: "Transparent", label: "Transparent", desc: "Remove background, alpha vector" },
  { value: "Custom", label: "Custom Color", desc: "Fill with chosen background color" },
];

const COLOR_PRESETS = [
  { name: "White", hex: "#ffffff" },
  { name: "Black", hex: "#000000" },
  { name: "Slate", hex: "#1e293b" },
  { name: "Orange", hex: "#d94a1e" },
  { name: "Blue", hex: "#2563eb" },
  { name: "Emerald", hex: "#059669" },
];

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}


interface CustomDropdownProps {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (val: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  disabled?: boolean;
  customColor?: string;
}

function VectorDropdown({
  label,
  value,
  options,
  onChange,
  isOpen,
  onToggle,
  dropdownRef,
  disabled,
  customColor,
}: CustomDropdownProps) {
  const selected = options.find((o) => o.value === value) || options[0];

  return (
    <div className="flex min-w-0 flex-col flex-1 gap-[6px] relative" ref={dropdownRef}>
      <label className="text-[#475569] font-heading font-semibold text-[14px] md:text-[16px] leading-[18.67px]">
        {label}
      </label>
      <div
        onClick={() => {
          if (!disabled) onToggle();
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className={`relative w-full h-[48px] rounded-[10px] border ${
          isOpen ? "border-[#D94A1E]" : "border-[#D5D8DC]"
        } flex items-center justify-between bg-white px-[12px] md:px-[14px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary transition-colors select-none ${
          disabled ? "opacity-50 cursor-not-allowed" : "hover:border-[#D94A1E]"
        }`}
      >
        {value === "Custom" && customColor ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-body font-medium text-[14px] text-[#353A3E] truncate">
              Custom
            </span>
            <span
              className="w-[16px] h-[16px] rounded-full border border-gray-300 shrink-0 inline-block shadow-2xs"
              style={{ backgroundColor: customColor }}
            />
            <span className="font-mono text-[11px] md:text-[12px] text-brand-primary font-semibold uppercase shrink-0">
              {customColor}
            </span>
          </div>
        ) : (
          <span className="font-body font-medium text-[14px] text-[#353A3E] truncate">
            {selected.label}
          </span>
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Toggle ${label} options`}
          className="h-full flex items-center justify-center cursor-pointer bg-transparent shrink-0 pl-2 pointer-events-none"
        >
          <svg
            width="12"
            height="8"
            viewBox="0 0 12 8"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          >
            <path
              d="M1 1.5L6 6.5L11 1.5"
              stroke="#353A3E"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-[calc(100%+6px)] left-0 w-full max-h-[200px] bg-white border border-[#8F8F8F] rounded-[12px] shadow-xl z-40 overflow-hidden flex flex-col">
          <div role="listbox" className="w-full max-h-[198px] overflow-y-auto py-[8px] brand-scrollbar">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => onChange(opt.value)}
                  className={`px-[16px] py-[10px] flex flex-col gap-[2px] cursor-pointer transition-colors ${
                    isSelected ? "bg-[#FFF1EC] text-[#D94A1E]" : "hover:bg-[#FFF7F4] text-[#353A3E]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-body font-semibold text-[14px] md:text-[16px]">
                      {opt.label}
                    </span>
                    {isSelected && (
                      <svg
                        width="12"
                        height="10"
                        viewBox="0 0 14 11"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="shrink-0"
                      >
                        <path
                          d="M1.5 5.5L5 9L12.5 1.5"
                          stroke="#D94A1E"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                  <span className="font-body text-[11px] md:text-[12px] text-[#64748B]">
                    {opt.desc}
                  </span>

                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function CustomBackgroundColorPicker({
  color,
  onChange,
  disabled,
}: {
  color: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-2 w-full">
      <ColorPickerPopover
        color={color}
        onChange={onChange}
        label="Choose custom background color"
        disabled={disabled}
        presets={COLOR_PRESETS}
      />
    </div>
  );
}

export function RasterToSvgConverter() {
  const t = useTranslations("raster_to_svg");
  const { status, sessionVersion } = useAuth();

  // Settings
  const [rasterQuality, setRasterQuality] = useState("standard");
  const [rasterColors, setRasterColors] = useState("Auto");
  const [rasterMode, setRasterMode] = useState("auto");
  const [rasterBackground, setRasterBackground] = useState("Preserve");
  const [rasterBgColor, setRasterBgColor] = useState("#ffffff");

  // File & State
  const [rasterFile, setRasterFile] = useState<File | null>(null);
  const [rasterDataUrl, setRasterDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<number | null>(null);
  const [imageDims, setImageDims] = useState<{ width: number; height: number } | null>(null);

  // Conversion result
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    svg: string;
    size: number;
    modeUsed?: "pixel" | "vector";
    tracingModeUsed?: TracingMode;
    resolvedTracingMode?: TracingMode;
    paletteUsed?: PaletteLevel;
    qualityUsed?: QualityLevel;
    backgroundColorUsed?: string;
    advisory?: string;
    conversionsUsed?: number;
    remaining?: number;
  } | null>(null);

  // Preview & Dropdowns
  const [previewMode, setPreviewMode] = useState<"vector" | "source" | "code">("vector");
  const [copiedCode, setCopiedCode] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"quality" | "colors" | "mode" | "background" | null>(null);

  // Auth & Quota
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [limitDownloadDone, setLimitDownloadDone] = useState(false);

  // Storage
  const [storageRestored, setStorageRestored] = useState(false);
  const storageRestoredRef = useRef(false);
  const prevStatusRef = useRef<AuthStatus | null>(null);

  // Refs for outside click
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qualityRef = useRef<HTMLDivElement>(null);
  const colorsRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const convertAbortRef = useRef<AbortController | null>(null);

  // Wipe data when signing out
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if (prev === "authed" && status !== "authed") {
      handleClear();
      setUsage(null);
      setShowSignupPrompt(false);
      setLimitDownloadDone(false);
    } else if (prev === "guest" && status === "authed") {
      // Never carry a guest's failed upload, preview or error into an account.
      // Start the authenticated workspace clean and discard the guest cache.
      handleClear();
      setUsage(null);
      setShowSignupPrompt(false);
      setLimitDownloadDone(false);
    }
  }, [status]);

  // Usage polling
  useEffect(() => {
    if (status === "loading") return;
    if (status === "authed" && !getAccessToken()) return;

    let cancelled = false;
    getUsage()
      .then((u) => {
        if (!cancelled) setUsage(u);
      })
      .catch(() => {
        if (cancelled) return;
      });
    return () => {
      cancelled = true;
    };
  }, [status, sessionVersion]);

  const quotaDisplay = resolveQuotaDisplay(usage);

  // Outside click listener for dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (target.tagName?.toLowerCase() === "label") {
        setOpenDropdown(null);
        return;
      }
      if (openDropdown === "quality" && qualityRef.current && !qualityRef.current.contains(target)) {
        setOpenDropdown(null);
      }
      if (openDropdown === "colors" && colorsRef.current && !colorsRef.current.contains(target)) {
        setOpenDropdown(null);
      }
      if (openDropdown === "background" && backgroundRef.current && !backgroundRef.current.contains(target)) {
        setOpenDropdown(null);
      }
      if (openDropdown === "mode" && modeRef.current && !modeRef.current.contains(target)) {
        setOpenDropdown(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenDropdown(null);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openDropdown]);

  // Smooth progress bar during conversion
  useEffect(() => {
    if (converting) {
      const timer = setTimeout(() => setProgress(90), 50);
      return () => clearTimeout(timer);
    }
    queueMicrotask(() => setProgress(0));
  }, [converting]);

  // Restore state from sessionStorage after hydration
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (typeof saved.imageName === "string") {
            setImageName(saved.imageName);
          }
          if (typeof saved.imageSize === "number") {
            setImageSize(saved.imageSize);
          }
          if (saved.imageDims && typeof saved.imageDims.width === "number") {
            setImageDims(saved.imageDims);
          }
          if (typeof saved.quality === "string") setRasterQuality(saved.quality);
          if (typeof saved.colors === "string") setRasterColors(saved.colors);
          if (typeof saved.background === "string") setRasterBackground(saved.background);
          if (typeof saved.bgColor === "string") setRasterBgColor(saved.bgColor);
          if (typeof saved.mode === "string") setRasterMode(saved.mode);
          if (saved.result && typeof saved.result.svg === "string") {
            setResult(saved.result);
          }
        }
        // Restore image data URL from a separate key to avoid QuotaExceededError
        // when the full state including the large base64 string is saved as one blob.
        try {
          const imgRaw = sessionStorage.getItem(STORAGE_KEY_IMAGE);
          if (imgRaw && typeof imgRaw === "string") {
            setRasterDataUrl(imgRaw);
          }
        } catch {}
      } catch {}
      finally {
        storageRestoredRef.current = true;
        setStorageRestored(true);
      }
    });
  }, [status, sessionVersion]);

  // Save state to sessionStorage
  useEffect(() => {
    if (!storageRestoredRef.current) return;
    try {
      const persistableResult =
        result && result.svg && result.svg.length <= MAX_PERSISTED_RESULT_CHARS ? result : null;
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          imageName,
          imageSize,
          imageDims,
          quality: rasterQuality,
          colors: rasterColors,
          background: rasterBackground,
          bgColor: rasterBgColor,
          mode: rasterMode,
          result: persistableResult,
        })
      );
      // Save image data URL separately — it can be very large and exceed the
      // 5 MB sessionStorage limit when bundled with settings and result.
      if (rasterDataUrl) {
        try {
          sessionStorage.setItem(STORAGE_KEY_IMAGE, rasterDataUrl);
        } catch {
          // QuotaExceededError — image is too large to persist; settings and
          // result are still saved above so the conversion output survives.
        }
      } else {
        sessionStorage.removeItem(STORAGE_KEY_IMAGE);
      }
    } catch {}
  }, [
    rasterDataUrl,
    imageName,
    imageSize,
    imageDims,
    rasterQuality,
    rasterColors,
    rasterMode,
    rasterBackground,
    rasterBgColor,
    result,
  ]);

  // Global clipboard paste listener
  useEffect(() => {
    function handleGlobalPaste(e: ClipboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.clipboardData && e.clipboardData.items) {
        const items = Array.from(e.clipboardData.items);
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              void handleFile(file, true);
              return;
            }
          }
        }
      }
    }
    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, []);

  function handleFile(file: File | undefined | null, pasted = false) {
    if (!file) return;
    setError(null);

    const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
    const isJpg =
      file.type === "image/jpeg" ||
      file.name.toLowerCase().endsWith(".jpg") ||
      file.name.toLowerCase().endsWith(".jpeg");
    const isWebp = file.type === "image/webp" || file.name.toLowerCase().endsWith(".webp");

    if (!isPng && !isJpg && !isWebp) {
      setError(t("errorInvalidFile"));
      showToast("error", t("errorInvalidFile"));
      return;
    }
    if (file.size <= 0) {
      setError(t("errorInvalidFile"));
      showToast("error", t("errorInvalidFile"));
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const message = isPng ? t("errorPngTooLarge") : t("errorTooLarge");
      setError(message);
      showToast("error", message);
      return;
    }

    setRasterFile(file);
    setImageName(file.name);
    setImageSize(file.size);
    setResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setRasterDataUrl(dataUrl);

      const img = new window.Image();
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          const msg = t("errorInvalidFile");
          setError(msg);
          setRasterFile(null);
          setRasterDataUrl(null);
          setImageName(null);
          setImageSize(null);
          showToast("error", msg);
          return;
        }
        setImageDims({ width: img.naturalWidth, height: img.naturalHeight });
        if (pasted) showToast("success", t("toastPasted"));
      };
      img.onerror = () => {
        const msg = t("errorInvalidFile");
        setError(msg);
        setRasterFile(null);
        setRasterDataUrl(null);
        setImageName(null);
        setImageSize(null);
        setImageDims(null);
        showToast("error", msg);
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      const msg = t("errorInvalidFile");
      setError(msg);
      setRasterFile(null);
      setRasterDataUrl(null);
      setImageDims(null);
      showToast("error", msg);
    };
    reader.readAsDataURL(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    void handleFile(e.dataTransfer.files?.[0]);
  }

  function handleClear() {
    convertAbortRef.current?.abort();
    setConverting(false);
    setRasterFile(null);
    setRasterDataUrl(null);
    setImageName(null);
    setImageSize(null);
    setImageDims(null);
    setResult(null);
    setError(null);
    setPreviewMode("vector");
    setRasterQuality("standard");
    setRasterColors("Auto");
    setRasterMode("auto");
    setRasterBackground("Preserve");
    setRasterBgColor("#ffffff");
    setOpenDropdown(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY_IMAGE);
    } catch {}
  }

  function handleResetSettings() {
    setRasterQuality("standard");
    setRasterColors("Auto");
    setRasterMode("auto");
    setRasterBackground("Preserve");
    setRasterBgColor("#ffffff");
    setOpenDropdown(null);
    setResult(null);
    setError(null);
  }

  async function handleLoadSample() {
    try {
      const res = await fetch("/apple-touch-icon.png");
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const file = new File([blob], "crushsvg-icon.png", { type: "image/png" });
      handleFile(file);
      showToast("success", t("toastSampleLoaded"));
    } catch {
      showToast("error", t("toastSampleError"));
    }
  }

  async function handleConvert() {
    if ((rasterFile?.size ?? imageSize ?? 0) > MAX_FILE_SIZE_BYTES) {
      const isPng = imageName?.toLowerCase().endsWith(".png");
      const message = isPng ? t("errorPngTooLarge") : t("errorTooLarge");
      setError(message);
      showToast("error", message);
      return;
    }
    if (limitReached && status !== "authed") {
      setShowSignupPrompt(true);
      showToast("info", "You've used your 3 free conversions. Log in to continue.");
      return;
    }
    if (!rasterFile && !rasterDataUrl) {
      showToast("error", t("errorInvalidFile"));
      return;
    }
    setError(null);
    setConverting(true);
    let conversionSucceeded = false;

    const controller = new AbortController();
    convertAbortRef.current = controller;

    try {
      let fileToConvert: File;
      if (rasterFile) {
        fileToConvert = rasterFile;
      } else {
        const res = await fetch(rasterDataUrl!);
        const blob = await res.blob();
        fileToConvert = new File([blob], imageName || "restored-image.png", { type: blob.type });
      }

      const formData = new FormData();
      formData.append("file", fileToConvert);
      formData.append("mode", MODE_MAP[rasterMode] ?? "auto");
      formData.append("quality", rasterQuality === "max" ? "max" : rasterQuality === "draft" ? "draft" : "standard");
      const colorCount = PALETTE_MAP[rasterColors];
      if (colorCount) formData.append("colorCount", colorCount);
      formData.append("background", BG_MAP[rasterBackground] ?? "preserve");
      if (rasterBackground === "Custom") formData.append("bgColor", normalizeHex(rasterBgColor));

      const response = await authFetch("/api/v1/vectorize", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.success || !body.payload?.svg) {
        const apiError = body?.payload?.error;
        throw new ApiError(
          response.status,
          apiError?.code ?? "vectorization_failed",
          apiError?.message ?? "Could not vectorize this image. Please try again."
        );
      }
      const converted = body.payload as {
        svg: string;
        modeUsed?: "pixel" | "vector";
        size?: number;
        imageClass?: string;
        advisory?: string;
        conversionsUsed?: number;
        remaining?: number;
      };
      const resolvedMode: TracingMode = converted.imageClass === "mono" || converted.imageClass === "line-art"
        ? "line-art"
        : converted.imageClass === "photo" ? "photo" : "logo";

      if (controller.signal.aborted) return;

      setResult({
        svg: converted.svg,
        size: new Blob([converted.svg]).size,
        modeUsed: converted.modeUsed ?? "vector",
        tracingModeUsed: MODE_MAP[rasterMode] ?? "auto",
        resolvedTracingMode: resolvedMode,
        paletteUsed: PALETTE_MAP[rasterColors] ? String(PALETTE_MAP[rasterColors]) as PaletteLevel : "auto",
        qualityUsed: rasterQuality === "max" ? "high" : rasterQuality === "draft" ? "low" : "standard",
        backgroundColorUsed: rasterBackground === "Custom" ? normalizeHex(rasterBgColor) : undefined,
        advisory: converted.advisory,
        conversionsUsed: converted.conversionsUsed,
        remaining: converted.remaining,
      });
      setPreviewMode("vector");
      conversionSucceeded = true;
      trackConversion("raster_vectorized", { output_format: "svg" });
      
      // `/api/v1/vectorize` already increments the authoritative counter, so
      // this only re-reads it. Calling the tracking endpoint here as well would
      // double-count the conversion.
      void refreshUsage(setUsage);
    } catch (err) {
      if (controller.signal.aborted) return;
      let msg = err instanceof Error ? err.message : t("errorConversion");
      if (err instanceof ApiError) {
        msg = err.message;
      } else if (err instanceof DOMException || (err instanceof TypeError && msg.toLowerCase().includes("failed to fetch"))) {
        msg = "Conversion request failed. The image may be too large or the network connection was interrupted.";
      }
      const visibleError = err instanceof ApiError && err.code === "file_too_large"
        ? msg
        : `Conversion failed: ${msg || "Please try again."}`;
      setError(visibleError);
      showToast("error", visibleError);
      
      try {
        await trackConversionUsage({
          inputFormat: (rasterFile?.name || imageName || "").split('.').pop()?.toLowerCase() || 'png',
          outputFormat: 'svg',
          success: false,
          errorReason: msg,
        });
      } catch (e) {}
    } finally {
      if (convertAbortRef.current === controller) {
        convertAbortRef.current = null;
        setConverting(false);
      }
      if (conversionSucceeded && !controller.signal.aborted) {
        showToast("success", t("toastVectorizationComplete"));
      }
    }
  }

  function handleDownload() {
    if (!result?.svg) return;
    if (limitReached && status !== "authed") {
      setShowSignupPrompt(true);
      showToast("info", "You've used your 3 free conversions. Log in to continue.");
      return;
    }
    const blob = new Blob([result.svg], { type: "image/svg+xml;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const baseName = (imageName || "vectorized").replace(/\.[^/.]+$/, "");
    a.href = downloadUrl;
    a.download = `crushsvg-${baseName}-${Date.now()}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(downloadUrl);
    showToast("success", t("toastDownloadStarted"));
    trackConversion("svg_downloaded", { output_format: "svg" });

    if (limitReached && status !== "authed") {
      setLimitDownloadDone(true);
      setShowSignupPrompt(true);
    }
  }

  async function handleCopySvg() {
    if (!result?.svg) return;
    try {
      await navigator.clipboard.writeText(result.svg);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showToast("success", t("toastCopied"));
    } catch {
      showToast("error", t("toastCopyFailed"));
    }
  }

  const limitReached = hasQuotaLimitReached(usage);
  const isSvgResult = !!result?.svg;
  const previewSvgUrl = useMemo(() => {
    if (!result?.svg) return "";
    return svgToDataUrl(result.svg);
  }, [result?.svg]);

  const fileExt = imageName ? imageName.split(".").pop()?.toUpperCase() : "IMAGE";

  return (
    <>
      <section
        id="converter"
        className="w-full min-w-0 max-w-full md:max-w-[720px] lg:max-w-[1286px] mx-auto mt-[24px] md:mt-[48px] mb-[60px] md:mb-[100px] scroll-mt-[70px] md:scroll-mt-[96px]"
        style={{ cursor: "default" }}
      >
        {/* Outer Dashed Border Box */}
        <div className="w-full min-w-0 max-w-full h-auto border-none md:border md:border-dashed md:border-[#8F8F8F] rounded-none md:rounded-[32px] p-0 md:p-[12px] transition-all duration-300">
          {/* Inner Dashed Border Box */}
          <div className="w-full min-w-0 max-w-full h-auto bg-transparent md:bg-[#FFFFFF] border-none md:border md:border-dashed md:border-[#8F8F8F] rounded-none md:rounded-[24px] flex flex-col justify-center px-0 md:px-[68px] py-[20px] md:py-[56px] transition-all duration-300">
            {/* Two-Column Grid */}
            <div className="flex min-w-0 flex-col xl:flex-row xl:items-start justify-center w-full gap-[24px] md:gap-[30px] xl:gap-[24px]">
              {/* ============================================================ */}
              {/* LEFT COLUMN: Source Image Upload & Info                      */}
              {/* ============================================================ */}
              <div className="w-full min-w-0 xl:w-[547px] xl:shrink-0 flex flex-col">
                {/* Column Header */}
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-[10px] gap-y-[4px] mb-[12px] min-h-[36px]">
                  <h2 className="min-w-0 font-heading font-semibold text-[16px] text-[#475569]">
                    {t("sourceImage")}
                  </h2>
                  <div className="flex min-w-0 flex-wrap items-center justify-end gap-[10px]">
                    {/* Clear Button */}
                    <button
                      type="button"
                      onClick={handleClear}
                      disabled={converting || !rasterDataUrl}
                      aria-label="Clear uploaded image"
                      className={`group relative rounded-[6px] px-[12px] py-[4px] font-body font-medium text-[12px] md:text-[12px] overflow-hidden transition-opacity duration-300 ${
                        rasterDataUrl
                          ? converting
                            ? "opacity-50 cursor-not-allowed pointer-events-none"
                            : "opacity-100"
                          : "opacity-0 pointer-events-none"
                      }`}
                    >
                      <div
                        className="absolute inset-0 z-0 pointer-events-none"
                        style={{
                          border: "1px solid transparent",
                          background:
                            "linear-gradient(#FFFFFF, #FFFFFF) padding-box, linear-gradient(to right, #D94A1E, #FF9A3D) border-box",
                          borderRadius: "inherit",
                        }}
                      />
                      <div className="absolute inset-0 z-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-in-out pointer-events-none bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D]" />
                      <span className="relative z-10 text-[#D94A1E] group-hover:text-white transition-colors duration-300 ease-in-out">
                        Clear
                      </span>
                    </button>

                    {/* Usage Counter */}
                    {status !== "loading" && (usage || status === "authed") && (
                      <span className="min-w-0 break-words text-right font-body font-normal text-[12px] md:text-[14px] text-[#475569]">
                        {quotaDisplay.kind === "unlimited"
                          ? t("unlimitedConversions")
                          : quotaDisplay.kind === "counted"
                          ? t("conversionsUsed", { used: quotaDisplay.used, total: quotaDisplay.total })
                          : "\u00A0"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  id="raster-file-upload"
                  type="file"
                  aria-label="Upload PNG or JPG image file"
                   accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  className="absolute w-0 h-0 opacity-0 overflow-hidden"
                  onChange={(e) => {
                    void handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                {/* Main Upload / File Display Card */}
                {rasterDataUrl ? (
                  /* State: Image Selected */
                  <div
                    onClick={() => !converting && fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    role="button"
                    tabIndex={0}
                    aria-label="Click to replace image"
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !converting) fileInputRef.current?.click();
                    }}
                    className={`relative w-full h-[220px] md:h-[364px] rounded-[12px] border cursor-pointer ${
                      dragOver
                        ? "border-solid border-brand-primary bg-orange-50/40"
                        : `border-[#8F8F8F] bg-white ${converting ? '' : 'hover:bg-gray-50/60'} focus-visible:border-brand-primary focus-visible:outline-none`
                    } flex items-center justify-center p-[20px] overflow-hidden group transition-colors`}
                  >
                    {/* Selected Image */}
                    <img
                      src={rasterDataUrl}
                      alt={imageName || "Selected raster image"}
                      className={`relative z-10 max-h-[170px] md:max-h-[230px] max-w-[90%] object-contain drop-shadow-sm transition-transform duration-200 ${converting ? '' : 'group-hover:scale-[1.02]'}`}
                    />

                    {/* Format Pill Badge */}
                    <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-brand-primary backdrop-blur-xs text-white px-2.5 py-1 rounded-md text-[12px] font-heading font-medium tracking-wide">
                      <span>{fileExt}</span>
                      {imageDims && (
                        <span className="text-white/80 text-[12px]">
                          {imageDims.width}×{imageDims.height}
                        </span>
                      )}
                    </div>

                    {/* Replace Overlay Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        // Stop propagation so the click does not also reach the
                        // surrounding card click handler and open the picker twice.
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      disabled={converting}
                      className={`absolute top-3 right-3 z-20 group/btn rounded-[6px] px-[12px] py-[4px] font-body font-medium text-[12px] overflow-hidden transition-opacity duration-300 shadow-sm cursor-pointer ${
                        converting ? "opacity-50 cursor-not-allowed pointer-events-none" : "opacity-100"
                      }`}
                    >
                      <div
                        className="absolute inset-0 z-0 pointer-events-none"
                        style={{
                          border: "1px solid transparent",
                          background:
                            "linear-gradient(#FFFFFF, #FFFFFF) padding-box, linear-gradient(to right, #D94A1E, #FF9A3D) border-box",
                          borderRadius: "inherit",
                        }}
                      />
                      <div className={`absolute inset-0 z-0 opacity-0 ${converting ? '' : 'group-hover/btn:opacity-100'} transition-opacity duration-300 ease-in-out pointer-events-none bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D]`} />
                      <span className={`relative z-10 text-[#D94A1E] ${converting ? '' : 'group-hover/btn:text-white'} transition-colors duration-300 ease-in-out`}>
                        Replace Image
                      </span>
                    </button>

                    {/* Drag Replace Feedback */}
                    {dragOver && (
                      <div className="absolute inset-0 z-30 bg-white/90 flex items-center justify-center font-body font-medium text-[15px] text-brand-primary">
                        {t("dropToReplace")}
                      </div>
                    )}
                  </div>
                ) : (
                  /* State: Empty Dropzone */
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    role="button"
                    tabIndex={0}
                    aria-label="Drag and drop or select an image file to vectorize"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                    }}
                    className={`w-full min-w-0 max-w-full h-[220px] md:h-[364px] rounded-[12px] border ${
                      dragOver
                        ? "border-solid border-brand-primary bg-orange-50/30"
                        : "border-dashed border-[#D5D8DC] bg-white"
                    } flex flex-col items-center justify-center gap-[12px] p-[20px] cursor-pointer hover:bg-gray-50/80 focus-visible:border-brand-primary focus-visible:border-solid focus:outline-none active:border-brand-primary transition-colors`}
                  >
                    <Image
                      src={IMAGES.drag}
                      alt="Upload Image"
                      width={72}
                      height={72}
                      className="w-[48px] h-[48px] md:w-[56px] md:h-[56px] object-contain transition-transform duration-300 group-hover:scale-105"
                      style={{ width: "auto", height: "auto" }}
                    />

                    <div className="max-w-full min-w-0 break-words font-body text-[16px] md:text-[18px] font-semibold text-text-dark text-center">
                      {t("uploadLabel")}
                    </div>

                    <p className="text-center font-body text-[12px] md:text-[13px] text-[#64748B]">{t("browseHint")}</p>

                    <span className="inline-flex min-w-[230px] items-center justify-center rounded-[10px] bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D] px-8 py-[14px] font-body text-[15px] font-semibold text-white shadow-sm">
                      {t("selectImage")}
                    </span>

                    <p className="max-w-full min-w-0 break-words font-body text-[12px] md:text-[13px] text-[#64748B] text-center">
                      {t("uploadHint")}
                    </p>
                  </div> 
                )} 

                {error && (
                  <p role="alert" className="mt-2 text-sm text-red-500">{error}</p>
                )}
                {rasterDataUrl ? (
                  <p className="mt-4 min-h-8 text-[12px] leading-5 text-[#64748B]">
                    <span className="font-medium text-[#334155]">{imageName || "raster-image.png"}</span>
                    {imageDims ? ` · ${imageDims.width} × ${imageDims.height}px` : ""}
                    {imageSize ? ` · ${formatFileSize(imageSize)}` : ""}
                  </p>
                ) : (
                  <p className="mt-4 min-h-8 text-[12px] leading-5 text-[#64748B]">
                    {t("uploadTip")}
                  </p>
                )}

                {/* Result Details */}
                {result && result.size > 0 && (
                  <p className="w-full min-w-0 max-w-full break-words font-body font-normal text-[12px] md:text-[13px] text-[#64748B] mt-[10px]">
                    {result.modeUsed === "vector" ? t("resultVectorPaths") : t("resultPixelPerfect")}
                    {result.tracingModeUsed === "auto" && result.resolvedTracingMode
                      ? ` · Auto → ${result.resolvedTracingMode.charAt(0).toUpperCase()}${result.resolvedTracingMode.slice(1)}`
                      : result.tracingModeUsed
                        ? ` · ${result.tracingModeUsed.charAt(0).toUpperCase()}${result.tracingModeUsed.slice(1)}`
                        : ""}
                    {result.qualityUsed ? ` · ${result.qualityUsed.charAt(0).toUpperCase()}${result.qualityUsed.slice(1)}` : ""}
                    {result.resolvedTracingMode === "line-art" ? " · Palette N/A" : result.paletteUsed && result.paletteUsed !== "auto" ? ` · ${result.paletteUsed} Colors` : ""}
                    {BG_MAP[rasterBackground] === "transparent" ? " · Transparent" : ""}
                    {result.backgroundColorUsed ? ` · BG ${result.backgroundColorUsed}` : ""}
                    {result.advisory ? ` · ⚠ ${result.advisory}` : ""}
                    {" · "}{formatFileSize(result.size)} · {result.modeUsed === "vector" ? t("infinitelyScalable") : t("sourceResolution")}
                  </p>
                )}
              </div>

              {/* ============================================================ */}
              {/* RIGHT COLUMN: Live Preview & Vector Controls                 */}
              {/* ============================================================ */}
              <div className="w-full min-w-0 xl:w-[547px] xl:shrink-0 flex flex-col">
                {/* Column Header with View Mode Tabs */}
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-[8px] mb-[12px] min-h-[36px]">
                  <h2 className="min-w-0 font-heading font-semibold text-[16px] text-[#475569]">
                    {result ? (result.modeUsed === "vector" ? t("vectorOutput") : t("svgOutput")) : t("livePreview")}
                  </h2>

                  {/* Mode Tabs (Vector / Source / Code) */}
                  {result && (
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-[4px] bg-[#F1F5F9] p-[3px] rounded-[8px]">
                      <button
                        type="button"
                        onClick={() => setPreviewMode("vector")}
                        className={`px-[10px] py-[3px] rounded-[6px] font-body text-[12px] font-medium transition-all cursor-pointer ${
                          previewMode === "vector"
                            ? "bg-white text-brand-primary shadow-xs"
                            : "text-[#64748B] hover:text-[#202427]"
                        }`}
                      >
                        {result.modeUsed === "vector" ? t("vectorSvgTab") : t("svgOutput")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode("source")}
                        className={`px-[10px] py-[3px] rounded-[6px] font-body text-[12px] font-medium transition-all cursor-pointer ${
                          previewMode === "source"
                            ? "bg-white text-brand-primary shadow-xs"
                            : "text-[#64748B] hover:text-[#202427]"
                        }`}
                      >
                        {t("sourceTab")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode("code")}
                        className={`px-[10px] py-[3px] rounded-[6px] font-body text-[12px] font-medium transition-all cursor-pointer ${
                          previewMode === "code"
                            ? "bg-white text-brand-primary shadow-xs"
                            : "text-[#64748B] hover:text-[#202427]"
                        }`}
                      >
                        {t("svgCodeTab")}
                      </button>
                    </div>
                  )}
                </div>

                {/* Main Preview Container */}
                <div
                  className="w-full min-w-0 h-[220px] md:h-[364px] rounded-[12px] border border-[#D5D8DC] flex items-center justify-center relative overflow-hidden bg-white p-[24px] md:p-[40px]"
                >
                  {converting ? (
                    /* Converting Animation State */
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="w-10 h-10 border-3 border-[#E2E8F0] border-t-brand-primary rounded-full animate-spin" />
                      <span className="font-body font-medium text-[14px] text-text-dark">
                        {t("vectorizing")}
                      </span>
                    </div>
                  ) : previewMode === "code" && result ? (
                    /* SVG Code Viewer State */
                    <div className="w-full h-full min-w-0 min-h-0 flex flex-col bg-white border border-[#EAEAEA] rounded-[8px] p-[16px] shadow-inner overflow-hidden relative">
                      <div className="flex items-center justify-between pb-[8px] border-b border-gray-200 mb-[8px] shrink-0">
                        <span className="text-[12px] font-mono text-[#353A3E]">
                          {t("svgMarkup", { size: formatFileSize(result.size) })}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopySvg}
                          className="flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium bg-gray-100 hover:bg-brand-primary text-[#353A3E] hover:text-white rounded-md transition-colors cursor-pointer"
                        >
                          <svg
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                          </svg>
                          {copiedCode ? t("copied") : t("copyCode")}
                        </button>
                      </div>
                      <pre className="flex-1 min-w-0 min-h-0 overflow-x-hidden overflow-y-auto font-mono text-[12px] md:text-[13px] leading-[1.5] text-[#4B5563] brand-scrollbar whitespace-pre-wrap break-all select-text">
                        {result.svg}
                      </pre>
                    </div>
                  ) : previewMode === "source" && rasterDataUrl ? (
                    /* Source Comparison View State */
                    <div className="relative w-full h-full flex flex-col items-center justify-center">
                      <img
                        src={rasterDataUrl}
                        alt="Original source image"
                        className="max-w-full max-h-full object-contain drop-shadow-md"
                      />
                      <span className="absolute bottom-2 right-2 bg-brand-primary text-white text-[12px] font-heading px-2 py-0.5 rounded shadow-xs">
                        {t("originalRaster")}
                      </span>
                    </div>
                  ) : result && previewSvgUrl ? (
                    /* Converted Vector SVG State */
                    <div className="relative w-full h-full flex flex-col items-center justify-center">
                      {BG_MAP[rasterBackground] === "transparent" && (
                        <div
                          className="absolute inset-0 z-0 opacity-40 rounded-[8px]"
                          style={{
                            backgroundImage:
                              "linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)",
                            backgroundSize: "16px 16px",
                            backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                          }}
                        />
                      )}
                      <img
                        src={previewSvgUrl}
                        alt="Vectorized SVG output"
                        className="max-w-full max-h-full object-contain drop-shadow-md relative z-10"
                      />
                    </div>
                  ) : rasterDataUrl ? (
                    /* Image Uploaded, Ready to Convert State */
                    <div className="relative w-full h-full flex flex-col items-center justify-center opacity-85">
                      <img
                        src={rasterDataUrl}
                        alt="Uploaded preview"
                        className="max-w-full max-h-full object-contain filter grayscale-[30%]"
                      />
                      <div className="absolute inset-0 bg-white/40 flex items-center justify-center">
                        <span className="bg-white/90 backdrop-blur-xs border border-gray-200 text-text-dark font-body font-medium text-[13px] px-3 py-1.5 rounded-full shadow-sm">
                          {t("clickVectorizeBelow")}
                        </span>
                      </div>
                    </div>
                  ) : storageRestored ? (
                    /* Empty Placeholder State */
                    <div className="flex flex-col items-center justify-center gap-2">
                      <img
                        src={IMAGES.uploadImage}
                        alt="Upload placeholder"
                        className="w-[83px] h-[83px] object-contain"
                      />
                      <p className="font-body text-[13px] text-[#94A3B8]">
                        {t("previewPlaceholder")}
                      </p>
                    </div>
                  ) : null}
                </div>

              </div>
            </div>

                {/* ========================================================== */}
                {/* Vectorization settings spanning both columns             */}
                {/* ========================================================== */}
                <div
                  className={`w-full min-w-0 mt-[16px] md:mt-[20px] rounded-[12px] border border-[#F2B39A] bg-white p-[16px] md:p-[22px] transition-all duration-300 flex flex-col justify-between ${
                    converting ? "pointer-events-none opacity-50" : ""
                  }`}
                >
                  <h3 className="mb-4 font-heading font-semibold text-[17px] text-[#374151]">{t("settingsTitle")}</h3>
                  <div className="grid min-w-0 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[12px] md:gap-[20px] w-full">
                    {/* Quality Dropdown */}
                    <VectorDropdown
                      label={t("qualityLabel")}
                      value={rasterQuality}
                      options={QUALITY_OPTIONS}
                      onChange={(val) => {
                        setRasterQuality(val);
                        setOpenDropdown(null);
                        setResult(null);
                      }}
                      isOpen={openDropdown === "quality"}
                      onToggle={() => setOpenDropdown(openDropdown === "quality" ? null : "quality")}
                      dropdownRef={qualityRef}
                      disabled={converting}
                    />

                    {/* Colors Dropdown */}
                    <VectorDropdown
                      label={t("colorPaletteLabel")}
                      value={rasterColors}
                      options={COLOR_OPTIONS}
                      onChange={(val) => {
                        setRasterColors(val);
                        setOpenDropdown(null);
                        setResult(null);
                      }}
                      isOpen={openDropdown === "colors"}
                      onToggle={() => setOpenDropdown(openDropdown === "colors" ? null : "colors")}
                      dropdownRef={colorsRef}
                      disabled={converting}
                    />

                    {/* Background Dropdown */}
                    <div className="relative min-w-0">
                      <VectorDropdown
                        label={t("backgroundLabel")}
                        value={rasterBackground}
                        options={BACKGROUND_OPTIONS}
                        onChange={(val) => {
                          setRasterBackground(val);
                          setOpenDropdown(null);
                          setResult(null);
                        }}
                        isOpen={openDropdown === "background"}
                        onToggle={() => setOpenDropdown(openDropdown === "background" ? null : "background")}
                        dropdownRef={backgroundRef}
                        disabled={converting}
                        customColor={rasterBgColor}
                      />
                      {rasterBackground === "Custom" && (
                        <CustomBackgroundColorPicker
                          color={rasterBgColor}
                          disabled={converting}
                          onChange={(color) => {
                            setRasterBgColor(color);
                            setResult(null);
                          }}
                        />
                      )}
                    </div>

                    {/* Tracing Mode Dropdown */}
                    <VectorDropdown
                      label={t("tracingModeLabel")}
                      value={rasterMode}
                      options={MODE_OPTIONS}
                      onChange={(val) => {
                        setRasterMode(val);
                        setOpenDropdown(null);
                        setResult(null);
                      }}
                      isOpen={openDropdown === "mode"}
                      onToggle={() => setOpenDropdown(openDropdown === "mode" ? null : "mode")}
                      dropdownRef={modeRef}
                      disabled={converting}
                    />
                  </div>

                </div>

                {/* Advisory Banner (e.g. photo limitations) */}
                {result && result.advisory && (
                  <div
                    role="note"
                    className="rounded-[8px] border border-amber-200 bg-amber-50 px-[14px] py-[10px] mt-[12px] font-body text-[14px] leading-[18px] text-amber-800"
                  >
                    {result.advisory}
                  </div>
                )}

                {/* Action CTA Buttons Row */}
                {converting ? (
                  <div className="w-full h-[48px] mt-[12px] md:mt-[16px] flex flex-col items-center justify-center gap-[6px]">
                    <div className="w-full sm:w-[280px] lg:w-[340px] h-[6px] bg-[#E2E8F0] rounded-full overflow-hidden relative">
                      <div
                        className="absolute top-0 left-0 h-full bg-[#D94A1E] rounded-full animate-[indeterminate_1.8s_ease-in-out_infinite]"
                        style={{ width: "40%" }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex min-w-0 max-w-full flex-col items-center justify-center gap-[12px] md:gap-[16px] mt-[12px] md:mt-[16px] relative">
                    {mounted && limitReached && status !== "authed" && (limitDownloadDone || !isSvgResult) ? (
                      <div className="flex w-full flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setShowSignupPrompt(true)}
                          className="h-[48px] w-full max-w-[264px] rounded-[10px] bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D] px-5 font-body text-[14px] font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
                        >
                          {t("signUpUnlimited")}
                        </button>
                        <button type="button" onClick={handleResetSettings} disabled={converting} className="h-[48px] w-full max-w-[234px] rounded-[10px] border border-[#F2B39A] bg-white px-5 font-body text-[14px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7F3] disabled:opacity-50">{t("resetSettings")}</button>
                      </div>
                    ) : isSvgResult ? (
                      <>
                        <div className="flex w-full flex-wrap items-center justify-center gap-3">
                          <Button
                            className="h-[48px] w-full max-w-[264px] rounded-[10px] px-5 shadow-sm"
                            onClick={handleDownload}
                            disabled={converting}
                          >
                            <span className="flex w-full items-center justify-center gap-2 text-[14px] font-semibold">
                              {t("downloadButton")}
                              <Image src={IMAGES.exportIcon} alt="" width={16} height={16} className="brightness-0 invert" />
                            </span>
                          </Button>
                          <button type="button" onClick={handleResetSettings} disabled={converting} className="h-[48px] w-full max-w-[234px] rounded-[10px] border border-[#F2B39A] bg-white px-5 font-body text-[14px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7F3] disabled:opacity-50">{t("resetSettings")}</button>
                        </div>

                        {/* Secondary Actions */}
                        <div className="flex items-center gap-[16px] mt-[2px]">
                          <button
                            type="button"
                            onClick={handleCopySvg}
                            className="font-body text-[13px] font-medium text-[#475569] hover:text-brand-primary transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                            </svg>
                            {t("copySvgCode")}
                          </button>
                          <span className="text-[#CBD5E1]">&bull;</span>
                          <button
                            type="button"
                            onClick={handleConvert}
                            disabled={converting}
                            className="font-body text-[13px] font-medium text-[#475569] hover:text-[#202427] transition-colors cursor-pointer"
                          >
                            {t("revectorize")}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-center gap-3">
                        <Button
                          className="h-[48px] w-full max-w-[264px] rounded-[10px] px-5 shadow-sm"
                          onClick={handleConvert}
                          disabled={converting || !rasterDataUrl}
                        >
                          <span className="flex w-full items-center justify-center gap-2 text-[14px] font-semibold">
                            {t("convertButton")}
                            <Image src={IMAGES.exportIcon} alt="" width={18} height={18} className="brightness-0 invert" />
                          </span>
                        </Button>
                        <button type="button" onClick={handleResetSettings} disabled={converting} className="h-[48px] w-full max-w-[234px] rounded-[10px] border border-[#F2B39A] bg-white px-5 font-body text-[14px] font-semibold text-[#374151] transition-colors hover:bg-[#FFF7F3] disabled:opacity-50">{t("resetSettings")}</button>
                      </div>
                    )}

                  </div>
                )}
          </div>
        </div>
      </section>

      {/* Signup Modal when Guest Quota is reached */}
      {showSignupPrompt && status !== "authed" && (
        <SignupPromptModal onClose={() => setShowSignupPrompt(false)} />
      )}
    </>
  );
}
