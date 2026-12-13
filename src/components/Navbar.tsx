"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { PhoneCall, MessageCircle } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/context/LanguageContext";
import { getWhatsAppUrl } from "@/lib/analytics";

function LanguagePillToggle({ source }: { source: string }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className="inline-flex items-center rounded-full bg-sand border border-border p-0.5 text-[11px] font-semibold shadow-2xs shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang("en", source)}
        aria-pressed={lang === "en"}
        className={`min-h-[40px] min-w-[40px] px-3 rounded-full transition-all cursor-pointer ${
          lang === "en"
            ? "bg-sage-tint text-sage-deep shadow-2xs"
            : "text-muted hover:text-sage"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("hi", source)}
        aria-pressed={lang === "hi"}
        className={`min-h-[40px] min-w-[40px] px-3 rounded-full transition-all cursor-pointer ${
          lang === "hi"
            ? "bg-sage-tint text-sage-deep shadow-2xs"
            : "text-muted hover:text-sage"
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { lang, t } = useLanguage();

  const navLinks = [
    { name: t.nav.home, href: "/" },
    { name: t.nav.about, href: "/about" },
    { name: t.nav.services, href: "/services" },
    { name: t.nav.faqs, href: "/guide" },
    { name: t.nav.requestSession, href: "/connect" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 w-screen max-w-full overflow-x-hidden bg-cream/90 backdrop-blur-md border-b border-border transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-20 flex items-center justify-between gap-4 lg:gap-6">
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0 min-h-[40px]">
          <div className="relative h-9 w-9 md:h-10 md:w-10 shrink-0 overflow-hidden rounded-full border border-gold/40 bg-cream shadow-sm group-hover:scale-105 transition-transform">
            <Image
              src="/images/logo-mark.png"
              alt={t.nav.brandName}
              width={80}
              height={80}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex flex-col justify-center">
            <span className="font-serif text-base leading-tight sm:text-2xl sm:leading-[1.2] sm:pb-0.5 font-bold tracking-tight text-sage block line-clamp-2 break-words">
              {t.nav.brandName}
            </span>
            <span className="mt-1 text-[10px] sm:text-[11px] font-medium tracking-wider uppercase leading-none text-gold-deep hidden sm:block truncate">
              {t.nav.brandSubtitle}
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-4 xl:gap-7">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                data-umami-event={link.href === "/connect" ? "session_cta_click" : undefined}
                data-umami-event-channel={link.href === "/connect" ? "form" : undefined}
                data-umami-event-lang={link.href === "/connect" ? lang : undefined}
                className={`text-xs font-semibold uppercase tracking-wider transition-colors relative py-1 whitespace-nowrap ${
                  active
                    ? "text-sage after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-sage"
                    : "text-muted hover:text-sage after:absolute after:bottom-0 after:left-0 after:w-0 after:h-0.5 after:bg-sage hover:after:w-full after:transition-all"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
          <div className="flex items-center gap-2 xl:gap-2.5">
            <LanguagePillToggle source="header" />
            <a
              href={`tel:${siteConfig.phone}`}
              data-umami-event="session_cta_click"
              data-umami-event-channel="call"
              data-umami-event-lang={lang}
              aria-label={t.nav.directCall}
              title={t.nav.directCall}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] xl:min-w-0 px-2.5 xl:px-4 py-2 rounded-full btn-primary text-xs font-semibold tracking-wider transition-all shadow-xs whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.nav.directCall}</span>
            </a>
          </div>
        </nav>

        {/* Mobile Top Header: Language Toggle, Compact Availability & WhatsApp */}
        <div className="md:hidden flex items-center gap-1.5 shrink-0">
          <LanguagePillToggle source="mobile_header" />
          <div className="hidden xs:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-soft/20 border border-sage-soft text-sage-deep text-[10px] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-sage animate-pulse" />
            <span>{t.nav.available}</span>
          </div>
          <a
            href={getWhatsAppUrl(lang)}
            target="_blank"
            rel="noopener noreferrer"
            data-umami-event="session_cta_click"
            data-umami-event-channel="whatsapp"
            data-umami-event-lang={lang}
            className="p-2 min-w-[40px] min-h-[40px] rounded-full btn-primary flex items-center justify-center transition-colors shadow-xs active:scale-95"
            aria-label={t.nav.whatsappAria}
          >
            <MessageCircle className="w-4 h-4" />
          </a>
        </div>
      </div>
    </header>
  );
}
