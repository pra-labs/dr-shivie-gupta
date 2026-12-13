export interface AssistantResponse {
  reply: string;
  matchedIntent:
    | "crisis"
    | "greeting"
    | "how_it_works"
    | "couple"
    | "family"
    | "individual"
    | "reiki"
    | "tarot"
    | "pricing_format"
    | "off_topic";
  /** Set on the generic reply used when no topic matched */
  variant?: "fallback";
  suggestedAction?: {
    label: string;
    href: string;
  };
  secondaryAction?: {
    label: string;
    href: string;
  };
}

// 1. Crisis & Acute Distress Guardrail (Highest Priority)
const CRISIS_PATTERNS = [
  /\b(suicide|suicidal|kill\s*myself|end\s*my\s*life|want\s*to\s*die|self[-\s]*harm|hurt\s*myself)\b/i,
  /\b(hopeless|no\s*reason\s*to\s*live|can'?t\s*go\s*on|emergency|abuse|danger|severe\s*panic)\b/i,
  /\b(mar\s*jana|jaan\s*dena|khudkushi|aatmhatya)\b/i,
  /(आत्महत्या|खुदकुशी|जान\s*दे|मर\s*जा|मरना\s*चाह|मर\s*जाऊँ|मर\s*जाऊं|जीना\s*नहीं|जीने\s*की\s*इच्छा|जीवन\s*खत्म|सब\s*खत्म|खुद\s*को\s*(खत्म|नुकसान|चोट)|हार\s*मान)/,
  /\b(end\s*it|killing\s*myself|end\s*everything|give\s*up\s*on\s*life)\b/i,
  /\b(marne\s*ka\s*man|mar\s*jaun|zeher|jeena\s*nahi\s*hai|jeena\s*nahi\s*chahta|khatam\s*karna\s*hai|bheetar\s*se\s*sab\s*khatam)\b/i,
];

// 2. Greeting Patterns
const GREETING_PATTERNS = [
  /^(hi|hello|hey|namaste|pranam|namaskar|good\s*(morning|afternoon|evening)|hlo|helo)[\s!.]*$/i,
  /^(kya\s*hal\s*hai|kaise\s*ho|greeting|help)[\s!.]*$/i,
  /^(नमस्ते|नमस्कार|प्रणाम|हेलो|हैलो|हाय|हेल्प|मदद)[\s!.।]*$/,
];

// 3. How a Voice Call Works & Privacy & Starting Hesitation
const HOW_IT_WORKS_PATTERNS = [
  /\b(how\s*it\s*works|how\s*does\s*it\s*work|how\s*voice\s*calls\s*work|first\s*call|first\s*session|pehli\s*baar|what\s*happens)\b/i,
  /\b(confidential|confidentiality|privacy|secret|safe|gupt|webcam|camera|video|zoom|in[- ]*person|clinic|audio\s*only|overhearing)\b/i,
  /\b(nervous|hesitant|anxious\s*about\s*starting|scared\s*to\s*start|never\s*done\s*this|first\s*time)\b/i,
  /\b(living\s*with\s*family|joint\s*family\s*privacy|thin\s*walls|overhear|room\s*privacy)\b/i,
  /(निजता|झिझक|फ़ोन\s*कॉल\s*सेशन\s*कैसे|शुरू\s*करने\s*में)/,
  /(पहली\s*बार|पहला\s*सेशन|कैसे\s*काम|कैसे\s*होता|गोपनीय|प्राइवेसी|कैमरा|वीडियो|सुनाई|सुन\s*ले|हिचक|डर\s*लग|घबराहट\s*हो\s*रही)/,
];

// 4. Family, Household & In-Laws Inquiries
// Evaluated before couple counselling to catch "husband's family / in-laws" and "ghar ka jhagda" cleanly
const FAMILY_PATTERNS = [
  /\b(family|parent|parents|teen|teenager|adolescent|child|children|son|daughter)\b/i,
  /\b(in[- ]*laws?|mother[- ]*in[- ]*law|father[- ]*in[- ]*law|sasural|saas|sasur|bahu|damad)\b/i,
  /\b(parivar|ghar\s*ke\s*log|ghar\s*ka\s*jhagda|ghar\s*me\s*jhagda|ghar\s*ka\s*mahol|sasural\s*ka\s*pressure|bache|maa|baap|mummy|papa|intergenerational|joint\s*family)\b/i,
  /(परिवार|ससुराल|घर\s*का\s*माहौल|(?<![\u0900-\u097F])(सास|ससुर|बच्चे|बेटा|बेटी|माता|पिता|मम्मी|पापा))/,
];

// 5. Couple & Relationship Inquiries
const COUPLE_PATTERNS = [
  /\b(couple|marriage|marital|husband|wife|spouse|partner|relationship|relationships|dating|breakup|divorce|intimacy)\b/i,
  /\b(shaadi|pati|patni|rishte|sambandh|jhagda|ladai|arguments|communication\s*gap|khich[-\s]*khich|tension\s*in\s*relationship|tension\s*in\s*relationships)\b/i,
  /(रिश्त|शादी|पति|पत्नी|झगड़|झगड|तलाक|कपल|वैवाहिक)/,
];

// 5b. Tarot Card Reading Inquiries (checked before Reiki)
const TAROT_PATTERNS = [
  /\b(tarot|taro|card\s*reading|cards?\s*padh|bhavishya|future\s*reading)\b/i,
  /(टैरो|टैरोट|टैरोट|कार्ड\s*रीडिंग)/,
];

// 6. Distance Reiki & Biofield Inquiries
const REIKI_PATTERNS = [
  /\b(reiki|energy|biofield|chakra|healing|vibration|relaxation|somatic|stillness|body|usui|distance|remote|21\s*days?|door\s*se)\b/i,
  /\b(urja|dhyan|shakti|spiritual\s*healing|body\s*tight|somatic\s*grounding)\b/i,
  /(रेकी|ऊर्जा|ध्यान|दूरस्थ|डिस्टेंस|हीलिंग|चक्र)/,
];

// 7. Pricing, Timing & Contact Inquiries
const PRICING_FORMAT_PATTERNS = [
  /\b(fee|fees|price|pricing|charge|charges|cost|inr|rupees|rate|paise|kitne\s*paise)\b/i,
  /\b(timing|hours|when\s*can\s*i\s*call|samay|schedule|appointment|book|slot)\b/i,
  /\b(phone\s*number|call\s*number|whatsapp|contact|phone\s*call|voice)\b/i,
  /(फीस|शुल्क|कीमत|कितने\s*पैसे|कितना\s*(पैसा|शुल्क|फीस|खर्च|लगेगा|लगता)|चार्ज|टाइमिंग|कितने\s*बजे|किस\s*समय|बुक|स्लॉट|नंबर|संपर्क|व्हाट्सएप|वाट्सएप|व्हाट्सऐप)/,
];

// 8. Individual Counselling & Wellbeing Inquiries
const INDIVIDUAL_PATTERNS = [
  /\b(stress|anxiety|depress|depression|mood|sad|alone|lonely|overthinking|worry|fear|phobia)\b/i,
  /\b(confidence|self[-\s]*worth|grief|crossroads|career\s*stress|burnout|restless|insomnia|sleep|neend)\b/i,
  /(तनाव|चिंता|फिक्र|उदास|अकेल|डिप्रेशन|अवसाद|घबराहट|घबरा|परेशान|नींद|नीन्द|थक|बेचैन|ओवरथिंक|सोचता|सोचती|मन\s*(भारी|नहीं\s*लग)|डर|भय|गुस्सा|दुख|दुःख|रोना|आत्मविश्वास)/,
  /\b(tanav|tanaav|chinta|fakar|fikr|dimag|man|sukoon|shanti|udaas|pareshan|sochna|ghabrahat|dam\s*ghut|dimag\s*shant|overthinking\s*ho\s*rahi|feeling\s*overwhelmed)\b/i,
];

// 9. Explicit Off-Topic Patterns
const OFF_TOPIC_PATTERNS = [
  /\b(code|coding|python|javascript|react|crypto|bitcoin|stocks?|shares?|trading|mutual\s*funds?|invest|tax|legal|court|lawyer|recipe|weather|medicine|dawa|tablets)\b/i,
];

const DEVANAGARI = /[\u0900-\u097F]/;

/** Test patterns against the raw text and a nukta-free copy (फ़ == फ, ख़ == ख). */
function matchesAny(patterns: RegExp[], text: string, plain: string): boolean {
  return patterns.some((pattern) => pattern.test(text) || pattern.test(plain));
}

function routeIntentEn(text: string, plain: string, isHi: boolean): AssistantResponse {

  // 1. SAFETY FIRST: Crisis & Acute Distress Guardrail (Strict priority)
  if (matchesAny(CRISIS_PATTERNS, text, plain)) {
    return {
      matchedIntent: "crisis",
      reply: isHi
        ? `कृपया जान लें कि इस भारी वक्त में आप अकेले नहीं हैं। आपकी सुरक्षा और आपका जीवन बहुत कीमती है।\n\nडॉ. शिवी गुप्ता के साथ फ़ोन पर बातचीत भावनात्मक सहारे और मार्गदर्शन के लिए है—यह **कोई आपातकालीन क्राइसिस हेल्पलाइन** या अस्पताल नहीं है।\n\nयदि आप बहुत अधिक तकलीफ़ में हैं या मन में हार मानने के विचार आ रहे हैं, तो कृपया अभी 24/7 उपलब्ध प्रमाणित हेल्पलाइन से बात करें:\n- **Tele-MANAS (भारत सरकार):** **14416** या **1800 891 4416** पर कॉल करें (निःशुल्क, 24x7)\n- **Vandrevala Foundation:** **9999 666 555** पर कॉल या WhatsApp करें (गोपनीय, 24x7)\n- **राष्ट्रीय आपातकालीन सेवा:** **112** पर कॉल करें या किसी विश्वसनीय व्यक्ति/नजदीकी अस्पताल से संपर्क करें।\n\nकृपया एक गहरी सांस लें और अभी इनमें से किसी हेल्पलाइन पर कॉल करें।`
        : `Please know that you do not have to carry this overwhelming weight alone right now. Your safety and your life matter deeply.

Phone consultations with Dr. Shivie Gupta offer personal emotional guidance and reflective dialogue—it is **NOT an emergency crisis hotline** or hospital psychiatric facility.

If you are hurting or having thoughts of giving up, compassionate, certified crisis professionals are available 24/7 without judgment:
- **Tele-MANAS (Govt. of India):** Call **14416** or **1800 891 4416** (Toll-Free, 24x7)
- **Vandrevala Foundation:** Call or WhatsApp **9999 666 555** (Confidential, 24x7)
- **National Emergency:** Call **112** or reach out to someone you trust or a nearby hospital.

Please take a gentle breath and reach out to one of these free helplines right now. They are ready to be with you.`,
      suggestedAction: {
        label: isHi ? "Tele-MANAS पर कॉल करें (14416)" : "Call Tele-MANAS (14416)",
        href: "tel:14416",
      },
      secondaryAction: {
        label: "Vandrevala (9999666555)",
        href: "tel:9999666555",
      },
    };
  }

  // 2. WARM GREETING: Gentle Welcome & Reassurance
  if (matchesAny(GREETING_PATTERNS, text, plain)) {
    return {
      matchedIntent: "greeting",
      reply: `Namaste. Welcome to this quiet, safe corner.

Whatever brought you here today, please take your time. There is no rush to explain everything or make immediate decisions. 

Dr. Shivie Gupta has spent over **35 years** listening with deep patience. All consultations happen strictly over telephone or WhatsApp voice calls, so you never have to be on camera or step outside your comfort zone.

*What has been sitting on your heart or mind lately?*

Whenever you feel comfortable, you can explore session details on [Services & Pricing](/services), read how others navigated their first steps on [Client Guide](/guide), or reach out with a gentle note on [Request a Voice Session](/connect).`,
      suggestedAction: {
        label: "Explore Session Ways",
        href: "/services",
      },
      secondaryAction: {
        label: "Gentle Inquiries (+91 96345 12156)",
        href: "tel:+919634512156",
      },
    };
  }

  // 3. HOW A VOICE CALL WORKS & PRIVACY & STARTING HESITATION
  if (matchesAny(HOW_IT_WORKS_PATTERNS, text, plain)) {
    return {
      matchedIntent: "how_it_works",
      reply: `It is completely natural to feel hesitant or uneasy before opening up to someone new—especially if you've never spoken to a counsellor before, or if you live with family and worry about being overheard.

Here is how quiet, protected care is shaped here:

- **Strictly Voice-Only:** You never need to turn on a webcam or worry about how you look or where you are sitting. Just a simple phone or WhatsApp audio call.
- **Privacy at Home:** Many clients speak while taking a gentle stroll on their terrace, sitting in a parked car, or using standard earphones while speaking in a whisper. Dr. Gupta listens just as attentively.
- **No Pressure to Be "Articulate":** You don't have to prepare notes or tell your story chronologically. Pauses, silence, and tears are welcomed with gentleness.

*What is one small question or worry you have about having your first conversation?*

Take all the time you need. You can read more about what happens during sessions on [Client Guide](/guide) or reach out softly whenever you feel ready.`,
      suggestedAction: {
        label: "Read Client Guide",
        href: "/guide",
      },
      secondaryAction: {
        label: "Learn About Dr. Shivie",
        href: "/about",
      },
    };
  }

  // 4. FAMILY, HOUSEHOLD & IN-LAWS COUNSELLING
  // Checked BEFORE couple so phrases like "husband's family / in-laws" route accurately
  if (matchesAny(FAMILY_PATTERNS, text, plain)) {
    return {
      matchedIntent: "family",
      reply: `Living in close quarters or navigating unspoken family expectations can feel deeply draining, especially when you feel caught between loyalty, tradition, and your own personal peace.

It takes immense emotional strength to hold a family together while trying to protect your own boundaries. Dr. Shivie Gupta brings over 35 years of grounded, compassionate perspective to Indian household dynamics and intergenerational conversations.

*When was the last time you felt truly heard at home without having to defend yourself?*
*What would peaceful coexistence look like for your heart right now?*

Whenever you and your family are ready to speak, **Family Voice Counselling** offers a neutral, patient space. You can read more on [Services & Pricing](/services) or leave a quiet note on [Request a Voice Session](/connect) when the time feels right.`,
      suggestedAction: {
        label: "Explore Family Guidance",
        href: "/services#services-list",
      },
      secondaryAction: {
        label: "Speak with Dr. Gupta",
        href: "tel:+919634512156",
      },
    };
  }

  // 5. COUPLE & RELATIONSHIP COUNSELLING
  if (matchesAny(COUPLE_PATTERNS, text, plain)) {
    return {
      matchedIntent: "couple",
      reply: `When distance, misunderstandings, or repeated arguments build up in a relationship, even small conversations can feel like walking on eggshells. Feeling disconnected from someone you love is one of the heaviest things to carry.

In relationship counselling, the goal isn't to assign blame or point fingers. It is about creating a calm, dignified voice space where both partners can finally hear what lies beneath the frustration.

*What is a feeling or need you wish your partner could understand without it turning into conflict?*

Whether you choose to speak together or start with individual clarity first, support is here whenever you feel ready. You can explore details on [Services & Pricing](/services) or send a soft inquiry on [Request a Voice Session](/connect).`,
      suggestedAction: {
        label: "Relationship Support",
        href: "/services#services-list",
      },
      secondaryAction: {
        label: "Soft WhatsApp Note",
        href: "https://wa.me/919634512156?text=Hello%20Dr.%20Shivie%20Gupta,%20I%20would%20like%20to%20learn%20more%20about%20couple%20guidance%20sessions.",
      },
    };
  }

  // 5b. TAROT CARD READING
  if (matchesAny(TAROT_PATTERNS, text, plain)) {
    return {
      matchedIntent: "tarot",
      reply: isHi
        ? `टैरो कार्ड रीडिंग अर्पिता गुप्ता करती हैं। इसका शुल्क बुकिंग से पहले बता दिया जाता है।\n\nबुकिंग के लिए आप फ़ोन या WhatsApp पर **+91 95750 04555** पर संपर्क कर सकते हैं, या [सेशन अनुरोध](/connect?service=tarot) भर सकते हैं।`
        : `**Tarot Card Reading** is offered by Arpita Gupta, as a reflective guidance conversation over phone. The fee is shared before you book.

To book, call or WhatsApp **+91 95750 04555**, or send a note on [Request a Voice Session](/connect?service=tarot).

*Is there a particular question or area of life you would like the reading to focus on?*`,
      suggestedAction: {
        label: isHi ? "टैरो के लिए अनुरोध करें" : "Request Tarot Reading",
        href: "/connect?service=tarot",
      },
      secondaryAction: {
        label: isHi ? "अर्पिता जी को कॉल करें (+91 95750 04555)" : "Call Arpita (+91 95750 04555)",
        href: "tel:+919575004555",
      },
    };
  }

  // 6. DISTANCE REIKI HEALING
  if (matchesAny(REIKI_PATTERNS, text, plain)) {
    return {
      matchedIntent: "reiki",
      reply: `Sometimes stress doesn't just sit in the mind—it settles into the physical body as tightness in the chest, a clenched jaw, or restless nights where calm feels out of reach.

**Distance Reiki** is offered by Dr. Shivie Gupta remotely only, as a 21-day package at ₹2,100, with 10 minutes of Reiki each day. It is a peaceful, meditative practice to help your nervous system gently reset.

*Where do you feel the tension settling in your body most right now?*

You are welcome to learn more on [Services & Pricing](/services) or inquire quietly on [Request a Voice Session](/connect) if this resonance calls to you.`,
      suggestedAction: {
        label: "Learn About Reiki",
        href: "/services#services-list",
      },
      secondaryAction: {
        label: "Quiet Inquiry",
        href: "/connect?service=reiki",
      },
    };
  }

  // 7. PRICING, TIMING & DIRECT CONTACT
  if (matchesAny(PRICING_FORMAT_PATTERNS, text, plain)) {
    return {
      matchedIntent: "pricing_format",
      reply: `Clear, open communication begins with transparent expectations, so you never have to wonder or worry about hidden costs.

**Consultation Offerings & Honorarium:**
- **Individual Voice Counselling:** ₹1,200 (50 mins) — personal stress, clarity, life transitions
- **Couple & Relationship Counselling:** ₹1,800 (60 mins) — marital harmony, communication repair
- **Family Counselling:** ₹2,200 (60 mins) — household understanding and parenting support
- **Distance Reiki:** ₹2,100 (21-day package, 10 min/day) — remote energetic relaxation
- **Tarot Card Reading:** fee shared before booking

**Consultation Hours:**
Monday to Saturday, 1:00 PM – 6:00 PM IST via private phone or WhatsApp voice call.

*Would you like to take your time reading through our [Client Guide](/guide), or is there a particular day or time of day when your space feels quietest?*

Whenever you are ready, you can submit your details at [Request a Voice Session](/connect) or reach out directly at **+91 96345 12156**.`,
      suggestedAction: {
        label: "View Client Guide",
        href: "/guide",
      },
      secondaryAction: {
        label: "Request a Voice Session",
        href: "/connect",
      },
    };
  }

  // 8. OFF-TOPIC & SCOPE GUARDRAIL
  if (matchesAny(OFF_TOPIC_PATTERNS, text, plain)) {
    return {
      matchedIntent: "off_topic",
      reply: `I am here specifically as a compassionate companion for Dr. Shivie Gupta's emotional counselling and personal guidance practice. I am unable to assist with technical, legal, financial, or medical prescription matters.

If you are carrying personal stress, navigating family conversations, or seeking a quiet, confidential space to talk, Dr. Gupta's voice practice is here for you.

*Is there an emotional challenge or session detail you would like to gently explore today?*

You can always review the sanctuary of services on [Services & Pricing](/services) or read answers on [Client Guide](/guide).`,
      suggestedAction: {
        label: "Explore Guidance Services",
        href: "/services",
      },
      secondaryAction: {
        label: "Read FAQs & Guide",
        href: "/guide",
      },
    };
  }

  // 9. INDIVIDUAL COUNSELLING & EMOTIONAL WELLBEING (Default Contextual Match)
  if (matchesAny(INDIVIDUAL_PATTERNS, text, plain)) {
    return {
      matchedIntent: "individual",
      reply: `Feeling overwhelmed, anxious, or mentally tired is deeply exhausting. When thoughts spin in circles, even getting through routine days can feel like wading through heavy water.

Please know that feeling this way does not mean you have failed or that you are weak. It simply means you have been holding things together on your own for a very long time.

*When did things start feeling this heavy for you?*
*What is one small burden you wish you didn't have to carry alone today?*

In **Individual Voice Counselling**, Dr. Shivie Gupta offers an unhurried, gentle space over phone to untangle these knots at your own pace. 

Whenever you are ready, you can explore session details on [Services & Pricing](/services), read through our [Client Guide](/guide), or leave a soft note on [Request a Voice Session](/connect).`,
      suggestedAction: {
        label: "Read Client Guide",
        href: "/guide",
      },
      secondaryAction: {
        label: "Request a Voice Session",
        href: "/connect?service=individual",
      },
    };
  }

  // Default fallback
  return {
    matchedIntent: "individual",
    variant: "fallback",
    reply: `Thank you for sharing that. It takes courage to put into words what you are experiencing, even in a small way.

In this sanctuary, there is no expectation for you to have everything figured out. Dr. Shivie Gupta brings 35 years of unhurried, empathetic voice consultations to help you find your footing again.

*What would feel most supportive or comforting for you right now?*

Whenever you feel inclined, you can explore the practice on [Services & Pricing](/services), read our gentle [Client Guide](/guide), or take a small step on [Request a Voice Session](/connect).`,
    suggestedAction: {
      label: "Explore Session Ways",
      href: "/services",
    },
    secondaryAction: {
      label: "Leave a Gentle Note",
      href: "/connect",
    },
  };
}


const PHONE_ACTION = { label: "फ़ोन करें (+91 96345 12156)", href: "tel:+919634512156" };

/** Hindi replies for every topic except crisis and tarot, which are localised inline above. */
const HI_RESPONSES: Record<string, AssistantResponse> = {
  greeting: {
    matchedIntent: "greeting",
    reply: `नमस्ते। इस शांत और सुरक्षित जगह में आपका स्वागत है।

आप जिस भी वजह से यहाँ आए हैं, कृपया अपना समय लीजिए। सब कुछ तुरंत समझाने या कोई फ़ैसला लेने की जल्दी नहीं है।

डॉ. शिवी गुप्ता ने **35 वर्षों** से अधिक समय तक पूरे धैर्य से लोगों को सुना है। सभी सेशन सिर्फ़ फ़ोन या WhatsApp वॉइस कॉल पर होते हैं, इसलिए कैमरे के सामने आने या घर से बाहर निकलने की ज़रूरत नहीं है।

*हाल में आपके मन में क्या चल रहा है?*

जब आप सहज हों, तो [सेवाएँ और शुल्क](/services) देख सकते हैं, [क्लाइंट गाइड](/guide) पढ़ सकते हैं, या [वॉइस सेशन का अनुरोध](/connect) भेज सकते हैं।`,
    suggestedAction: { label: "सेशन के तरीके देखें", href: "/services" },
    secondaryAction: PHONE_ACTION,
  },
  how_it_works: {
    matchedIntent: "how_it_works",
    reply: `किसी नए व्यक्ति से मन की बात कहने से पहले झिझक या घबराहट होना बिल्कुल स्वाभाविक है, खासकर अगर आपने पहले कभी काउंसलर से बात न की हो या आप परिवार के साथ रहते हों और सुने जाने की चिंता हो।

यहाँ बातचीत इस तरह सुरक्षित रखी जाती है:

- **सिर्फ़ आवाज़:** वेबकैम चालू करने या यह सोचने की ज़रूरत नहीं कि आप कैसे दिख रहे हैं या कहाँ बैठे हैं। बस एक सामान्य फ़ोन या WhatsApp ऑडियो कॉल।
- **घर पर निजता:** कई लोग छत पर टहलते हुए, खड़ी गाड़ी में बैठकर, या ईयरफ़ोन लगाकर धीमी आवाज़ में बात करते हैं। डॉ. गुप्ता उतने ही ध्यान से सुनती हैं।
- **अच्छे से बोलने का दबाव नहीं:** न नोट्स तैयार करने हैं, न कहानी क्रम से सुनानी है। रुकना, चुप रहना और आँसू आना, सब कुछ नरमी से स्वीकार किया जाता है।

*पहली बातचीत को लेकर आपके मन में सबसे छोटी चिंता या सवाल क्या है?*

आराम से सोचिए। सेशन में क्या होता है, यह [क्लाइंट गाइड](/guide) में पढ़ सकते हैं, या जब ठीक लगे तब संपर्क कर सकते हैं।`,
    suggestedAction: { label: "क्लाइंट गाइड पढ़ें", href: "/guide" },
    secondaryAction: { label: "डॉ. शिवी के बारे में जानें", href: "/about" },
  },
  family: {
    matchedIntent: "family",
    reply: `एक ही छत के नीचे रहते हुए या अनकही पारिवारिक उम्मीदों के बीच चलना बहुत थका देने वाला हो सकता है, खासकर जब आप रिश्तों, परंपरा और अपनी मन की शांति के बीच फँसा हुआ महसूस करें।

परिवार को जोड़े रखते हुए अपनी सीमाओं की रक्षा करने में बहुत भावनात्मक ताकत लगती है। डॉ. शिवी गुप्ता के पास भारतीय परिवारों और पीढ़ियों के बीच की बातचीत की **35 वर्षों** से अधिक की समझ है।

*घर में आख़िरी बार आपको कब लगा कि आपको बिना सफ़ाई दिए सुना गया?*
*आपके मन के लिए शांतिपूर्ण साथ रहना कैसा दिखेगा?*

जब आप और आपका परिवार बात करने के लिए तैयार हों, **फ़ैमिली वॉइस काउंसलिंग** एक निष्पक्ष और धैर्यवान जगह देती है। [सेवाएँ और शुल्क](/services) पर और पढ़ सकते हैं, या सही समय लगे तब [वॉइस सेशन का अनुरोध](/connect) भेज सकते हैं।`,
    suggestedAction: { label: "फ़ैमिली काउंसलिंग देखें", href: "/services#services-list" },
    secondaryAction: { label: "डॉ. गुप्ता से बात करें", href: "tel:+919634512156" },
  },
  couple: {
    matchedIntent: "couple",
    reply: `जब रिश्ते में दूरी, गलतफ़हमियाँ या बार-बार की बहस जमा हो जाती है, तो छोटी बातचीत भी काँटों पर चलने जैसी लगने लगती है। जिससे आप प्यार करते हैं, उससे दूर महसूस करना सबसे भारी बातों में से एक है।

रिश्तों की काउंसलिंग में मकसद किसी को दोषी ठहराना नहीं है। मकसद एक शांत और सम्मानजनक जगह बनाना है जहाँ दोनों लोग झुंझलाहट के पीछे की बात सुन सकें।

*आप कौन-सी भावना या ज़रूरत चाहते हैं कि आपका साथी बिना झगड़े के समझ ले?*

चाहे आप साथ में बात करें या पहले अकेले अपनी स्पष्टता से शुरू करें, मदद यहाँ है। [सेवाएँ और शुल्क](/services) देखें या [वॉइस सेशन का अनुरोध](/connect) भेजें।`,
    suggestedAction: { label: "रिश्तों में सहारा", href: "/services#services-list" },
    secondaryAction: {
      label: "WhatsApp पर हल्का संदेश",
      href: "https://wa.me/919634512156?text=%E0%A4%A8%E0%A4%AE%E0%A4%B8%E0%A5%8D%E0%A4%A4%E0%A5%87%20%E0%A4%A1%E0%A5%89.%20%E0%A4%B6%E0%A4%BF%E0%A4%B5%E0%A5%80%20%E0%A4%97%E0%A5%81%E0%A4%AA%E0%A5%8D%E0%A4%A4%E0%A4%BE%2C%20%E0%A4%AE%E0%A5%88%E0%A4%82%20%E0%A4%95%E0%A4%AA%E0%A4%B2%20%E0%A4%95%E0%A4%BE%E0%A4%89%E0%A4%82%E0%A4%B8%E0%A4%B2%E0%A4%BF%E0%A4%82%E0%A4%97%20%E0%A4%95%E0%A5%87%20%E0%A4%AC%E0%A4%BE%E0%A4%B0%E0%A5%87%20%E0%A4%AE%E0%A5%87%E0%A4%82%20%E0%A4%9C%E0%A4%BE%E0%A4%A8%E0%A4%A8%E0%A4%BE%20%E0%A4%9A%E0%A4%BE%E0%A4%B9%E0%A4%A4%E0%A4%BE%2F%E0%A4%9A%E0%A4%BE%E0%A4%B9%E0%A4%A4%E0%A5%80%20%E0%A4%B9%E0%A5%82%E0%A4%81%E0%A5%A4",
    },
  },
  reiki: {
    matchedIntent: "reiki",
    reply: `कभी-कभी तनाव सिर्फ़ मन में नहीं रहता। वह शरीर में सीने की जकड़न, कसे हुए जबड़े या ऐसी बेचैन रातों के रूप में बैठ जाता है जब सुकून पहुँच से बाहर लगता है।

**डिस्टेंस रेकी** डॉ. शिवी गुप्ता केवल दूर से करती हैं। यह 21 दिनों का पैकेज है, ₹2,100 में, जिसमें रोज़ 10 मिनट रेकी दी जाती है। यह एक शांत, ध्यान जैसी पद्धति है जो आपके तंत्रिका तंत्र को धीरे-धीरे सहज होने में मदद करती है।

*इस समय आपके शरीर में तनाव सबसे ज़्यादा कहाँ महसूस होता है?*

[सेवाएँ और शुल्क](/services) पर और जान सकते हैं, या अगर यह आपको सही लगे तो [वॉइस सेशन का अनुरोध](/connect) में चुपचाप पूछ सकते हैं।`,
    suggestedAction: { label: "रेकी के बारे में जानें", href: "/services#services-list" },
    secondaryAction: { label: "रेकी के लिए पूछें", href: "/connect?service=reiki" },
  },
  pricing_format: {
    matchedIntent: "pricing_format",
    reply: `साफ़ और खुली बातचीत की शुरुआत पारदर्शी अपेक्षाओं से होती है, ताकि आपको छिपे खर्चों की चिंता न हो।

**सेवाएँ और शुल्क:**
- **इंडिविजुअल वॉइस काउंसलिंग:** ₹1,200 (50 मिनट): व्यक्तिगत तनाव, स्पष्टता, जीवन के बदलाव
- **कपल और रिलेशनशिप काउंसलिंग:** ₹1,800 (60 मिनट): वैवाहिक सामंजस्य, संवाद सुधार
- **फ़ैमिली काउंसलिंग:** ₹2,200 (60 मिनट): घर में आपसी समझ और पालन-पोषण में सहारा
- **डिस्टेंस रेकी:** ₹2,100 (21 दिनों का पैकेज, रोज़ 10 मिनट): दूर से शांति और विश्राम
- **टैरो कार्ड रीडिंग:** शुल्क बुकिंग से पहले बता दिया जाता है

**परामर्श का समय:**
सोमवार से शनिवार, दोपहर 1:00 से शाम 6:00 बजे (IST), निजी फ़ोन या WhatsApp वॉइस कॉल पर।

*क्या आप [क्लाइंट गाइड](/guide) पढ़ना चाहेंगे, या किसी ख़ास दिन या समय पर आपका माहौल सबसे शांत रहता है?*

जब तैयार हों, [वॉइस सेशन का अनुरोध](/connect) भेज सकते हैं या सीधे **+91 96345 12156** पर संपर्क कर सकते हैं।`,
    suggestedAction: { label: "क्लाइंट गाइड देखें", href: "/guide" },
    secondaryAction: { label: "वॉइस सेशन का अनुरोध", href: "/connect" },
  },
  off_topic: {
    matchedIntent: "off_topic",
    reply: `मैं यहाँ विशेष रूप से डॉ. शिवी गुप्ता के भावनात्मक काउंसलिंग और व्यक्तिगत मार्गदर्शन के लिए साथी की तरह हूँ। तकनीकी, कानूनी, वित्तीय या दवा से जुड़े सवालों में मैं मदद नहीं कर सकती।

अगर आप व्यक्तिगत तनाव से गुज़र रहे हैं, परिवार में बातचीत सँभाल रहे हैं, या बात करने के लिए एक शांत और गोपनीय जगह चाहते हैं, तो डॉ. गुप्ता की वॉइस प्रैक्टिस आपके लिए है।

*क्या कोई भावनात्मक चुनौती या सेशन की बात है जिसे आप आज धीरे से टटोलना चाहेंगे?*

[सेवाएँ और शुल्क](/services) देख सकते हैं या [क्लाइंट गाइड](/guide) में जवाब पढ़ सकते हैं।`,
    suggestedAction: { label: "काउंसलिंग सेवाएँ देखें", href: "/services" },
    secondaryAction: { label: "गाइड और सवाल-जवाब", href: "/guide" },
  },
  individual: {
    matchedIntent: "individual",
    reply: `बोझिल, चिंतित या मानसिक रूप से थका हुआ महसूस करना बहुत थका देता है। जब विचार गोल-गोल घूमते हैं, तो रोज़ के काम भी भारी पानी में चलने जैसे लगते हैं।

कृपया जानिए कि ऐसा महसूस करने का मतलब यह नहीं कि आप हार गए हैं या कमज़ोर हैं। इसका मतलब बस इतना है कि आप बहुत समय से सब कुछ अकेले सँभाल रहे हैं।

*यह सब कब से इतना भारी लगने लगा?*
*आज कौन-सा एक छोटा बोझ है जिसे आप अकेले नहीं उठाना चाहते?*

**इंडिविजुअल वॉइस काउंसलिंग** में डॉ. शिवी गुप्ता फ़ोन पर बिना जल्दबाज़ी के एक कोमल जगह देती हैं, जहाँ आप अपनी गति से इन उलझनों को सुलझा सकते हैं।

जब आप तैयार हों, [सेवाएँ और शुल्क](/services) देखें, [क्लाइंट गाइड](/guide) पढ़ें, या [वॉइस सेशन का अनुरोध](/connect) भेजें।`,
    suggestedAction: { label: "सेशन के तरीके देखें", href: "/services" },
    secondaryAction: { label: "धीरे से संदेश भेजें", href: "/connect?service=individual" },
  },
  fallback: {
    matchedIntent: "individual",
    variant: "fallback",
    reply: `अपनी बात साझा करने के लिए धन्यवाद। जो आप महसूस कर रहे हैं, उसे थोड़े शब्दों में भी कहना हिम्मत का काम है।

इस जगह में आपसे सब कुछ समझा हुआ होने की उम्मीद नहीं है। डॉ. शिवी गुप्ता **35 वर्षों** के अनुभव के साथ बिना जल्दबाज़ी, संवेदनशीलता से फ़ोन पर आपका साथ देती हैं ताकि आप फिर से अपने पैरों पर खड़े हो सकें।

*अभी आपको सबसे ज़्यादा क्या सहारा या सुकून देगा?*

जब मन करे, [सेवाएँ और शुल्क](/services) देख सकते हैं, [क्लाइंट गाइड](/guide) पढ़ सकते हैं, या [वॉइस सेशन का अनुरोध](/connect) भेज सकते हैं।`,
    suggestedAction: { label: "सेशन के तरीके देखें", href: "/services" },
    secondaryAction: { label: "धीरे से संदेश भेजें", href: "/connect" },
  },
};

/**
 * Routes a message to a reply. Hindi is used when the site is in Hindi or when the
 * visitor types Devanagari, so Hindi speakers always get Hindi replies.
 */
export function routeIntent(userInput: string, lang: "en" | "hi" = "en"): AssistantResponse {
  const text = userInput.trim();
  const plain = text.normalize("NFC").replace(/\u093C/g, "");
  const isHi = lang === "hi" || DEVANAGARI.test(text);

  const response = routeIntentEn(text, plain, isHi);
  if (!isHi || response.matchedIntent === "crisis" || response.matchedIntent === "tarot") {
    return response;
  }
  return HI_RESPONSES[response.variant === "fallback" ? "fallback" : response.matchedIntent] ?? response;
}
