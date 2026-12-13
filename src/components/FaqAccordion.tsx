"use client";

import { useState, useMemo, useId } from "react";
import { ChevronDown, HelpCircle, Search, Languages, PhoneCall } from "lucide-react";
import { expandSearchQuery } from "@/lib/search-synonyms";
import { useLanguage } from "@/context/LanguageContext";

const CATEGORY_KEYS = [
  "All",
  "Voice Sessions",
  "Counselling",
  "Hindi & Local",
  "Reiki (Optional)",
  "Tarot",
] as const;

type CategoryKey = (typeof CATEGORY_KEYS)[number];

export function FaqAccordion() {
  const { t } = useLanguage();
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredFaqs = useMemo(() => {
    const cleanQuery = searchQuery.trim().toLowerCase();
    const expandedTerms = expandSearchQuery(cleanQuery);

    return t.guide.faqs.filter((faq) => {
      const matchesCategory =
        selectedCategory === "All" || faq.category === selectedCategory;

      if (!cleanQuery) return matchesCategory;

      const qText = faq.question.toLowerCase();
      const aText = faq.answer.toLowerCase();

      const directMatch = qText.includes(cleanQuery) || aText.includes(cleanQuery);
      if (directMatch) return matchesCategory;

      const synonymMatch = expandedTerms.some(
        (term) => qText.includes(term) || aText.includes(term)
      );

      return matchesCategory && synonymMatch;
    });
  }, [selectedCategory, searchQuery, t.guide.faqs]);

  const toggle = (idx: number) => {
    const newIdx = openIndex === idx ? null : idx;
    setOpenIndex(newIdx);

    if (newIdx !== null && filteredFaqs[newIdx]) {
      try {
        fetch("/api/analytics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "faq_click",
            target: filteredFaqs[newIdx].question,
          }),
        }).catch(() => {});
      } catch {
        // Non-blocking
      }
    }
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setOpenIndex(0);

    if (val.trim().length >= 3) {
      try {
        fetch("/api/analytics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "faq_search",
            query: val.trim().toLowerCase(),
          }),
        }).catch(() => {});
      } catch {
        // Non-blocking
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Search Input */}
      <div className="relative max-w-md mx-auto">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={t.guide.searchPlaceholder}
          className="w-full pl-10 pr-16 py-2.5 min-h-[44px] rounded-full border border-border bg-white text-base sm:text-sm text-foreground placeholder:text-xs sm:placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all shadow-xs"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => handleSearchChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-xs font-semibold text-muted hover:text-foreground cursor-pointer"
            aria-label={t.guide.clearAria}
          >
            {t.guide.clearBtn}
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar -mx-2 px-2 touch-pan-x overscroll-contain">
        {CATEGORY_KEYS.map((cat) => {
          const isSelected = selectedCategory === cat;
          const isVoice = cat === "Voice Sessions";
          const isHindi = cat === "Hindi & Local";
          const label = t.guide.categories[cat];
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setOpenIndex(0);
              }}
              className={`shrink-0 px-3.5 py-1.5 min-h-[44px] rounded-full text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 ${
                isSelected
                  ? "btn-primary shadow-xs font-semibold"
                  : isVoice
                  ? "bg-cream text-sage border border-sage-soft hover:bg-sand"
                  : isHindi
                  ? "bg-cream text-gold-deep border border-gold-deep/40 hover:bg-sand"
                  : "bg-white border border-border text-muted hover:bg-sand hover:text-foreground"
              }`}
            >
              {isVoice && <PhoneCall className="w-3.5 h-3.5" />}
              {isHindi && <Languages className="w-3.5 h-3.5" />}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Accordion Questions List */}
      <div className="space-y-3 pt-1">
        {filteredFaqs.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white border border-border text-xs text-muted">
            {t.guide.noResultsBefore} &ldquo;{searchQuery}&rdquo;. {t.guide.noResultsAfter}
          </div>
        ) : (
          filteredFaqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const catLabel =
              t.guide.categories[faq.category as CategoryKey] || faq.category;
            const qId = `${baseId}-q-${idx}`;
            const aId = `${baseId}-a-${idx}`;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-white overflow-hidden transition-all shadow-xs"
              >
                <h3 className="m-0">
                  <button
                    id={qId}
                    type="button"
                    onClick={() => toggle(idx)}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    aria-expanded={isOpen}
                    aria-controls={aId}
                  >
                    <span className="flex items-start gap-2.5 sm:gap-3">
                      <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-sage shrink-0 mt-0.5" />
                      <span className="font-serif text-base sm:text-lg font-bold text-foreground leading-snug">
                        {faq.question}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 sm:w-5 sm:h-5 text-muted transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180 text-sage" : ""
                      }`}
                    />
                  </button>
                </h3>
                {/* Always in the DOM (crawlable); visually collapsed via the hidden attribute */}
                <div
                  id={aId}
                  role="region"
                  aria-labelledby={qId}
                  hidden={!isOpen}
                  className="px-4 sm:px-5 pb-5 pt-1 text-xs sm:text-sm text-muted leading-relaxed border-t border-border/50"
                >
                  <div className="mb-2">
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-sand text-gold-deep">
                      {catLabel}
                    </span>
                  </div>
                  {faq.answer}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
