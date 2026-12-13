export interface ServiceOffering {
  id: string;
  title: string;
  slug: string;
  category: "counselling" | "reiki" | "tarot";
  tagline: string;
  durationMinutes: number;
  /** Omitted when the fee is on request (e.g. Tarot). */
  priceINR?: number;
  /** Number of days for a multi-day program (e.g. 21-day distance Reiki). durationMinutes is then per day. */
  programDays?: number;
  format: "Voice / Phone Call Only" | "Remote / On Request" | "Distance / Remote Only";
  badge: "Primary Service" | "Optional Secondary Service";
  overview: string;
  keyAreas: string[];
  clientOutcomes: string[];
  isPopular?: boolean;
}

export interface FAQ {
  id?: string;
  question: string;
  answer: string;
  category: "Counselling" | "Voice Sessions" | "Hindi & Local" | "Reiki (Optional)" | "Tarot";
}

export interface ClientNote {
  id: string;
  clientName: string;
  location: string;
  note: string;
  serviceType: string;
  isPublished: boolean;
}

export const servicesData: ServiceOffering[] = [
  {
    id: "individual-counselling",
    title: "Individual Counselling (Voice Call)",
    slug: "individual-counselling",
    category: "counselling",
    tagline: "Confidential phone guidance for personal clarity, stress reduction, and inner emotional balance.",
    durationMinutes: 50,
    priceINR: 1200,
    format: "Voice / Phone Call Only",
    badge: "Primary Service",
    isPopular: true,
    overview:
      "A compassionate, non-judgmental space over phone to unpack persistent emotional roadblocks, life crossroads, and anxiety without video camera fatigue or travel pressure.",
    keyAreas: [
      "Persistent stress, anxiety loops, and overthinking",
      "Low self-confidence, emotional fatigue, and mood lows",
      "Navigating grief, transitions, and life crossroads",
      "Personal boundary setting and self-acceptance",
    ],
    clientOutcomes: [
      "Practical coping ideas you can use in daily life",
      "Structured reflection and coping tools tailored to your daily routine",
      "Absolute voice-only privacy from the comfort of your own home",
    ],
  },
  {
    id: "couple-counselling",
    title: "Couple & Relationship Counselling (Voice Call)",
    slug: "couple-counselling",
    category: "counselling",
    tagline: "Bridging communication gaps, resolving recurring conflicts, and restoring emotional warmth.",
    durationMinutes: 60,
    priceINR: 1800,
    format: "Voice / Phone Call Only",
    badge: "Primary Service",
    overview:
      "A balanced, respectful audio consultation for partners seeking to understand unmet expectations, dissolve resentment, and communicate with empathy.",
    keyAreas: [
      "Communication shutdowns and escalating arguments",
      "Navigating marital expectations and in-law dynamics",
      "Rebuilding trust, intimacy, and shared emotional safety",
      "Healthy boundary setting within relationship spaces",
    ],
    clientOutcomes: [
      "Equal, mediated speaking time to express heartfelt needs without interruption",
      "Practical daily conversational protocols for de-escalating friction",
      "Deeper mutual understanding grounded in ~35 years of counselling experience",
    ],
  },
  {
    id: "family-counselling",
    title: "Family Counselling (Voice Call)",
    slug: "family-counselling",
    category: "counselling",
    tagline: "Harmonizing intergenerational relationships, parenting stresses, and household peace.",
    durationMinutes: 60,
    priceINR: 2200,
    format: "Voice / Phone Call Only",
    badge: "Primary Service",
    overview:
      "Dedicated phone sessions to untangle family friction, parent-teen communication gaps, and elder-care misunderstandings with patience and sensitivity.",
    keyAreas: [
      "Intergenerational communication gaps and differing cultural values",
      "Parenting dilemmas, adolescent anxiety, and academic stress",
      "Sibling conflicts and household emotional tension",
      "Preserving mutual respect during family transitions",
    ],
    clientOutcomes: [
      "Neutral, mature guidance that honors all family members with dignity",
      "Clarified roles, mutual responsibilities, and healthier communication",
      "A calmer, more supportive household atmosphere",
    ],
  },
  {
    id: "reiki-healing",
    title: "Distance Reiki Healing (21-Day Package)",
    slug: "reiki-healing",
    category: "reiki",
    tagline: "A 21-day distance Reiki package: 10 minutes of Usui Reiki for you each day, from wherever you are in India.",
    durationMinutes: 10,
    programDays: 21,
    priceINR: 2100,
    format: "Distance / Remote Only",
    badge: "Optional Secondary Service",
    overview:
      "Reiki is offered as distance (remote) healing only. Over 21 consecutive days, Dr. Shivie Gupta sends 10 minutes of traditional Usui Reiki daily for your relaxation, emotional calm, and inner balance. The complete package is ₹2,100.",
    keyAreas: [
      "Distance Reiki as a calming practice during stressful or restless times",
      "A quiet daily pause for relaxation",
      "A steady daily rhythm over 21 days (10 minutes per day)",
      "A complementary wellness support; it does not replace counselling",
    ],
    clientOutcomes: [
      "Time set aside each day for deep relaxation",
      "A sense of calm and relaxation (individual experiences vary)",
      "Integration of the five traditional Gokai precepts for daily living",
    ],
  },
  {
    id: "tarot-card-reading",
    title: "Tarot Card Reading",
    slug: "tarot-card-reading",
    category: "tarot",
    tagline: "Intuitive Tarot guidance from Arpita Gupta for clarity at life's crossroads.",
    // Duration is on request; do not display it. Field retained because the type requires it.
    durationMinutes: 30,
    format: "Voice / Phone Call Only",
    badge: "Optional Secondary Service",
    overview:
      "Tarot card readings offered by Arpita Gupta over a phone call, for reflection and guidance on relationships, career, and life decisions. Fee is shared before booking; call or WhatsApp +91 95750 04555 to book.",
    keyAreas: [
      "Reflection on relationships, family, and career decisions",
      "Reflective guidance for life transitions and crossroads",
      "Gentle perspective alongside, or apart from, counselling",
      "Booked via the same phone and WhatsApp number",
    ],
    clientOutcomes: [
      "A calmer, clearer view of the choices in front of you",
      "Reflective prompts to carry into daily life",
      "Fee shared transparently on request before you book",
    ],
  },
];

export const faqsData: FAQ[] = [
  {
    category: "Counselling",
    question: "Why speak directly with a senior practitioner (~35 years experience) instead of a therapy app?",
    answer:
      "Unlike marketplace aggregator apps that rotate callers across junior associates or algorithmic matching queues, you speak directly with Dr. Shivie Gupta on every single session. With ~35 years of counselling experience, Dr. Gupta provides steady, nuanced emotional guidance for complex family dynamics, marital crossroads, and anxiety—at transparent, predictable per-session fees (₹1,200 to ₹2,200) without forced multi-session packages or subscription locks.",
  },
  {
    category: "Voice Sessions",
    question: "How does a voice-only call work if I live in a joint family or shared home with limited privacy?",
    answer:
      "In many Indian households, privacy is hard to find and locking a bedroom door can draw unwanted questions. Because sessions are conducted strictly over standard telephone or WhatsApp audio call, there is zero need for a laptop, video camera, or conspicuous app notifications. You can comfortably take your session from a quiet balcony, terrace, private corner, or parked car—allowing you to speak freely without family or in-laws overhearing.",
  },
  {
    category: "Hindi & Local",
    question: "Ghar ke mahol ya sasural ke pressure ke baare mein voice call par kaise baat karein?",
    answer:
      "Aap poori azaadi aur sahajta se Hindi ya English me baat kar sakte hain. Ghar ka mahol, sasural ka pressure, parivaarik taane, ya aapsi khich-khich jaisi baaton ko bina kisi judge hone ke darr ke Dr. Shivie Gupta ke saath saajha kiya ja sakta hai. Yahan koi formal tayyari nahi chahiye—sirf ek shant jagah aur aapki apni aawaz hi kaafi hai.",
  },
  {
    category: "Reiki (Optional)",
    question: "Is Reiki mandatory during counselling, or is it purely optional?",
    answer:
      "Reiki is never required for counselling. Voice-only counselling for individuals, couples, and families is Dr. Shivie Gupta's core practice. Reiki is offered as distance (remote) healing only: a 21-day package of 10 minutes per day for ₹2,100, for clients who want calm, relaxation, and inner balance alongside or apart from talk sessions.",
  },
  {
    category: "Voice Sessions",
    question: "Why are sessions held only on phone calls?",
    answer:
      "Over ~35 years of practice, Dr. Shivie Gupta has found voice-only phone calls to offer the highest emotional safety, complete privacy, and zero video camera self-consciousness. Clients speak openly from their own safe space, without travel, waiting rooms, or video fatigue.",
  },
  {
    category: "Voice Sessions",
    question: "Do I need to turn on my camera or install special video software?",
    answer:
      "No. All consultations take place via standard telephone voice call or WhatsApp audio call. You do not need any special software, webcam, or video setup—just a quiet, comfortable space where you can speak freely.",
  },
  {
    category: "Counselling",
    question: "What is the background and experience of Dr. Shivie Gupta?",
    answer:
      "Dr. Shivie Gupta brings approximately 35 years of dedicated experience in emotional counselling, relationship guidance, and family harmony. Her practice is grounded in empathetic active listening, and practical coping tools, serving clients across India.",
  },
  {
    category: "Counselling",
    question: "What are the session charges and how do I schedule an appointment?",
    answer:
      "Counselling ₹1,200–₹2,200 (Individual ₹1,200, Couple ₹1,800, Family ₹2,200); distance Reiki 21-day package ₹2,100; Tarot fee shared before booking. You can request a session using the online inquiry form or connect directly via call or WhatsApp at +91 96345 12156.",
  },
  {
    category: "Reiki (Optional)",
    question: "How does distance Reiki work, and is it a separate offering?",
    answer:
      "Yes, it is a separate, optional offering. Reiki is distance (remote) only: Dr. Shivie Gupta sends traditional Usui Reiki for 10 minutes each day over 21 days, for a package fee of ₹2,100. You do not need to be on a call or in the same place. Her primary practice remains voice-only counselling.",
  },
  {
    category: "Tarot",
    question: "Do you offer Tarot card readings, and what is the fee?",
    answer:
      "Yes. Tarot card readings are offered by Arpita Gupta over a phone call. The fee is shared before booking; please call or WhatsApp +91 95750 04555 to book or ask.",
  },
  {
    category: "Counselling",
    question: "Is counselling suitable for emergency mental health crises?",
    answer:
      "No. Voice counselling with Dr. Shivie Gupta is an emotional support and personal guidance practice. It is not an emergency crisis intervention hotline or psychiatric emergency service. Individuals experiencing severe acute distress or crisis should contact national helplines (such as Tele-MANAS at 14416 in India) or visit a local hospital immediately.",
  },
  {
    category: "Voice Sessions",
    question: "Can counselling work over a phone call?",
    answer:
      "Many clients prefer phone sessions because they can speak from their own space without a camera or travel. Whether phone or in-person suits you is personal; you can discuss this with Dr. Shivie Gupta on your first call.",
  },
  {
    category: "Hindi & Local",
    question: "Session book karne ke liye kya karna hoga?",
    answer:
      "Aap is website ke 'Session Request' form ke zariye apna naam, phone number aur suvidhajanak samay bhej sakte hain, ya seedhe +91 96345 12156 par Call ya WhatsApp message bhejkar apna session schedule kar sakte hain.",
  },
  {
    category: "Hindi & Local",
    question: "Kya rishton aur parivaarik tanav me voice counselling se madad milti hai?",
    answer:
      "Haan. Couple aur Family counselling me dono pakshon ko shanti se sunkar gusse, communication gap, aur aapsi galatfehmiyon ko suljhane ke vyavharik raste nikaale jaate hain.",
  },
];
