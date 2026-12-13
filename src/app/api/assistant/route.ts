import { NextResponse } from "next/server";
import { routeIntent } from "@/lib/assistant-intent";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userMessage = body.userMessage?.toString() || "";

    // Use deterministic, curated intent & safety router
    const result = routeIntent(userMessage);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Assistant API error:", error);
    return NextResponse.json(
      {
        reply:
          "Namaste. Dr. Shivie Gupta offers confidential phone counselling for Individual (₹1,200), Couple (₹1,800), and Family (₹2,200) guidance, plus distance Reiki (₹2,100 / 21-day package) and (with Arpita Gupta, on +91 95750 04555) Tarot card readings. You may also call or WhatsApp directly at **+91 96345 12156**.",
        matchedIntent: "greeting",
      },
      { status: 200 }
    );
  }
}
