"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Image from "next/image";
import { Link, useRouter, usePathname } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/client/auth-context";
import { showToast } from "@/lib/client/toast-bridge";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import { saveAuthRedirectUrl } from "@/lib/client/auth-redirect";

const isSvgToPngPath = (path: string) =>
  path === "/" || path === "/convert-svg-to-png";

export function Header({ logoUrl }: { logoUrl?: string }) {
  const tNav = useTranslations("navigation");
  const tAuth = useTranslations("authentication");
  const tToasts = useTranslations("toasts");
  const tLanguage = useTranslations("language");
  const { user, status, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [activeDropdown, setActiveDropdown] = useState<"none" | "tools" | "profile" | "language">("none");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const navContainerRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const previousPathnameRef = useRef(pathname);
  const pathnameReadyRef = useRef(false);

  // Clear the failed-image cache whenever the photoURL changes (e.g. a fresh
  // URL was fetched during token refresh) so the new URL gets a chance to load.
  useEffect(() => {
    setFailedImageUrl(null);
  }, [user?.photoURL]);

  // Click outside to close dropdowns & mobile drawer
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target) return;

      const isInsideNav = !!navContainerRef.current?.contains(target);
      const isInsideDrawer = !!mobileDrawerRef.current?.contains(target);

      if (!isInsideNav && !isInsideDrawer) {
        setActiveDropdown("none");
        setMobileMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveDropdown("none");
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = useCallback(() => {
    setActiveDropdown("none");
    setMobileMenuOpen(false);
    logout();
    router.replace("/");
    showToast("success", tToasts("loggedOut"));
  }, [logout, router, tToasts]);

  // Close all menus on pathname navigation
  useEffect(() => {
    if (!pathnameReadyRef.current) {
      pathnameReadyRef.current = true;
      previousPathnameRef.current = pathname;
      return;
    }
    if (previousPathnameRef.current === pathname) return;
    previousPathnameRef.current = pathname;
    setActiveDropdown("none");
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof window !== "undefined" && window.location.pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.history.pushState(null, "", "/");
    } else {
      router.push("/");
    }
  };

  const currentTool = useMemo(() => {
    if (pathname === "/svg-to-react") {
      return {
        label: tNav("svgToReact"),
        href: "/svg-to-react",
        isActive: true,
      };
    }
    if (pathname === "/png-to-svg") {
      return {
        label: tNav("pngToSvg"),
        href: "/png-to-svg",
        isActive: true,
      };
    }
    if (pathname === "/background-remover") {
      return {
        label: tNav("backgroundRemover"),
        href: "/background-remover",
        isActive: true,
      };
    }
    if (pathname === "/image-resizer") {
      return {
        label: tNav("imageResizer"),
        href: "/image-resizer",
        isActive: true,
      };
    }
    if (pathname === "/svg-optimizer") {
      return {
        label: tNav("svgOptimizer"),
        href: "/svg-optimizer",
        isActive: true,
      };
    }
    if (pathname === "/favicon-generator") {
      return {
        label: tNav("faviconGenerator"),
        href: "/favicon-generator",
        isActive: true,
      };
    }
    if (isSvgToPngPath(pathname)) {
      return {
        label: tNav("svgToPng"),
        href: "/",
        isActive: true,
      };
    }
    return {
      label: tNav("svgToPng"),
      href: "/",
      isActive: false,
    };
  }, [pathname, tNav]);

  const isSvgToPngActive = isSvgToPngPath(pathname);
  const isPngToSvgActive = pathname === "/png-to-svg";
  const isSvgToReactActive = pathname === "/svg-to-react";
  const isOtherToolActive =
    pathname === "/svg-to-react" ||
    pathname === "/background-remover" ||
    pathname === "/image-resizer" ||
    pathname === "/svg-optimizer" ||
    pathname === "/favicon-generator";
  const isAuthenticated = status === "authed" && !!user;

  return (
    <header className="w-full sticky top-0 z-50">
      <div
        className={`w-full transition-all duration-300 ${
          isScrolled
            ? "bg-[#FFFCFA]/95 backdrop-blur-md shadow-[0px_4px_20px_0px_rgba(0,0,0,0.04)] border-b border-[#F0E6DF]"
            : "bg-[#FFFCFA] border-b border-[#F7F1EC]"
        }`}
        ref={navContainerRef}
      >
        <div className="w-full max-w-[1440px] mx-auto px-[16px] md:px-[24px] min-[1536px]:px-[80px] pt-[14px] md:pt-[20px] pb-[14px]">
        <div className="w-full relative flex items-center justify-between min-[1024px]:grid min-[1024px]:grid-cols-[1fr_auto_1fr] h-[40px] md:h-[46px]">
          {/* Left: Logo */}
          <Link
            href="/"
            onClick={handleLogoClick}
            aria-label={tNav("homeAria")}
            className="flex items-center gap-[8px] md:gap-[10px] group shrink-0 z-10 select-none"
          >
            <Image
              src={logoUrl || "/icon-512.png"}
              alt="CrushSVG Logo"
              width={512}
              height={512}
              unoptimized
              className="w-[24px] h-[24px] md:w-[30px] md:h-[30px] object-contain transition-transform duration-200 group-hover:scale-105"
            />

            <div className="font-heading font-semibold text-[20px] md:text-[26px] leading-[18.67px] tracking-[0%] flex items-center">
              <span className="text-text-dark">Crush</span>
              <span className="text-brand-primary">SVG</span>
            </div>
          </Link>

          {/* Center: Desktop Navigation Bar (Tools -> Current Tool -> Blog -> Guides -> Need Help) */}
          <nav
            aria-label="Main Navigation"
            className="hidden min-[1024px]:flex absolute left-1/2 -translate-x-1/2 min-[1024px]:static min-[1024px]:translate-x-0 min-[1024px]:justify-self-center items-center justify-center gap-[4px] min-[1024px]:gap-[2px] min-[1280px]:gap-[4px] rounded-[10px] border border-[#EEE5DE] bg-[#FAF6F3] p-[4px] z-10 w-auto"
          >
            {/* 1. Tools Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown((prev) => (prev === "tools" ? "none" : "tools"))
                }
                aria-expanded={activeDropdown === "tools"}
                aria-haspopup="true"
                className={`flex items-center gap-[5px] px-[10px] min-[1024px]:px-[6px] py-[7px] rounded-[8px] font-body font-semibold text-[14px] min-[1024px]:text-[13px] min-[1280px]:text-[14px] leading-[18.67px] tracking-[0.01em] transition-all cursor-pointer select-none whitespace-nowrap ${
                  activeDropdown === "tools"
                    ? "bg-white text-brand-primary font-bold shadow-[0_1px_4px_rgba(32,36,39,0.06)]"
                    : "text-text-body hover:text-brand-primary hover:bg-white/50"
                }`}
              >
                <span>{tNav("tools")}</span>
                <svg
                  width="10"
                  height="6"
                  viewBox="0 0 12 8"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className={`transition-transform duration-200 ${
                    activeDropdown === "tools" ? "rotate-180 text-brand-primary" : "text-[#757575]"
                  }`}
                >
                  <path
                    d="M1 1.5L6 6.5L11 1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {/* Tools Dropdown Menu */}
              {activeDropdown === "tools" && (
                <div
                  role="menu"
                  className="absolute left-0 top-[38px] w-[290px] bg-white rounded-[16px] shadow-[0px_16px_48px_0px_rgba(217,74,30,0.12),0px_4px_16px_0px_rgba(0,0,0,0.06)] overflow-hidden z-50 border border-[#F2EDE8] animate-in fade-in-0 zoom-in-95 duration-150"
                >
                  <div className="h-[3px] w-full bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D]" />
                  <div className="px-[14px] py-[8px] border-b border-[#F2EDE8] flex items-center justify-between bg-[#FFFCFA]">
                    <span className="font-heading font-semibold text-[11px] uppercase tracking-wider text-text-muted">
                      {tNav("tools")}
                    </span>
                    <span className="text-[10px] font-mono text-brand-primary font-semibold bg-[#FFF5F2] px-[6px] py-[1px] rounded-full border border-brand-primary/20">
                      Suite
                    </span>
                  </div>

                  <div className="p-[6px] flex flex-col gap-[2px]">
                    <Link
                      href="/"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        isSvgToPngActive
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        SVG
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("svgToPng")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Vector code & files to crisp PNG
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/png-to-svg"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        isPngToSvgActive
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        PNG
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("pngToSvg")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Raster images to scalable SVG
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/svg-to-react"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        isSvgToReactActive
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        JSX
                      </span>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                            {tNav("svgToReact")}
                          </span>
                         
                        </div>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Convert SVG to React & TSX component
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/background-remover"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        pathname === "/background-remover"
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        AI
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("backgroundRemover")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          AI background transparency
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/image-resizer"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        pathname === "/image-resizer"
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        PX
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("imageResizer")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Dimension scaling & optimization
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/svg-optimizer"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        pathname === "/svg-optimizer"
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        OPT
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("svgOptimizer")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Minify & compress vector code
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/favicon-generator"
                      onClick={() => setActiveDropdown("none")}
                      className={`flex items-center gap-[10px] px-[10px] py-[8px] rounded-[10px] transition-all ${
                        pathname === "/favicon-generator"
                          ? "bg-gradient-to-r from-[#FFF5F0] to-[#FFF9F5] text-brand-primary font-semibold border border-[#D94A1E]/30"
                          : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                      }`}
                    >
                      <span className="w-[30px] h-[30px] rounded-[8px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 font-heading font-bold text-[11px]">
                        ICO
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13.5px] font-heading font-semibold truncate leading-tight">
                          {tNav("faviconGenerator")}
                        </span>
                        <span className="text-[11px] text-text-muted truncate leading-tight mt-[2px]">
                          Multi-resolution ICO & WebP pack
                        </span>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Current Tool (Dynamically updates based on route with stable spacing) */}
            <Link
              href={currentTool.href}
              onClick={(e) => {
                if (currentTool.href === "/" && typeof window !== "undefined" && (window.location.pathname === "/" || window.location.pathname === "/convert-svg-to-png")) {
                  e.preventDefault();
                  const el = document.getElementById("converter");
                  if (el) {
                    const offset = window.innerWidth >= 768 ? 96 : 70;
                    const elementPosition = el.getBoundingClientRect().top + window.scrollY;
                    window.scrollTo({ top: elementPosition - offset, behavior: "smooth" });
                  } else {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }
              }}
              className={`shrink-0 px-[12px] min-[1024px]:px-[6px] min-[1280px]:px-[12px] py-[7px] rounded-[8px] font-body font-semibold text-[14px] min-[1024px]:text-[13px] min-[1280px]:text-[14px] leading-[18.67px] tracking-[0.01em] transition-all select-none whitespace-nowrap text-center ${
                currentTool.isActive
                  ? "bg-white text-brand-primary font-bold shadow-[0_1px_4px_rgba(32,36,39,0.06)]"
                  : "text-text-body hover:text-brand-primary hover:bg-white/50"
              }`}
            >
              {currentTool.label}
            </Link>

            {/* 3. Use Cases */}
            <Link
              href="/use-case"
              className={`shrink-0 px-[10px] min-[1024px]:px-[6px] min-[1280px]:px-[10px] py-[7px] rounded-[8px] font-body font-semibold text-[14px] min-[1024px]:text-[13px] min-[1280px]:text-[14px] leading-[18.67px] tracking-[0.01em] transition-all select-none whitespace-nowrap text-center ${
                pathname.startsWith("/use-case")
                  ? "bg-white text-brand-primary font-bold shadow-[0_1px_4px_rgba(32,36,39,0.06)]"
                  : "text-text-body hover:text-brand-primary hover:bg-white/50"
              }`}
            >
              {tNav("useCases")}
            </Link>

            {/* 4. Guides */}
            <Link
              href="/svg-guides"
              className={`shrink-0 px-[10px] min-[1024px]:px-[6px] min-[1280px]:px-[10px] py-[7px] rounded-[8px] font-body font-semibold text-[14px] min-[1024px]:text-[13px] min-[1280px]:text-[14px] leading-[18.67px] tracking-[0.01em] transition-all select-none whitespace-nowrap text-center ${
                pathname.startsWith("/svg-guides")
                  ? "bg-white text-brand-primary font-bold shadow-[0_1px_4px_rgba(32,36,39,0.06)]"
                  : "text-text-body hover:text-brand-primary hover:bg-white/50"
              }`}
            >
              {tNav("guides")}
            </Link>

            {/* 6. Need Help? */}
            <Link
              href="/contact-us"
              className={`shrink-0 px-[10px] min-[1024px]:px-[6px] min-[1280px]:px-[10px] py-[7px] rounded-[8px] font-body font-semibold text-[14px] min-[1024px]:text-[13px] min-[1280px]:text-[14px] leading-[18.67px] tracking-[0.01em] transition-all select-none whitespace-nowrap text-center ${
                pathname.startsWith("/contact-us")
                  ? "bg-white text-brand-primary font-bold shadow-[0_1px_4px_rgba(32,36,39,0.06)]"
                  : "text-text-body hover:text-brand-primary hover:bg-white/50"
              }`}
            >
              {tNav("needHelp")}
            </Link>
          </nav>

          {/* Right Side: Language Switcher + PWA Install + Auth */}
          <div className="relative z-20 flex items-center gap-[8px] sm:gap-[10px] md:gap-[12px] min-[1024px]:gap-[8px] min-[1280px]:gap-[12px] min-[1024px]:border-l min-[1024px]:border-[#E8DED7] min-[1024px]:pl-[8px] min-[1280px]:pl-[14px] min-[1024px]:justify-self-end justify-end">
            {/* Minimal PWA Install Icon Button with Tooltip (Desktop & Tablet) */}
            <PwaInstallButton variant="icon" className="hidden min-[1024px]:inline-flex" />

            {/* Language Switcher (Tablet & Desktop, Controlled so opening it closes Account) */}
            <div className="hidden min-[1024px]:inline-block">
              <LanguageSwitcher
                listboxId="desktop-language-listbox"
                isOpen={activeDropdown === "language"}
                onOpenChange={(open) => setActiveDropdown(open ? "language" : "none")}
              />
            </div>

            {/* Guest actions */}
            <div className={`logged-out-only hidden min-[1024px]:flex items-center gap-[8px] min-[1280px]:gap-[12px] ${(user || status === "authed") ? "!hidden" : ""}`}>
              <Button
                href="/login"
                onClick={() => saveAuthRedirectUrl()}
                variant="outline"
                className="w-[80px] h-[34px] rounded-[10px] text-[14px] md:w-[110px] md:h-[40px] md:rounded-[12px] md:text-[15px] min-[1024px]:w-[68px] min-[1024px]:h-[32px] min-[1024px]:rounded-[9px] min-[1024px]:text-[12px] min-[1280px]:w-[110px] min-[1280px]:h-[40px] min-[1280px]:rounded-[12px] min-[1280px]:text-[15px] bg-[#FFFFFF] px-[0px]"
              >
                {tAuth("login")}
              </Button>

              <Button
                href="/signup"
                variant="solid"
                className="w-[84px] h-[34px] rounded-[10px] text-[14px] md:w-[115px] md:h-[40px] md:rounded-[12px] md:text-[15px] min-[1024px]:w-[72px] min-[1024px]:h-[32px] min-[1024px]:rounded-[9px] min-[1024px]:text-[12px] min-[1280px]:w-[115px] min-[1280px]:h-[40px] min-[1280px]:rounded-[12px] min-[1280px]:text-[15px] px-[0px]"
              >
                {tAuth("signup")}
              </Button>
            </div>

            {/* Authenticated profile menu */}
            <div className={`logged-in-only relative hidden min-[1024px]:block ${status === "guest" ? "!hidden" : ""}`}>
              {(isAuthenticated || user) && (
                <>
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown((prev) => (prev === "profile" ? "none" : "profile"))
                }
                aria-haspopup="menu"
                aria-expanded={activeDropdown === "profile"}
                aria-label={tNav("accountMenu")}
                className={`flex items-center gap-[6px] md:gap-[8px] rounded-full border bg-white pl-[4px] pr-[10px] py-[4px] md:pl-[5px] md:pr-[12px] md:py-[5px] shadow-[0px_2px_12px_0px_rgba(0,0,0,0.06)] hover:shadow-[0px_2px_16px_0px_rgba(0,0,0,0.1)] transition-all cursor-pointer ${
                  activeDropdown === "profile"
                    ? "border-brand-primary ring-2 ring-brand-primary/20"
                    : "border-[#F2EDE8] hover:border-[#D94A1E]/30"
                }`}
              >
                {user?.photoURL && failedImageUrl !== user.photoURL ? (
                  <Image
                    src={user.photoURL}
                    alt=""
                    width={28}
                    height={28}
                    className="rounded-full object-cover w-[24px] h-[24px] md:w-[28px] md:h-[28px]"
                    unoptimized
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImageUrl(user.photoURL ?? null)}
                  />
                ) : (
                  <span className="w-[24px] h-[24px] md:w-[28px] md:h-[28px] rounded-full bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D] text-white flex items-center justify-center font-bricolage font-semibold text-[12px] md:text-[13px]">
                    {(user?.displayName || user?.email || "U").charAt(0).toUpperCase()}
                  </span>
                )}

                <span className="hidden min-[1280px]:inline-block font-body font-medium text-[12px] md:text-[14px] text-text-dark max-w-[130px] truncate">
                  {user?.displayName || user?.email}
                </span>

                <svg
                  width="10"
                  height="6"
                  viewBox="0 0 12 8"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className={`transition-transform duration-200 ${
                    activeDropdown === "profile" ? "rotate-180 text-brand-primary" : "text-[#757575]"
                  }`}
                >
                  <path
                    d="M1 1.5L6 6.5L11 1.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {activeDropdown === "profile" && (
                <div
                  role="menu"
                  className="absolute right-0 top-[40px] md:top-[50px] w-[210px] bg-white rounded-[14px] shadow-[0px_16px_48px_0px_rgba(217,74,30,0.12),0px_4px_16px_0px_rgba(0,0,0,0.06)] overflow-hidden py-[8px] z-50 animate-in fade-in-0 zoom-in-95 duration-150"
                  style={{ border: "1px solid #F2EDE8" }}
                >
                  <div className="px-[16px] py-[8px] border-b border-[#F2EDE8] mb-[4px]">
                    <p className="font-heading font-semibold text-[14px] text-text-dark truncate">
                      {user?.displayName || "CrushSVG user"}
                    </p>
                    <p className="font-body text-[12px] text-text-muted truncate">
                      {user?.email}
                    </p>
                  </div>

                  <Link
                    href="/profile"
                    onClick={() => setActiveDropdown("none")}
                    className="block w-full text-left px-[16px] py-[9px] font-body text-[14px] text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary transition-colors"
                  >
                    {tNav("profileDashboard")}
                  </Link>

                  {user?.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setActiveDropdown("none")}
                      className="block w-full text-left px-[16px] py-[9px] font-body text-[14px] text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary transition-colors"
                    >
                      {tNav("adminDashboard")}
                    </Link>
                  )}

                  <div className="border-t border-[#F2EDE8] my-[4px] pt-[4px]">
                    <PwaInstallButton variant="compact" />
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full text-left px-[16px] py-[9px] font-body font-medium text-[14px] text-[#D94A1E] hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    {tNav("logOut")}
                  </button>
                </div>
              )}
                </>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <div className="min-[1024px]:hidden flex items-center">
              <button
                type="button"
                onClick={() => {
                  setActiveDropdown("none");
                  setMobileMenuOpen((v) => !v);
                }}
                className={`p-2 rounded-[8px] text-text-dark hover:text-brand-primary hover:bg-[#FAF6F3] transition-colors cursor-pointer ${
                  mobileMenuOpen ? "text-brand-primary bg-[#FFF5F2]" : ""
                }`}
                aria-label={tNav("openMenu")}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M4 6H20M4 12H20M4 18H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          ref={mobileDrawerRef}
          className="min-[1024px]:hidden fixed top-[68px] md:top-[80px] left-0 w-full max-h-[calc(100vh-68px)] md:max-h-[calc(100vh-80px)] overflow-y-auto bg-[#FFFCFA] border-b border-[#F2EDE8] shadow-[0px_16px_32px_0px_rgba(0,0,0,0.08)] py-5 z-40 animate-in slide-in-from-top-2"
        >
          <div className="w-full max-w-[1440px] mx-auto px-[16px] md:px-[40px] flex flex-col gap-4">
          {/* Tools Category */}
          <div className="flex flex-col gap-1">
            <span className="font-heading font-semibold text-[11px] uppercase tracking-wider text-text-muted px-2 py-1">
              {tNav("tools")}
            </span>
            <div className="grid grid-cols-1 gap-1">
              <Link
                href="/"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (isSvgToPngPath(pathname) && typeof window !== "undefined") {
                    const el = document.getElementById("converter");
                    if (el) {
                      const offset = 70;
                      const elementPosition = el.getBoundingClientRect().top + window.scrollY;
                      window.scrollTo({ top: elementPosition - offset, behavior: "smooth" });
                    }
                  }
                }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  isSvgToPngActive
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  SVG
                </span>
                <span className="font-body text-[15px]">{tNav("svgToPng")}</span>
              </Link>

              <Link
                href="/png-to-svg"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  isPngToSvgActive
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  PNG
                </span>
                <span className="font-body text-[15px]">{tNav("pngToSvg")}</span>
              </Link>

              <Link
                href="/svg-to-react"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  isSvgToReactActive
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  JSX
                </span>
                <span className="font-body text-[15px] flex items-center gap-2">
                  <span>{tNav("svgToReact")}</span>
                  <span className="text-[9px] font-heading font-semibold bg-[#D94A1E] text-white px-[5px] py-[1px] rounded-full">
                    NEW
                  </span>
                </span>
              </Link>

              <Link
                href="/background-remover"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  pathname === "/background-remover"
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  AI
                </span>
                <span className="font-body text-[15px]">{tNav("backgroundRemover")}</span>
              </Link>

              <Link
                href="/image-resizer"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  pathname === "/image-resizer"
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  PX
                </span>
                <span className="font-body text-[15px]">{tNav("imageResizer")}</span>
              </Link>

              <Link
                href="/svg-optimizer"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  pathname === "/svg-optimizer"
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  OPT
                </span>
                <span className="font-body text-[15px]">{tNav("svgOptimizer")}</span>
              </Link>

              <Link
                href="/favicon-generator"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  pathname === "/favicon-generator"
                    ? "bg-[#FFF5F2] text-brand-primary font-semibold"
                    : "text-text-dark hover:bg-[#FAF6F3] hover:text-brand-primary"
                }`}
              >
                <span className="w-[26px] h-[26px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center shrink-0 border border-brand-primary/20 text-[11px] font-bold">
                  ICO
                </span>
                <span className="font-body text-[15px]">{tNav("faviconGenerator")}</span>
              </Link>
            </div>
          </div>

          {/* Resources Category */}
          <div className="flex flex-col gap-1 pt-2 border-t border-[#F2EDE8]">
            <span className="font-heading font-semibold text-[11px] uppercase tracking-wider text-text-muted px-2 py-1">
              {tNav("guides")}
            </span>
            <Link
              href="/use-case"
              onClick={() => setMobileMenuOpen(false)}
              className="font-body font-medium text-[15px] text-text-dark px-3 py-2 rounded-[8px] hover:bg-[#FAF6F3] hover:text-brand-primary transition-colors"
            >
              {tNav("useCases")}
            </Link>
            <Link
              href="/svg-guides"
              onClick={() => setMobileMenuOpen(false)}
              className="font-body font-medium text-[15px] text-text-dark px-3 py-2 rounded-[8px] hover:bg-[#FAF6F3] hover:text-brand-primary transition-colors"
            >
              {tNav("guides")}
            </Link>
            <Link
              href="/contact-us"
              onClick={() => setMobileMenuOpen(false)}
              className="font-body font-medium text-[15px] text-text-dark px-3 py-2 rounded-[8px] hover:bg-[#FAF6F3] hover:text-brand-primary transition-colors"
            >
              {tNav("needHelp")}
            </Link>
          </div>

          {/* PWA Install in Mobile Drawer */}
          <div className="pt-2 border-t border-[#F2EDE8]">
            <PwaInstallButton
              variant="drawer"
            />
          </div>

          {/* Language Switcher in Mobile Drawer */}
          <div className="flex items-center justify-between pt-3 border-t border-[#F2EDE8] px-2">
            <span className="font-heading font-semibold text-[13px] text-text-dark">
              {tLanguage("label")}
            </span>
            <LanguageSwitcher listboxId="mobile-language-listbox" />
          </div>

          {/* Mobile guest actions */}
          <div className={`logged-out-only flex flex-col gap-2 pt-3 border-t border-[#F2EDE8] ${(user || status === "authed") ? "!hidden" : ""}`}>
            <Button
              href="/login"
              variant="outline"
              className="w-full h-[40px] rounded-[10px] bg-[#FFFFFF] text-[15px]"
              onClick={() => { saveAuthRedirectUrl(); setMobileMenuOpen(false); }}
            >
              {tAuth("login")}
            </Button>
            <Button
              href="/signup"
              variant="solid"
              className="w-full h-[40px] rounded-[10px] text-[15px]"
              onClick={() => setMobileMenuOpen(false)}
            >
              {tAuth("signup")}
            </Button>
          </div>

          {/* Mobile authenticated actions */}
          <div className={`logged-in-only flex flex-col gap-2 pt-3 border-t border-[#F2EDE8] ${status === "guest" ? "!hidden" : ""}`}>
            {(isAuthenticated || user) && (
              <>
                <div className="flex items-center gap-3 px-3 py-2 bg-[#FAF6F3] rounded-[10px]">
                  <span className="w-[30px] h-[30px] rounded-full bg-gradient-to-r from-[#D94A1E] to-[#FF9A3D] text-white flex items-center justify-center font-bricolage font-semibold text-[13px]">
                    {(user?.displayName || user?.email || "U").charAt(0).toUpperCase()}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-body font-medium text-[14px] text-text-dark truncate">
                      {user?.displayName || "User"}
                    </span>
                    <span className="font-body text-[12px] text-text-muted truncate">
                      {user?.email}
                    </span>
                  </div>
                </div>

                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="font-body font-medium text-[14px] text-text-dark px-3 py-2 rounded-[8px] hover:bg-[#FAF6F3] hover:text-brand-primary"
                >
                  {tNav("profileDashboard")}
                </Link>

                {user?.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="font-body font-medium text-[14px] text-text-dark px-3 py-2 rounded-[8px] hover:bg-[#FAF6F3] hover:text-brand-primary"
                  >
                    {tNav("adminDashboard")}
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-center py-2.5 rounded-[10px] font-body font-semibold text-[14px] text-[#D94A1E] bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                >
                  {tNav("logOut")}
                </button>
              </>
            )}
          </div>
          </div>
        </div>
      )}
    </header>
  );
}
