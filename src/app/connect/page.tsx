import type { Metadata } from "next";
import { ConnectClient } from "@/components/pages/ConnectClient";
import { BreadcrumbJsonLd } from "@/components/seo/PageJsonLd";

export const metadata: Metadata = {
  title: "Book a Phone Counselling Session",
  description:
    "Book by call/WhatsApp +91 96345 12156 or the request form. Mon–Sat, 1–6 PM IST. Hindi or English.",
  alternates: { canonical: "/connect" },
  openGraph: {
    title: "Book a Phone Counselling Session",
    description:
      "Book by call/WhatsApp +91 96345 12156 or the request form. Mon–Sat, 1–6 PM IST. Hindi or English.",
    url: "/connect",
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Book a Phone Counselling Session",
    description:
      "Book by call/WhatsApp +91 96345 12156 or the request form. Mon–Sat, 1–6 PM IST. Hindi or English.",
  },
};

export default function ConnectPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Connect", path: "/connect" }]} />
      <ConnectClient />
    </>
  );
}
