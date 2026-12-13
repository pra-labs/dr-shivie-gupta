"use client";

import { useState, useEffect } from "react";
import { X, Send, ShieldCheck, CheckCircle2, Loader2, Sparkles, MessageCircle } from "lucide-react";
import { submitContactInquiry, type ContactFormState } from "@/app/actions/contact";
import { useLanguage } from "@/context/LanguageContext";
import { getWhatsAppUrl, trackUmamiEvent } from "@/lib/analytics";

export function BookingBottomSheet() {
  const { lang, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [service, setService] = useState("Individual Counselling (Voice Call)");
  const [includeReiki, setIncludeReiki] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredTime, setPreferredTime] = useState("1 PM - 3 PM");
  const [notes, setNotes] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [formState, setFormState] = useState<ContactFormState | null>(null);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ service?: string }>;
      const s = customEvent.detail?.service?.toLowerCase();
      if (s) {
        if (s.includes("couple")) setService("Couple Counselling (Voice Call)");
        else if (s.includes("family")) setService("Family Counselling (Voice Call)");
        else if (s.includes("tarot")) setService("Tarot Card Reading");
        else if (s.includes("reiki")) setService("Reiki Healing (Optional)");
        else setService("Individual Counselling (Voice Call)");
      }
      setFormState(null);
      setIsOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("open-booking-modal", handleOpen);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("open-booking-modal", handleOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Lock body scroll when booking modal is open
  useEffect(() => {
    if (isOpen && typeof window !== "undefined") {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
  };

  const showReikiAddon = !service.includes("Reiki") && !service.includes("Tarot");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const phoneDigits = phone.replace(/\D/g, "");
    if (
      !/^(?:91)?[6-9]\d{9}$/.test(phoneDigits) ||
      ![10, 12].includes(phoneDigits.length)
    ) {
      setFormState({
        success: false,
        message:
          lang === "hi"
            ? "कृपया 10 अंकों का सही भारतीय मोबाइल नंबर दर्ज करें।"
            : "Please enter a valid 10-digit Indian mobile number.",
      });
      return;
    }

    setIsPending(true);
    setFormState(null);

    trackUmamiEvent("session_cta_click", {
      channel: "form",
      lang,
    });

    const formData = new FormData();
    formData.append("name", name);
    formData.append("phone", phone);
    formData.append("preferredTime", preferredTime);
    formData.append(
      "serviceType",
      includeReiki && showReikiAddon
        ? `${service} + Distance Reiki Package (21 days)`
        : service
    );
    formData.append("message", notes);

    try {
      const res = await submitContactInquiry(
        { success: false, message: "" },
        formData
      );
      setFormState(res);
      if (res.success) {
        setName("");
        setPhone("");
        setNotes("");
      }
    } catch {
      setFormState({
        success: false,
        message: t.bookingSheet.errorFallback,
      });
    } finally {
      setIsPending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in"
        aria-hidden="true"
      />

      {/* Sheet Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-bottom-sheet-title"
        className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl border-t border-border shadow-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300"
      >
        {/* Grab Handle */}
        <div className="pt-3 pb-2 flex justify-center shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-border" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 pb-3 border-b border-border flex items-center justify-between shrink-0">
          <div>
            <p id="booking-bottom-sheet-title" className="font-serif text-lg font-bold text-foreground">
              {t.bookingSheet.title}
            </p>
            <p className="text-[11px] text-muted">
              {t.bookingSheet.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 min-w-[44px] min-h-[44px] rounded-full text-muted hover:bg-cream flex items-center justify-center transition-colors active:scale-95"
            aria-label={t.bookingSheet.closeAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sheet Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {formState?.success ? (
            <div className="p-5 rounded-2xl bg-sand border border-sage-soft text-sage space-y-3">
              <div className="flex items-center gap-2 font-serif text-base font-bold">
                <CheckCircle2 className="w-5 h-5 text-sage" />
                <span>{t.bookingSheet.successTitle}</span>
              </div>
              <p className="text-xs leading-relaxed">{formState.message}</p>
              <div className="pt-2 text-[11px] text-muted flex items-center gap-1.5 border-t border-border/50">
                <ShieldCheck className="w-4 h-4 text-sage" />
                <span>{t.bookingSheet.successPrivacy}</span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-full mt-2 py-2.5 rounded-full btn-primary text-xs font-semibold uppercase tracking-wider"
              >
                {t.bookingSheet.closeBtn}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {formState?.message && !formState.success && (
                <div className="p-3 rounded-xl bg-cream border border-gold-deep/30 text-gold-deep text-xs">
                  {formState.message}
                </div>
              )}

              {/* Service Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                  {t.bookingSheet.selectServiceLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {t.bookingSheet.serviceOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setService(opt.value)}
                      className={`min-h-[40px] p-2.5 rounded-xl border text-left text-xs transition-all active:scale-[0.98] ${
                        service === opt.value
                          ? "border-sage bg-sand font-semibold text-sage"
                          : "border-border bg-cream text-muted"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Reiki Add-on Toggle */}
              {showReikiAddon && (
                <div
                  onClick={() => setIncludeReiki(!includeReiki)}
                  className={`min-h-[40px] p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between active:scale-[0.98] ${
                    includeReiki
                      ? "bg-cream border-gold-deep text-foreground"
                      : "bg-white border-border text-muted"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-gold" />
                    <div>
                      <span className="text-xs font-semibold block">
                        {t.bookingSheet.reikiToggleTitle}
                      </span>
                      <span className="text-[10px] text-muted">
                        {t.bookingSheet.reikiToggleSub}
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeReiki}
                    onChange={() => {}}
                    className="w-4 h-4 accent-sage"
                  />
                </div>
              )}

              {/* Contact Inputs (16px to prevent iOS auto-zoom) */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1">
                  {t.bookingSheet.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.bookingSheet.namePlaceholder}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-border bg-cream text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1">
                  {t.bookingSheet.phoneLabel}
                </label>
                <input
                  type="tel"
                  required
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.bookingSheet.phonePlaceholder}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-border bg-cream text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1">
                  {t.bookingSheet.timeLabel}
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full min-h-[48px] pl-4 pr-9 py-2.5 truncate rounded-xl border border-border bg-cream text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {t.bookingSheet.timeOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground mb-1">
                  {t.bookingSheet.notesLabel}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.bookingSheet.notesPlaceholder}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-cream text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex flex-col gap-2 pb-safe">
                <button
                  type="submit"
                  disabled={isPending}
                  data-umami-event="session_cta_click"
                  data-umami-event-channel="form"
                  data-umami-event-lang={lang}
                  className="w-full min-h-[48px] py-3 rounded-full btn-primary font-medium text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] disabled:opacity-50"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.bookingSheet.submittingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{t.bookingSheet.submitBtn}</span>
                    </>
                  )}
                </button>

                <a
                  href={getWhatsAppUrl(lang)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="session_cta_click"
                  data-umami-event-channel="whatsapp"
                  data-umami-event-lang={lang}
                  className="w-full min-h-[44px] py-2.5 rounded-full border border-sage-soft text-sage-deep bg-sage-tint text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <MessageCircle className="w-4 h-4 text-sage" />
                  <span>{t.bookingSheet.whatsappBtn}</span>
                </a>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
