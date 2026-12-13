"use server";

import { getDatabase, saveDatabase, type SessionInquiry } from "@/lib/storage";

export interface ContactFormState {
  success: boolean;
  message: string;
  errors?: {
    name?: string[];
    phone?: string[];
    email?: string[];
    serviceType?: string[];
    preferredTime?: string[];
    message?: string[];
    dateOfBirth?: string[];
    timeOfBirth?: string[];
    placeOfBirth?: string[];
    callLanguage?: string[];
  };
}

const ALLOWED_CALL_LANGUAGES = ["Hindi", "English", "Hindi + English"];

const ALLOWED_TIMES = [
  "1 PM - 3 PM",
  "3 PM - 4:30 PM",
  "4:30 PM - 6 PM",
  "Flexible / As Available",
  // Legacy values (accepted for old clients/data, no longer offered)
  "Morning (10 AM - 1 PM)",
  "Afternoon (1 PM - 4 PM)",
  "Evening (4 PM - 7 PM)",
  "Anytime during calling hours",
];

const ALLOWED_SERVICES = [
  "Individual Counselling (Voice Call)",
  "Couple Counselling (Voice Call)",
  "Family Counselling (Voice Call)",
  "Reiki Healing (Optional)",
  "Tarot Card Reading",
  "General Consultation Question",
];

const SERVICE_ADDON_SUFFIXES = [
  " + Optional Reiki Add-on",
  " + Distance Reiki Package (21 days)",
];

function isAllowedService(value: string): boolean {
  const base =
    SERVICE_ADDON_SUFFIXES.find((suffix) => value.endsWith(suffix)) !== undefined
      ? value.slice(0, value.lastIndexOf(" + "))
      : value;
  return ALLOWED_SERVICES.includes(base);
}

function isValidBirthDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (y < 1900) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return false;
  return date.getTime() <= Date.now();
}

const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const rateLimitMap = new Map<string, number>();

export async function submitContactInquiry(
  prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  // Honeypot check
  const honeypot = formData.get("website_url")?.toString().trim();
  if (honeypot) {
    return {
      success: true,
      message: "Thank you. Your inquiry has been received.",
    };
  }

  const name = formData.get("name")?.toString().trim();
  const phone = formData.get("phone")?.toString().trim();
  const email = formData.get("email")?.toString().trim();
  const serviceType = formData.get("serviceType")?.toString().trim() || "Individual Counselling (Voice Call)";
  const preferredTime = formData.get("preferredTime")?.toString().trim() || "Flexible / As Available";
  const message = formData.get("message")?.toString().trim() || "";
  const callLanguageRaw = formData.get("callLanguage")?.toString().trim() || "";
  const dateOfBirth = formData.get("dateOfBirth")?.toString().trim() || "";
  const timeOfBirth = formData.get("timeOfBirth")?.toString().trim() || "";
  const placeOfBirth = (formData.get("placeOfBirth")?.toString() || "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Rate limiting check
  const identifier = phone || email;
  if (identifier) {
    const lastTime = rateLimitMap.get(identifier);
    if (lastTime && Date.now() - lastTime < RATE_LIMIT_WINDOW) {
      return {
        success: false,
        message: "Please wait a moment before sending another session request.",
      };
    }
  }

  const errors: ContactFormState["errors"] = {};

  if (!name || name.length < 2) {
    errors.name = ["Please share your name or how you would like to be addressed."];
  }

  const phoneDigits = (phone ?? "").replace(/\D/g, "");
  if (!/^(?:91)?[6-9]\d{9}$/.test(phoneDigits) || ![10, 12].includes(phoneDigits.length)) {
    errors.phone = ["Please enter a valid 10-digit Indian mobile number."];
  }

  if (!isAllowedService(serviceType)) {
    errors.serviceType = ["Please choose a service from the list."];
  }

  if (!ALLOWED_TIMES.includes(preferredTime)) {
    errors.preferredTime = ["Please choose a call time from the list."];
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = ["Please enter a valid email address."];
  }

  if (dateOfBirth && !isValidBirthDate(dateOfBirth)) {
    errors.dateOfBirth = ["Please enter a valid date of birth."];
  }

  if (timeOfBirth && !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeOfBirth)) {
    errors.timeOfBirth = ["Please enter a valid time of birth."];
  }

  if (callLanguageRaw && !ALLOWED_CALL_LANGUAGES.includes(callLanguageRaw)) {
    errors.callLanguage = ["Please choose a valid call language."];
  }

  if (placeOfBirth.length > 120) {
    errors.placeOfBirth = ["Place of birth is too long."];
  }

  if (Object.keys(errors).length > 0) {
    return {
      success: false,
      message: "Please review the highlighted fields above.",
      errors,
    };
  }

  if (identifier) {
    rateLimitMap.set(identifier, Date.now());
  }

  try {
    const db = getDatabase();
    const newInquiry: SessionInquiry = {
      id: `inq-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: name!,
      phone: phone!,
      email: email || "",
      serviceType,
      preferredTime,
      message,
      dateOfBirth: dateOfBirth || undefined,
      timeOfBirth: timeOfBirth || undefined,
      placeOfBirth: placeOfBirth || undefined,
      callLanguage: callLanguageRaw || undefined,
      timestamp: new Date().toISOString(),
      status: "new",
    };

    db.inquiries.unshift(newInquiry);
    saveDatabase(db);
  } catch (err) {
    console.error("Failed to persist session inquiry:", err);
  }

  return {
    success: true,
    message: "Thank you for reaching out. Dr. Shivie Gupta will review your inquiry and connect with you directly via call or WhatsApp at your provided number.",
  };
}
