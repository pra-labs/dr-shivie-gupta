import type { Metadata } from "next";
import { GuideClient } from "@/components/pages/GuideClient";
import { BreadcrumbJsonLd, FaqJsonLd } from "@/components/seo/PageJsonLd";
import en from "@/locales/en.json";

export const metadata: Metadata = {
  title: "Phone Counselling FAQs — Fees, Privacy, Reiki, Tarot",
  description:
    "Answers on how phone sessions work, privacy at home, fees, hours, Hindi sessions, distance Reiki, Tarot and what is not offered.",
  alternates: { canonical: "/guide" },
  openGraph: {
    title: "Phone Counselling FAQs — Fees, Privacy, Reiki, Tarot",
    description:
      "Answers on how phone sessions work, privacy at home, fees, hours, Hindi sessions, distance Reiki, Tarot and what is not offered.",
    url: "/guide",
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Phone Counselling FAQs — Fees, Privacy, Reiki, Tarot",
    description:
      "Answers on how phone sessions work, privacy at home, fees, hours, Hindi sessions, distance Reiki, Tarot and what is not offered.",
  },
};

export default function GuidePage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Guide", path: "/guide" }]} />
      <FaqJsonLd faqs={en.guide.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
      <GuideClient />
    </>
  );
}
