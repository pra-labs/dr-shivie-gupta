#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'output', 'reel-spec.json');
const OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma4:12b-mcp';

const VALID_BEAT_TYPES = new Set(['hook', 'story', 'examples', 'cta']);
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

function parseArgs(argv) {
  let topic = 'Mulank 6';
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--topic' && argv[i + 1]) {
      topic = argv[++i];
    } else if (arg.startsWith('--topic=')) {
      topic = arg.slice('--topic='.length);
    }
  }
  return { topic: topic.trim() || 'Mulank 6' };
}

function getFallbackSpec(topic) {
  const t = String(topic || '').toLowerCase();

  if (t.includes('counselling') || t.includes('voice') || t.includes('family') || t.includes('overthinking')) {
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
          narration: 'डॉ. शिवी गुप्ता पर डॉ. शिवी गुप्ता के साथ शांत, गोपनीय फ़ोन परामर्श एक सहज जगह देता है।',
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

  if (t.includes('mulank 1') || t.includes('leadership')) {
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

  if (t.includes('nachiketa') || t.includes('yama')) {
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

  if (t.includes('somatic') || t.includes('nervous')) {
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

  if (t.includes('temperance')) {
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

  if (t.includes('chandra') || t.includes('emotional')) {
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

  if (t.includes('reiki')) {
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

  if (t.includes('tarot') || t.includes('hermit') || t.includes('star')) {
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

  if (t.includes('moon') || t.includes('astrology') || t.includes('shani')) {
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

  if (t.includes('samudra') || t.includes('myth') || t.includes('arjuna') || t.includes('gandhari') || t.includes('karna')) {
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

function buildPrompt(topic) {
  return `You are a Hindi vertical Reel scriptwriter for Dr. Shivie Gupta (डॉ. शिवी गुप्ता — voice-only counselling, optional Reiki, and grounded reflective insights).
Generate a tight 24 to 28 second Reel specification as a single valid JSON object strictly for the topic: "${topic}".
Use clean conversational Hindi/Devanagari (never English/Hinglish captions like "Silent Treatment" or "Comment Now", and NEVER mention Mulank 6 or 6 • 15 • 24 unless the topic itself is Mulank 6).

Follow this exact 4-beat structure:
1. 0-4s ("hook"): Direct relatable hook + short Devanagari topPill + concise Devanagari bottomPill.
2. 4-12s ("story"): Everyday situation/conflict tailored strictly to "${topic}".
3. 12-20s ("examples"): Turning point / calm insight.
4. 20-26s ("cta"): Natural closing with Dr. Shivie Gupta (डॉ. शिवी गुप्ता), drshiviegupta.com, +91 98378 91692 (and Tele-MANAS 14416 on counselling topics).

Return ONLY JSON matching this exact schema:
{
  "topic": "${topic}",
  "totalDurationSec": 26,
  "topPill": "<short Devanagari topic pill>",
  "bottomPill": "<short Devanagari takeaway pill>",
  "beats": [
    {
      "id": "beat-1-hook",
      "type": "hook" | "story" | "examples" | "cta",
      "startSec": number,
      "endSec": number,
      "sceneType": "night_mountains" | "heart_halves" | "umbrella_rain" | "silhouette_talk" | "calendar_cta",
      "calloutPill": string,
      "narration": string (natural Hindi/Hinglish in Devanagari),
      "captions": [
        { "text": string (2-4 words in Devanagari), "highlightWords": string[] }
      ]
    }
  ]
}`;
}

function normalizeSpec(raw, topic) {
  const fallback = getFallbackSpec(topic);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.beats) || raw.beats.length < 4) {
    return fallback;
  }

  const duration = Number(raw.totalDurationSec);
  const totalDurationSec =
    Number.isFinite(duration) && duration >= 20 && duration <= 25 ? Math.round(duration) : 23;

  const beats = raw.beats.slice(0, 4).map((beat, idx) => {
    const fb = fallback.beats[idx];
    const type = VALID_BEAT_TYPES.has(beat?.type) ? beat.type : fb.type;
    const sceneType = VALID_SCENE_TYPES.has(beat?.sceneType) ? beat.sceneType : fb.sceneType;
    const startSec = Number.isFinite(Number(beat?.startSec)) ? Number(beat.startSec) : fb.startSec;
    const endSec = Number.isFinite(Number(beat?.endSec)) ? Number(beat.endSec) : fb.endSec;

    const captions = Array.isArray(beat?.captions) && beat.captions.length > 0
      ? beat.captions
          .filter((c) => c && typeof c.text === 'string' && c.text.trim())
          .map((c) => ({
            text: c.text.trim(),
            highlightWords: Array.isArray(c.highlightWords)
              ? c.highlightWords.filter((w) => typeof w === 'string' && w.trim())
              : [],
          }))
      : fb.captions;

    return {
      id: typeof beat?.id === 'string' && beat.id.trim() ? beat.id.trim() : fb.id,
      type,
      startSec,
      endSec: endSec > startSec ? endSec : fb.endSec,
      sceneType,
      calloutPill:
        typeof beat?.calloutPill === 'string' && beat.calloutPill.trim()
          ? beat.calloutPill.trim()
          : fb.calloutPill,
      narration:
        typeof beat?.narration === 'string' && beat.narration.trim()
          ? beat.narration.trim()
          : fb.narration,
      captions: captions.length > 0 ? captions : fb.captions,
    };
  });

  return {
    topic: typeof raw.topic === 'string' && raw.topic.trim() ? raw.topic.trim() : topic,
    totalDurationSec,
    topPill: typeof raw.topPill === 'string' && raw.topPill.trim() ? raw.topPill.trim() : fallback.topPill,
    bottomPill:
      typeof raw.bottomPill === 'string' && raw.bottomPill.trim()
        ? raw.bottomPill.trim()
        : fallback.bottomPill,
    beats,
  };
}

async function generateFromOllama(topic) {
  const response = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt: buildPrompt(topic),
      format: 'json',
      stream: false,
    }),
    signal: AbortSignal.timeout(90000),
  });

  if (!response.ok) {
    throw new Error(`Ollama HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!data || typeof data.response !== 'string') {
    throw new Error('Missing Ollama response payload');
  }

  return JSON.parse(data.response);
}

async function main() {
  const { topic } = parseArgs(process.argv.slice(2));
  const raw = await generateFromOllama(topic);
  const spec = normalizeSpec(raw, topic);

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(spec, null, 2)}\n`, 'utf8');
  console.log(`Generated ${OUTPUT_PATH} [source: ollama, beats: ${spec.beats.length}, duration: ${spec.totalDurationSec}s]`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
