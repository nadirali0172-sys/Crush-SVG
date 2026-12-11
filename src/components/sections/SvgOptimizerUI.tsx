"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { optimizeSvg, type SvgOptimizerOptions, type SvgOptimizerResult } from "@/lib/svg/svg-optimizer";
import { isValidSvgContent, svgToDataUrl } from "@/lib/client/converter";
import { showToast } from "@/lib/client/toast-bridge";
import { trackConversion } from "@/lib/client/analytics";
import { IMAGES } from "@/lib/shared/images";
import { useAuth } from "@/lib/client/auth-context";
import { getUsage, trackConversionUsage } from "@/lib/client/sessions";
import { hasQuotaLimitReached } from "@/lib/client/quota";
import type { UsageInfo } from "@/lib/shared/shared-types";
import { SVG_EDITOR_PLACEHOLDER } from "@/lib/svg/editor-placeholder";


function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(2)} KB`;
}

export function SvgOptimizerUI() {
  const t = useTranslations("svg_optimizer_ui");
  const tA11y = useTranslations("accessibility");
  const tUsage = useTranslations("usage");
  const { status } = useAuth();
  const [usage, setUsage] = useState<UsageInfo | null>(null);

  useEffect(() => {
    if (status === "loading") return;
    let cancelled = false;
    getUsage()
      .then((u) => { if (!cancelled) setUsage(u); })
      .catch(() => {});
    const onUsageUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UsageInfo>).detail;
      if (detail) setUsage(detail);
    };
    window.addEventListener("crushUsageUpdated", onUsageUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("crushUsageUpdated", onUsageUpdated);
    };
  }, [status]);

  const [svgCode, setSvgCode] = useState("");
  const [precision, setPrecision] = useState<number>(2);
  const [stripComments, setStripComments] = useState(true);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [removeEmptyContainers, setRemoveEmptyContainers] = useState(true);
  const [minifyColors, setMinifyColors] = useState(true);
  const [optimizationPreset, setOptimizationPreset] = useState("recommended");
  const [dragOver, setDragOver] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [fileName, setFileName] = useState<string>("optimized.svg");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lineNumberRef = useRef<HTMLDivElement>(null);
  const editorLineCount = (svgCode || SVG_EDITOR_PLACEHOLDER).split(/\r?\n/).length;


  const options: SvgOptimizerOptions = useMemo(
    () => ({
      precision,
      stripComments,
      stripMetadata,
      removeEmptyContainers,
      minifyColors,
      cleanAttributes: true,
      collapseWhitespace: true,
    }),
    [precision, stripComments, stripMetadata, removeEmptyContainers, minifyColors]
  );

  const isValid = useMemo(() => {
    if (!svgCode || svgCode.trim() === "") return false;
    return isValidSvgContent(svgCode);
  }, [svgCode]);

  const optimization: SvgOptimizerResult = useMemo(() => {
    if (!svgCode || svgCode.trim() === "" || !isValid) {
      return {
        originalSvg: svgCode,
        optimizedSvg: "",
        originalBytes: svgCode ? new TextEncoder().encode(svgCode).length : 0,
        optimizedBytes: 0,
        bytesSaved: 0,
        percentSaved: 0,
        warnings: !isValid && svgCode ? ["Invalid SVG markup"] : [],
      };
    }
    return optimizeSvg(svgCode, options);
  }, [svgCode, options, isValid]);
  const previewUrl = useMemo(() => {
    if (!isValid || !optimization.optimizedSvg) return "";
    return svgToDataUrl(optimization.optimizedSvg);
  }, [isValid, optimization.optimizedSvg]);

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
      setSvgCode(text.trim());
      setFileName(file.name.replace(/\.svg$/i, "-min.svg"));
      showToast("success", t("fileLoaded"));
    } catch {
      showToast("error", t("fileReadError"));
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    void handleFile(e.dataTransfer.files?.[0]);
  }

  async function handleDownload() {
    if (!optimization.optimizedSvg) return;

    if (status !== "authed") {
      try {
        const updatedUsage = await trackConversionUsage({
          inputFormat: "svg",
          outputFormat: "svg",
          success: true,
        });
        if (updatedUsage?.limitReached) {
          showToast("info", tUsage("loginRequired"));
          setUsage(updatedUsage);
          return;
        }
        if (updatedUsage) setUsage(updatedUsage);
      } catch {
        if (hasQuotaLimitReached(usage)) {
          showToast("info", tUsage("loginRequired"));
          return;
        }
      }
    }

    const blob = new Blob([optimization.optimizedSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName.endsWith(".svg") ? fileName : `${fileName}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("success", t("downloadStarted"));
    trackConversion("svg_optimized", {
      original_bytes: optimization.originalBytes,
      optimized_bytes: optimization.optimizedBytes,
      percent_saved: optimization.percentSaved,
    });
  }

  async function handleCopyCode() {
    if (!optimization.optimizedSvg) return;
    try {
      await navigator.clipboard.writeText(optimization.optimizedSvg);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showToast("success", t("codeCopied"));
    } catch {
      showToast("error", t("copyFailed"));
    }
  }

  function handleClear() {
    setSvgCode("");
    setFileName("optimized.svg");
    setPrecision(2);
    setStripComments(true);
    setStripMetadata(true);
    setRemoveEmptyContainers(true);
    setMinifyColors(true);
    setOptimizationPreset("recommended");
  }

  return (
    <section
      id="converter"
      className="w-full min-w-0 max-w-full md:max-w-[720px] lg:max-w-[1286px] mx-auto mt-[24px] md:mt-[48px] mb-[60px] md:mb-[100px] scroll-mt-[70px] md:scroll-mt-[96px]"
    >
      {/* Outer Dashed Border Box */}
      <div className="w-full min-w-0 max-w-full h-auto border-none md:border md:border-dashed md:border-[#D5D8DC] rounded-none md:rounded-[32px] p-0 md:px-[12px] md:py-[18px] transition-all duration-300">
        {/* Inner Dashed Border Box */}
        <div className="w-full min-w-0 max-w-full h-auto bg-transparent md:bg-white border-none md:border md:border-dashed md:border-[#D5D8DC] rounded-none md:rounded-[24px] flex flex-col justify-center px-0 md:px-[71px] py-[20px] md:py-[56px] transition-all duration-300">
          {/* Top row with columns */}
          <div className="flex min-w-0 flex-col xl:flex-row xl:items-start justify-center w-full gap-[24px] xl:gap-[24px]">
            {/* Left Column (SVG Code & Drag Drop) */}
            <div className="w-full min-w-0 xl:flex-1 xl:max-w-[546px] flex flex-col">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-[10px] gap-y-[4px] mb-[12px] min-h-[36px]">
                <h2 className="font-heading font-semibold text-[16px] text-[#475569]">{t("sourceTitle")}</h2>
              </div>

              {/* SVG Code Editor */}
              <div className={`relative w-full min-w-0 h-[260px] md:h-[364px] rounded-[12px] border ${!isValid && svgCode ? "border-amber-500 focus-within:border-amber-500" : "border-[#D5D8DC] focus-within:border-brand-primary"} bg-white overflow-hidden transition-colors`}>
                <div className="flex h-[50px] items-center justify-between border-b border-[#E8E9EB] px-[16px] text-[13px] font-medium text-[#64748B]">
                  <span>{t("pasteSvgCode")}</span>
                  <span className="font-mono text-[12px] font-semibold text-brand-primary">.svg</span>
                </div>
                <div className="flex h-[calc(100%-50px)] min-h-0 bg-[#FAFBFC]">
                  <div
                    ref={lineNumberRef}
                    aria-hidden="true"
                    className="w-[44px] shrink-0 overflow-hidden border-r border-[#E8E9EB] px-[12px] py-[16px] font-mono text-[13px] leading-[1.6] text-[#A0A9B4] select-none"
                  >
                    {Array.from({ length: editorLineCount }, (_, index) => <div key={index}>{index + 1}</div>)}
                  </div>
                  <textarea
                    id="optimizer-svg-textarea"
                    value={svgCode}
                    onChange={(e) => setSvgCode(e.target.value)}
                    onScroll={(e) => {
                      if (lineNumberRef.current) lineNumberRef.current.scrollTop = e.currentTarget.scrollTop;
                    }}
                    placeholder={SVG_EDITOR_PLACEHOLDER}
                    spellCheck={false}
                    aria-label="SVG input code"
                    className="block h-full min-w-0 flex-1 resize-none border-none bg-transparent px-[14px] py-[16px] font-mono text-[13px] leading-[1.6] text-[#475569] outline-none placeholder:text-[#94A3B8] whitespace-pre-wrap break-all overflow-auto brand-scrollbar"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  disabled={!isValid || !svgCode}
                  aria-label={copiedCode ? t("copied") : t("copyCode")}
                  title={copiedCode ? t("copied") : t("copyCode")}
                  className="absolute right-[52px] top-[9px] z-30 flex items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white p-1.5 text-[#475569] shadow-xs transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Upload SVG file for optimization"
                accept=".svg,image/svg+xml"
                className="absolute w-0 h-0 opacity-0 overflow-hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />

              {/* Drag & Drop Upload Box */}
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
                aria-label="Upload SVG file"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                }}
                className={`w-full min-w-0 max-w-full h-[64px] rounded-[10px] border ${
                  dragOver
                    ? "border-solid border-brand-primary bg-gray-50"
                    : "border-[#E2E8F0] bg-white"
                } mt-[16px] flex flex-row items-center justify-start gap-[14px] px-[16px] cursor-pointer hover:bg-gray-50 focus-visible:border-brand-primary focus-visible:border-solid focus:outline-none active:border-brand-primary active:border-solid transition-colors`}
              >
                <Image
                  src={IMAGES.drag}
                  alt="Drag Cloud"
                  width={44}
                  height={44}
                  className="object-contain w-[40px] h-[40px] shrink-0 transition-transform duration-300 group-hover:scale-105"
                  style={{ width: "auto", height: "auto" }}
                />
                <div className="font-body text-[14px] leading-[18px] font-medium text-brand-primary">
                  {t("uploadFileHint")}
                </div>
              </div>


            </div>

            {/* Right Column (Live Preview) */}
            <div className="w-full min-w-0 xl:flex-1 xl:max-w-[546px] flex flex-col">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-[8px] mb-[12px] min-h-[36px]">
                <h2 className="font-heading font-semibold text-[16px] text-[#475569]">{t("livePreview")}</h2>
                {isValid && optimization.bytesSaved > 0 ? (
                  <span className="font-body text-[11px] md:text-[12px] font-medium text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {t("savingsBadge", { percent: optimization.percentSaved })}
                  </span>
                ) : isValid ? (
                  <span className="font-body text-[11px] md:text-[12px] font-medium text-[#64748B] bg-[#F1F5F9] px-2.5 py-0.5 rounded-full border border-[#E2E8F0]">
                    Already Minified
                  </span>
                ) : null}
              </div>

              {!isValid && svgCode.trim().length > 0 && (
                <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  Invalid SVG code identified
                </p>
              )}

              {/* Live Preview Box */}
              <div
                className="w-full min-w-0 h-[260px] md:h-[364px] rounded-[12px] border border-[#D5D8DC] flex items-center justify-center relative overflow-hidden bg-white p-[24px] md:p-[40px]"
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={tA11y("svgPreview")}
                    className="max-w-full max-h-full w-auto h-auto object-contain drop-shadow-sm z-10"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-[14px] text-center">
                    <Image src={IMAGES.uploadImage} alt="" width={84} height={84} className="h-[72px] w-[72px] object-contain" />
                    <p className="font-body text-[14px] text-[#64748B]">{t("emptyPreview")}</p>
                  </div>
                )}
              </div>


            </div>
          </div>
          {/* Full-width optimization settings */}
          <div className="mt-[18px] w-full min-w-0 rounded-[14px] border border-[#F2B39A] bg-white p-[16px] md:p-[24px]">
            <h3 className="mb-[16px] font-heading text-[18px] font-semibold text-[#353A3E]">{t("optionsTitle")}</h3>
            <div className="grid min-w-0 grid-cols-1 gap-[12px] md:grid-cols-3 md:gap-[16px]">
              <label className="flex min-w-0 flex-col gap-[7px] text-[13px] font-medium text-[#64748B]">
                <span>{t("precisionLabel")}</span>
                <select value={precision} onChange={(event) => setPrecision(Number(event.target.value))} className="h-[48px] w-full min-w-0 rounded-[9px] border border-[#D5D8DC] bg-white px-[14px] text-[14px] font-medium text-[#353A3E] outline-none transition-colors focus:border-brand-primary">
                  <option value={1}>{t("precisionOne")}</option>
                  <option value={2}>{t("precisionTwo")}</option>
                  <option value={3}>{t("precisionThree")}</option>
                  <option value={-1}>{t("precisionExact")}</option>
                </select>
              </label>
              <div className="flex min-w-0 flex-col gap-[7px] text-[13px] font-medium text-[#64748B]">
                <span>{t("outputLabel")}</span>
                <div className="flex h-[48px] w-full min-w-0 items-center justify-between rounded-[9px] border border-[#D5D8DC] bg-white px-[14px] text-[14px] font-medium text-[#353A3E]">
                  <span>{t("outputSvg")}</span><span className="font-mono text-[12px] text-[#D94A1E]">.svg</span>
                </div>
              </div>
              <label className="flex min-w-0 flex-col gap-[7px] text-[13px] font-medium text-[#64748B]">
                <span>{t("optimizationLabel")}</span>
                <select value={optimizationPreset} onChange={(event) => {
                  const preset = event.target.value;
                  setOptimizationPreset(preset);
                  if (preset === "recommended") {
                    setStripMetadata(true);
                    setStripComments(true);
                    setRemoveEmptyContainers(true);
                    setMinifyColors(true);
                  }
                }} className="h-[48px] w-full min-w-0 rounded-[9px] border border-[#D5D8DC] bg-white px-[14px] text-[14px] font-medium text-[#353A3E] outline-none transition-colors focus:border-brand-primary">
                  <option value="recommended">{t("recommended")}</option>
                  <option value="custom">{t("custom")}</option>
                </select>
              </label>
            </div>

            <div className="mt-[16px] grid min-w-0 grid-cols-1 gap-[10px] border-t border-[#F1E7E2] pt-[14px] sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["stripMetadata", stripMetadata, setStripMetadata],
                ["stripComments", stripComments, setStripComments],
                ["cleanEmptyTags", removeEmptyContainers, setRemoveEmptyContainers],
                ["minifyColors", minifyColors, setMinifyColors],
              ].map(([key, checked, setChecked]) => (
                <label key={String(key)} className="flex min-w-0 cursor-pointer items-center justify-between gap-[10px] text-[13px] font-medium text-[#475569]">
                  <span className="min-w-0">{t(String(key))}</span>
                  <span className={`relative inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-full transition-colors ${checked ? "bg-[#D94A1E]" : "bg-[#CBD5E1]"}`}>
                    <input type="checkbox" checked={Boolean(checked)} onChange={(event) => {
                      (setChecked as (value: boolean) => void)(event.target.checked);
                      setOptimizationPreset("custom");
                    }} className="peer sr-only" />
                    <span className="pointer-events-none absolute left-[3px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-[16px]" />
                  </span>
                </label>
              ))}
            </div>

            {isValid && (
              <div className="mt-[14px] flex flex-wrap items-center gap-x-[22px] gap-y-[6px] border-t border-[#F1E7E2] pt-[12px] text-[12px] text-[#64748B]">
                <span>{t("statOriginal")}: <strong className="font-mono font-semibold text-[#353A3E]">{formatBytes(optimization.originalBytes)}</strong></span>
                <span>{t("statOptimized")}: <strong className="font-mono font-semibold text-[#353A3E]">{formatBytes(optimization.optimizedBytes)}</strong></span>
                <span>{t("statSavings")}: <strong className={optimization.bytesSaved > 0 ? "font-mono font-semibold text-emerald-700" : "font-mono font-semibold text-[#353A3E]"}>{optimization.bytesSaved > 0 ? `-${optimization.percentSaved}%` : "0%"}</strong></span>
              </div>
            )}
          </div>

          {/* Optimizer actions */}
          <div className="mt-[46px] flex w-full flex-wrap items-center justify-center gap-[16px] md:gap-[20px]">
            <Button className="h-[56px] w-full max-w-[264px] rounded-[12px] px-[24px] shadow-sm" onClick={handleDownload} disabled={!optimization.optimizedSvg || !isValid}>
              <span className="flex w-full items-center justify-center gap-[8px] text-[14px] font-semibold">
                {optimization.bytesSaved > 0 ? t("downloadMinifiedSvg") : t("downloadOptimizedSvg")}
                <Image src={IMAGES.exportIcon} alt="" width={16} height={16} className="brightness-0 invert" />
              </span>
            </Button>
            <button type="button" onClick={handleClear} disabled={!svgCode} className="h-[56px] w-full max-w-[234px] rounded-[12px] border border-[#F2B39A] bg-white px-[24px] font-body text-[14px] font-semibold text-[#353A3E] transition-colors hover:bg-[#FFF7F3] disabled:cursor-not-allowed disabled:opacity-50">
              {t("clearSvg")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
