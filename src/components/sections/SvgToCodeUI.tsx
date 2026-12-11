"use client";



import React, { useEffect, useMemo, useRef, useState } from "react";

import Image from "next/image";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/Button";

import {

  generateSvgCode,
  sanitizeComponentName,

  type TargetFramework,

  type SvgToCodeOptions,

} from "@/lib/svg/svg-to-code";

import { isValidSvgContent } from "@/lib/client/converter";

import { parseSvgDimensions } from "@/lib/svg/svg-dims";
import { optimizeSvg } from "@/lib/svg/svg-optimizer";

import { showToast } from "@/lib/client/toast-bridge";

import { trackConversion } from "@/lib/client/analytics";

import { useAuth } from "@/lib/client/auth-context";

import { SignupPromptModal } from "@/components/modals/SignupPromptModal";

import { getUsage, trackConversionUsage } from "@/lib/client/sessions";

import { hasQuotaLimitReached, refreshUsage, resolveQuotaDisplay } from "@/lib/client/quota";

import { getAccessToken } from "@/lib/client/http";

import type { UsageInfo } from "@/lib/shared/shared-types";

import { IMAGES } from "@/lib/shared/images";
import { SVG_EDITOR_PLACEHOLDER } from "@/lib/svg/editor-placeholder";



const FRAMEWORK_OPTIONS: { id: TargetFramework; label: string; ext: string }[] = [
  { id: "react-tsx", label: "React Web", ext: "tsx" },
  { id: "react-native", label: "React Native", ext: "tsx" },
  { id: "preact-tsx", label: "Preact", ext: "tsx" },
];



export function SvgToCodeUI() {

  const t = useTranslations("svg_to_code_ui");
  const tToast = useTranslations("toasts");

  const tUpload = useTranslations("upload_interface");

  const tDownload = useTranslations("download_interface");

  const tUsage = useTranslations("usage");

  const [svgInput, setSvgInput] = useState<string>("");

  const [componentName, setComponentName] = useState<string>("");

  const [activeTab, setActiveTab] = useState<TargetFramework>("react-tsx");

  const [currentColor, setCurrentColor] = useState<boolean>(false);

  const [forwardRef, setForwardRef] = useState<boolean>(false);
  const [expandProps, setExpandProps] = useState<boolean>(false);
  const [removeDimensions, setRemoveDimensions] = useState<boolean>(false);
  const [runOptimization, setRunOptimization] = useState<boolean>(true);
  const [previewWidth, setPreviewWidth] = useState<number>(480);
  const [previewScale, setPreviewScale] = useState<number>(2);
  const [transparentPreview, setTransparentPreview] = useState<boolean>(false);

  const [dragOver, setDragOver] = useState<boolean>(false);

  const [copiedCode, setCopiedCode] = useState<boolean>(false);


  const [usage, setUsage] = useState<UsageInfo | null>(null);

  const [showSignupPrompt, setShowSignupPrompt] = useState(false);

  const [isDownloading, setIsDownloading] = useState(false);



  const fileInputRef = useRef<HTMLInputElement>(null);



  const { status, sessionVersion } = useAuth();



  // Conversion usage shown on the code card header. `/api/v1/usage` is the

  // single source of truth: it reports `limit` (3 guest/unverified, 5 verified)

  // and only sets `isUnlimited` for a real admin, so the label is never

  // inferred from the auth status here.

  useEffect(() => {

    if (status === "loading") return;

    if (status === "authed" && !getAccessToken()) return;



    let cancelled = false;

    getUsage()

      .then((u) => {

        if (!cancelled) {

          setUsage(u);

        }

      })

      .catch(() => {

        if (cancelled) return;

      });

    return () => {

      cancelled = true;

    };

  }, [status, sessionVersion]);



  const quotaDisplay = resolveQuotaDisplay(usage);



  const dims = useMemo(() => parseSvgDimensions(svgInput), [svgInput]);

  const aspectLabel = dims.width && dims.height ? ` (aspect ratio ${(dims.width / dims.height).toFixed(3)})` : "";

  const isValid = useMemo(() => isValidSvgContent(svgInput), [svgInput]);



  const cleanSvgMarkup = useMemo(() => {

    if (!isValid || !svgInput.trim()) return "";

    return svgInput

      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")

      .replace(/on\w+="[^"]*"/gi, "");

  }, [isValid, svgInput]);

  const svgForGeneration = useMemo(() => {
    if (!cleanSvgMarkup || !runOptimization) return cleanSvgMarkup;
    return optimizeSvg(cleanSvgMarkup, { precision: 3 }).optimizedSvg;
  }, [cleanSvgMarkup, runOptimization]);



  const options: SvgToCodeOptions = useMemo(

    () => ({

      componentName,

      currentColor,

      forwardRef,

      expandProps,

      removeDimensions,

    }),

    [componentName, currentColor, forwardRef, expandProps, removeDimensions]

  );



  const generatedCode = useMemo(() => {

    if (!svgInput.trim()) return "";

    if (!isValid) return "";

    try {

      return generateSvgCode(svgForGeneration, activeTab, options);

    } catch {

      return "// Could not transform SVG. Please verify your SVG markup.";

    }

  }, [svgInput, svgForGeneration, activeTab, options, isValid]);



  async function handleFile(file: File | undefined | null) {

    if (!file) return;

    if (!file.type.includes("svg") && !file.name.toLowerCase().endsWith(".svg")) {

      showToast("error", t("invalidSvgFile"));

      return;

    }

    if (file.size > 10 * 1024 * 1024) {

      showToast("error", t("fileTooLarge"));

      return;

    }

    try {

      const text = await file.text();

      setSvgInput(text.trim());

      const baseName = file.name.replace(/\.svg$/i, "");

      setComponentName(baseName.replace(/[^a-zA-Z0-9_-]/g, "") || "CustomIcon");

      showToast("success", tToast("fileLoaded"), { duration: 3000 });

    } catch {

      showToast("error", t("fileReadError"));

    }

  }



  function handleDrop(e: React.DragEvent) {

    e.preventDefault();

    setDragOver(false);

    void handleFile(e.dataTransfer.files?.[0]);

  }



  async function handleCopyCode() {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showToast("success", tDownload("copied"));
    } catch {
      showToast("error", t("copyFailed"));
    }
  }

  async function handleDownload() {

    if (!generatedCode || isDownloading) return;



    // Fast-path: if we already know the quota is exhausted, block immediately.

    if (hasQuotaLimitReached(usage) && status !== "authed") {

      setShowSignupPrompt(true);

      showToast("info", tUsage("loginRequired"));

      return;

    }



    // For guest users: atomically increment on the server BEFORE downloading.

    // The server response is the source of truth – localStorage/cookie spoofing

    // cannot bypass this gate.

    if (status !== "authed") {

      setIsDownloading(true);

      let updatedUsage: import("@/lib/shared/shared-types").UsageInfo | null = null;

      try {

        updatedUsage = await trackConversionUsage({

          inputFormat: "svg",

          outputFormat: activeTab,

          success: true,

        });

        // After increment: if the new count equals or exceeds the limit the

        // server returned limitReached=true – block the download.

        if (updatedUsage?.limitReached) {

          setShowSignupPrompt(true);

          showToast("info", tUsage("loginRequired"));

          setUsage(updatedUsage);

          return;

        }

        if (updatedUsage) setUsage(updatedUsage);

      } catch {

        // Network failure – check local state; if exhausted, block; else allow.

        if (hasQuotaLimitReached(usage)) {

          setShowSignupPrompt(true);

          showToast("info", tUsage("loginRequired"));

          return;

        }

      } finally {

        setIsDownloading(false);

      }

    }



    const currentTabObj = activeTab.endsWith("-jsx")
      ? { ext: "jsx" }
      : FRAMEWORK_OPTIONS.find((tab) => tab.id === activeTab);

    const ext = currentTabObj?.ext || "tsx";

    const filename = `${sanitizeComponentName(componentName || "CustomIcon")}.${ext}`;



    const blob = new Blob([generatedCode], { type: "text/plain;charset=utf-8" });

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;

    a.download = filename;

    document.body.appendChild(a);

    a.click();

    document.body.removeChild(a);

    URL.revokeObjectURL(url);

    showToast("success", t("fileDownloaded"));

    trackConversion("svg_to_react", {

      framework: activeTab,

      component_name: componentName,

    });

    // Authed users: track in the background (no gate needed).

    if (status === "authed") {

      void trackConversionUsage({ inputFormat: "svg", outputFormat: activeTab, success: true })

        .then(() => refreshUsage(setUsage))

        .catch(() => {});

    } else {

      // Guest: usage already incremented above; just refresh the display.

      void refreshUsage(setUsage);

    }

  }



  function handleClearSvg() {

    setSvgInput("");

    setComponentName("");

  }



  return (
    <>
      <section
        id="converter"
        className="mx-auto mb-16 mt-8 w-full min-w-0 max-w-[1280px] scroll-mt-24 px-4 md:px-6 lg:mb-24"
      >
        <div className="rounded-[32px] border border-dashed border-[#D8C9C1] bg-[#FFFCFA] p-2 sm:p-3">
          <div className="rounded-[24px] border border-dashed border-[#D8C9C1] bg-white p-4 sm:p-6 lg:p-10">
            <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
              <div className="min-w-0">
                <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
                  <label htmlFor="react-svg-textarea" className="font-heading text-sm font-semibold text-[#334155]">SVG Code</label>
                  <div className="flex items-center gap-3">
                    <span suppressHydrationWarning className="text-right text-xs text-[#64748B]">
                      {status === "loading"
                        ? "\u00A0"
                        : quotaDisplay.kind === "unlimited"
                          ? tUsage("unlimitedConversions")
                          : quotaDisplay.kind === "counted"
                            ? tUsage("conversionsUsed", { used: quotaDisplay.used, total: quotaDisplay.total })
                            : "\u00A0"}
                    </span>
                    {svgInput.trim() && (
                      <button
                        type="button"
                        onClick={handleClearSvg}
                        className="rounded-md px-2 py-1 text-xs font-medium text-brand-primary transition-colors hover:bg-[#FFF3ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        {tUpload("clear")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative h-[220px] overflow-hidden rounded-2xl border border-[#D7D2CE] bg-white transition-colors focus-within:border-brand-primary sm:h-[260px] lg:h-[302px]">
                  <textarea
                    id="react-svg-textarea"
                    value={svgInput}
                    onChange={(event) => setSvgInput(event.target.value)}
                    placeholder={SVG_EDITOR_PLACEHOLDER}
                    spellCheck={false}
                    aria-label="SVG input code"
                    className={`h-full w-full resize-none bg-transparent p-4 pr-12 font-mono text-xs leading-5 text-[#1F2937] outline-none placeholder:text-[#A8A29E] sm:text-[13px] ${svgInput.trim() ? "overflow-auto brand-scrollbar" : "overflow-hidden"}`}
                  />
                </div>

                {svgInput.trim() && !isValid && (
                  <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    Invalid SVG code identified
                  </p>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  aria-label="Upload SVG file"
                  accept=".svg,image/svg+xml"
                  className="sr-only"
                  onChange={(event) => {
                    void handleFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  role="button"
                  tabIndex={0}
                  aria-label="Upload SVG file"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`relative mt-3 flex min-h-[108px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 pb-7 pt-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary lg:min-h-[120px] ${dragOver ? "border-brand-primary bg-[#FFF3ED]" : "border-[#D7D2CE] bg-white hover:border-brand-primary hover:bg-[#FFFAF6]"}`}
                >
                  <Image src={IMAGES.drag} alt="" width={28} height={28} className="h-8 w-8 object-contain" />
                  <span className="text-sm text-[#475569]">
                    {tUpload("dragOrSelectSvg")} <span className="font-semibold text-brand-primary">{tUpload("selectSvg")}</span>
                  </span>
                  <span className="absolute bottom-2 left-4 text-left text-[10px] text-[#94A3B8]">
                    {dims.width && dims.height
                      ? tUpload("sourceSize", { width: dims.width, height: dims.height, aspect: aspectLabel })
                      : tUpload("sourceSizeUnknown")}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
                  <span className="font-heading text-sm font-semibold text-[#334155]">Live Preview</span>
                  <span className="text-xs font-medium text-[#64748B]">
                    {dims.width || 24} × {dims.height || 24} px
                  </span>
                </div>

                <div
                  className="relative flex h-[220px] min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-[#D7D2CE] bg-white p-5 sm:h-[260px] lg:h-[302px]"
                  style={transparentPreview ? {
                    backgroundImage: "linear-gradient(45deg, #EAE5E1 25%, transparent 25%), linear-gradient(-45deg, #EAE5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #EAE5E1 75%), linear-gradient(-45deg, transparent 75%, #EAE5E1 75%)",
                    backgroundSize: "18px 18px",
                    backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
                  } : undefined}
                >
                    {cleanSvgMarkup ? (
                      <div
                        className="flex max-h-full items-center justify-center [&>svg]:h-full [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-full"
                        style={{
                          width: `${previewWidth * previewScale}px`,
                          maxWidth: "100%",
                          aspectRatio: `${dims.width || 24} / ${dims.height || 24}`,
                        }}
                        dangerouslySetInnerHTML={{ __html: svgForGeneration }}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 text-center text-[#94A3B8]">
                        <svg aria-hidden="true" viewBox="0 0 64 56" className="h-14 w-16" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="9" y="11" width="46" height="36" rx="5" />
                          <circle cx="23" cy="23" r="4" />
                          <path d="m13 42 13-12 9 8 8-7 11 11" />
                          <path d="M18 5h28M23 1h18" />
                        </svg>
                        <span className="text-sm">Paste SVG code or upload a file to preview</span>
                      </div>
                    )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block min-w-0 text-xs font-semibold text-[#64748B]">
                    <span className="mb-1.5 block">Width (px)</span>
                    <select
                      value={previewWidth}
                      onChange={(event) => setPreviewWidth(Number(event.target.value))}
                      className="h-10 w-full rounded-lg border border-[#D7D2CE] bg-white px-3 text-sm font-normal text-[#334155] outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                    >
                      {[240, 360, 480, 640, 800].map((width) => <option key={width} value={width}>{width}px</option>)}
                    </select>
                  </label>
                  <label className="block min-w-0 text-xs font-semibold text-[#64748B]">
                    <span className="mb-1.5 block">Scale</span>
                    <select
                      value={previewScale}
                      onChange={(event) => setPreviewScale(Number(event.target.value))}
                      className="h-10 w-full rounded-lg border border-[#D7D2CE] bg-white px-3 text-sm font-normal text-[#334155] outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
                    >
                      {[1, 2, 4].map((scale) => <option key={scale} value={scale}>{scale}x</option>)}
                    </select>
                  </label>
                  <label className="col-span-2 flex h-10 cursor-pointer items-center justify-between rounded-lg border border-[#D7D2CE] bg-white px-3 text-sm text-[#334155]">
                    <span>Transparent Background</span>
                    <input
                      type="checkbox"
                      checked={transparentPreview}
                      onChange={(event) => setTransparentPreview(event.target.checked)}
                      className="h-4 w-4 accent-brand-primary"
                    />
                  </label>
                </div>

              </div>
            </div>

            <div className="mt-5 rounded-xl border border-[#F2B39A] bg-[#FFFCFA] p-4 sm:p-5 lg:mt-6 lg:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.45fr_1.1fr_0.85fr] md:gap-5">
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-xs font-semibold text-[#475569]">Framework</legend>
                  <div className="flex flex-wrap gap-2">
                    {FRAMEWORK_OPTIONS.map((option) => {
                      const selected = option.id === "react-tsx"
                        ? activeTab === "react-tsx" || activeTab === "react-jsx"
                        : option.id === "preact-tsx"
                          ? activeTab === "preact-tsx" || activeTab === "preact-jsx"
                          : activeTab === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setActiveTab(option.id)}
                          className={`min-w-[132px] rounded-md border px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${selected ? "border-brand-primary bg-brand-primary text-white" : "border-[#E7DED8] bg-white text-[#334155] hover:border-brand-primary hover:text-brand-primary"}`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="min-w-0">
                  <legend className="mb-2 text-xs font-semibold text-[#475569]">Language</legend>
                  {activeTab === "react-tsx" || activeTab === "react-jsx" || activeTab === "preact-tsx" || activeTab === "preact-jsx" ? (
                    <div className="flex flex-wrap gap-2">
                      {((activeTab === "preact-tsx" || activeTab === "preact-jsx")
                        ? (["preact-tsx", "preact-jsx"] as const)
                        : (["react-tsx", "react-jsx"] as const)).map((language) => (
                        <button
                          key={language}
                          type="button"
                          aria-pressed={activeTab === language}
                          onClick={() => setActiveTab(language)}
                          className={`min-w-[156px] rounded-md border px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${activeTab === language ? "border-brand-primary bg-brand-primary text-white" : "border-[#E7DED8] bg-white text-[#334155] hover:border-brand-primary hover:text-brand-primary"}`}
                        >
                          {language.endsWith("tsx") ? "TypeScript · TSX" : "JavaScript · JSX"}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-md border border-[#E7DED8] bg-white px-3 py-2 text-xs text-[#64748B]">
                      {activeTab === "vue" ? "Vue SFC" : activeTab === "svelte" ? "Svelte" : activeTab === "tailwind" ? "HTML" : "TypeScript · TSX"}
                    </p>
                  )}
                </fieldset>

                <div className="min-w-0">
                  <label htmlFor="component-architecture" className="mb-2 block text-xs font-semibold text-[#475569]">Architecture</label>
                  <select
                    id="component-architecture"
                    value={forwardRef ? "forward-ref" : "function"}
                    onChange={(event) => setForwardRef(event.target.value === "forward-ref")}
                    disabled={!(["react-tsx", "react-jsx", "preact-tsx", "preact-jsx"].includes(activeTab))}
                    className="h-[42px] w-full rounded-md border border-[#D7D2CE] bg-white px-3 text-sm text-[#334155] outline-none transition-colors focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 disabled:cursor-not-allowed disabled:bg-[#F7F4F1] disabled:text-[#94A3B8]"
                  >
                    <option value="function">Function Component</option>
                    <option value="forward-ref">Forward Ref Component</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-[#EFE4DE] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <label htmlFor="component-name" className="text-xs font-semibold text-[#475569]">{t("componentNameLabel")}</label>
                <input
                  id="component-name"
                  type="text"
                  value={componentName}
                  onChange={(event) => setComponentName(event.target.value)}
                  placeholder="CustomIcon"
                  className="w-full min-w-0 rounded-md border border-[#E7DED8] bg-white px-3 py-2 font-mono text-xs text-[#334155] outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 sm:max-w-xs"
                />
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Expand props", checked: expandProps, set: setExpandProps, disabled: activeTab === "tailwind" },
                  { label: t("useCurrentColor"), checked: currentColor, set: setCurrentColor, disabled: activeTab === "tailwind" },
                  { label: "Remove width/height", checked: removeDimensions, set: setRemoveDimensions, disabled: activeTab === "tailwind" },
                  { label: "Run SVG optimization", checked: runOptimization, set: setRunOptimization, disabled: false },
                ].map((toggle) => (
                  <label
                    key={toggle.label}
                    className={`flex min-h-[42px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#E7DED8] bg-white px-3 py-2 text-xs font-medium text-[#334155] transition-colors hover:border-brand-primary ${toggle.disabled ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <span>{toggle.label}</span>
                    <span className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${toggle.checked ? "bg-brand-primary" : "bg-[#D8DDE3]"}`}>
                      <input
                        type="checkbox"
                        checked={toggle.checked}
                        disabled={toggle.disabled}
                        onChange={(event) => toggle.set(event.target.checked)}
                        className="peer sr-only"
                        aria-label={toggle.label}
                      />
                      <span className={`pointer-events-none absolute top-[3px] h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${toggle.checked ? "translate-x-[17px]" : "translate-x-[3px]"}`} />
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="mt-5 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
              <Button
                className="h-10 w-full rounded-lg px-5 text-xs font-semibold shadow-sm sm:w-auto sm:min-w-[152px]"
                onClick={handleDownload}
                disabled={!generatedCode || isDownloading}
              >
                <span className="flex items-center justify-center gap-2">
                  {isDownloading ? "Preparing…" : "Download Code"}
                  <Image src={IMAGES.exportIcon} alt="" width={16} height={16} className="brightness-0 invert" />
                </span>
              </Button>
              <Button
                variant="outline"
                className="h-10 w-full rounded-lg px-5 text-xs font-semibold sm:w-auto sm:min-w-[142px]"
                onClick={handleCopyCode}
                disabled={!generatedCode}
              >
                <span className="flex items-center justify-center gap-2">
                  {copiedCode ? "Copied" : "Copy Code"}
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" /></svg>
                </span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {showSignupPrompt && status !== "authed" && (
        <SignupPromptModal onClose={() => setShowSignupPrompt(false)} />
      )}
    </>
  );

}
