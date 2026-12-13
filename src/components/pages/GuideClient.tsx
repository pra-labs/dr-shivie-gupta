"use client";

import Link from "next/link";
import { FaqAccordion } from "@/components/FaqAccordion";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/context/LanguageContext";

export function GuideClient() {
  const { lang, t } = useLanguage();
  const g = t.guide;
  const reviewedLabel = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(siteConfig.lastReviewed));

  return (
    <div className="py-10 sm:py-16 lg:py-20 space-y-12 sm:space-y-16">
      {/* Header */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-3 pb-2 sm:pb-4">
        <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-gold-deep">
          {g.eyebrow}
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-foreground text-balance">
          {g.title}
        </h1>
        <p className="text-xs sm:text-sm lg:text-base text-muted leading-relaxed max-w-2xl mx-auto text-balance">
          {g.subtitle}
        </p>
      </section>

      {/* 3 Step Walkthrough */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-border space-y-2 shadow-xs">
            <span className="text-xs font-bold text-gold-deep uppercase tracking-wider">
              {g.step1Label}
            </span>
            <h2 className="font-serif text-lg font-bold text-foreground">
              {g.step1Title}
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              {g.step1Desc}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-border space-y-2 shadow-xs">
            <span className="text-xs font-bold text-sage uppercase tracking-wider">
              {g.step2Label}
            </span>
            <h2 className="font-serif text-lg font-bold text-foreground">
              {g.step2Title}
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              {g.step2Desc}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-border space-y-2 shadow-xs">
            <span className="text-xs font-bold text-gold-deep uppercase tracking-wider">
              {g.step3Label}
            </span>
            <h2 className="font-serif text-lg font-bold text-foreground">
              {g.step3Title}
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              {g.step3Desc}
            </p>
          </div>
        </div>

        {/* What to Expect Subsection */}
        <div className="mt-8 p-6 sm:p-8 rounded-3xl bg-cream border border-border space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep bg-sand px-2.5 py-1 rounded-full border border-border">
              {g.firstCallBadge}
            </span>
            <h2 className="font-serif text-xl font-bold text-foreground">
              {g.firstCallTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {g.firstCallDesc}
          </p>
        </div>
      </section>

      {/* Interactive FAQ Search & Accordion */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <h2 className="font-serif text-2xl sm:text-3xl text-foreground text-center text-balance">
          {g.faqHeading}
        </h2>
        <FaqAccordion />

        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-muted">
          <span className="font-semibold text-foreground">{g.seeDetailsLabel}</span>
          <Link href="/services#reiki-healing" className="text-sage font-semibold underline hover:text-sage-deep">
            {g.reikiDetailsLink}
          </Link>
          <Link href="/services#tarot-card-reading" className="text-sage font-semibold underline hover:text-sage-deep">
            {g.tarotDetailsLink}
          </Link>
        </p>

        <p className="text-center text-[11px] text-muted">
          {g.lastReviewed}{" "}
          <time dateTime={siteConfig.lastReviewed}>{reviewedLabel}</time>
        </p>
      </section>
    </div>
  );
}
