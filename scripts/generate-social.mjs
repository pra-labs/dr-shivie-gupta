#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFlags, resolveRunDir, atomicWriteFile } from './lib/common.mjs';

const LEGACY_DIR = path.join(process.cwd(), 'output');
const SPEC_PATH = path.join(LEGACY_DIR, 'reel-spec.json');
const OUT_PATH = path.join(LEGACY_DIR, 'social-publish.txt');
const HASHTAG_BRAND = '#DrShivieGupta';
const YT_SUFFIX = ' | डॉ. शिवी गुप्ता - Dr. Shivie Gupta #Shorts';

/** Cut at the last word boundary within max chars (never mid-word). */
export function truncateAtWord(str, max) {
  const s = String(str || '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const idx = cut.lastIndexOf(' ');
  return (idx > 0 ? cut.slice(0, idx) : s.slice(0, max)).replace(/[\s,;:—-]+$/u, '');
}

/** Tags with the brand hashtag listed once, order preserved. */
function dedupeTags(tags) {
  const seen = new Set();
  return tags.filter((t) => {
    const key = t.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function generateSocialPublish(specPath = SPEC_PATH, outPath = OUT_PATH) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const topic = (spec.topic || 'मन की शांति और संवाद').trim();
  const pillar = String(spec.pillar || 'counselling').toLowerCase();
  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  const leadBeat = String(beats[0]?.narration || '').trim();

  const isReikiPillar = /reiki|energy|healing|chakra|ऊर्जा|रेकी/.test(pillar);
  const isDistressTopic = /counselling|counseling|distress|anxiety|stress|depression|grief|relationship|family|couple|mental|मानसिक|तनाव|चिंता|रिश्ते|परामर्श/.test(
    `${pillar} ${topic}`,
  );

  const ytTitle = `${truncateAtWord(topic, 70 - YT_SUFFIX.length)}${YT_SUFFIX}`;
  const hookLine = leadBeat
    ? `${topic} — ${leadBeat}`
    : `${topic} — समझें मन की बात और भावनात्मक संतुलन का सरल रास्ता।`;

  const pillarFocus = isReikiPillar
    ? 'गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family) के साथ वैकल्पिक Reiki ऊर्जा संतुलन।'
    : 'गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family) और समग्र मानसिक सहयोग — वैकल्पिक Reiki के साथ।';

  const teleManasNotice = isDistressTopic
    ? 'नोट: यह जानकारी जागरूकता के लिए है, आपातकालीन चिकित्सा सहायता नहीं। यदि आप या आपका कोई अपना गंभीर मानसिक संकट में है, तो कृपया Tele-MANAS हेल्पलाइन 14416 (24x7, भारत) पर कॉल करें।'
    : '';

  const ytTags = dedupeTags(
    isReikiPillar
      ? [HASHTAG_BRAND, '#Shorts', '#ReikiHealing', '#EmotionalWellness', '#Hindi']
      : [HASHTAG_BRAND, '#Shorts', '#MentalHealthHindi', '#Counselling', '#Hindi'],
  );

  const igHashtags = dedupeTags(
    isReikiPillar
      ? [HASHTAG_BRAND, '#ReikiIndia', '#EmotionalBalance', '#VoiceCounselling', '#MindfulLiving']
      : [HASHTAG_BRAND, '#MentalWellnessIndia', '#ConfidentialCounselling', '#FamilyCounselling', '#HindiWellness'],
  );

  const content = [
    `=== YOUTUBE SHORTS ===`,
    `Title: ${ytTitle}`,
    `Description:`,
    hookLine,
    ``,
    `डॉ. शिवी गुप्ता — Dr. Shivie Gupta`,
    pillarFocus,
    `कॉल / अपॉइंटमेंट: +91 96345 12156 (सोम–शनि, दोपहर 1 बजे – शाम 6 बजे IST)`,
    `वेबसाइट: shiviehealing.com`,
    `ईमेल: contact@shiviehealing.com`,
    ...(teleManasNotice ? ['', teleManasNotice] : []),
    `Tags: ${ytTags.join(', ')}`,
    ``,
    `=== INSTAGRAM REELS ===`,
    `Caption:`,
    `${topic} ✨`,
    leadBeat || `मन की उलझन को शांत संवाद और सही मार्गदर्शन से सुलझाया जा सकता है।`,
    ``,
    `डॉ. शिवी गुप्ता में Dr. Shivie Gupta के साथ:`,
    `• गोपनीय वॉइस-ओनली काउंसलिंग (Individual, Couple, Family)`,
    `• वैकल्पिक Reiki से भावनात्मक और ऊर्जा संतुलन`,
    `📞 +91 96345 12156 (Mon–Sat, 1 PM – 6 PM IST)`,
    `Website: shiviehealing.com`,
    `Email: contact@shiviehealing.com`,
    ...(teleManasNotice ? ['', teleManasNotice] : []),
    ``,
    `Hashtags: ${igHashtags.join(' ')}`,
  ].join('\n');

  atomicWriteFile(outPath, content);
  return outPath;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const flags = parseFlags(process.argv.slice(2));
  const hasRunDir = Boolean(flags['out-dir'] || process.env.RUN_DIR);
  const dir = hasRunDir ? resolveRunDir(flags) : LEGACY_DIR;
  console.log(`Generated ${generateSocialPublish(path.join(dir, 'reel-spec.json'), path.join(dir, 'social-publish.txt'))}`);
}
