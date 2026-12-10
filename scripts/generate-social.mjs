#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SPEC_PATH = path.join(ROOT, 'output', 'reel-spec.json');
const OUT_PATH = path.join(ROOT, 'output', 'social-publish.txt');

export function generateSocialPublish(specPath = SPEC_PATH, outPath = OUT_PATH) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const topic = (spec.topic || 'मन की शांति और संवाद').trim();
  const pillar = (spec.pillar || 'counselling').toLowerCase();
  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  const leadBeat =
    beats.find((b) => b?.text || b?.line || b?.caption)?.text ||
    beats.find((b) => b?.line)?.line ||
    beats.find((b) => b?.caption)?.caption ||
    '';

  const isReikiPillar = /reiki|energy|healing|chakra|ऊर्जा|रेकी/.test(pillar);
  const isDistressTopic = /counselling|counseling|distress|anxiety|stress|depression|grief|relationship|family|couple|mental|मानसिक|तनाव|चिंता|रिश्ते|परामर्श/.test(
    `${pillar} ${topic}`,
  );

  const ytTitle = `${topic} | डॉ. शिवी गुप्ता - Dr. Shivie Gupta #Shorts`.slice(0, 70);
  const hookLine = leadBeat
    ? `${topic} — ${leadBeat}`
    : `${topic} — समझें मन की बात और भावनात्मक संतुलन का सरल रास्ता।`;

  const pillarFocus = isReikiPillar
    ? 'गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family) के साथ वैकल्पिक Reiki ऊर्जा संतुलन।'
    : 'गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family) और समग्र मानसिक सहयोग — वैकल्पिक Reiki के साथ।';

  const teleManasNotice = isDistressTopic
    ? 'नोट: यह जानकारी जागरूकता के लिए है, आपातकालीन चिकित्सा सहायता नहीं। यदि आप या आपका कोई अपना गंभीर मानसिक संकट में है, तो कृपया Tele-MANAS हेल्पलाइन 14416 (24x7, भारत) पर कॉल करें।'
    : '';

  const ytTags = isReikiPillar
    ? '#Shorts, #DrShivieGupta, #DrShivieGupta, #ReikiHealing, #EmotionalWellness, #Hindi'
    : '#Shorts, #DrShivieGupta, #DrShivieGupta, #MentalHealthHindi, #Counselling, #Hindi';

  const igHashtags = isReikiPillar
    ? '#DrShivieGupta #DrShivieGupta #ReikiIndia #EmotionalBalance #VoiceCounselling #MindfulLiving'
    : '#DrShivieGupta #DrShivieGupta #MentalWellnessIndia #ConfidentialCounselling #FamilyCounselling #HindiWellness';

  const content = [
    `=== YOUTUBE SHORTS ===`,
    `Title: ${ytTitle}`,
    `Description:`,
    hookLine,
    ``,
    `डॉ. शिवी गुप्ता — Dr. Shivie Gupta`,
    pillarFocus,
    `कॉल / अपॉइंटमेंट: +91 98378 91692 (सोम–शनि, सुबह 10 बजे – शाम 7 बजे IST)`,
    ...(teleManasNotice ? ['', teleManasNotice] : []),
    `Tags: ${ytTags}`,
    ``,
    `=== INSTAGRAM REELS ===`,
    `Caption:`,
    `${topic} ✨`,
    leadBeat || `मन की उलझन को शांत संवाद और सही मार्गदर्शन से सुलझाया जा सकता है।`,
    ``,
    `डॉ. शिवी गुप्ता में Dr. Shivie Gupta के साथ:`,
    `• गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family)`,
    `• वैकल्पिक Reiki से भावनात्मक और ऊर्जा संतुलन`,
    `📞 +91 98378 91692 (Mon–Sat, 10 AM – 7 PM IST)`,
    ...(teleManasNotice ? ['', teleManasNotice] : []),
    ``,
    `Hashtags: ${igHashtags}`,
  ].join('\n');

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content);
  return outPath;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`Generated ${generateSocialPublish()}`);
}
