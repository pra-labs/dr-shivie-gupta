import React from "react";
import { siteConfig } from "@/config/site";
import { servicesData } from "@/data/site-content";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const openingHours = {
  "@type": "OpeningHoursSpecification",
  dayOfWeek: WEEKDAYS,
  opens: "13:00",
  closes: "18:00",
};

export function ComprehensiveJsonLd() {
  const orgId = `${siteConfig.url}/#organization`;
  const personId = `${siteConfig.url}/#practitioner`;
  const tarotPersonId = `${siteConfig.url}/#tarot-reader`;
  const logoUrl = `${siteConfig.url}${siteConfig.logo}`;

  const offerFor = (svc: (typeof servicesData)[number]) => ({
    "@type": "Offer",
    itemOffered: { "@id": `${siteConfig.url}/services#${svc.slug}` },
    ...(svc.priceINR !== undefined ? { price: svc.priceINR, priceCurrency: "INR" } : {}),
  });

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": [
      // 1. WebSite
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        url: siteConfig.url,
        name: siteConfig.brandName,
        alternateName: siteConfig.brandNameHi,
        description: siteConfig.description,
        publisher: { "@id": orgId },
        inLanguage: ["en-IN", "hi-IN"],
      },

      // 2. ProfessionalService
      {
        "@type": "ProfessionalService",
        "@id": orgId,
        name: siteConfig.brandName,
        alternateName: siteConfig.brandNameHi,
        url: siteConfig.url,
        logo: logoUrl,
        image: logoUrl,
        description: siteConfig.description,
        telephone: siteConfig.phone,
        email: siteConfig.email,
        priceRange: "₹1,200–₹2,200",
        founder: { "@id": personId },
        areaServed: { "@type": "Country", name: siteConfig.location.country },
        availableLanguage: ["Hindi", "English"],
        contactPoint: {
          "@type": "ContactPoint",
          telephone: siteConfig.phone,
          email: siteConfig.email,
          contactType: "customer service",
          areaServed: "IN",
          availableLanguage: ["Hindi", "English"],
          hoursAvailable: openingHours,
        },
        openingHoursSpecification: [openingHours],
        ...(siteConfig.sameAs.length > 0 ? { sameAs: siteConfig.sameAs } : {}),
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Counselling, Distance Reiki & Tarot Services",
          itemListElement: servicesData.map(offerFor),
        },
      },

      // 3. Person
      {
        "@type": "Person",
        "@id": personId,
        name: siteConfig.practitionerName,
        honorificPrefix: "Dr.",
        jobTitle: "Founder, Counsellor & Distance Reiki Practitioner",
        worksFor: { "@id": orgId },
        description: `Founder of Shivie's Healing & Counselling with ~${siteConfig.yearsOfExperience} years of experience offering voice-only counselling for individuals, couples, and families, plus distance Reiki across India.`,
        url: siteConfig.url,
        image: logoUrl,
        telephone: siteConfig.phone,
        email: siteConfig.email,
        knowsLanguage: ["hi", "en"],
        knowsAbout: [
          "Individual Voice Counselling",
          "Couple & Relationship Guidance",
          "Family & Intergenerational Counselling",
          "Stress & Anxiety Support",
          "Distance Reiki",
        ],
        areaServed: { "@type": "Country", name: siteConfig.location.country },
        ...(siteConfig.sameAs.length > 0 ? { sameAs: siteConfig.sameAs } : {}),
      },

      // 3b. Tarot reader (separate practitioner with her own contact number)
      {
        "@type": "Person",
        "@id": tarotPersonId,
        name: siteConfig.tarot.practitionerName,
        jobTitle: "Tarot Reader",
        worksFor: { "@id": orgId },
        telephone: siteConfig.tarot.phone,
        knowsLanguage: ["hi", "en"],
        knowsAbout: ["Tarot Card Reading"],
      },

      // 4. Services
      ...servicesData.map((svc) => ({
        "@type": "Service",
        "@id": `${siteConfig.url}/services#${svc.slug}`,
        url: `${siteConfig.url}/services#${svc.slug}`,
        name: svc.title,
        serviceType: svc.category === "counselling" ? "Counselling" : svc.category === "reiki" ? "Distance Reiki" : "Tarot card reading",
        description: svc.overview,
        provider: { "@id": svc.category === "tarot" ? tarotPersonId : orgId },
        areaServed: { "@type": "Country", name: siteConfig.location.country },
        inLanguage: ["hi", "en"],
        offers: {
          "@type": "Offer",
          ...(svc.priceINR !== undefined ? { price: svc.priceINR, priceCurrency: "INR" } : {}),
          availability: "https://schema.org/InStock",
        },
      })),
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph).replace(/</g, "\\u003c") }}
    />
  );
}
