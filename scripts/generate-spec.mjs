#!/usr/bin/env node
import crypto from 'node:crypto';
import path from 'node:path';
import {
  PILLARS,
  atomicWriteJson,
  isMulank6Topic,
  jaccard,
  loadPriorSpecs,
  parseFlags,
  resolveRunDir,
  scanBanned,
} from './lib/common.mjs';

const OLLAMA_BASE = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma4:12b-mcp';
const MODEL_CHAIN = [...new Set([OLLAMA_MODEL, 'gemma4:12b-mcp', 'gemma4:12b'])];
const OLLAMA_TIMEOUT_MS = 240000;
const OLLAMA_RETRIES = 2; // retries per model after the first attempt
const OVERLAP_LIMIT = 0.6;
const BODY_OVERLAP_LIMIT = 0.5;
const PRIOR_AVOID_COUNT = 15;
const TARGET_DURATION_SEC = 26;
const MIN_DURATION_SEC = 22;
const MAX_DURATION_SEC = 30;

const VALID_BEAT_TYPES = ['hook', 'story', 'examples', 'cta'];
const VALID_SCENE_TYPES = new Set([
  'night_mountains',
  'heart_halves',
  'umbrella_rain',
  'silhouette_talk',
  'calendar_cta',
  'comment_cta',
  'tarot_lantern',
  'mythology_waves',
  'reiki_lotus',
  'astrology_orbit',
]);

const PILLAR_DEFAULT_TOPIC = {
  numerology: 'Mulank and Birth Date Numbers',
  reiki: 'Reiki for Calm and Rest',
  tarot: 'Tarot as Self-Reflection',
  astrology: 'Vedic Astrology and Inner Balance',
  mythology: 'Mythology Lessons for Daily Life',
  counselling: 'Confidential Voice Counselling',
};

const PILLAR_DEFAULT_PILLS = {
  numerology: ['अंक ज्योतिष', 'जन्म तारीख • अंक'],
  reiki: ['रेकी विश्राम', 'Stillness • Breath'],
  tarot: ['टैरो कार्ड', 'आत्म-चिंतन'],
  astrology: ['ज्योतिष', 'ग्रह • मन • संतुलन'],
  mythology: ['पौराणिक कथा', 'सीख • धैर्य'],
  counselling: ['डॉ. शिवी गुप्ता', 'Voice Counselling'],
};

const PILLAR_SCENES = {
  numerology: ['astrology_orbit', 'night_mountains', 'calendar_cta'],
  reiki: ['reiki_lotus', 'reiki_lotus', 'heart_halves'],
  tarot: ['tarot_lantern', 'tarot_lantern', 'silhouette_talk'],
  astrology: ['astrology_orbit', 'night_mountains', 'heart_halves'],
  mythology: ['mythology_waves', 'mythology_waves', 'silhouette_talk'],
  counselling: ['silhouette_talk', 'heart_halves', 'umbrella_rain'],
};

const PILLAR_BRIEF = {
  numerology:
    'अंक ज्योतिष (numerology): केवल आत्म-चिंतन और जागरूकता के लिए; भविष्यवाणी या गारंटी नहीं। विषय में बताए अंक/मूलांक के अलावा कोई और मूलांक न दें।',
  reiki: 'रेकी: वैकल्पिक, सहायक विश्राम अभ्यास; चिकित्सा का विकल्प नहीं, कोई इलाज का दावा नहीं।',
  tarot: 'टैरो: आत्म-चिंतन का साधन; भविष्य की निश्चित भविष्यवाणी या डर नहीं।',
  astrology: 'वैदिक ज्योतिष: परंपरा और आत्म-चिंतन के रूप में; डर या निश्चित परिणाम का दावा नहीं।',
  mythology: 'पौराणिक कथा: कथा का सार और आज के जीवन की सीख; धार्मिक विवाद नहीं।',
  counselling: 'गोपनीय वॉइस-ओनली काउंसलिंग (व्यक्तिगत, कपल, परिवार); यह जानकारी आपातकालीन सहायता नहीं है।',
};

function parseArgs(argv) {
  const flags = parseFlags(argv);
  const pillarRaw = typeof flags.pillar === 'string' ? flags.pillar.trim().toLowerCase() : '';
  if (pillarRaw && !PILLARS.includes(pillarRaw)) {
    throw new Error(`Invalid --pillar "${pillarRaw}". Must be one of: ${PILLARS.join(', ')}`);
  }
  const topicRaw = typeof flags.topic === 'string' ? flags.topic.trim() : '';
  if (!topicRaw && !pillarRaw) {
    throw new Error('Pass --topic "<topic>" and/or --pillar <pillar>. (No implicit Mulank 6 default.)');
  }
  const pillar = pillarRaw || inferPillar(topicRaw);
  const topic = topicRaw || PILLAR_DEFAULT_TOPIC[pillar];
  const angle = typeof flags.angle === 'string' ? flags.angle.trim() : '';
  return { topic, pillar, angle, runDir: resolveRunDir(flags) };
}

/** Word-aware term test (no substring matches such as 'star' in 'start'). */
function hasTerm(text, re) {
  return re.test(String(text || '').toLowerCase());
}
const W = (body) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${body})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');

function inferPillar(topic) {
  const t = String(topic || '');
  if (hasTerm(t, W('mulank|मूलांक|numerology|अंक ज्योतिष'))) return 'numerology';
  if (hasTerm(t, W('reiki|रेकी|gokai|chakra|somatic|nervous'))) return 'reiki';
  if (hasTerm(t, W('tarot|टैरो|hermit|temperance|arcana'))) return 'tarot';
  if (hasTerm(t, W('astrology|ज्योतिष|moon|chandra|shani|rahu|ketu|graha|planet'))) return 'astrology';
  if (hasTerm(t, W('myth|mythology|पौराणिक|samudra|manthan|arjuna|gandhari|dhritarashtra|karna|nachiketa|yama|mahabharat|ramayan'))) return 'mythology';
  return 'counselling';
}

function getPillarFallback(topic, pillar) {
  const t = String(topic || '').toLowerCase();
  const p = pillar || inferPillar(topic);

  if (p === 'counselling') {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'डॉ. शिवी गुप्ता',
      bottomPill: 'Voice Counselling',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'silhouette_talk',
          calloutPill: 'गोपनीय फ़ोन परामर्श',
          narration: 'जब मन की बात कहने के लिए सुरक्षित जगह न मिले, तो क्या होता है?',
          captions: [
            { text: 'सुरक्षित जगह न मिले', highlightWords: ['सुरक्षित'] },
            { text: 'तो क्या होता है?', highlightWords: ['क्या'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'heart_halves',
          calloutPill: 'डॉ. शिवी गुप्ता',
          narration: 'डॉ. शिवी गुप्ता के साथ शांत, गोपनीय फ़ोन परामर्श एक सहज जगह देता है।',
          captions: [
            { text: 'गोपनीय फ़ोन परामर्श', highlightWords: ['गोपनीय'] },
            { text: 'एक सहज जगह', highlightWords: ['सहज'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'reiki_lotus',
          calloutPill: 'बिना कैमरे का दबाव',
          narration: 'व्यक्तिगत, कपल या परिवार—बिना कैमरे के दबाव के अपनी बात कह पाना राहत देता है।',
          captions: [
            { text: 'बिना कैमरे के', highlightWords: ['कैमरे'] },
            { text: 'राहत देता है', highlightWords: ['राहत'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'आपातकाल में Tele-MANAS 14416',
          narration: 'क्या आपको भी एक शांत, बिना फ़ैसले वाली बातचीत की ज़रूरत महसूस होती है? कमेंट में साझा करें।',
          captions: [
            { text: 'शांत बातचीत की ज़रूरत', highlightWords: ['शांत'] },
            { text: 'कमेंट में साझा करें', highlightWords: ['कमेंट'] },
          ],
        },
      ],
    };
  }

  if (p === 'numerology' && hasTerm(t, W('mulank\\s*1|मूलांक\\s*1|leadership'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'मूलांक 1',
      bottomPill: '1 • 10 • 19 • 28',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'astrology_orbit',
          calloutPill: '1 • 10 • 19 • 28',
          narration: '1, 10, 19 या 28 को जन्मे हो? यह नेतृत्व और अकेलेपन का सच जानिए।',
          captions: [
            { text: '1, 10, 19, 28?', highlightWords: ['1,', '10,', '19,', '28?'] },
            { text: 'नेतृत्व का सच', highlightWords: ['नेतृत्व'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'night_mountains',
          calloutPill: 'सूर्य की ऊर्जा',
          narration: 'मूलांक 1 सूर्य से जुड़ा है—आत्मविश्वास, स्वतंत्र सोच और आगे बढ़ने की ऊर्जा।',
          captions: [
            { text: 'सूर्य की ऊर्जा', highlightWords: ['सूर्य'] },
            { text: 'स्वतंत्र सोच', highlightWords: ['स्वतंत्र'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'silhouette_talk',
          calloutPill: 'जिम्मेदारी और अकेलापन',
          narration: 'पहली—हर मुश्किल में खुद आगे खड़े रहना। दूसरी—अक्सर भीतर से अकेला महसूस करना।',
          captions: [
            { text: 'खुद आगे रहना', highlightWords: ['आगे'] },
            { text: 'भीतर का अकेलापन', highlightWords: ['अकेलापन'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में अपनी तारीख लिखो—1, 10, 19 या 28!',
          captions: [
            { text: 'कमेंट में लिखो', highlightWords: ['कमेंट'] },
            { text: '1 • 10 • 19 • 28', highlightWords: ['1', '10', '19', '28'] },
          ],
        },
      ],
    };
  }

  if (p === 'mythology' && hasTerm(t, W('nachiketa|yama|नचिकेता|यम'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'कठोपनिषद प्रसंग',
      bottomPill: 'नचिकेता • जिज्ञासा',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'tarot_lantern',
          calloutPill: 'नचिकेता का प्रश्न',
          narration: 'एक जिज्ञासु शिष्य का प्रश्न आज भी हमें क्या सिखाता है?',
          captions: [
            { text: 'एक जिज्ञासु प्रश्न', highlightWords: ['प्रश्न'] },
            { text: 'नचिकेता की सीख', highlightWords: ['नचिकेता'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'mythology_waves',
          calloutPill: 'सत्य की खोज',
          narration: 'नचिकेता ने यमराज से धन नहीं, बल्कि जीवन के गहरे सत्य को समझने का वरदान मांगा।',
          captions: [
            { text: 'धन नहीं मांगा', highlightWords: ['धन'] },
            { text: 'सत्य की खोज', highlightWords: ['सत्य'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'silhouette_talk',
          calloutPill: 'सही सवाल की ताकत',
          narration: 'जब हम शांत होकर सही सवाल पूछते हैं, तो कठिन से कठिन उलझन भी सुलझने लगती है।',
          captions: [
            { text: 'सही सवाल पूछें', highlightWords: ['सवाल'] },
            { text: 'उलझन सुलझती है', highlightWords: ['सुलझती'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में लिखें—आज आपके मन में सबसे बड़ा सवाल क्या है?',
          captions: [
            { text: 'कमेंट में लिखें', highlightWords: ['कमेंट'] },
            { text: 'आपका सवाल ✨', highlightWords: ['सवाल'] },
          ],
        },
      ],
    };
  }

  if (p === 'reiki' && hasTerm(t, W('somatic|nervous|breath|stillness|विश्राम'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'रेकी विश्राम',
      bottomPill: 'Stillness • Breath',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'reiki_lotus',
          calloutPill: 'मन और शरीर की थकान',
          narration: 'जब मन से ज़्यादा शरीर थका हुआ लगे, तब क्या करें?',
          captions: [
            { text: 'शरीर की थकान', highlightWords: ['थकान'] },
            { text: 'शांत विश्राम', highlightWords: ['विश्राम'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'reiki_lotus',
          calloutPill: 'वैकल्पिक सहयोग',
          narration: 'धीमी सांस और वैकल्पिक रेकी विश्राम तनाव को हल्का करने में शांत सहयोग दे सकते हैं।',
          captions: [
            { text: 'धीमी गहरी सांस', highlightWords: ['सांस'] },
            { text: 'तनाव से राहत', highlightWords: ['राहत'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'heart_halves',
          calloutPill: 'सजग विश्राम',
          narration: 'कंधों को ढीला छोड़ें, दो मिनट आंखें बंद करें और खुद को शांत होने का समय दें।',
          captions: [
            { text: 'कंधे ढीले छोड़ें', highlightWords: ['ढीले'] },
            { text: 'खुद को समय दें', highlightWords: ['समय'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में बताएं—आप दिन भर की थकान कैसे उतारते हैं?',
          captions: [
            { text: 'कमेंट में बताएं', highlightWords: ['कमेंट'] },
            { text: 'आपका तरीका 🌿', highlightWords: ['तरीका'] },
          ],
        },
      ],
    };
  }

  if (p === 'tarot' && hasTerm(t, W('temperance|संतुलन'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'टैरो कार्ड',
      bottomPill: 'XIV • Temperance',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'tarot_lantern',
          calloutPill: 'टैरो • संतुलन',
          narration: 'टैरो का टेम्परेंस कार्ड हमें जीवन में संतुलन का क्या संदेश देता है?',
          captions: [
            { text: 'टेम्परेंस कार्ड', highlightWords: ['टेम्परेंस'] },
            { text: 'जीवन में संतुलन', highlightWords: ['संतुलन'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'night_mountains',
          calloutPill: 'अति से बचाव',
          narration: 'यह कार्ड सिखाता है कि जल्दबाज़ी या अति के बजाय धैर्य और मेलजोल से रास्ता बनता है।',
          captions: [
            { text: 'जल्दबाज़ी नहीं', highlightWords: ['जल्दबाज़ी'] },
            { text: 'धैर्य से रास्ता', highlightWords: ['धैर्य'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'silhouette_talk',
          calloutPill: 'दैनिक संतुलन',
          narration: 'काम और आराम के बीच सही तालमेल ही मन को स्थिर रखता है।',
          captions: [
            { text: 'काम और आराम', highlightWords: ['आराम'] },
            { text: 'मन की स्थिरता', highlightWords: ['स्थिरता'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में लिखें—आज आपके जीवन में किस चीज़ को संतुलन की ज़रूरत है?',
          captions: [
            { text: 'कमेंट में लिखें', highlightWords: ['कमेंट'] },
            { text: 'संतुलन की बात ✨', highlightWords: ['संतुलन'] },
          ],
        },
      ],
    };
  }

  if (p === 'astrology' && hasTerm(t, W('chandra|emotional|emotions|चंद्र'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'ज्योतिष',
      bottomPill: 'चंद्र • भावनाएं',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'astrology_orbit',
          calloutPill: 'चंद्रमा और भावनाएं',
          narration: 'क्या आपका मन भी चंद्रमा की तरह कभी शांत तो कभी चंचल रहता है?',
          captions: [
            { text: 'मन की चंचलता', highlightWords: ['चंचलता'] },
            { text: 'चंद्रमा का प्रतीक', highlightWords: ['चंद्रमा'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'night_mountains',
          calloutPill: 'भावनाओं की लय',
          narration: 'ज्योतिष में चंद्रमा मन की लय को दर्शाता है—हर भावना स्थायी नहीं होती।',
          captions: [
            { text: 'मन की लय', highlightWords: ['लय'] },
            { text: 'भावनाएं बदलती हैं', highlightWords: ['बदलती'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'heart_halves',
          calloutPill: 'स्वयं को समझें',
          narration: 'जब मन भारी लगे, तो खुद पर सख्ती करने के बजाय थोड़ा ठहरकर सांस लें।',
          captions: [
            { text: 'थोड़ा ठहरें', highlightWords: ['ठहरें'] },
            { text: 'गहरी सांस लें', highlightWords: ['सांस'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में बताएं—आपका मन किस समय सबसे शांत रहता है?',
          captions: [
            { text: 'कमेंट में बताएं', highlightWords: ['कमेंट'] },
            { text: 'मन की शांति 🌙', highlightWords: ['शांति'] },
          ],
        },
      ],
    };
  }

  if (p === 'reiki' && hasTerm(t, W('gokai|principles|सूत्र|reiki gokai'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'रेकी सूत्र',
      bottomPill: 'Gokai • 5 Principles',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'night_mountains',
          calloutPill: 'रेकी के 5 सूत्र',
          narration: 'आज के दिन मन को शांत रखने और भीतर की बेचैनी को हल्का करने के लिए रेकी के यह सरल सूत्र जानिए।',
          captions: [
            { text: 'मन को शांत', highlightWords: ['शांत'] },
            { text: 'रेकी के 5 सूत्र', highlightWords: ['5', 'सूत्र'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'heart_halves',
          calloutPill: 'सिर्फ़ आज के लिए',
          narration: 'रेकी गोकई कहता है—सिर्फ़ आज के लिए गुस्सा न करें, चिंता छोड़ें, और अपने हर दिन के लिए दिल से आभार मानें।',
          captions: [
            { text: 'सिर्फ़ आज के लिए', highlightWords: ['आज'] },
            { text: 'गुस्सा और चिंता छोड़ें', highlightWords: ['चिंता'] },
            { text: 'मन से आभार मानें', highlightWords: ['आभार'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'umbrella_rain',
          calloutPill: '2 मिनट का विश्राम',
          narration: 'पहली आदत—गहरी सांस लें। दूसरी—हर काम ईमानदारी और दयालुता से करें।',
          captions: [
            { text: 'गहरी सांस लें', highlightWords: ['सांस'] },
            { text: 'ईमानदारी और दयालुता', highlightWords: ['दयालुता'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में लिखें—आज आप किस बात के लिए आभारी हैं?',
          captions: [
            { text: 'कमेंट में लिखें', highlightWords: ['कमेंट'] },
            { text: 'आज का आभार 🙏', highlightWords: ['आभार'] },
          ],
        },
      ],
    };
  }

  if (p === 'tarot' && hasTerm(t, W('hermit|हर्मिट'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'टैरो कार्ड',
      bottomPill: 'IX • The Hermit',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'tarot_lantern',
          calloutPill: 'द हर्मिट कार्ड',
          narration: 'टैरो का यह कार्ड हमें अकेलेपन में छिपे आत्म-ज्ञान की याद दिलाता है।',
          captions: [
            { text: 'अकेलेपन का सच', highlightWords: ['अकेलेपन'] },
            { text: 'द हर्मिट कार्ड', highlightWords: ['हर्मिट'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'tarot_lantern',
          calloutPill: 'भीतर की रोशनी',
          narration: 'हर्मिट के हाथ में जलती हुई लालटेन इस बात का प्रतीक है कि जीवन के सही जवाब हमारे भीतर ही होते हैं।',
          captions: [
            { text: 'हाथ में लालटेन', highlightWords: ['लालटेन'] },
            { text: 'सही जवाब भीतर', highlightWords: ['भीतर'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'tarot_lantern',
          calloutPill: 'शांति से निर्णय',
          narration: 'पहली—भीड़ के शोर से थोड़ा रुककर सांस लें। दूसरी—खुद से शांत मन और ईमानदारी से सवाल पूछें।',
          captions: [
            { text: 'शोर से रुकें', highlightWords: ['रुकें'] },
            { text: 'शांत मन से सोचें', highlightWords: ['शांत'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में बताएं—क्या आपको भी शांत समय में बेहतर जवाब मिलते हैं?',
          captions: [
            { text: 'कमेंट में बताएं', highlightWords: ['कमेंट'] },
            { text: 'आपका अनुभव ✨', highlightWords: ['अनुभव'] },
          ],
        },
      ],
    };
  }

  if (p === 'astrology' && hasTerm(t, W('moon|phases|चंद्रमा'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'ज्योतिष',
      bottomPill: 'चंद्र • मन • संतुलन',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'night_mountains',
          calloutPill: 'चंद्रमा और मन',
          narration: 'क्या आपने कभी सोचा है कि चंद्रमा की कलाएं हमारे मन से कैसे जुड़ी हैं?',
          captions: [
            { text: 'चंद्रमा की कलाएं', highlightWords: ['चंद्रमा'] },
            { text: 'और हमारा मन', highlightWords: ['मन'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'heart_halves',
          calloutPill: 'भावनाओं का उतार-चढ़ाव',
          narration: 'भारतीय परंपरा में चंद्रमा को मन और भावनाओं के संतुलन का प्रतीक माना गया है।',
          captions: [
            { text: 'भावनाओं का संतुलन', highlightWords: ['संतुलन'] },
            { text: 'मन की स्थिति', highlightWords: ['मन'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'umbrella_rain',
          calloutPill: 'सजगता की आदत',
          narration: 'पहली—अपने मूड को बिना जज किए देखें। दूसरी—रात को स्क्रीन से दूरी बनाकर विश्राम करें।',
          captions: [
            { text: 'मूड को समझें', highlightWords: ['समझें'] },
            { text: 'रात को विश्राम', highlightWords: ['विश्राम'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में लिखें—आपका मन किस समय सबसे शांत रहता है?',
          captions: [
            { text: 'कमेंट में लिखें', highlightWords: ['कमेंट'] },
            { text: 'मन की शांति 🌙', highlightWords: ['शांति'] },
          ],
        },
      ],
    };
  }

  if (p === 'mythology' && hasTerm(t, W('samudra|manthan|समुद्र|मंथन'))) {
    return {
      topic,
      totalDurationSec: 23,
      topPill: 'पौराणिक कथा',
      bottomPill: 'समुद्र मंथन',
      beats: [
        {
          id: 'beat-1-hook',
          type: 'hook',
          startSec: 0,
          endSec: 3,
          sceneType: 'mythology_waves',
          calloutPill: 'समुद्र मंथन का संदेश',
          narration: 'समुद्र मंथन की कथा हमें जीवन के कठिन दौर का सबसे बड़ा सच सिखाती है।',
          captions: [
            { text: 'समुद्र मंथन कथा', highlightWords: ['मंथन'] },
            { text: 'जीवन का सच', highlightWords: ['सच'] },
          ],
        },
        {
          id: 'beat-2-story',
          type: 'story',
          startSec: 3,
          endSec: 11,
          sceneType: 'mythology_waves',
          calloutPill: 'अमृत से पहले विष',
          narration: 'कथा कहती है कि जब देवताओं और असुरों ने समुद्र मंथन किया, तो अमृत से पहले विष निकला—यानी जीवन में धैर्य और संतुलन सबसे ज़रूरी है।',
          captions: [
            { text: 'अमृत से पहले विष', highlightWords: ['विष'] },
            { text: 'धैर्य और संतुलन', highlightWords: ['धैर्य'] },
          ],
        },
        {
          id: 'beat-3-examples',
          type: 'examples',
          startSec: 11,
          endSec: 19,
          sceneType: 'mythology_waves',
          calloutPill: 'आज के जीवन में',
          narration: 'पहली सीख—कठिन समय में घबराएं नहीं। दूसरी—सही समय आने तक शांत मन से अपना प्रयास जारी रखें।',
          captions: [
            { text: 'कठिन समय में धैर्य', highlightWords: ['धैर्य'] },
            { text: 'प्रयास जारी रखें', highlightWords: ['प्रयास'] },
          ],
        },
        {
          id: 'beat-4-cta',
          type: 'cta',
          startSec: 19,
          endSec: 23,
          sceneType: 'comment_cta',
          calloutPill: 'कमेंट में बताएं 👇',
          narration: 'कमेंट में लिखें—आपको यह पौराणिक सीख कैसी लगी?',
          captions: [
            { text: 'कमेंट में लिखें', highlightWords: ['कमेंट'] },
            { text: 'पौराणिक सीख ✨', highlightWords: ['सीख'] },
          ],
        },
      ],
    };
  }

  if (p === 'numerology' && isMulank6Topic(topic)) {
  return {
    topic,
    totalDurationSec: 23,
    topPill: 'मूलांक 6',
    bottomPill: '6 • 15 • 24',
    beats: [
      {
        id: 'beat-1-hook',
        type: 'hook',
        startSec: 0,
        endSec: 3,
        sceneType: 'night_mountains',
        calloutPill: 'मूलांक 6',
        narration:
          'अगर आपका जन्म 6, 15 या 24 तारीख को हुआ है, तो यह वीडियो सिर्फ आपके लिए है।',
        captions: [
          { text: 'जन्म 6, 15, 24?', highlightWords: ['6,', '15,', '24?'] },
          { text: 'यह आपके लिए है', highlightWords: ['आपके'] },
        ],
      },
      {
        id: 'beat-2-story',
        type: 'story',
        startSec: 3,
        endSec: 11,
        sceneType: 'heart_halves',
        calloutPill: 'शुक्र ग्रह का असर',
        narration:
          'वैदिक अंक ज्योतिष में 6 का अंक शुक्र ग्रह से जुड़ा है—प्यार, सुंदरता और रिश्तों का प्रतीक।',
        captions: [
          { text: 'अंक 6 शुक्र ग्रह', highlightWords: ['6', 'शुक्र', 'ग्रह'] },
          { text: 'प्यार और परिवार', highlightWords: ['प्यार', 'परिवार'] },
          { text: 'दिल से हर रिश्ता', highlightWords: ['दिल', 'रिश्ता'] },
        ],
      },
      {
        id: 'beat-3-examples',
        type: 'examples',
        startSec: 11,
        endSec: 18,
        sceneType: 'umbrella_rain',
        calloutPill: '3 सच्ची आदतें',
        narration:
          'मुसीबत में अपनों के लिए छाता बनना और खुद थककर भी घर में मुस्कान रखना इनकी पहचान है।',
        captions: [
          { text: 'मुसीबत में साथ देना', highlightWords: ['मुसीबत', 'साथ'] },
          { text: 'सुंदरता और सलीका', highlightWords: ['सुंदरता'] },
          { text: 'खुद सहकर मुस्कान', highlightWords: ['मुस्कान'] },
        ],
      },
      {
        id: 'beat-4-cta',
        type: 'cta',
        startSec: 18,
        endSec: 23,
        sceneType: 'calendar_cta',
        calloutPill: 'अपनी तारीख लिखो',
        narration:
          'क्या आप भी ऐसे ही हैं? कमेंट में अपनी तारीख लिखो — मेरी 6, मेरी 15, या मेरी 24!',
        captions: [
          { text: 'कमेंट में लिखो', highlightWords: ['कमेंट'] },
          { text: 'मेरी 6 • 15 • 24', highlightWords: ['6', '15', '24'] },
        ],
      },
    ],
  };
  }

  return genericPillarSpec(p, topic);
}

const GENERIC_BEATS = {
  numerology: {
    pills: ['अंक ज्योतिष', 'आत्म-चिंतन • अंक'],
    beats: [
      ['astrology_orbit', 'जन्म तारीख के अंक', 'क्या आपने कभी सोचा है कि आपकी जन्म तारीख के अंक आपके स्वभाव के बारे में क्या इशारा करते हैं?', [['जन्म तारीख के अंक', ['अंक']], ['स्वभाव का इशारा', ['स्वभाव']]]],
      ['night_mountains', 'मूलांक का अर्थ', 'अंक ज्योतिष में जन्म तारीख के अंकों को जोड़कर मूलांक निकाला जाता है, और हर अंक एक ग्रह की ऊर्जा से जोड़ा जाता है।', [['तारीख से मूलांक', ['मूलांक']], ['ग्रह की ऊर्जा', ['ग्रह']]]],
      ['silhouette_talk', 'आत्म-चिंतन का साधन', 'इसे भविष्यवाणी नहीं, खुद को समझने का एक आईना मानें, और अपनी आदतों व भावनाओं को शांति से देखें।', [['भविष्यवाणी नहीं', ['नहीं']], ['खुद को समझें', ['समझें']]]],
      ['comment_cta', 'कमेंट में बताएं 👇', 'कमेंट में लिखें, आपको अपने अंक की कौन सी बात सबसे सच्ची लगती है?', [['कमेंट में लिखें', ['कमेंट']], ['आपका अनुभव ✨', ['अनुभव']]]],
    ],
  },
  reiki: {
    pills: ['रेकी विश्राम', 'शांत पल • सांस'],
    beats: [
      ['reiki_lotus', 'शांत पल', 'थके हुए मन को कभी-कभी सबसे ज़्यादा ज़रूरत सिर्फ़ कुछ शांत पलों की होती है, क्या आपको भी ऐसा लगता है?', [['कुछ शांत पल', ['शांत']], ['थके मन के लिए', ['मन']]]],
      ['reiki_lotus', 'वैकल्पिक सहयोग', 'रेकी एक वैकल्पिक विश्राम अभ्यास है, जो धीमी सांस और स्थिर ध्यान के साथ भीतर की बेचैनी को हल्का करने में सहयोग दे सकता है।', [['वैकल्पिक विश्राम', ['विश्राम']], ['धीमी सांस', ['सांस']]]],
      ['heart_halves', 'आज का अभ्यास', 'तीन गहरी सांस लें, कंधे ढीले करें और कुछ पल बस अपनी सांस को महसूस करें।', [['तीन गहरी सांस', ['सांस']], ['कंधे ढीले करें', ['ढीले']]]],
      ['comment_cta', 'कमेंट में बताएं 👇', 'कमेंट में बताएं, दिन में शांत होने के लिए आप कौन सा छोटा पल चुनते हैं?', [['कमेंट में बताएं', ['कमेंट']], ['आपका पल 🌿', ['पल']]]],
    ],
  },
  tarot: {
    pills: ['टैरो कार्ड', 'आत्म-चिंतन'],
    beats: [
      ['tarot_lantern', 'टैरो • आत्म-चिंतन', 'टैरो का कोई भी कार्ड भविष्य नहीं बताता, तो फिर वह हमें क्या दिखाता है?', [['भविष्य नहीं बताता', ['भविष्य']], ['तो क्या दिखाता?', ['क्या']]]],
      ['tarot_lantern', 'प्रतीक की भाषा', 'हर कार्ड एक प्रतीक है, जो हमें अपनी मौजूदा भावनाओं और फ़ैसलों को ठहरकर देखने का एक नया नज़रिया देता है।', [['हर कार्ड एक प्रतीक', ['प्रतीक']], ['नया नज़रिया', ['नज़रिया']]]],
      ['silhouette_talk', 'खुद से सवाल', 'कार्ड देखकर खुद से पूछें, मैं अभी क्या महसूस कर रहा हूँ, और मुझे किस बात पर ध्यान देना है?', [['खुद से सवाल', ['सवाल']], ['क्या महसूस हो रहा', ['महसूस']]]],
      ['comment_cta', 'कमेंट में बताएं 👇', 'कमेंट में लिखें, आज आपके मन में कौन सा सवाल घूम रहा है?', [['कमेंट में लिखें', ['कमेंट']], ['आपका सवाल ✨', ['सवाल']]]],
    ],
  },
  astrology: {
    pills: ['ज्योतिष', 'ग्रह • मन • संतुलन'],
    beats: [
      ['astrology_orbit', 'ग्रह और मन', 'ज्योतिष में ग्रहों को अक्सर डर से जोड़ा जाता है, पर क्या यह पूरी सच्चाई है?', [['ग्रहों का डर?', ['डर?']], ['पूरी सच्चाई नहीं', ['सच्चाई']]]],
      ['night_mountains', 'प्रतीक, फ़ैसला नहीं', 'वैदिक परंपरा में ग्रह जीवन के अलग-अलग पहलुओं के प्रतीक हैं, और उन्हें समझना खुद को जानने की एक कोशिश भर है।', [['ग्रह प्रतीक हैं', ['प्रतीक']], ['खुद को जानना', ['जानना']]]],
      ['heart_halves', 'सजग रहने की आदत', 'किसी भी नतीजे से डरने के बजाय अपनी आदतों को देखें, धैर्य रखें और ज़रूरत हो तो किसी भरोसेमंद से बात करें।', [['डर नहीं, धैर्य', ['धैर्य']], ['आदतों को देखें', ['आदतों']]]],
      ['comment_cta', 'कमेंट में बताएं 👇', 'कमेंट में बताएं, ज्योतिष आपके लिए डर है या मार्गदर्शन?', [['कमेंट में बताएं', ['कमेंट']], ['आपकी राय ✨', ['राय']]]],
    ],
  },
  mythology: {
    pills: ['पौराणिक कथा', 'सीख • धैर्य'],
    beats: [
      ['mythology_waves', 'कथा का आईना', 'हमारी पौराणिक कथाएं सिर्फ़ किस्से नहीं हैं, वे आज की उलझनों का आईना भी हैं।', [['सिर्फ़ किस्से नहीं', ['किस्से']], ['आज का आईना', ['आईना']]]],
      ['mythology_waves', 'मुश्किल घड़ी का चुनाव', 'हर कथा में कोई पात्र किसी मुश्किल घड़ी में चुनाव करता है, और वही चुनाव हमें धैर्य, कर्तव्य या करुणा का रास्ता दिखाता है।', [['मुश्किल घड़ी का चुनाव', ['चुनाव']], ['धैर्य और करुणा', ['करुणा']]]],
      ['silhouette_talk', 'आज की सीख', 'अगली बार जब उलझन हो, तो एक पल रुककर सोचें कि वह पात्र आपकी जगह होता तो क्या करता।', [['एक पल रुकें', ['रुकें']], ['पात्र से सीख', ['सीख']]]],
      ['comment_cta', 'कमेंट में बताएं 👇', 'कमेंट में लिखें, आपकी पसंदीदा पौराणिक कथा कौन सी है?', [['कमेंट में लिखें', ['कमेंट']], ['आपकी कथा ✨', ['कथा']]]],
    ],
  },
};

function genericPillarSpec(pillar, topic) {
  const g = GENERIC_BEATS[pillar] || GENERIC_BEATS.mythology;
  const times = [[0, 3], [3, 11], [11, 19], [19, 23]];
  return {
    topic,
    totalDurationSec: 23,
    topPill: g.pills[0],
    bottomPill: g.pills[1],
    beats: g.beats.map(([sceneType, calloutPill, narration, caps], idx) => ({
      id: `beat-${idx + 1}-${VALID_BEAT_TYPES[idx]}`,
      type: VALID_BEAT_TYPES[idx],
      startSec: times[idx][0],
      endSec: times[idx][1],
      sceneType,
      calloutPill,
      narration,
      captions: caps.map(([text, highlightWords]) => ({ text, highlightWords })),
    })),
  };
}

const BRAND_CTA_RE = /shiviehealing\.com|96345|14416|tele-?\s*manas/i;
const TELEMANAS_RE = /14416|tele-?\s*manas/i;

/** Patch CTA so it always carries site/phone/Tele-MANAS; counselling always carries Tele-MANAS. */
function ensureBrandCta(spec) {
  const cta = spec.beats[spec.beats.length - 1];
  let n = String(cta.narration || '').trim();
  const notes = [];
  if (!BRAND_CTA_RE.test(n)) {
    n = `${n} डॉ. शिवी गुप्ता, shiviehealing.com।`;
    notes.push('cta: appended brand site');
  }
  if (spec.pillar === 'counselling' && !TELEMANAS_RE.test(n)) {
    n = `${n} संकट में Tele-MANAS 14416 पर संपर्क करें।`;
    notes.push('cta: appended Tele-MANAS');
  }
  cta.narration = n;
  return notes;
}

/** Contiguous beat timing scaled to total (voice step re-times to real audio later). */
function retimeBeats(spec) {
  const ratios = [0, 4, 12, 20, 26];
  const total = spec.totalDurationSec;
  spec.beats.forEach((b, i) => {
    b.startSec = Number(((ratios[i] / 26) * total).toFixed(2));
    b.endSec = Number(((ratios[i + 1] / 26) * total).toFixed(2));
  });
}

function getFallbackSpec(topic, pillar) {
  const spec = getPillarFallback(topic, pillar);
  spec.pillar = pillar || inferPillar(topic);
  spec.topic = topic;
  spec.totalDurationSec = TARGET_DURATION_SEC;
  ensureBrandCta(spec);
  retimeBeats(spec);
  return orderKeys(spec);
}

function orderKeys(spec) {
  const { topic, pillar, totalDurationSec, topPill, bottomPill, beats } = spec;
  return { topic, pillar, totalDurationSec, topPill, bottomPill, beats };
}

class RejectError extends Error {}

const DEVANAGARI = /[ऀ-ॿ]/g;
const LETTERS = /[\p{L}]/gu;

function devanagariRatio(str) {
  const letters = String(str).match(LETTERS) || [];
  if (letters.length === 0) return 0;
  return (String(str).match(DEVANAGARI) || []).length / letters.length;
}

function buildPrompt(topic, pillar, angle, priors) {
  const avoid = [];
  let budget = 1800;
  for (const pr of priors) {
    for (const line of [pr.hook, pr.cta]) {
      const t = String(line || '').replace(/\s+/g, ' ').trim().slice(0, 110);
      if (t && budget - t.length > 0) {
        avoid.push(`- ${t}`);
        budget -= t.length;
      }
    }
  }
  const scenes = PILLAR_SCENES[pillar].join(' | ');
  return `You are a Hindi vertical Reel scriptwriter for Dr. Shivie Gupta (डॉ. शिवी गुप्ता: voice-only counselling, optional Reiki, reflective guidance).
Write ONE fresh 24-28 second Reel spec as a single valid JSON object for pillar "${pillar}", topic "${topic}".${angle ? ` Angle: ${angle}.` : ''}
Guardrails: ${PILLAR_BRIEF[pillar]}
Language: clean conversational Hindi in Devanagari only (no Hinglish captions). Never mention "Mulank 6", "6 • 15 • 24" or SamvadUrja unless the topic itself is Mulank 6. No medical claims or guarantees.
Total spoken narration across the 4 beats: about 300-380 Devanagari characters.

Beats in this exact order: 1 "hook" (0-4s, a specific relatable question or surprising line), 2 "story" (4-12s, everyday situation tied to the topic), 3 "examples" (12-20s, 1-2 concrete calm steps or insights), 4 "cta" (20-26s, a natural close that mentions डॉ. शिवी गुप्ता and shiviehealing.com or +91 96345 12156${pillar === 'counselling' ? ', plus Tele-MANAS 14416 for urgent distress' : ''}).
sceneType must be one of: night_mountains, heart_halves, umbrella_rain, silhouette_talk, calendar_cta, comment_cta, tarot_lantern, mythology_waves, reiki_lotus, astrology_orbit (prefer ${scenes} for this pillar).
Captions: 2-3 per beat, 2-4 Devanagari words each; every highlightWords entry must appear verbatim inside that caption's text.
${avoid.length ? `Do NOT reuse or paraphrase these earlier hooks/CTAs:\n${avoid.join('\n')}\n` : ''}
Return ONLY JSON:
{"topic":"${topic}","totalDurationSec":26,"topPill":"<short Devanagari pill>","bottomPill":"<short pill>","beats":[{"id":"beat-1-hook","type":"hook","startSec":0,"endSec":4,"sceneType":"...","calloutPill":"...","narration":"...","captions":[{"text":"...","highlightWords":["..."]}]}]}`;
}

function validateAndNormalize(raw, topic, pillar, priors) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.beats) || raw.beats.length < 4) {
    throw new RejectError('schema: fewer than 4 beats');
  }
  const warnings = [];
  const duration = Number(raw.totalDurationSec);
  const totalDurationSec =
    Number.isFinite(duration) && duration >= MIN_DURATION_SEC && duration <= MAX_DURATION_SEC
      ? Math.round(duration)
      : TARGET_DURATION_SEC;
  if (totalDurationSec !== Math.round(duration)) warnings.push(`totalDurationSec ${raw.totalDurationSec} out of range, set ${TARGET_DURATION_SEC}`);

  const scenes = PILLAR_SCENES[pillar];
  const beats = raw.beats.slice(0, 4).map((beat, idx) => {
    const narration = typeof beat?.narration === 'string' ? beat.narration.trim() : '';
    if (narration.length < 15 || narration.length > 260) {
      throw new RejectError(`beat ${idx + 1}: narration length ${narration.length} outside 15-260`);
    }
    if (devanagariRatio(narration) < 0.6) throw new RejectError(`beat ${idx + 1}: narration not Devanagari`);
    const captions = (Array.isArray(beat?.captions) ? beat.captions : [])
      .filter((c) => c && typeof c.text === 'string' && c.text.trim())
      .map((c) => {
        const text = c.text.trim();
        const hl = (Array.isArray(c.highlightWords) ? c.highlightWords : []).filter(
          (w) => typeof w === 'string' && w.trim() && text.includes(w),
        );
        return { text, highlightWords: hl };
      });
    if (captions.length === 0) throw new RejectError(`beat ${idx + 1}: no usable captions`);
    if (captions.some((c) => devanagariRatio(c.text) < 0.4 && !/\d/.test(c.text))) {
      throw new RejectError(`beat ${idx + 1}: non-Devanagari caption`);
    }
    let sceneType = beat?.sceneType;
    if (!VALID_SCENE_TYPES.has(sceneType)) {
      sceneType = scenes[Math.min(idx, scenes.length - 1)];
      warnings.push(`beat ${idx + 1}: invalid sceneType -> ${sceneType}`);
    }
    const calloutPill =
      typeof beat?.calloutPill === 'string' && beat.calloutPill.trim() ? beat.calloutPill.trim() : '';
    if (!calloutPill) throw new RejectError(`beat ${idx + 1}: missing calloutPill`);
    return {
      id: `beat-${idx + 1}-${VALID_BEAT_TYPES[idx]}`,
      type: VALID_BEAT_TYPES[idx],
      startSec: 0,
      endSec: 0,
      sceneType,
      calloutPill,
      narration,
      captions,
    };
  });

  const [defTop, defBottom] = PILLAR_DEFAULT_PILLS[pillar];
  const pill = (v, d) => {
    const t = typeof v === 'string' ? v.trim() : '';
    if (t && t.length <= 40) return t;
    warnings.push(`pill defaulted: ${d}`);
    return d;
  };
  const spec = orderKeys({
    topic,
    pillar,
    totalDurationSec,
    topPill: pill(raw.topPill, defTop),
    bottomPill: pill(raw.bottomPill, defBottom),
    beats,
  });

  warnings.push(...ensureBrandCta(spec));
  retimeBeats(spec);

  const total = beats.reduce((n, b) => n + b.narration.length, 0);
  if (total < 220 || total > 640) throw new RejectError(`narration total ${total} chars outside 220-640`);

  const hits = scanBanned({ spec: JSON.stringify(spec) }, topic);
  if (hits.length) throw new RejectError(`banned content: ${hits.map((h) => h.pattern).join(', ')}`);

  const hook = beats[0].narration;
  const body = beats.slice(1, -1).map((b) => b.narration).join(' ');
  for (const pr of priors) {
    const jh = jaccard(hook, pr.hook);
    // CTAs carry a mandated brand sentence, so similarity there is expected: only hook and body must differ.
    const jb = jaccard(body, pr.body ?? pr.narration);
    if (jh > OVERLAP_LIMIT) throw new RejectError(`hook overlaps ${pr.run} (${jh.toFixed(2)})`);
    if (jb > BODY_OVERLAP_LIMIT) throw new RejectError(`body overlaps ${pr.run} (${jb.toFixed(2)})`);
  }
  return { spec, warnings };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function listOllamaModels() {
  const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`/api/tags HTTP ${res.status}`);
  const data = await res.json();
  return (data.models || []).map((m) => m.name);
}

async function callOllama(model, prompt) {
  const response = await fetch(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      format: 'json',
      stream: false,
      think: false,
      keep_alive: '30m',
      options: {
        temperature: 0.9,
        top_p: 0.95,
        seed: crypto.randomInt(1, 2 ** 31 - 1),
        num_predict: 900,
        num_ctx: 4096,
      },
    }),
    signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
  });
  if (!response.ok) {
    const body = (await response.text().catch(() => '')).slice(0, 200);
    throw new Error(`Ollama HTTP ${response.status} ${body}`);
  }
  const data = await response.json();
  if (!data || typeof data.response !== 'string' || !data.response.trim()) {
    throw new Error('empty Ollama response');
  }
  if ((data.prompt_eval_count || 0) + (data.eval_count || 0) >= 4000) {
    console.warn(`[generate-spec] warning: context nearly full (prompt ${data.prompt_eval_count} + gen ${data.eval_count} of 4096)`);
  }
  try {
    return JSON.parse(data.response);
  } catch {
    const m = data.response.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('response is not JSON');
    return JSON.parse(m[0]);
  }
}

async function generateSpec({ topic, pillar, angle, runDir }) {
  const priors = loadPriorSpecs(PRIOR_AVOID_COUNT, runDir);
  const prompt = buildPrompt(topic, pillar, angle, priors);
  const reasons = [];
  let models;
  try {
    const available = await listOllamaModels();
    models = MODEL_CHAIN.filter((m) => available.some((a) => a === m || a === `${m}:latest`));
    if (models.length === 0) reasons.push(`none of ${MODEL_CHAIN.join(', ')} installed in Ollama`);
  } catch (err) {
    models = [];
    reasons.push(`Ollama unreachable at ${OLLAMA_BASE}: ${err.message}`);
  }

  for (const model of models) {
    for (let attempt = 0; attempt <= OLLAMA_RETRIES; attempt++) {
      try {
        const raw = await callOllama(model, prompt);
        const { spec, warnings } = validateAndNormalize(raw, topic, pillar, priors);
        for (const w of warnings) console.warn(`[generate-spec] note: ${w}`);
        return { spec, source: `ollama:${model}`, attempts: reasons.length + 1, reasons, priorsChecked: priors.length };
      } catch (err) {
        const msg = `${model} attempt ${attempt + 1}: ${err.name === 'TimeoutError' ? 'timeout' : err.message}`;
        reasons.push(msg);
        console.warn(`[generate-spec] ${msg}`);
        if (!(err instanceof RejectError)) await sleep(1500);
      }
    }
  }

  console.warn(`[generate-spec] falling back to pillar-aware static spec (${reasons.slice(-1)[0] || 'no model'})`);
  const spec = getFallbackSpec(topic, pillar);
  const hits = scanBanned({ spec: JSON.stringify(spec) }, topic);
  if (hits.length) throw new Error(`fallback spec failed banned scan: ${hits.map((h) => h.pattern).join(', ')}`);
  for (const pr of priors) {
    if (jaccard(spec.beats[0].narration, pr.hook) > OVERLAP_LIMIT) {
      console.warn(`[generate-spec] warning: fallback hook repeats ${pr.run}; self-eval will flag it`);
      break;
    }
  }
  return { spec, source: 'fallback', attempts: reasons.length, reasons, priorsChecked: priors.length };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { spec, source, attempts, reasons, priorsChecked } = await generateSpec(args);
  const specPath = path.join(args.runDir, 'spec.json');
  atomicWriteJson(specPath, spec);
  atomicWriteJson(path.join(args.runDir, 'generation-meta.json'), {
    source,
    pillar: args.pillar,
    topic: args.topic,
    attempts,
    reasons,
    priorsChecked,
    generatedAt: new Date().toISOString(),
  });
  console.log(`Generated ${specPath} [source: ${source}, pillar: ${spec.pillar}, beats: ${spec.beats.length}, duration: ${spec.totalDurationSec}s]`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
