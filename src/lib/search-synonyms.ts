// Bilingual Hinglish/Hindi synonyms dictionary for FAQ search
export const HINGLISH_SYNONYMS: Record<string, string[]> = {
  // Stress / Anxiety / Mental Wellbeing
  stress: ["tanav", "tanaav", "chinta", "fakar", "fikr", "overthinking", "tension", "dimag", "dimaag"],
  tanav: ["stress", "anxiety", "chinta", "tension", "overthinking", "mental"],
  chinta: ["worry", "anxiety", "tanav", "stress", "fikr", "fear"],
  shanti: ["peace", "calm", "sukoon", "sthirta", "stillness", "serenity", "rest"],
  sukoon: ["peace", "shanti", "relief", "rest", "relaxation"],
  man: ["mind", "dimag", "chetan", "hriday", "feeling", "thought"],
  dimag: ["mind", "brain", "mental", "man", "buddhi", "thought"],
  overthinking: ["sochna", "vichar", "tanav", "chinta", "stress", "dimag"],

  // Relationships & Family
  rishte: ["relationship", "couple", "marriage", "shaadi", "pati", "patni", "partner", "love", "sasural", "in-laws", "inlaws", "mahol"],
  relationship: ["rishte", "sambandh", "couple", "marital", "conflict", "breakdown", "khich-khich", "in-laws"],
  couple: ["rishte", "marriage", "husband", "wife", "partner", "marital", "shaadi", "khich-khich"],
  ghar: ["family", "home", "parivar", "makan", "household", "mahol", "joint family"],
  family: ["ghar", "parivar", "intergenerational", "parents", "children", "bache", "in-laws", "sasural", "joint family", "mahol"],
  parivar: ["family", "ghar", "sambandh", "rishte", "mahol", "sasural"],
  sasural: ["in-laws", "inlaws", "family", "parivar", "rishte", "pressure", "ghar ka mahol"],
  mahol: ["ghar", "family", "atmosphere", "parivar", "sasural", "tension"],

  // Voice sessions / Phone / Confidentiality
  phone: ["call", "audio", "awaaz", "number", "voice", "mobile", "calling", "car", "balcony", "parked car", "privacy"],
  voice: ["phone", "audio", "call", "baat", "awaaz", "audio-only", "no video", "no camera"],
  audio: ["voice", "phone", "call", "no camera", "audio-only", "balcony", "discreet"],
  video: ["camera", "zoom", "screen", "no video", "face", "optional"],
  confidentiality: ["privacy", "gupt", "safe", "secret", "bharosa", "trust", "joint family", "overhearing"],
  privacy: ["confidentiality", "gupt", "safe", "private", "joint family", "car", "balcony", "overhearing"],
  senior: ["experience", "35 years", "practitioner", "counsellor", "app", "aggregator", "direct"],
  app: ["aggregator", "senior", "direct", "practitioner", "experience"],

  // Sleep & Rest
  sleep: ["neend", "nind", "aram", "rest", "insomnia", "soona"],
  neend: ["sleep", "rest", "aram", "insomnia", "shanti"],
  aram: ["rest", "relaxation", "relief", "neend", "sukoon"],

  // Meditation & Reiki
  dhyan: ["meditation", "mindfulness", "concentration", "focus", "sadhana"],
  meditation: ["dhyan", "mindfulness", "chintan", "shanti"],
  reiki: ["energy", "urja", "healing", "usui", "distance", "remote", "21 days"],
  urja: ["energy", "reiki", "prana", "shakti"],
  tarot: ["card reading", "cards", "taro", "reading", "reflection"],
  distance: ["remote", "reiki", "door se", "21 days", "package", "online"],
  combo: ["package", "counselling", "reiki", "tarot", "bundle", "together"],

  // Fees / Pricing / Booking
  fees: ["fee", "price", "charges", "cost", "paise", "rupees", "inr", "rate"],
  price: ["fees", "cost", "charges", "inr", "rupees", "paise"],
  paise: ["money", "cost", "charges", "fees", "rupees"],
  cost: ["paise", "fees", "charges", "rate"],
  booking: ["appointment", "schedule", "time", "date", "session"],
  duration: ["samay", "minutes", "time", "kitni der"],

  // Devanagari search terms (map to Hindi and English answer text)
  चिंता: ["चिंता", "worry", "anxiety", "stress", "chinta", "तनाव", "overthinking"],
  तनाव: ["तनाव", "stress", "tanav", "tension", "anxiety", "चिंता"],
  रिश्ते: ["रिश्ते", "रिश्तों", "relationship", "rishte", "couple", "family", "marriage", "कपल"],
  रेकी: ["रेकी", "reiki", "distance", "डिस्टेंस", "21 days", "21 दिन"],
  टैरो: ["टैरो", "tarot", "card reading", "cards", "कार्ड"],
  शुल्क: ["शुल्क", "फीस", "fees", "fee", "price", "charges", "cost", "₹"],
  फीस: ["फीस", "शुल्क", "fees", "fee", "price", "cost", "₹"],

  // Emergency / Medical boundaries
  doctor: ["medical", "hospital", "clinic", "treatment", "emergency", "crisis"],
  crisis: ["emergency", "helpline", "urgent", "hospital", "tele-manas"],
  hospital: ["emergency", "doctor", "clinic", "crisis"],
};

export function expandSearchQuery(query: string): string[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return [];

  const tokens = clean.split(/\s+/).filter(Boolean);
  const expandedTokens = new Set<string>(tokens);

  for (const token of tokens) {
    expandedTokens.add(token);
    if (HINGLISH_SYNONYMS[token]) {
      for (const syn of HINGLISH_SYNONYMS[token]) {
        expandedTokens.add(syn);
      }
    }
    for (const [key, synonyms] of Object.entries(HINGLISH_SYNONYMS)) {
      if (key.includes(token) || token.includes(key)) {
        expandedTokens.add(key);
        for (const s of synonyms) {
          expandedTokens.add(s);
        }
      }
    }
  }

  return Array.from(expandedTokens);
}
