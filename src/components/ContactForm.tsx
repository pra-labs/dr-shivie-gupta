"use client";

import { useActionState, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { submitContactInquiry, type ContactFormState } from "@/app/actions/contact";
import { Send, CheckCircle2, AlertCircle, Loader2, PhoneCall, ShieldCheck, Clock } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { trackUmamiEvent } from "@/lib/analytics";

const initialState: ContactFormState = {
  success: false,
  message: "",
};

function localDateISO(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function comboPrefillKey(serviceParam?: string | null): "comboReikiPrefill" | "comboTarotPrefill" | null {
  const param = serviceParam?.toLowerCase();
  if (param === "combo-reiki") return "comboReikiPrefill";
  if (param === "combo-tarot") return "comboTarotPrefill";
  return null;
}

function resolveInitialService(serviceParam?: string | null): string {
  if (!serviceParam) return "Individual Counselling (Voice Call)";
  const param = serviceParam.toLowerCase();
  if (param === "combo-reiki") return "Tarot Card Reading";
  if (param === "combo-tarot") return "Tarot Card Reading";
  if (param.includes("couple") || param.includes("relationship")) {
    return "Couple Counselling (Voice Call)";
  }
  if (param.includes("family") || param.includes("intergenerational")) {
    return "Family Counselling (Voice Call)";
  }
  if (param.includes("tarot")) {
    return "Tarot Card Reading";
  }
  if (param.includes("reiki") || param.includes("healing")) {
    return "Reiki Healing (Optional)";
  }
  if (param.includes("general")) {
    return "General Consultation Question";
  }
  return "Individual Counselling (Voice Call)";
}

export function ContactForm() {
  const { lang, t } = useLanguage();
  const [callLanguage, setCallLanguage] = useState<string | null>(null);
  const [state, formAction, isPending] = useActionState(submitContactInquiry, initialState);
  const searchParams = useSearchParams();
  const serviceQuery = searchParams.get("service");
  const computedDefault = useMemo(() => resolveInitialService(serviceQuery), [serviceQuery]);
  const [userSelectedService, setUserSelectedService] = useState<string | null>(null);
  const [phoneValue, setPhoneValue] = useState<string>("");
  const [todayISO] = useState<string>(() => localDateISO(new Date()));
  const comboKey = comboPrefillKey(serviceQuery);
  const comboPrefill = comboKey ? t.contactForm[comboKey] : "";
  const [messageDraft, setMessageDraft] = useState<string | null>(null);
  const messageValue = messageDraft ?? comboPrefill;

  const activeService = userSelectedService ?? computedDefault;
  const digitsOnly = phoneValue.replace(/\D/g, "");
  const isPhoneValid =
    /^(?:91)?[6-9]\d{9}$/.test(digitsOnly) &&
    (digitsOnly.length === 10 || digitsOnly.length === 12);

  return (
    <div className="w-full max-w-full min-w-0 bg-white p-6 sm:p-10 rounded-3xl border border-border shadow-sm">
      <div className="flex items-center gap-2 mb-2 text-sage">
        <PhoneCall className="w-5 h-5 text-accent-icon" />
        <h2 className="font-serif text-2xl font-bold text-foreground">
          {t.contactForm.title}
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-muted mb-6 leading-relaxed">
        {t.contactForm.subtitle}
      </p>

      <div aria-live="polite">
      {state.success ? (
        <div className="p-6 rounded-2xl bg-sand border border-sage-soft text-sage space-y-3 animate-in fade-in duration-300">
          <div className="flex items-center gap-2 font-serif text-lg font-bold">
            <CheckCircle2 className="w-5 h-5 text-sage" />
            <span>{t.contactForm.successTitle}</span>
          </div>
          <p className="text-xs leading-relaxed">
            {state.message}
          </p>
          <div className="pt-2 text-[11px] text-muted flex items-center gap-1.5 border-t border-border/50">
            <ShieldCheck className="w-4 h-4 text-sage" />
            <span>{t.contactForm.successPrivacy}</span>
          </div>
        </div>
      ) : (
        <form
          action={formAction}
          onSubmit={() => {
            trackUmamiEvent("session_cta_click", {
              channel: "form",
              lang,
            });
          }}
          className="space-y-4 sm:space-y-5"
        >
          {state.message && !state.success && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-4 rounded-xl bg-cream border border-gold-deep/30 text-gold-deep text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{state.message}</span>
            </div>
          )}

          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website_url">{t.contactForm.honeypotLabel}</label>
            <input type="text" id="website_url" name="website_url" tabIndex={-1} autoComplete="off" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="name" className="block text-xs font-medium text-foreground mb-1.5">
                {t.contactForm.nameLabel}
              </label>
              <input
                type="text"
                id="name"
                name="name"
                required
                autoComplete="name"
                aria-invalid={state.errors?.name ? true : undefined}
                aria-describedby={state.errors?.name ? "name-error" : undefined}
                placeholder={t.contactForm.namePlaceholder}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
              />
              {state.errors?.name && (
                <p id="name-error" className="text-[11px] text-gold-deep mt-1">{state.errors.name[0]}</p>
              )}
            </div>

            <div className="min-w-0">
              <label htmlFor="phone" className="block text-xs font-medium text-foreground mb-1.5">
                {t.contactForm.phoneLabel}
              </label>
              <div className="relative">
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  aria-invalid={state.errors?.phone ? true : undefined}
                  aria-describedby={
                    state.errors?.phone ? "phone-hint phone-error" : "phone-hint"
                  }
                  value={phoneValue}
                  onChange={(e) => setPhoneValue(e.target.value)}
                  placeholder={t.contactForm.phonePlaceholder}
                  className="w-full max-w-full min-w-0 min-h-[48px] px-4 pr-10 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
                />
                {isPhoneValid && (
                  <CheckCircle2
                    className="w-4 h-4 text-sage absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p
                id="phone-hint"
                className={`text-[11px] mt-1 ${
                  isPhoneValid ? "text-sage font-medium" : "text-muted"
                }`}
              >
                {isPhoneValid ? t.contactForm.phoneValid : t.contactForm.phoneHint}
              </p>
              {state.errors?.phone && (
                <p id="phone-error" className="text-[11px] text-gold-deep mt-1">{state.errors.phone[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
            <div className="min-w-0">
              <label htmlFor="serviceType" className="block text-xs font-medium text-foreground mb-1.5">
                {t.contactForm.serviceLabel}
              </label>
              <select
                id="serviceType"
                name="serviceType"
                value={activeService}
                onChange={(e) => setUserSelectedService(e.target.value)}
                className="w-full max-w-full min-w-0 truncate min-h-[48px] pl-4 pr-9 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
              >
                {t.contactForm.serviceOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="preferredTime" className="block text-xs font-medium text-foreground mb-1.5">
                {t.contactForm.timeLabel}
              </label>
              <select
                id="preferredTime"
                name="preferredTime"
                defaultValue="1 PM - 3 PM"
                className="w-full max-w-full min-w-0 truncate min-h-[48px] pl-4 pr-9 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
              >
                {t.contactForm.timeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="callLanguage" className="block text-xs font-medium text-foreground mb-1.5">
              {t.contactForm.callLanguageLabel}
            </label>
            <select
              id="callLanguage"
              name="callLanguage"
              value={callLanguage ?? (lang === "hi" ? "Hindi" : "English")}
              onChange={(e) => setCallLanguage(e.target.value)}
              className="w-full max-w-full min-w-0 truncate min-h-[48px] pl-4 pr-9 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
            >
              {t.contactForm.callLanguageOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-foreground mb-1.5">
              {t.contactForm.emailLabel}
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              placeholder={t.contactForm.emailPlaceholder}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
            />
          </div>

          <fieldset className="rounded-2xl border border-border bg-cream/60 p-4 sm:p-5 min-w-0 space-y-4">
            <legend className="px-1 text-xs font-medium text-foreground">
              {t.contactForm.birthSectionTitle}
            </legend>
            <p className="text-[11px] text-muted -mt-1 leading-relaxed">
              {t.contactForm.birthSectionHint}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
              <div className="min-w-0">
                <label htmlFor="dateOfBirth" className="block text-xs font-medium text-foreground mb-1.5">
                  {t.contactForm.dobLabel}
                </label>
                <input
                  type="date"
                  id="dateOfBirth"
                  name="dateOfBirth"
                  max={todayISO}
                  min="1900-01-01"
                  aria-invalid={state.errors?.dateOfBirth ? true : undefined}
                  aria-describedby={state.errors?.dateOfBirth ? "dob-error" : undefined}
                  className="w-full max-w-full min-w-0 min-h-[48px] px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
                />
                {state.errors?.dateOfBirth && (
                  <p id="dob-error" className="text-[11px] text-gold-deep mt-1">{state.errors.dateOfBirth[0]}</p>
                )}
              </div>

              <div className="min-w-0">
                <label htmlFor="timeOfBirth" className="block text-xs font-medium text-foreground mb-1.5">
                  {t.contactForm.tobLabel}
                </label>
                <input
                  type="time"
                  id="timeOfBirth"
                  name="timeOfBirth"
                  aria-invalid={state.errors?.timeOfBirth ? true : undefined}
                  aria-describedby={
                    state.errors?.timeOfBirth ? "tob-hint tob-error" : "tob-hint"
                  }
                  className="w-full max-w-full min-w-0 min-h-[48px] px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
                />
                <p id="tob-hint" className="text-[11px] text-muted mt-1">{t.contactForm.tobHint}</p>
                {state.errors?.timeOfBirth && (
                  <p id="tob-error" className="text-[11px] text-gold-deep mt-1">{state.errors.timeOfBirth[0]}</p>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <label htmlFor="placeOfBirth" className="block text-xs font-medium text-foreground mb-1.5">
                {t.contactForm.pobLabel}
              </label>
              <input
                type="text"
                id="placeOfBirth"
                name="placeOfBirth"
                maxLength={120}
                autoComplete="off"
                aria-invalid={state.errors?.placeOfBirth ? true : undefined}
                aria-describedby={state.errors?.placeOfBirth ? "pob-error" : undefined}
                placeholder={t.contactForm.pobPlaceholder}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
              />
              {state.errors?.placeOfBirth && (
                <p id="pob-error" className="text-[11px] text-gold-deep mt-1">{state.errors.placeOfBirth[0]}</p>
              )}
            </div>
          </fieldset>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="message"className="block text-xs font-medium text-foreground">
                {t.contactForm.messageLabel}
              </label>
              <span className="text-[11px] text-muted">{t.contactForm.messageHint}</span>
            </div>
            <textarea
              id="message"
              name="message"
              rows={3}
              value={messageValue}
              onChange={(e) => setMessageDraft(e.target.value)}
              placeholder={t.contactForm.messagePlaceholder}
              className="w-full px-4 py-3 rounded-xl border border-border bg-cream text-base sm:text-sm text-foreground placeholder:text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-ring focus:bg-white transition-all shadow-2xs"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-cream border border-border/70 text-[11px] text-muted flex items-center gap-2">
            <Clock className="w-4 h-4 text-accent-icon shrink-0" />
            <span>{t.contactForm.hoursNote}</span>
          </div>

          <button
            type="submit"
            disabled={isPending}
            data-umami-event="session_cta_click"
            data-umami-event-channel="form"
            data-umami-event-lang={lang}
            className="w-full h-12 py-3 px-6 rounded-full btn-primary font-medium text-xs sm:text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-98"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.contactForm.submittingBtn}</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>{t.contactForm.submitBtn}</span>
              </>
            )}
          </button>
        </form>
      )}
      </div>
    </div>
  );
}
