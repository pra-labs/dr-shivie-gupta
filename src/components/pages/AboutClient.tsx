"use client";

import Link from "next/link";
import { Award, PhoneCall, ShieldCheck, ArrowRight, Clock, Sparkles } from "lucide-react";
import { siteConfig } from "@/config/site";
import { useLanguage } from "@/context/LanguageContext";

export function AboutClient() {
  const { lang, t } = useLanguage();
  const a = t.about;

  return (
    <div className="py-10 sm:py-16 lg:py-20 space-y-14 sm:space-y-20">
      {/* 1. Hero Bio Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sand border border-border text-[11px] sm:text-xs font-semibold text-sage uppercase tracking-wider">
          <Clock className="w-3.5 h-3.5 text-gold" />
          <span>{a.badge}</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl text-foreground leading-[1.15] text-balance">
          {a.title}
        </h1>

        <div className="prose prose-stone text-xs sm:text-sm lg:text-base text-muted leading-relaxed space-y-4">
          <p>{a.p1}</p>
          <p>{a.p2}</p>
          <p>{a.p3}</p>
        </div>

        {/* Action CTAs */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
          <Link
            href="/services"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full btn-primary text-xs sm:text-sm font-semibold uppercase tracking-wider transition-colors shadow-sm"
          >
            <span>{a.ctaServices}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href={`tel:${siteConfig.phone}`}
            data-umami-event="session_cta_click"
            data-umami-event-channel="call"
            data-umami-event-lang={lang}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white text-sage border-2 border-sage-soft text-xs sm:text-sm font-semibold uppercase tracking-wider hover:bg-sand transition-colors shadow-xs"
          >
            <PhoneCall className="w-4 h-4" />
            <span>{a.ctaCall}</span>
          </a>
        </div>
        <p>
          <Link
            href="/guide"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sage underline hover:text-sage-deep"
          >
            <span>{a.ctaGuide}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </p>
      </section>

      {/* 2. Three Pillars of Practice */}
      <section className="bg-sand/60 py-14 sm:py-16 border-y border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center space-y-2 sm:space-y-3 mb-10 sm:mb-12">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-gold-deep">
              {a.philosophyEyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-foreground">
              {a.philosophyTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-border space-y-3 shadow-xs">
              <PhoneCall className="w-7 h-7 sm:w-8 sm:h-8 text-sage" />
              <h3 className="font-serif text-lg sm:text-xl font-bold text-foreground">
                {a.pillar1Title}
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                {a.pillar1Desc}
              </p>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-border space-y-3 shadow-xs">
              <Award className="w-7 h-7 sm:w-8 sm:h-8 text-gold" />
              <h3 className="font-serif text-lg sm:text-xl font-bold text-foreground">
                {a.pillar2Title}
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                {a.pillar2Desc}
              </p>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-border space-y-3 shadow-xs">
              <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-accent-icon" />
              <h3 className="font-serif text-lg sm:text-xl font-bold text-foreground">
                {a.pillar3Title}
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                {a.pillar3Desc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Boundaries & Disclaimers */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-10 rounded-3xl bg-cream border border-border space-y-4">
          <h2 className="flex items-center gap-2 text-gold-deep font-serif text-lg font-bold">
            <ShieldCheck className="w-5 h-5" />
            <span>{a.boundaryTitle}</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {a.boundaryP1}
          </p>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {a.boundaryP2Before}
            <strong>
              <a href="tel:14416" className="inline-block w-fit underline hover:text-sage">
                14416
              </a>
              {" "}/{" "}
              <a href="tel:18008914416" className="inline-block w-fit underline hover:text-sage">
                1800 891 4416
              </a>
            </strong>
            {a.boundaryP2Mid}
            <strong>
              <a href="tel:9999666555" className="inline-block w-fit underline hover:text-sage">
                9999 666 555
              </a>
            </strong>
            {a.boundaryP2After}
          </p>
        </div>
      </section>
    </div>
  );
}
