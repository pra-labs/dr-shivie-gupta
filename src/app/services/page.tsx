import type { Metadata } from "next";
import { ServicesClient } from "@/components/pages/ServicesClient";
import { BreadcrumbJsonLd } from "@/components/seo/PageJsonLd";

export const metadata: Metadata = {
  title: "Counselling Fees, Distance Reiki & Tarot",
  description:
    "Individual ₹1,200 (50 min), couple ₹1,800 (60 min), family ₹2,200 (60 min) by phone. Distance Reiki ₹2,100 (21 days × 10 min). Tarot fee shared before booking.",
  alternates: { canonical: "/services" },
  openGraph: {
    title: "Counselling Fees, Distance Reiki & Tarot",
    description:
      "Individual ₹1,200 (50 min), couple ₹1,800 (60 min), family ₹2,200 (60 min) by phone. Distance Reiki ₹2,100 (21 days × 10 min). Tarot fee shared before booking.",
    url: "/services",
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Counselling Fees, Distance Reiki & Tarot",
    description:
      "Individual ₹1,200 (50 min), couple ₹1,800 (60 min), family ₹2,200 (60 min) by phone. Distance Reiki ₹2,100 (21 days × 10 min). Tarot fee shared before booking.",
  },
};

export default function ServicesPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Services", path: "/services" }]} />
      <ServicesClient />
    </>
  );
}
