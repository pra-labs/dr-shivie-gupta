"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { servicesData } from "@/data/site-content";
import { useLanguage } from "@/context/LanguageContext";
import { getWhatsAppUrl } from "@/lib/analytics";

const ITEM_KEY = {
  "individual-counselling": "individual",
  "couple-counselling": "couple",
  "family-counselling": "family",
  "reiki-healing": "reiki",
  "tarot-card-reading": "tarot",
} as const;

export function ServicesClient() {
  const { lang, t } = useLanguage();
  const s = t.services;
  const items = s.pageItems;
  const tbl = s.table;
  const reviewedLabel = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(siteConfig.lastReviewed));
  const tableRows = servicesData.map((svc) => {
    const key = ITEM_KEY[svc.slug as keyof typeof ITEM_KEY];
    const isReiki = svc.category === "reiki";
    const isTarot = svc.category === "tarot";
    return {
      slug: svc.slug,
      name: key ? items[key].title : svc.title,
      format: isReiki ? tbl.formatDistance : tbl.formatPhone,
      duration: isTarot
        ? tbl.onRequest
        : isReiki
        ? tbl.reikiDuration
        : `${svc.durationMinutes} ${tbl.minUnit}`,
      fee:
        svc.priceINR === undefined
          ? items.tarot.price
          : `₹${svc.priceINR.toLocaleString("en-IN")}`,
    };
  });

  return (
    <div className="py-10 sm:py-16 lg:py-20 space-y-12 sm:space-y-16">
      {/* Opening Header */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand border border-border text-[11px] font-semibold text-sage uppercase tracking-wider">
          <span>{s.eyebrow}</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-foreground text-balance">
          {s.title}
        </h1>
        <p className="text-xs sm:text-sm lg:text-base text-muted leading-relaxed max-w-2xl mx-auto text-balance">
          {s.subtitle}
        </p>
        <p className="text-[11px] sm:text-xs text-muted">
          {s.lastReviewed}{" "}
          <time dateTime={siteConfig.lastReviewed}>{reviewedLabel}</time>
        </p>
      </section>

      {/* Pricing summary table */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-foreground text-center">
          {tbl.heading}
        </h2>
        <div className="overflow-x-auto rounded-3xl border border-border bg-white shadow-xs">
          <table className="w-full min-w-[560px] text-left text-xs sm:text-sm">
            <caption className="sr-only">{tbl.caption}</caption>
            <thead className="bg-sand text-gold-deep">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">{tbl.colService}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{tbl.colFormat}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{tbl.colDuration}</th>
                <th scope="col" className="px-4 py-3 font-semibold">{tbl.colFee}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tableRows.map((row) => (
                <tr key={row.slug}>
                  <th scope="row" className="px-4 py-3 font-semibold text-foreground">
                    <a href={`#${row.slug}`} className="hover:text-sage hover:underline">
                      {row.name}
                    </a>
                  </th>
                  <td className="px-4 py-3 text-muted">{row.format}</td>
                  <td className="px-4 py-3 text-muted">{row.duration}</td>
                  <td className="px-4 py-3 font-semibold text-sage [font-variant-numeric:lining-nums]">{row.fee}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Services Grid with Transparent Pricing */}
      <section id="services-list" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {/* 1. Individual Counselling */}
          <div id="individual-counselling" className="scroll-mt-24 p-6 sm:p-8 rounded-3xl bg-white border border-sage-soft shadow-sm space-y-5 flex flex-col justify-between relative overflow-hidden">
            <div className="space-y-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                {items.individual.meta}
              </span>
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {items.individual.title}
              </h2>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-sage [font-variant-numeric:lining-nums]">
                {items.individual.price}{" "}
                <span className="text-xs font-sans font-normal text-muted">
                  {items.individual.unit}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {items.individual.desc}
              </p>

              <div className="pt-2 border-t border-border space-y-2">
                <strong className="text-xs font-semibold text-foreground block uppercase tracking-wider">
                  {s.keyFocusAreas}
                </strong>
                <ul className="text-xs text-muted space-y-1.5 list-disc list-inside">
                  {items.individual.areas.map((area) => (
                    <li key={area}>{area}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/connect?service=individual"
                data-umami-event="session_cta_click"
                data-umami-event-channel="form"
                data-umami-event-lang={lang}
                className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs"
              >
                {items.individual.cta}
              </Link>
            </div>
          </div>

          {/* 2. Couple Counselling */}
          <div id="couple-counselling" className="scroll-mt-24 p-6 sm:p-8 rounded-3xl bg-white border border-border shadow-sm space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                  {items.couple.meta}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted">
                  {s.bothPartners}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {items.couple.title}
              </h2>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-sage [font-variant-numeric:lining-nums]">
                {items.couple.price}{" "}
                <span className="text-xs font-sans font-normal text-muted">
                  {items.couple.unit}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {items.couple.desc}
              </p>

              <div className="pt-2 border-t border-border space-y-2">
                <strong className="text-xs font-semibold text-foreground block uppercase tracking-wider">
                  {s.keyFocusAreas}
                </strong>
                <ul className="text-xs text-muted space-y-1.5 list-disc list-inside">
                  {items.couple.areas.map((area) => (
                    <li key={area}>{area}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/connect?service=couple"
                data-umami-event="session_cta_click"
                data-umami-event-channel="form"
                data-umami-event-lang={lang}
                className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs"
              >
                {items.couple.cta}
              </Link>
            </div>
          </div>

          {/* 3. Family Counselling */}
          <div id="family-counselling" className="scroll-mt-24 p-6 sm:p-8 rounded-3xl bg-white border border-border shadow-sm space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                  {items.family.meta}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted">
                  {s.familyDialogue}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {items.family.title}
              </h2>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-sage [font-variant-numeric:lining-nums]">
                {items.family.price}{" "}
                <span className="text-xs font-sans font-normal text-muted">
                  {items.family.unit}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {items.family.desc}
              </p>

              <div className="pt-2 border-t border-border space-y-2">
                <strong className="text-xs font-semibold text-foreground block uppercase tracking-wider">
                  {s.keyFocusAreas}
                </strong>
                <ul className="text-xs text-muted space-y-1.5 list-disc list-inside">
                  {items.family.areas.map((area) => (
                    <li key={area}>{area}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/connect?service=family"
                data-umami-event="session_cta_click"
                data-umami-event-channel="form"
                data-umami-event-lang={lang}
                className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors shadow-xs"
              >
                {items.family.cta}
              </Link>
            </div>
          </div>

          {/* 4. Distance Reiki (21-day package) */}
          <div id="reiki-healing" className="scroll-mt-24 p-6 sm:p-8 rounded-3xl bg-cream border border-border shadow-sm space-y-5 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                  {items.reiki.meta}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-sand text-gold-deep border border-gold-deep/30 text-[10px] uppercase font-bold tracking-wider">
                  {s.optionalSecondary}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {items.reiki.title}
              </h2>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-sage [font-variant-numeric:lining-nums]">
                {items.reiki.price}{" "}
                <span className="text-xs font-sans font-normal text-muted">
                  {items.reiki.unit}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {items.reiki.desc}
              </p>

              <div className="pt-2 border-t border-border space-y-2">
                <strong className="text-xs font-semibold text-foreground block uppercase tracking-wider">
                  {s.importantClarification}
                </strong>
                <p className="text-xs text-muted leading-relaxed">
                  {items.reiki.clarification}
                </p>
              </div>
            </div>

            <div className="pt-4">
              <Link
                href="/connect?service=reiki"
                data-umami-event="session_cta_click"
                data-umami-event-channel="form"
                data-umami-event-lang={lang}
                className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full border-2 border-sage-soft text-sage text-xs font-semibold uppercase tracking-wider hover:bg-sage-tint transition-colors shadow-xs"
              >
                {items.reiki.cta}
              </Link>
            </div>
          </div>

          {/* 5. Tarot Card Reading (Arpita Gupta) */}
          <div id="tarot-card-reading" className="scroll-mt-24 p-6 sm:p-8 rounded-3xl bg-cream border border-border shadow-sm space-y-5 flex flex-col justify-between md:col-span-2">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                  {items.tarot.meta}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-sand text-gold-deep border border-gold-deep/30 text-[10px] uppercase font-bold tracking-wider">
                  {s.optionalSecondary}
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-foreground">
                {items.tarot.title}
              </h2>
              <div className="text-2xl sm:text-3xl font-serif font-bold text-sage [font-variant-numeric:lining-nums]">
                {items.tarot.price}{" "}
                <span className="text-xs font-sans font-normal text-muted">
                  {items.tarot.unit}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {items.tarot.desc}
              </p>

              <div className="pt-2 border-t border-border space-y-2">
                <strong className="text-xs font-semibold text-foreground block uppercase tracking-wider">
                  {s.importantClarification}
                </strong>
                <p className="text-xs text-muted leading-relaxed">
                  {items.tarot.clarification}
                </p>
              </div>
            </div>

            <p className="text-xs text-muted">
              {lang === "hi" ? "टैरो रीडिंग" : "Tarot readings by"}{" "}
              <strong className="text-heading">{lang === "hi" ? siteConfig.tarot.practitionerNameHi : siteConfig.tarot.practitionerName}</strong>
              {lang === "hi" ? " द्वारा" : ""} ·{" "}
              <a href={`tel:${siteConfig.tarot.phone}`} className="font-semibold text-sage underline underline-offset-2">{siteConfig.tarot.phoneDisplay}</a>
              {" · "}
              <a href={siteConfig.tarot.whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-sage underline underline-offset-2">WhatsApp</a>
            </p>

            <div className="pt-4">
              <Link
                href="/connect?service=tarot"
                data-umami-event="session_cta_click"
                data-umami-event-channel="form"
                data-umami-event-lang={lang}
                className="w-full inline-flex items-center justify-center py-3 px-6 rounded-full border-2 border-sage-soft text-sage text-xs font-semibold uppercase tracking-wider hover:bg-sage-tint transition-colors shadow-xs"
              >
                {items.tarot.cta}
              </Link>
            </div>
          </div>
        </div>

        {/* Combo Packages Section */}
        <div className="mt-14 space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-gold-deep">
              {s.combos.eyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-foreground">
              {s.combos.title}
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              {s.combos.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {s.combos.items.map((combo, idx) => (
              <div
                key={idx}
                className="p-6 sm:p-8 rounded-3xl bg-sand/60 border border-border shadow-sm space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-gold-deep border border-border text-[10px] uppercase font-bold tracking-wider">
                    {combo.badge}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-foreground">
                    {combo.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    {combo.desc}
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    href={`/connect?service=${idx === 0 ? "combo-reiki" : "combo-tarot"}`}
                    className="inline-flex items-center justify-center py-2.5 px-5 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors"
                  >
                    {s.combos.cta}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Direct Phone/WhatsApp Booking Box */}
        <div className="mt-12 p-8 rounded-3xl bg-sand border border-border text-center space-y-4">
          <h2 className="font-serif text-2xl font-bold text-foreground">
            {s.directBoxTitle}
          </h2>
          <p className="text-xs sm:text-sm text-muted max-w-xl mx-auto leading-relaxed">
            {s.directBoxDesc}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href={`tel:${siteConfig.phone}`}
              data-umami-event="session_cta_click"
              data-umami-event-channel="call"
              data-umami-event-lang={lang}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors shadow-sm"
            >
              <span>
                {s.callPrefix} {siteConfig.phoneDisplay}
              </span>
            </a>
            <a
              href={getWhatsAppUrl(lang)}
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="session_cta_click"
              data-umami-event-channel="whatsapp"
              data-umami-event-lang={lang}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-white border border-sage-soft text-sage text-xs font-semibold uppercase tracking-wider hover:bg-cream transition-colors shadow-xs"
            >
              <span>{s.whatsappBtn}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
