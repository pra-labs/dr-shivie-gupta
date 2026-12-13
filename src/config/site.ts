export const siteConfig = {
  brandName: "Shivie's Healing & Counselling",
  brandNameHi: "शिविज़ हीलिंग एंड काउंसलिंग",
  practitionerName: "Dr. Shivie Gupta",
  name: "Shivie's Healing & Counselling",
  tagline: "Dr. Shivie Gupta • Counselling, Distance Reiki & Tarot Card Readings (~35 Years Experience)",
  title: "Dr. Shivie Gupta | Phone Counselling, Distance Reiki & Tarot Card Readings (India)",
  description:
    "~35 years experience. Confidential Hindi & English audio counselling, plus distance Reiki & Tarot card readings across India. Sessions from ₹1,200.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://shiviehealing.com",
  ogImage: "/images/og-image.png",
  logo: "/images/logo.jpg",
  /** Tarot Card Reading is done by a different practitioner with her own number */
  tarot: {
    practitionerName: "Arpita Gupta",
    practitionerNameHi: "अर्पिता गुप्ता",
    phone: "+919575004555",
    phoneDisplay: "+91 95750 04555",
    whatsappUrl: "https://wa.me/919575004555",
  },
  phone: "+919634512156",
  phoneDisplay: "+91 96345 12156",
  whatsappUrl:
    "https://wa.me/919634512156?text=Hello%20Dr.%20Shivie%20Gupta,%20I%20visited%20Shivie's%20Healing%20%26%20Counselling%20and%20would%20like%20to%20enquire%20about%20a%20session.",
  email: "contact@shiviehealing.com",
  location: {
    country: "India",
  },
  yearsOfExperience: 35,
  lastReviewed: "2026-12-13",
  languages: ["hi", "en"],
  sameAs: [] as string[],
  /** Placeholder: add verified credentials here (never invent). */
  credentials: [] as { name: string; issuer?: string; url?: string }[],
  consultationMode: "Voice-Only (Phone / Audio Calls)",
};
