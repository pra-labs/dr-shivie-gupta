import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Cormorant_Garamond, Plus_Jakarta_Sans, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ComprehensiveJsonLd } from "@/components/seo/JsonLd";
import { SuggestionAssistant } from "@/components/SuggestionAssistant";
import { MobileNavigationDock } from "@/components/MobileNavigationDock";
import { BookingBottomSheet } from "@/components/BookingBottomSheet";
import { LanguageProvider } from "@/context/LanguageContext";
import { ScrollToTop } from "@/components/ScrollToTop";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  variable: "--font-deva",
  subsets: ["devanagari"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  themeColor: "#FBF8F1",
  width: "device-width",
  initialScale: 1,
};

// Umami website ID, set at build time. Unset = no analytics script is loaded.
const UMAMI_WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default:
      "Phone Counselling in Hindi & English — Dr. Shivie Gupta | Shivie's Healing & Counselling",
    template: "%s | Shivie's Healing & Counselling",
  },
  description: siteConfig.description,
  keywords: [
    "Shivie's Healing & Counselling",
    "शिविज़ हीलिंग एंड काउंसलिंग",
    "शिवीज़ हीलिंग एंड काउंसलिंग",
    "Voice counselling India",
    "Dr. Shivie Gupta",
    "Audio phone counselling",
    "Individual counselling phone call",
    "Couple counselling India",
    "Relationship counselling phone call",
    "Family guidance India",
    "Distance Reiki healing India",
    "Tarot card reading India",
    "Confidential voice therapy",
  ],
  authors: [{ name: siteConfig.practitionerName, url: siteConfig.url }],
  creator: siteConfig.brandName,
  openGraph: {
    type: "website",
    siteName: "Shivie's Healing & Counselling",
    locale: "en_IN",
    alternateLocale: ["hi_IN"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${jakarta.variable} ${devanagari.variable} scroll-smooth antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-background text-foreground selection:bg-sage-tint selection:text-sage-deep pb-20 md:pb-0">
        {UMAMI_WEBSITE_ID ? (
          <Script
            src="https://analytics.pralabs.dev/script.js"
            data-website-id={UMAMI_WEBSITE_ID}
            strategy="afterInteractive"
          />
        ) : null}
        <LanguageProvider>
          <ScrollToTop />
          <ComprehensiveJsonLd />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <SuggestionAssistant />
          <MobileNavigationDock />
          <BookingBottomSheet />
        </LanguageProvider>
      </body>
    </html>
  );
}
