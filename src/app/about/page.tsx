import type { Metadata } from "next";
import { AboutClient } from "@/components/pages/AboutClient";
import { BreadcrumbJsonLd } from "@/components/seo/PageJsonLd";

export const metadata: Metadata = {
  title: "About Dr. Shivie Gupta — ~35 Years of Counselling",
  description:
    "Dr. Shivie Gupta's approach to confidential phone counselling, practice boundaries, and crisis helplines (Tele-MANAS 14416).",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Dr. Shivie Gupta — ~35 Years of Counselling",
    description:
      "Dr. Shivie Gupta's approach to confidential phone counselling, practice boundaries, and crisis helplines (Tele-MANAS 14416).",
    url: "/about",
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "About Dr. Shivie Gupta — ~35 Years of Counselling",
    description:
      "Dr. Shivie Gupta's approach to confidential phone counselling, practice boundaries, and crisis helplines (Tele-MANAS 14416).",
  },
};

export default function AboutPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "About", path: "/about" }]} />
      <AboutClient />
    </>
  );
}
