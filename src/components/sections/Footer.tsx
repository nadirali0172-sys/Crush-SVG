"use client";

import React from "react";
import Image from "next/image";
import { IMAGES } from "@/lib/shared/images";
import { Link, usePathname } from "@/i18n/routing";
import { useTranslations } from "next-intl";

type FooterLinkHref = React.ComponentProps<typeof Link>["href"];

export function Footer({ logoUrl }: { logoUrl?: string }) {
  const pathname = usePathname();
  const t = useTranslations("footer");
  const isRasterToSvg = pathname === "/png-to-svg";

  const handlePageClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (typeof window !== "undefined" && window.location.pathname === href) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (href === "/") {
        window.history.pushState(null, "", "/");
      }
    }
  };

  return (
    <footer className="w-full bg-[#FCF1ED]">
      <div className="w-full max-w-[1440px] mx-auto px-[16px] md:px-[40px] lg:px-[80px] pt-[20px] md:pt-[32px] pb-[20px] flex flex-col items-center">
        <div className="w-full flex flex-col xl:flex-row justify-between items-center xl:items-start gap-[32px] xl:gap-0">

        {/* Left: Logo & Desc */}
        <div className="flex flex-col items-center xl:items-start w-full md:w-[400px] xl:w-[240px] gap-[12px] text-center xl:text-left">
          <Link href="/" onClick={(e) => handlePageClick(e, '/')} aria-label="CrushSVG homepage" className="flex items-center gap-[10px]">
            <Image
              src={logoUrl || IMAGES.logo}
              alt="CrushSVG Logo"
              width={42}
              height={42}
              className="w-[42px] h-[42px] object-contain"
            />
            <div className="font-heading font-semibold text-[26px] leading-[18.67px] tracking-[0%] flex items-center">
              <span className="text-text-dark">Crush</span>
              <span className="text-brand-primary">SVG</span>
            </div>
          </Link>
          <p className="font-body font-normal text-[12px] leading-[12px] text-[#4B5563] mt-[4px] md:mt-[8px]">
            {isRasterToSvg ? t("taglineRaster") : t("taglineSvg")}<br className="hidden md:inline" />{" "}
            {isRasterToSvg ? t("subtaglineRaster") : t("subtaglineSvg")}
          </p>
        </div>

        {/* Engineered For Quality (Shown in middle on mobile/tablet) */}
        <div className="flex flex-col items-center xl:hidden w-full gap-[12px] text-center">
          <h4 className="font-heading font-bold text-[12px] leading-[120%] text-[#353A3E]">{t("qualityTitle")}</h4>
          <div className="flex flex-wrap justify-center gap-[8px]">
            <div className="h-[32px] px-[10px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[6px]">
              <div className="w-[6px] h-[6px] rounded-full bg-[#D94A1E]"></div>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("browserBased")}</span>
            </div>
            <div className="h-[32px] px-[10px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[6px]">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="4.5" cy="4.5" r="3" fill="#D94A1E" fillOpacity="0.3" />
                <circle cx="8" cy="8" r="3" fill="#D94A1E" />
              </svg>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("transparentPng")}</span>
            </div>
            <div className="h-[32px] px-[10px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[6px]">
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4.66667 11.0833L1.16667 7.58333L2.33333 6.41667L4.66667 8.75L11.6667 1.75L12.8333 2.91667L4.66667 11.0833Z" fill="#D94A1E" />
              </svg>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("noInstall")}</span>
            </div>
          </div>
        </div>

        {/* Middle: Links */}
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-5 gap-y-8 text-center md:grid-cols-4 md:text-left xl:ml-[32px]">
          {/* Column 1: Explore */}
          <div className="flex w-full min-w-0 flex-col items-center gap-[10px] md:items-start md:gap-[14px]">
            <h4 className="font-heading font-bold text-[14px] leading-[100%] text-[#202427] mb-[4px]">{t("explore")}</h4>
            <Link href="/cookies" onClick={(e) => handlePageClick(e, '/cookies')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("cookies")}</Link>
            <Link href="/changelog" onClick={(e) => handlePageClick(e, '/changelog')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("changelog")}</Link>
            <Link href="/contact-us" onClick={(e) => handlePageClick(e, '/contact-us')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("contactUs")}</Link>
            <Link href="/compare/crushsvg-vs-vectorizer-ai" onClick={(e) => handlePageClick(e, '/compare/crushsvg-vs-vectorizer-ai')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("compareTools")}</Link>
          </div>
          {/* Column 2: Resources */}
          <div className="flex w-full min-w-0 flex-col items-center gap-[10px] md:items-start md:gap-[14px]">
            <h4 className="font-heading font-bold text-[14px] leading-[100%] text-[#202427] mb-[4px]">{t("resources")}</h4>
            <Link href="/svg-guides" onClick={(e) => handlePageClick(e, '/svg-guides')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("svgGuides")}</Link>
            <Link href="/help" onClick={(e) => handlePageClick(e, '/help')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("helpFaq")}</Link>
            <Link href="/support" onClick={(e) => handlePageClick(e, '/support')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("supportHub")}</Link>
          </div>
          {/* Column 3: Company */}
          <div className="flex w-full min-w-0 flex-col items-center gap-[10px] md:items-start md:gap-[14px]">
            <h4 className="font-heading font-bold text-[14px] leading-[100%] text-[#202427] mb-[4px]">{t("company")}</h4>
            <Link href="/about" onClick={(e) => handlePageClick(e, '/about')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("aboutUs")}</Link>
            <Link href="/team" onClick={(e) => handlePageClick(e, '/team')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("ourTeam")}</Link>
            <Link href="/privacy-policy" onClick={(e) => handlePageClick(e, '/privacy-policy')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("privacyPolicy")}</Link>
            <Link href="/terms" onClick={(e) => handlePageClick(e, '/terms')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("termsOfService")}</Link>
          </div>
          {/* Column 4: Use Cases */}
          <div className="flex w-full min-w-0 flex-col items-center gap-[10px] md:items-start md:gap-[14px]">
            <h4 className="font-heading font-bold text-[14px] leading-[100%] text-[#202427] mb-[4px]">{t("useCases")}</h4>
            <Link href={"/use-case/svg-to-png-for-react" as FooterLinkHref} onClick={(e) => handlePageClick(e, '/use-case/svg-to-png-for-react')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("reactNext")}</Link>
            <Link href={"/use-case/svg-to-png-for-email-signatures" as FooterLinkHref} onClick={(e) => handlePageClick(e, '/use-case/svg-to-png-for-email-signatures')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("emailSignatures")}</Link>
            <Link href={"/use-case/svg-to-png-transparent-background" as FooterLinkHref} onClick={(e) => handlePageClick(e, '/use-case/svg-to-png-transparent-background')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("transparentBg")}</Link>
            <Link href={"/use-case/high-resolution-svg-to-png" as FooterLinkHref} onClick={(e) => handlePageClick(e, '/use-case/high-resolution-svg-to-png')} className="font-body font-normal text-[14px] md:text-[12px] leading-[100%] text-[#374151] hover:text-brand-primary transition-colors">{t("highResolution")}</Link>
          </div>
        </div>

        {/* Right: Engineered For Quality (Desktop only) */}
        <div className="hidden xl:flex flex-col w-[340px] gap-[21px]">
          <h4 className="font-heading font-bold text-[12px] md:text-[14px] leading-[120%] text-[#353A3E] text-center">{t("qualityTitle")}</h4>

          {/* 3 Quality Badges */}
          <div className="flex justify-center gap-[12px]">
            <div className="h-[39px] px-[12px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[8px]">
              <div className="w-[6px] h-[6px] rounded-full bg-[#D94A1E]"></div>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("browserBased")}</span>
            </div>
            <div className="h-[39px] px-[12px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[8px]">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="4.5" cy="4.5" r="3" fill="#D94A1E" fillOpacity="0.3" />
                <circle cx="8" cy="8" r="3" fill="#D94A1E" />
              </svg>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("transparentPng")}</span>
            </div>
            <div className="h-[39px] px-[12px] bg-white rounded-[4px] border border-[#EAEAEA] flex items-center justify-center gap-[8px]">
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4.66667 11.0833L1.16667 7.58333L2.33333 6.41667L4.66667 8.75L11.6667 1.75L12.8333 2.91667L4.66667 11.0833Z" fill="#D94A1E" />
              </svg>
              <span className="font-body text-[12px] font-medium text-[#4B5563]">{t("noInstall")}</span>
            </div>
          </div>

          {/* Social Icons */}
          <div className="flex justify-center gap-[24px] mt-[7px]">
            <a href="https://www.facebook.com/profile.php?id=61593405728605" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on Facebook" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.facebook} alt="Facebook logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
            <a href="https://www.instagram.com/crushsvg_net/" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on Instagram" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.instagram} alt="Instagram logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
            <a href="https://www.linkedin.com/company/crushsvg/" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on LinkedIn" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.linkedin} alt="LinkedIn logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
          </div>
        </div>

        {/* Mobile/Tablet Social Section */}
        <div className="flex flex-col xl:hidden w-full items-center">
          {/* Divider Above Social Icons (Mobile) */}
          <div className="w-full h-[1px] bg-[#353A3E] opacity-10 mb-[16px]"></div>

          {/* Social Icons (Mobile) */}
          <div className="flex justify-center gap-[24px]">
            <a href="https://www.facebook.com/profile.php?id=61593405728605" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on Facebook" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.facebook} alt="Facebook logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
            <a href="https://www.instagram.com/crushsvg_net/" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on Instagram" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.instagram} alt="Instagram logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
            <a href="https://www.linkedin.com/company/crushsvg/" target="_blank" rel="noopener noreferrer" aria-label="Visit CrushSVG on LinkedIn" className="hover:opacity-80 transition-opacity">
              <Image src={IMAGES.linkedin} alt="LinkedIn logo" width={16} height={16} className="w-[16px] h-[16px] object-contain" />
            </a>
          </div>
        </div>

      </div>

      {/* Converters & Engines Section */}
      <div className="w-full mt-[24px] md:mt-[40px]">
        <h4 className="font-heading font-bold text-[14px] md:text-[16px] leading-[120%] text-[#353A3E] text-center mb-[16px] md:mb-[20px]">{t("convertersEngines")}</h4>
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] md:grid-cols-4 gap-[12px] md:gap-[16px]">
          <Link
            href="/"
            onClick={(e) => handlePageClick(e, '/')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">SVG</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("svgToPngFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("svgToPngDesc")}</span>
          </Link>
          <Link
            href="/png-to-svg"
            onClick={(e) => handlePageClick(e, '/png-to-svg')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">PNG</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("pngToSvgFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("pngToSvgDesc")}</span>
          </Link>
          <Link
            href="/image-resizer"
            onClick={(e) => handlePageClick(e, '/image-resizer')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">PX</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("imageResizerFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("imageResizerDesc")}</span>
          </Link>
          <Link
            href="/background-remover"
            onClick={(e) => handlePageClick(e, '/background-remover')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">AI</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("bgRemoverFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("bgRemoverDesc")}</span>
          </Link>
          <Link
            href="/svg-optimizer"
            onClick={(e) => handlePageClick(e, '/svg-optimizer')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">OPT</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("svgOptimizerFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("svgOptimizerDesc")}</span>
          </Link>
          <Link
            href="/favicon-generator"
            onClick={(e) => handlePageClick(e, '/favicon-generator')}
            className="grid min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">ICO</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("faviconGeneratorFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("faviconGeneratorDesc")}</span>
          </Link>
          <Link
            href="/svg-to-react"
            onClick={(e) => handlePageClick(e, '/svg-to-react')}
            className="col-span-2 md:col-span-1 min-w-0 grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 p-[12px] md:p-[16px] bg-white rounded-[8px] border border-[#EAEAEA] hover:border-brand-primary/30 hover:shadow-[0px_2px_12px_0px_rgba(217,74,30,0.08)] transition-all group"
          >
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#FFF5F2] text-brand-primary flex items-center justify-center border border-brand-primary/20 font-heading font-bold text-[10px] group-hover:bg-brand-primary group-hover:text-white transition-colors">RCT</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-heading font-semibold text-[13px] md:text-[14px] text-text-dark group-hover:text-brand-primary transition-colors">{t("svgToReactFull")}</span>
            <span className="col-span-2 min-w-0 break-words [overflow-wrap:anywhere] font-body text-[11px] md:text-[12px] text-text-muted text-left">{t("svgToReactDesc")}</span>
          </Link>
        </div>
      </div>

      {/* Divider */}
      <div className="w-full h-[1px] bg-[#353A3E] opacity-10 mt-[12px] md:mt-[40px] mb-[16px] md:mb-[20px]"></div>

      {/* Bottom Footer */}
      <div className="w-full flex flex-col-reverse md:flex-row justify-between items-center gap-[16px] md:gap-0 mb-[10px] text-center md:text-left">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-[8px] md:gap-[12px]">
          <span className="font-body font-normal text-[12px] leading-[100%] text-[#4B5563]">
            {t("allRightsReserved")}
          </span>
          <span className="hidden md:inline font-body font-normal text-[12px] leading-[100%] text-[#4B5563]">|</span>
          <span className="font-body font-normal text-[12px] leading-[100%] text-[#4B5563]">
            Powered by <a href="https://www.thenevon.com/" target="_blank" rel="noopener noreferrer" aria-label="Visit The Nevon website" className="text-brand-primary cursor-pointer hover:opacity-80 transition-opacity">@The Nevon</a>
          </span>
        </div>
        <div className="font-body font-normal text-[12px] leading-[100%] text-[#4B5563] flex flex-wrap items-center justify-center gap-y-[8px]">
          <Link href="/terms" onClick={(e) => handlePageClick(e, '/terms')} className="hover:text-brand-primary transition-colors">{t("terms")}</Link>
          <span className="mx-[8px]">•</span>
          <Link href="/privacy-policy" onClick={(e) => handlePageClick(e, '/privacy-policy')} className="hover:text-brand-primary transition-colors">{t("privacy")}</Link>
          <span className="mx-[8px]">•</span>
          <Link href="/cookies" onClick={(e) => handlePageClick(e, '/cookies')} className="hover:text-brand-primary transition-colors">{t("cookies")}</Link>
          <span className="mx-[8px]">•</span>
          <Link href="/support" onClick={(e) => handlePageClick(e, '/support')} className="hover:text-brand-primary transition-colors">{t("support")}</Link>
        </div>
      </div>
      </div>
    </footer>
  );
}
