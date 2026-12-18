# Flow script authoring guide

One JSON per reel: `{ topic, pillar, topPill, bottomPill, scenePrompts[5], beats[4] }`.
`python3 scripts/flow/validate_scripts.py data/flow-scripts/<batch>` enforces the hard rules below
(the factory runs it before spending any Colab time).

## Shape (24-28s at Hindi Companion, speed 0.88, about 11.6 raw chars/s)

| Beat | Job | Length |
|---|---|---|
| 1 hook | One relatable tension or surprising everyday contrast. Lands in the first 3s. | at most 75 chars, one sentence |
| 2 story | Why it happens, in plain words. One idea. | 1-2 short sentences |
| 3 examples | One tiny action the viewer can do today. Reiki scripts say it is relaxation, not treatment. | 1-2 sentences |
| 4 cta | Fixed template, pillar-specific lead. | see below |

Raw narration total: **260-345 characters** (including the CTA).

CTA template (the only place contact details appear; the end card repeats them on screen):
`<lead> डॉ. शिवी गुप्ता से shiviehealing.com या +91 96345 12156। Tele-MANAS 14416 भी उपलब्ध।`
Lead: `रेकी सेशन के लिए` (reiki) or `गोपनीय वॉइस काउंसलिंग के लिए` (counselling). A different lead is fine
(`पहली बातचीत के लिए`, `यह अभ्यास सीखने के लिए`) as long as the pillar word stays.

## Hook patterns that hold attention (rotate them, do not repeat one in a batch)

1. **Relatable tension question**: "रात को लेटते ही दिमाग़ क्यों दौड़ने लगता है?"
2. **Surprising everyday contrast**: "थककर भी नींद क्यों नहीं आती?" / "आराम करने में अपराधबोध क्यों होता है?"
3. **Naming the unspoken**: "भीड़ में भी अकेलापन क्यों लगता है?"
4. **Small-moment scene**: "फ़ोन उठाया था एक मिनट के लिए, और घंटा निकल गया।"
5. **Myth flip** (Reiki): "रेकी के बारे में सबसे बड़ी ग़लतफ़हमी क्या है?"
6. **Seasonal tie-in** (December): year-end tiredness, resolution pressure, wedding-season questions, festival hosting.

Avoid: greetings ("नमस्ते", "दोस्तों"), "आज हम बात करेंगे", the same first word in more than a third of a batch.

## Captions

Captions are chunked automatically into 2-5 word phrases and cut crisply (no cross-fade), so write short clauses
with a natural breath. Put 1-2 keywords per beat in `captions[].highlightWords`; only the first two matching words
in a chunk are coloured. No digits, URLs or contact text in beats 1-3 (the end card carries them).

## Safety and brand (errors in the validator)

- Reiki = relaxation / self-care practice. Never treatment, cure, or a substitute for a doctor. Say "इलाज नहीं" in beat 3 or 4.
- Counselling = confidential, voice-only (individual, couple, family). No outcome promises, no diagnoses.
- No guarantee or cure wording (ठीक हो जाएगा, गारंटी, बीमारी दूर, चमत्कार, 100%).
- Tele-MANAS 14416 is non-emergency guidance only.
- Neutral address: avoid gendered plural verbs aimed at the viewer ("थक गए हैं"); prefer "थकान महसूस होती है".
- New contact details only: shiviehealing.com, +91 96345 12156, contact@shiviehealing.com.

## scenePrompts (5 per script, English, for SDXL)

Painterly editorial illustration, warm sage/terracotta/teal palette, one Indian woman (or the couple/family the topic needs)
in a believable room. Keep the same character and outfit across the five prompts of one script. Beat 1-2: tension.
Beat 3: the small action. Final prompt: a calm, warm payoff (it sits behind the end card, so keep the lower half uncluttered).
Never ask for text, logos or captions inside the image.
