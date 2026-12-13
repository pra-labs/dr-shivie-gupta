"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

export function SessionCardsCarousel() {
  const { lang, t } = useLanguage();

  const SERVICES = [
    {
      id: "individual" as const,
      title: t.services.cards.individual.title,
      duration: t.services.cards.individual.duration,
      price: t.services.cards.individual.price,
      description: t.services.cards.individual.description,
    },
    {
      id: "couple" as const,
      title: t.services.cards.couple.title,
      duration: t.services.cards.couple.duration,
      price: t.services.cards.couple.price,
      description: t.services.cards.couple.description,
      badge: t.services.cards.couple.badge,
    },
    {
      id: "family" as const,
      title: t.services.cards.family.title,
      duration: t.services.cards.family.duration,
      price: t.services.cards.family.price,
      description: t.services.cards.family.description,
    },
  ];

  const handleOpenBooking = (serviceId: string) => {
    window.dispatchEvent(
      new CustomEvent("open-booking-modal", {
        detail: { service: serviceId },
      })
    );
  };

  return (
    <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 no-scrollbar touch-pan-x md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:snap-none md:pb-0 md:mx-0 md:px-0">
      {SERVICES.map((card) => (
        <div
          key={card.id}
          className="snap-center shrink-0 w-[82vw] max-w-[340px] md:w-auto md:max-w-none p-6 md:p-8 rounded-3xl bg-white border border-border shadow-sm flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gold-deep bg-cream px-2.5 py-1 rounded-full border border-border">
                {card.duration}
              </span>
              {card.badge && (
                <span className="text-[10px] font-medium text-muted">
                  {card.badge}
                </span>
              )}
            </div>
            <h3 className="font-serif text-xl md:text-2xl font-bold text-foreground">
              {card.title}
            </h3>
            <div className="text-2xl font-serif font-bold text-sage">
              {card.price}{" "}
              <span className="text-xs font-sans font-normal text-muted">
                {t.services.perSession}
              </span>
            </div>
            <p className="text-xs md:text-sm text-muted leading-relaxed">
              {card.description}
            </p>
          </div>

          {/* Mobile: opens the booking sheet. Desktop: links to the request form. */}
          <div className="pt-2">
            <button
              type="button"
              data-umami-event="session_cta_click"
              data-umami-event-channel="form"
              data-umami-event-lang={lang}
              onClick={() => handleOpenBooking(card.id)}
              className="md:hidden w-full text-center py-3 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-all active:scale-[0.97] shadow-xs cursor-pointer"
            >
              {t.services.requestSessionBtn}
            </button>
            <Link
              href={`/connect?service=${card.id}`}
              data-umami-event="session_cta_click"
              data-umami-event-channel="form"
              data-umami-event-lang={lang}
              className="hidden md:block w-full text-center py-2.5 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              {t.services.requestSessionBtn}
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
