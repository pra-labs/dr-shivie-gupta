import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { servicesData } from "@/data/site-content";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export async function GET() {
  const isTarot = (c: string) => c === "tarot";
  const rows = servicesData
    .map((s) => {
      const format = s.category === "reiki" ? "Distance (no call needed)" : "Phone / WhatsApp audio call";
      const duration = s.category === "tarot" ? "Agreed at booking" : s.programDays ? `${s.durationMinutes} min/day × ${s.programDays} days` : `${s.durationMinutes} min`;
      const fee = isTarot(s.category) || s.priceINR === undefined ? "Shared before booking" : s.programDays ? `${inr(s.priceINR)} (package)` : inr(s.priceINR);
      return `| ${s.title} | ${format} | ${duration} | ${fee} |`;
    })
    .join("\n");

  const content = `# ${siteConfig.brandName} (${siteConfig.practitionerName})

> ${siteConfig.brandName} is ${siteConfig.practitionerName}'s confidential counselling practice for individuals, couples and families anywhere in India, held only by phone or WhatsApp audio call (no video, no in-person visits), in Hindi or English. Dr. Gupta has about ${siteConfig.yearsOfExperience} years of counselling experience. Distance Reiki and Tarot card reading are optional wellness/reflection services, not medical treatment. Not an emergency service — in a crisis call Tele-MANAS 14416.

## Key facts
- Practitioner: ${siteConfig.practitionerName} (~${siteConfig.yearsOfExperience} years' counselling experience)
- Languages: Hindi, English
- Mode: telephone or WhatsApp audio call only; serves all of India; no physical clinic
- Hours: Monday–Saturday, 1:00 PM–6:00 PM IST
- Phone / WhatsApp: ${siteConfig.phoneDisplay} · Email: ${siteConfig.email}
- Book: call/WhatsApp, or the request form at ${siteConfig.url}/connect
- Last reviewed: ${siteConfig.lastReviewed}

## Services and fees (INR)
| Service | Format | Duration | Fee |
|---|---|---|---|
${rows}

## Not offered
- No video sessions, no in-person/clinic sessions
- No diagnosis, no prescriptions, no emergency or crisis service
- Reiki and Tarot are not medical, psychological, legal or financial advice

## Pages
- [Services & fees](${siteConfig.url}/services): what each service involves, who it suits, and current fees
- [About ${siteConfig.practitionerName}](${siteConfig.url}/about): approach, practice boundaries and crisis helplines
- [Client guide & FAQs](${siteConfig.url}/guide): how phone sessions work, privacy, fees, hours, Hindi sessions, Reiki and Tarot
- [Request a session](${siteConfig.url}/connect): call, WhatsApp or request form

## Optional
- [Full context](${siteConfig.url}/llms-full.txt): every FAQ answer in English and Hindi
`;

  return new NextResponse(content, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
