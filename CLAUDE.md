# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Marketing and booking site for "Shivie's Healing & Counselling" (Dr. Shivie Gupta): phone-only counselling, distance Reiki, Tarot. Next.js 16 (App Router, Turbopack, `cacheComponents`), React 19, Tailwind 4. Production runs on the self-hosted OCI ARM host (`oci-pralabs-arm`): `drshivie-web.service` on `:3004` behind Caddy, serving `shiviehealing.com`. Every push to `main` deploys via `.github/workflows/deploy-oci.yml` (build, rsync the standalone output, restart `drshivie-web.service`, smoke-check `https://shiviehealing.com`). The rsync excludes `data/app-store.json*`, which holds live booking data on the host. Read `AGENTS.md` first: this Next.js version has breaking changes, so check `node_modules/next/dist/docs/` before using an API from memory.

## Commands

```bash
npm run dev          # dev server
npm run build        # production build (the real check; also type-checks)
npx tsc --noEmit -p .
npx eslint src       # `npm run lint` runs bare eslint
```

There is no test suite. Verify UI changes in a browser (Playwright against `next start` on a spare port has been the workflow) and keep `tsc`, `eslint src` and `next build` clean. The `/admin` prerender logs a harmless `verifyAdminSession ... cookies()` warning during build.

`remotion/`, `scripts/` (`create-reel`, `create-flow`), `flow/` and `data/scripts-bank` are a separate video pipeline owned by another workflow. Do not edit or commit them as part of site work; stage web files explicitly (`git add -- src public ...`) because the working tree often contains their uncommitted changes. `output/` is gitignored (generated brochure PDF lives in `output/brochure/`).

## Architecture

**Bilingual without routes.** There is one URL tree, and language is client state. `src/context/LanguageContext.tsx` picks the language in the browser after hydration (priority: `?lang=hi|en` in the URL, then `localStorage` key `dr_shivie_lang`, then `navigator.languages`) and updates `<html lang>`. The server always renders English. All visible copy comes from `src/locales/en.json` and `hi.json`, and **the two files must keep identical key sets** (`TranslationDict = typeof en`, so a missing key breaks the type-check). Option `value` strings in locale arrays (service/time/call-language choices) are matched by server allowlists, so only change their labels.

**Pages are thin server wrappers.** `src/app/<route>/page.tsx` sets metadata, canonicals and JSON-LD, then renders a client component from `src/components/pages/*Client.tsx` that reads `useLanguage()`. Sitewide JSON-LD is in `components/seo/JsonLd.tsx`, per-page schema (`BreadcrumbJsonLd`, `FaqJsonLd`) in `PageJsonLd.tsx`; FAQPage schema belongs on `/guide` only. `src/config/site.ts` is the single source for URL, phone, email, hours-related constants and `lastReviewed`; `NEXT_PUBLIC_SITE_URL` overrides the URL. `src/data/site-content.ts` (`servicesData`, `faqsData`) feeds `llms.txt`, `llms-full.txt` and the admin view, so facts that appear in both locales and in those files (prices, hours, phone) must be updated in all three places.

**Booking flow.** `ContactForm.tsx` (and `BookingBottomSheet.tsx`) post to the server action in `src/app/actions/contact.ts`: honeypot, in-memory 1-minute-per-visitor rate limit, strict phone regex, and `ALLOWED_SERVICES` / `ALLOWED_TIMES` / `ALLOWED_CALL_LANGUAGES` allowlists. Adding a form option means updating the locale options, the allowlist, and `SessionInquiry` in `src/lib/storage.ts`. Inquiries persist to `data/app-store.json` (gitignored, local file on the host). `/connect?service=combo-reiki|combo-tarot` and other `service` params are resolved in `ContactForm.tsx`.

**Admin.** Disabled unless configured: `src/lib/auth.ts` only allows its default secret in `NODE_ENV=development` and otherwise fails closed without `ADMIN_PASSWORD`. `src/middleware.ts` serves admin only on the `ADMIN_SUBDOMAIN` host (direct `/admin` only in development or with `ADMIN_ALLOW_DIRECT_PATH`); login has an in-memory rate limit in `actions/admin.ts`; `src/instrumentation.ts` logs startup warnings for missing env. See `.env.example`.

**Session Companion.** `components/SuggestionAssistant.tsx` is a local, rule-based chat (no external API). `src/lib/assistant-intent.ts` routes text by regex: crisis patterns first (English, romanised Hindi and Devanagari; the reply shows Tele-MANAS 14416), then greeting, how-it-works, family, couple, tarot, reiki, pricing, off-topic, individual, fallback. English replies are written inline; Hindi replies live in `HI_RESPONSES` at the bottom, used when the site is Hindi or the input contains Devanagari. A new topic needs both an English branch and a `HI_RESPONSES` entry, and Devanagari patterns are matched against a nukta-stripped copy of the text.

## Design system rules

Tokens are CSS variables in `src/app/globals.css` (`:root` `--c-*`) mapped to Tailwind utilities through `@theme inline` (`text-foreground`, `text-heading`, `text-muted`, `bg-sand`, `bg-cream`, `text-sage`, `bg-sage-tint`, `text-gold-deep`, `text-gold-ink`, `.btn-primary`, ...). Use token utilities, not raw hex, and no dark colours: the brief is pastel sage and gold on cream. `text-gold` is decorative only; for text use `text-gold-deep`, and `text-gold-ink` only on gold gradients no darker than `#E3C987`. Do not fade text with opacity modifiers like `text-muted/70` (they fail contrast; use solid `text-muted`). Fonts are Cormorant Garamond, Plus Jakarta Sans and Noto Sans Devanagari (`--font-deva`), loaded with `next/font` in `layout.tsx`. Keep tap targets at least 40px and give non-submit buttons `type="button"`.

## Content rules from the client

- Phone `+91 96345 12156`; hours Monday to Saturday, 1:00 to 6:00 PM IST; no street address or city (Dayalbagh/Agra was removed deliberately).
- Reiki is distance-only: ₹2,100 for 21 days, 10 min daily. Tarot has no published fee, so write "shared before booking" and never invent a price.
- Hindi brand spelling is "शिविज़"; the person's name stays "डॉ. शिवी गुप्ता". Avoid medical or outcome claims.
- Domain is `shiviehealing.com` (`contact@shiviehealing.com`), pointed at the OCI host; canonicals use it.
