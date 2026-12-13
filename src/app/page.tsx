import type { Metadata } from "next";
import { HomeClient } from "@/components/pages/HomeClient";

export const metadata: Metadata = {
  title: { absolute: "Phone Counselling in Hindi & English — Dr. Shivie Gupta" },
  description:
    "Confidential phone/WhatsApp audio counselling for individuals, couples & families across India, in Hindi or English. ~35 years' experience. From ₹1,200. Mon–Sat 1–6 PM IST.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Phone Counselling in Hindi & English — Dr. Shivie Gupta",
    description:
      "Confidential phone/WhatsApp audio counselling for individuals, couples & families across India, in Hindi or English. ~35 years' experience. From ₹1,200. Mon–Sat 1–6 PM IST.",
    url: "/",
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Phone Counselling in Hindi & English — Dr. Shivie Gupta",
    description:
      "Confidential phone/WhatsApp audio counselling for individuals, couples & families across India, in Hindi or English. ~35 years' experience. From ₹1,200. Mon–Sat 1–6 PM IST.",
  },
};

export default function HomePage() {
  return <HomeClient />;
}
