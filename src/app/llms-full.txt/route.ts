import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { servicesData } from "@/data/site-content";
import en from "@/locales/en.json";
import hi from "@/locales/hi.json";

type Faq = { category: string; question: string; answer: string };

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function renderFaqs(faqs: Faq[]) {
  const order: string[] = [];
  const groups = new Map<string, Faq[]>();
  for (const f of faqs) {
    if (!groups.has(f.category)) {
      groups.set(f.category, []);
      order.push(f.category);
    }
    groups.get(f.category)!.push(f);
  }
  return order
    .map((cat) => `### ${cat}\n\n${groups.get(cat)!.map((f) => `**${f.question}**\n${f.answer}`).join("\n\n")}`)
    .join("\n\n");
}

export async function GET() {
  const services = servicesData
    .map((s) => {
      const duration = s.category === "tarot" ? "duration agreed at booking" : s.programDays ? `${s.durationMinutes} min/day for ${s.programDays} days` : `${s.durationMinutes} min`;
      const fee = s.priceINR === undefined || s.category === "tarot" ? "shared before booking" : s.programDays ? `${inr(s.priceINR)} (package)` : inr(s.priceINR);
      return `- ${s.title}: ${fee}; ${duration}. ${s.overview}`;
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

## Services and fees (INR)
${services}

## Frequently asked questions (English)

${renderFaqs(en.guide.faqs as Faq[])}

## अक्सर पूछे जाने वाले प्रश्न (हिन्दी)

${renderFaqs(hi.guide.faqs as Faq[])}

## Safety & limitations
- No diagnosis, no prescriptions, no emergency or crisis service.
- Reiki and Tarot are not medical, psychological, legal or financial advice.
- In a crisis: Tele-MANAS 14416 or 1800-891-4416; Vandrevala Foundation +91 9999 666 555.

## Last reviewed
${siteConfig.lastReviewed}
`;

  return new NextResponse(content, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
