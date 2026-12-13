"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Mail, PhoneCall, Clock, MessageCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { getWhatsAppUrl } from "@/lib/analytics";

export function Footer() {
  const { lang, t } = useLanguage();

  return (
    <footer className="bg-mint text-foreground pt-16 pb-12 border-t border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-border">
          {/* Brand Col */}
          <div className="space-y-4 md:col-span-1">
            <div>
              <p className="font-serif text-2xl font-bold text-heading leading-tight">
                <span>{t.footer.brandTitle}</span>
              </p>
              <span className="text-xs font-medium text-gold-deep block mt-0.5">
                {t.footer.brandPractitioner}
              </span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              {t.footer.desc}
            </p>
            <p lang="hi" className="text-xs text-muted leading-relaxed">
              शिविज़ हीलिंग एंड काउंसलिंग — हिन्दी व अंग्रेज़ी में फ़ोन काउंसलिंग, डिस्टेंस रेकी व टैरो • डॉ. शिवी गुप्ता
            </p>
            <div className="pt-1 text-xs text-gold-deep font-medium">
              {t.footer.audioBadge}
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-wider text-gold-deep">
              {t.footer.navTitle}
            </p>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-sage transition-colors">
                  {t.footer.navHome}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-sage transition-colors">
                  {t.footer.navAbout}
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-sage transition-colors">
                  {t.footer.navServices}
                </Link>
              </li>
              <li>
                <Link href="/guide" className="hover:text-sage transition-colors">
                  {t.footer.navFaqs}
                </Link>
              </li>
              <li>
                <Link
                  href="/connect"
                  data-umami-event="session_cta_click"
                  data-umami-event-channel="form"
                  data-umami-event-lang={lang}
                  className="hover:text-sage transition-colors"
                >
                  {t.footer.navConnect}
                </Link>
              </li>
            </ul>
          </div>

          {/* Practice Principles */}
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-wider text-gold-deep">
              {t.footer.offeringsTitle}
            </p>
            <ul className="space-y-2 text-xs text-muted">
              <li>{t.footer.offering1}</li>
              <li>{t.footer.offering2}</li>
              <li>{t.footer.offering3}</li>
              <li>{t.footer.offering4}</li>
              <li>{t.footer.offering5}</li>
            </ul>
          </div>

          {/* Contact Details */}
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-wider text-gold-deep">
              {t.footer.contactTitle}
            </p>
            <div className="space-y-2.5 text-xs text-muted">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-accent-icon shrink-0" />
                <a
                  href={`tel:${siteConfig.phone}`}
                  data-umami-event="session_cta_click"
                  data-umami-event-channel="call"
                  data-umami-event-lang={lang}
                  className="hover:text-sage font-medium text-sm"
                >
                  {siteConfig.phoneDisplay}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-ring shrink-0" />
                <a
                  href={getWhatsAppUrl(lang)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="session_cta_click"
                  data-umami-event-channel="whatsapp"
                  data-umami-event-lang={lang}
                  className="hover:text-sage underline"
                >
                  {t.footer.whatsappLink}
                </a>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-accent-icon shrink-0 mt-0.5" />
                <span>{t.footer.hours}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-accent-icon shrink-0" />
                <a href={`mailto:${siteConfig.email}`} className="hover:text-sage transition-colors">
                  {siteConfig.email}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer & Bottom Bar */}
        <div className="pt-8 text-center md:flex md:justify-between items-center text-xs text-muted space-y-4 md:space-y-0">
          <p className="max-w-2xl text-left">
            <span className="font-semibold text-heading">{t.footer.emergencyStrong}</span>{" "}
            {t.footer.emergencyTextBefore}
            <a href="tel:14416" className="underline hover:text-sage font-medium">
              14416
            </a>
            {t.footer.emergencyTextAfter}
          </p>
          <div className="flex items-center justify-center gap-1">
            <span>{t.footer.copyright}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
