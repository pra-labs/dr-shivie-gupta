import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { servicesData } from "@/data/site-content";

export async function GET() {
  const agentMetadata = {
    schema_version: "1.0",
    purpose: "Machine-readable facts about this practice (not an A2A agent card)",
    name: `${siteConfig.brandName} — ${siteConfig.practitionerName}`,
    description:
      "Confidential phone/WhatsApp audio counselling for individuals, couples and families across India with about 35 years of counselling experience, plus optional distance Reiki and Tarot card reading.",
    practitioner: {
      name: siteConfig.practitionerName,
      experience_years_approx: siteConfig.yearsOfExperience,
    },
    languages: ["Hindi", "English"],
    consultation_mode: "Phone or WhatsApp audio call only (no video, no in-person)",
    service_area: siteConfig.location.country,
    phone: siteConfig.phone,
    whatsapp: siteConfig.phone,
    email: siteConfig.email,
    booking_url: `${siteConfig.url}/connect`,
    services: servicesData.map((s) => ({
      name: s.title,
      url: `${siteConfig.url}/services#${s.slug}`,
      duration:
        s.category === "tarot"
          ? "Shared before booking"
          : s.programDays
            ? `${s.programDays} days × ${s.durationMinutes} mins (distance)`
            : `${s.durationMinutes} mins`,
      price_inr: s.category === "tarot" ? null : (s.priceINR ?? null),
      type: s.badge === "Primary Service" ? "primary" : "optional_secondary",
    })),
    hours: {
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      opens: "13:00",
      closes: "18:00",
      timezone: "Asia/Kolkata",
    },
    last_reviewed: siteConfig.lastReviewed,
    disclaimer:
      "Not an emergency service and does not provide diagnosis or prescriptions. Reiki and Tarot are not medical, psychological, legal or financial advice. In a crisis call Tele-MANAS 14416.",
    url: siteConfig.url,
  };

  return NextResponse.json(agentMetadata);
}
