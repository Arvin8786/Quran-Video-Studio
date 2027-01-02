import React, { useState, useEffect, useMemo, useRef } from 'react';
import StudioView from './StudioView.jsx';
import {DIRECT_POSTING,apiFetch,apiOrigin,assetUrl,readSessionVault,serviceConfig,saveServiceConfig,writeSessionVault} from './service.js';
import {PRESET_VIDEOS,backgroundSources,searchBackgrounds,searchKey,saveSearchKey,SEARCH_PROVIDERS} from './backgrounds.js';
import {copyText,copyTextNow} from './clipboard.js';
import {DEFAULT_LESSON,TRANSLATION_NAME,lessonQuote,lessonReference,lessonVerses} from './quran-lessons.js';
import {availableMeanings,ensureMeaningFont,meaningInfo,savedMeaning,saveMeaning,withMeaning} from './meanings.js';
import {appLink,shareCaption,fullCaption,SHARE_APPS} from './share-links.js';
import {recordFullVideo,createAmbient,resolveNatureSound,EXPORT_SIZES,exportDimensions,exportBitrate,probeExportSupport,usableExportSize,formatClock,isLongScene,estimateExportBytes,qualityLabel,exportCapacity,longestExport} from './browser-renderer.js';
import { createVideoAsset, publicationTarget, publishingRequest } from './publication.js';
import { connectYoutube, disconnectYoutube, googleClientId, loadGoogleSignIn, saveGoogleClientId, saveYoutubeProfile, uploadToYoutube, youtubeProfile } from './youtube-direct.js';

// Reciter Metadata & Audio Folder Mapping
const RECITERS_METADATA = {
  'Husary_128kbps': {
    name: 'Sheikh Mahmoud Khalil Al-Husary',
    arabicName: 'الشيخ محمود خليل الحصري',
    title: 'Master of Tajweed (شيخ المقارئ المصرية)',
    origin: 'Egypt',
    riwayah: "Hafs 'an 'Asim (Murattal)",
    style: 'Unmatched precision, pristine Tajweed, calm and meditative tone',
    folder: 'Husary_128kbps'
  },
  'ar.alafasy': {
    name: 'Sheikh Mishary Rashid Alafasy',
    arabicName: 'الشيخ مشاري بن راشد العفاسي',
    title: 'Renowned Qari & Imam',
    origin: 'Kuwait',
    riwayah: "Hafs 'an 'Asim",
    style: 'Melodious, expressive, emotionally engaging voice',
    folder: 'Alafasy_128kbps'
  },
  'ar.abdurrahmaansudais': {
    name: 'Sheikh Abdur-Rahman As-Sudais',
    arabicName: 'الشيخ عبد الرحمن السديس',
    title: 'Chief Imam of Masjid al-Haram, Makkah',
    origin: 'Kingdom of Saudi Arabia',
    riwayah: "Hafs 'an 'Asim",
    style: 'Passionate, powerful, unmistakable voice of the Holy Kaaba',
    folder: 'Abdurrahmaan_As-Sudais_192kbps'
  },
  'ar.abdulbasit': {
    name: 'Sheikh AbdulBaset AbdulSamad',
    arabicName: 'الشيخ عبد الباسط عبد الصمد',
    title: 'The Golden Throat (صوت مكة)',
    origin: 'Egypt',
    riwayah: "Hafs 'an 'Asim (Murattal)",
    style: 'Majestic classical resonance with legendary breath control',
    folder: 'Abdul_Basit_Murattal_192kbps'
  },
  'ar.minshawi': {
    name: 'Sheikh Mohamed Siddiq Al-Minshawi',
    arabicName: 'الشيخ محمد صديق المنشاوي',
    title: 'The Weeping Voice (الصوت الباكي)',
    origin: 'Egypt',
    riwayah: "Hafs 'an 'Asim (Murattal)",
    style: 'Profoundly moving, spiritually humble, sorrowful and reverent',
    folder: 'Minshawy_Murattal_128kbps'
  },
  'ar.mahermuaiqly': {
    name: 'Sheikh Maher Al-Muaiqly',
    arabicName: 'الشيخ ماهر بن حمد المعيقلي',
    title: 'Imam of Masjid al-Haram, Makkah',
    origin: 'Kingdom of Saudi Arabia',
    riwayah: "Hafs 'an 'Asim",
    style: 'Deep, comforting, rhythmic recitation echoing from the Kaaba',
    folder: 'Maher_AlMuaiqly_64kbps'
  }
};

// Helper for Canvas Text Wrapping. Measuring Arabic means shaping it, which is slow for a long verse, and the preview
// redraws 30 times a second, so each result is remembered by its font, width and text.
const wrapCache = new Map();
function getWrappedLines(ctx, text, maxWidth) {
  if (!text) return [];
  const key = `${ctx.font}|${Math.round(maxWidth)}|${text}`;
  const known = wrapCache.get(key);
  if (known) return known;
  const lines = wrapLines(ctx, text, maxWidth);
  wrapCache.set(key, lines);
  if (wrapCache.size > 400) wrapCache.delete(wrapCache.keys().next().value);
  return lines;
}
function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  let lines = [];
  let currentLine = words[0] || '';

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const width = ctx.measureText(currentLine + ' ' + word).width;
    if (width < maxWidth) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  lines.push(currentLine);
  return lines;
}

// Generate Titles, Detailed Descriptions, Reciter Credits & Hashtags Kit
function generateCaptionsKit({ mode, platform, titleStyle, selectedSurah, selectedLesson, selectedReciter, quality = '1080p Full HD' }) {
  const reciterMeta = RECITERS_METADATA[selectedReciter] || RECITERS_METADATA['Husary_128kbps'];
  let title = '';
  let description = '';
  let creditsFormatted = '';
  let hashtags = [];

  if (mode === 'nature') {
    title = titleStyle === 'emotional'
      ? `Peaceful Nature Scenery 🌿 Calming Mind Relaxation, Deep Sleep & Stress Relief`
      : titleStyle === 'seo'
      ? `Scenic Nature Video | ${quality} Pure Nature Loop for Meditation & Study`
      : `Play this peaceful nature video to calm your mind & sleep peacefully 🌊`;

    creditsFormatted = `🌿 SOUNDSCAPE & VISUAL ATTRIBUTION:
• Visual Scenery: 100% Royalty-Free Cinematic Nature Loop (Pexels / Licensed)
• Format: ${quality} video
• Purpose: Pure Mind Relaxation, Peaceful Environment, Sleep & Meditation`;

    hashtags = ['#NatureLoop', '#MindRelaxation', '#PeacefulEnvironment', '#RelaxingNature', '#DeepSleep', '#NatureSounds', '#Meditation', '#StressRelief'];

    if (platform === 'youtube') {
      description = `🌿 Pure Peaceful Nature for Mind Relaxation, Calm Environment & Deep Sleep.

Immerse yourself in clean, uninterrupted natural scenery. This pure video loop is crafted to create a serene environment—perfect for relaxing after a long day, deep restorative sleep, stress relief, reading, or quiet focus.

✨ VIDEO HIGHLIGHTS:
• Format: ${quality} video
• Visuals: Uninterrupted natural scenery
• Usage: Relaxation, Deep Sleep, Insomnia Relief, Meditation, Study

${creditsFormatted}

${hashtags.join(' ')}`;
    } else {
      description = `🌿 Need a moment of calm? Here is a peaceful nature loop for deep mind relaxation and serenity.

${creditsFormatted}

${hashtags.slice(0, 8).join(' ')}`;
    }
  } else if (mode === 'reflection') {
    title = `If Your Prayers Feel Delayed, Listen To This... 🕊️ | Path to Peace`;
    creditsFormatted = `🕊️ PRODUCTION & CHANNEL ATTRIBUTION:
• Channel: Path to Peace (P.T.P)
• Format: 9:16 Vertical Video (YouTube Shorts / TikTok / Reels)
• Visuals: 100% Royalty-Free Golden Sunset & Coastal Surf
• Background Audio: Nocturne — Asher Fulero (Cleared for Monetization)`;
    hashtags = ['#PathToPeace', '#IslamicReminder', '#QuranReflection', '#TrustAllah', '#Dua', '#InnerPeace', '#Shorts', '#Sabr', '#Tawakkul'];
    description = `To anyone feeling overwhelmed, exhausted, or wondering why their prayers feel unanswered: Allah has not forgotten you. What is written for you will never pass you by.

🕊️ Channel: Path to Peace (P.T.P)
📖 Reflection: Surah Ash-Sharh & Surah Ad-Duha
🤲 "And your Lord is going to give you, and you will be satisfied." [Quran 93:5, Saheeh International via QuranEnc.com]

Take a moment to breathe, leave your worries to Allah, and trust divine timing. Subscribe to Path to Peace for daily spiritual solace.

${hashtags.join(' ')}`;
  } else if (mode === 'lessons') {
    const lesson = selectedLesson || DEFAULT_LESSON;
    const ayahs = lessonVerses(lesson);
    const quoteBlock = lesson.quote ? `${lesson.quote}\n(${lessonReference(lesson)}, ${lesson.quoteCredit || TRANSLATION_NAME} translation, via ${lesson.quoteSource || 'QuranEnc.com'})\n\n` : '';
    const surahClean = (lesson.surahName || 'Surah').replace(/[^a-zA-Z]/g, '');
    const reciterTag = reciterMeta.name.replace(/Sheikh\s*/i, '').replace(/[^a-zA-Z]/g, '');

    if (titleStyle === 'emotional') {
      title = `${lesson.title} 🤲 Surah ${lesson.surahName} (${ayahs}) | ${reciterMeta.name} 🕊️`;
    } else if (titleStyle === 'seo') {
      title = `${lesson.title} - Surah ${lesson.surahName} ${lesson.startAyah === lesson.endAyah ? 'Verse' : 'Verses'} ${ayahs} | Recited by ${reciterMeta.name}`;
    } else {
      title = `A Quran reminder for today: ${lesson.title} ✨ | ${reciterMeta.name}`;
    }

    creditsFormatted = `🎙️ RECITER CREDITS & ATTRIBUTION:
• Qari / Reciter: ${reciterMeta.name} (${reciterMeta.arabicName})
• Designation: ${reciterMeta.title} (${reciterMeta.origin})
• Riwayah: ${reciterMeta.riwayah}
• Style: ${reciterMeta.style}
• Audio Courtesy: EveryAyah Public Recitation Archive
• Video Production: Quran Studio by ProEase Labs (${quality})`;

    hashtags = [
      '#QuranReminder',
      `#${lesson.category.toUpperCase()}`,
      `#Surah${surahClean}`,
      `#${reciterTag}`,
      '#IslamicReminder',
      '#QuranRecitation',
      '#Islam',
      '#Muslim',
      '#Peace',
      '#Tajweed',
      '#QuranVerses'
    ];

    if (platform === 'youtube' || platform === 'shorts') {
      description = `⚡ Quran Lesson & Spiritual Reminder: "${lesson.title}"
📖 Surah ${lesson.surahName}, ${lesson.startAyah === lesson.endAyah ? 'Verse' : 'Verses'} ${ayahs}

${quoteBlock}Recited with heartfelt melody and precision by ${reciterMeta.name}. Take a moment to reflect on this divine guidance today.

${creditsFormatted}

🤲 "And remind, for indeed, the reminder benefits the believers." [Quran 51:55, Saheeh International via QuranEnc.com]
Hit Subscribe for more uplifting Quran lessons and peaceful recitations!

${hashtags.join(' ')}`;
    } else {
      description = `✨ ${lesson.title} • Surah ${lesson.surahName} (${ayahs})

${quoteBlock}Recited by ${reciterMeta.name}.

${creditsFormatted}

${hashtags.slice(0, 8).join(' ')}`;
    }
  } else {
    // QURAN RECITATION MODE - FULL CONTINUOUS SURAH
    const surah = selectedSurah || {
      number: 1,
      englishName: 'Al-Faatiha',
      englishNameTranslation: 'The Opening',
      numberOfAyahs: 7
    };

    const surahClean = (surah.englishName || 'AlFaatiha').replace(/[^a-zA-Z]/g, '');
    const reciterTag = reciterMeta.name.replace(/Sheikh\s*/i, '').replace(/[^a-zA-Z]/g, '');

    if (titleStyle === 'emotional') {
      title = `Heart-Melting Surah ${surah.englishName} Full Recitation | ${reciterMeta.name} 1080p HD | Beautiful Quran For Soul 🕊️`;
    } else if (titleStyle === 'seo') {
      title = `Surah ${surah.englishName} Full (${surah.englishNameTranslation || ''}) - ${reciterMeta.name} | 1080p HD Crystal Audio & English Translation`;
    } else {
      title = `Listen To Surah ${surah.englishName} Before Sleeping... Pure Peace & Protection ✨ | ${reciterMeta.name}`;
    }

    creditsFormatted = `🎙️ RECITER CREDITS & ATTRIBUTION:
• Qari (Reciter): ${reciterMeta.name} (${reciterMeta.arabicName})
• Designation: ${reciterMeta.title}
• Origin: ${reciterMeta.origin}
• Riwayah: ${reciterMeta.riwayah}
• Recitation Style: ${reciterMeta.style}
• Audio Courtesy: EveryAyah Public Recitation Archive`;

    hashtags = [
      '#Quran',
      `#Surah${surahClean}`,
      `#${reciterTag}`,
      '#QuranRecitation',
      '#Islam',
      '#Muslim',
      '#Peace',
      '#QuranTilawat',
      '#HolyQuran',
      '#IslamicReminder',
      '#Tajweed',
      '#HeartSoothing',
      '#BeautifulQuran',
      '#QuranVerses'
    ];

    if (platform === 'youtube') {
      description = `✨ Heart-Melting Complete Recitation of Surah ${surah.englishName} (${surah.englishNameTranslation || ''}) by ${reciterMeta.name}

Listen to the complete recitation of Surah ${surah.englishName} recited with immaculate Tajweed and soulful melody. May this holy recitation illuminate your heart, bring tranquility to your spirit, and fill your home with divine barakah.

📖 SURAH DETAILS:
• Surah Name: ${surah.englishName}
• Meaning: ${surah.englishNameTranslation || ''}
• Surah Number: ${surah.number}
• Total Verses: ${surah.numberOfAyahs} Ayahs (Full Surah Continuous)

${creditsFormatted}

🎬 VIDEO PRODUCTION & TECHNICAL SPECS:
• Studio: Quran Studio by ProEase Labs
• Video Quality: ${quality}
• Audio: High-Fidelity Synchronized Audio
• Visuals: Cinematic Royalty-Free Nature Background Loop (Pexels / Licensed)
• Overlay: Uthmani script with the English meaning

🤲 SPIRITUAL REMINDER & HADITH:
The Messenger of Allah ﷺ said: "Whoever recites a letter from the Book of Allah, he will receive one good deed as ten good deeds like it." (Sunan at-Tirmidhi)

If this recitation brought peace to your heart, please Like, Share, and Subscribe to support spreading the message of the Holy Quran worldwide.

${hashtags.join(' ')}`;
    } else if (platform === 'shorts') {
      description = `✨ Surah ${surah.englishName} (${surah.englishNameTranslation || ''}) Full Recitation
Recited by ${reciterMeta.name} 🕊️
Find peace in the words of Allah.

${creditsFormatted}

${hashtags.slice(0, 10).join(' ')}`;
    } else {
      description = `✨ Surah ${surah.englishName} (${surah.englishNameTranslation || ''})
Recited by ${reciterMeta.name} (${reciterMeta.origin}).
Take a moment to listen and reflect. 🤲

${creditsFormatted}

${hashtags.slice(0, 8).join(' ')}`;
    }
  }

  return { title, description, creditsFormatted, hashtags, reciterMeta };
}

// AI Shorts Contextual Script & Prompt Engine
function generateAIShortsScript(lesson) {
  if (!lesson) return null;
  const themeName = lesson.title;
  const ayahs = lessonVerses(lesson);
  const ref = `Surah ${lesson.surahName} (${lesson.startAyah === lesson.endAyah ? 'Verse' : 'Verses'} ${ayahs})`;
  const quote = lesson.quote ? `${lesson.quote}\n(${lesson.quoteCredit || TRANSLATION_NAME} translation)` : ref;

  let visualMood = 'Cinematic nature and atmospheric serenity';
  let colorGrade = 'Golden hour amber & deep twilight blue';
  let cameraMotion = 'Slow cinematic drone drift and gentle rhythmic waves';

  if (['death', 'hereafter', 'warnings', 'nations'].includes(lesson.category)) {
    visualMood = 'Solemn, reflective, vast cosmic horizon and ocean waves under dramatic evening clouds';
    colorGrade = 'Deep midnight blue with subtle golden twilight rim light';
    cameraMotion = 'Slow smooth push-in toward the horizon, solemn and majestic';
  } else if (['faith', 'trust', 'taqwa', 'quran', 'prayer', 'oneness', 'knowingAllah'].includes(lesson.category)) {
    visualMood = 'Radiant sun rays piercing through an evergreen pine forest';
    colorGrade = 'Warm golden sunflare, emerald green leaves, divine light beams';
    cameraMotion = 'Gentle upward tilt toward sun rays filtering through tree canopy';
  } else if (['mercy', 'repentance', 'hope', 'dua', 'paradise', 'gratitude'].includes(lesson.category)) {
    visualMood = 'Soft garden rain falling on green leaves with morning dew';
    colorGrade = 'Fresh emerald green, soft silver mist, gentle warm lighting';
    cameraMotion = 'Macro close-up slow motion droplets falling on velvet leaves';
  } else if (['peace', 'sabr', 'remembrance'].includes(lesson.category)) {
    visualMood = 'Serene alpine river flowing smoothly over crystal pebbles';
    colorGrade = 'Tranquil blue water reflections, soft daylight';
    cameraMotion = 'Flowing water tracking shot, steady and calming';
  }

  return {
    title: `AI Shorts Production Brief: ${themeName}`,
    targetRef: ref,
    coreMessage: quote,
    videoPrompt: `Cinematic 9:16 vertical video prompt for AI generation (Veo / Sora / Runway): ${visualMood}, ${cameraMotion}, ${colorGrade}, photorealistic 4k resolution, high dynamic range, meditative atmosphere, 60fps steadycam.`,
    hookScript: `(0-3s Hook): "Stop scrolling for a moment. Let the words of ${ref} settle into your heart..."`,
    reflectionNotes: `(3-15s Recitation & Reflection): Play the recitation of ${lesson.surahName} (${ayahs}) by Qari. Display Arabic text in radiant gold with English translation below.`,
    typography: 'Primary Arabic font: Amiri (Gold #fde047). Translation font: Inter (White). Background: Clean 9:16 portrait canvas with subtle gradient scrim.',
    hashtags: ['#QuranShorts', `#${lesson.category.toUpperCase()}`, `#Surah${lesson.surahName.replace(/[^a-zA-Z0-9]/g, '')}`, '#IslamicReminder', '#Peace', '#QuranVerse']
  };
}

// Path to Peace (P.T.P) Short Reflection Production Generator
function buildPtpReflectionPackage(quote) {
  const q = (quote || '').toLowerCase();
  let lines = [
    'If you feel left behind right now,',
    'read this carefully:',
    'A delay from Allah is never a denial.',
    'He is not making you wait to punish you.',
    'He is preparing you for what you asked for.',
    'Trust His timing. 🤍'
  ];
  let voiceover = `(Soft, soothing, reassuring tone — deep breath)\n"If you’ve been feeling like everyone around you is moving forward... while your life is standing still, take a deep breath.\n\n(Pause 0.8s)\nYou are not falling behind.\n\nWhen Allah delays an answer to your Dua, it’s not because He forgot you. A delayed prayer is never a denied prayer.\n\nSometimes, He holds back what you want today, to protect your heart... and prepare you for something far greater than you imagined.\n\n(Gentle whisper)\nWhat is written for you will never miss you. Trust the One who wrote your story."`;
  let ytTrack = 'Nocturne — Asher Fulero (YouTube Audio Library - Free & Cleared for Monetization)';
  let pixabayQuery = 'ambient meditation calm emotional ney islam flute spiritual';
  let visualConcept = 'Slow cinematic drone shot gliding low over calm ocean waves at sunset with warm amber backlight, subtle coastal mist, and centered 9:16 vertical typography with soft golden glows.';
  let matchedVideoId = 'sea-sunset';
  let title = 'If Your Prayers Feel Delayed, Listen To This... 🕊️ | Path to Peace';
  let description = `To anyone feeling overwhelmed, exhausted, or wondering why their prayers feel unanswered: Allah has not forgotten you. What is written for you will never pass you by.\n\n🕊️ Channel: Path to Peace (P.T.P)\n📖 Reflection: Surah Ash-Sharh & Surah Ad-Duha\n🤲 "And your Lord is going to give you, and you will be satisfied." [Quran 93:5, Saheeh International via QuranEnc.com]\n\nTake a moment to breathe, leave your worries to Allah, and trust divine timing. Subscribe to Path to Peace for daily spiritual solace.\n\n#PathToPeace #IslamicReminder #QuranReflection #InnerPeace #Tawakkul #Shorts #Dua #Sabr`;
  let pinnedComment = 'Drop a 🤍 if you needed this reminder today. What prayer are you patiently trusting Allah with right now? 🤲 Let us make Dua for each other in the comments below.';
  let hashtags = ['#PathToPeace', '#IslamicReminder', '#QuranReflection', '#TrustAllah', '#Dua', '#InnerPeace', '#Shorts', '#Sabr', '#Tawakkul', '#ShortsViral'];

  if (q.includes('exhaust') || q.includes('tired') || q.includes('alone') || q.includes('battle')) {
    lines = [
      'To the soul fighting silent battles:',
      'read this and exhale:',
      'Allah sees every tear you hide.',
      'He knows how hard you are trying.',
      '"Indeed, Allāh is with the patient."',
      'Ease is already on its way. 🕊️'
    ];
    voiceover = `(Warm, reassuring, empathetic tone)\n"If today felt heavier than usual, and you feel like no one truly understands the silent battles you are carrying alone...\n\n(Pause 0.8s)\nRemember: Allah sees you.\n\nHe hears the silent prayers you cannot put into words.\n\nEvery heavy breath, every drop of tears, every second of patience is recorded with Him.\n\n(Gentle reassurance)\nRest your heart tonight. Relief is already on its way to you."`;
    title = 'To The Soul Fighting Silent Battles Today... 🕊️ | Path to Peace';
    description = `You are not alone. When nobody sees what you are going through, Allah sees your heart, your patience, and your silent prayers.\n\n🕊️ Channel: Path to Peace (P.T.P)\n📖 Reflection: Surah Al-Baqarah (2:153)\n🤲 "Indeed, Allāh is with the patient."\n\nTake solace in His presence. Subscribe to Path to Peace.\n\n#PathToPeace #SilentBattles #IslamicReminder #Patience #Sabr #Healing #InnerPeace`;
    pinnedComment = 'Drop a 🕊️ if you are carrying something heavy today. Remember: you never have to carry it alone. Allah is with you.';
  } else if (q.includes('anxious') || q.includes('worry') || q.includes('future') || q.includes('fear')) {
    lines = [
      'If your heart is anxious about tomorrow,',
      'let this bring you peace:',
      'The One who took care of you yesterday,',
      'will take care of you today and tomorrow.',
      'Surrender the worry to Him.',
      'His plan is gentler than your fears. 🌿'
    ];
    voiceover = `(Gentle, grounding, calm whisper)\n"If your mind has been racing with worry about tomorrow...\n\nTake a deep breath and let your shoulders drop.\n\n(Pause 0.8s)\nYou don’t have to figure everything out today.\n\nThe same Lord who carried you through yesterday’s storms is already in your tomorrow.\n\nSurrender the uncertainty to Allah. He will never abandon a heart that trusts in Him."`;
    title = 'Stop Worrying About Tomorrow... Listen To This 🕊️ | Path to Peace';
    description = `Cast your anxieties and future worries to the One who manages the entire universe with absolute mercy and precision.\n\n🕊️ Channel: Path to Peace (P.T.P)\n📖 Reflection: Surah At-Talaq (65:3)\n🤲 "And whoever relies upon Allāh - then He is sufficient for him."\n\n#PathToPeace #AnxietyRelief #Tawakkul #TrustAllah #IslamicReminder #InnerPeace`;
    pinnedComment = 'Say "Alhamdulillah" and let go of the worry. Allah is in control of your tomorrow. 🤍';
  } else if (q.includes('break') || q.includes('grief') || q.includes('heart') || q.includes('hurt') || q.includes('sad')) {
    lines = [
      'If your heart feels broken right now,',
      'remember this promise:',
      'Allah never breaks something in your life,',
      'except to rebuild it better.',
      '"Unquestionably, by the remembrance of Allah',
      'hearts find rest." 🕊️'
    ];
    voiceover = `(Gentle soothing voice)\n"To the heart that feels fractured and tender today...\n\nKnow that Allah is closest to the brokenhearted.\n\n(Pause 0.8s)\nWhat feels like an ending right now is just Allah closing a door that was hurting you, so He can open the door that will heal you.\n\nPlace your heart in His hands. He will mend every broken piece."`;
    title = 'When Your Heart Feels Broken, Remember This... 💔🕊️ | Path to Peace';
    description = `A tender reminder for anyone healing from heartbreak, grief, or disappointment. Allah is the healer of all broken hearts.\n\n🕊️ Channel: Path to Peace (P.T.P)\n📖 Reflection: Surah Ar-Ra'd (13:28)\n\n#PathToPeace #Heartbreak #Healing #InnerPeace #Allah #IslamicReminder`;
    pinnedComment = 'Leave a 🤲 for healing. May Allah soothe every ache in your chest tonight.';
  } else if (q && !q.includes('delay') && !q.includes('overwhelm') && !q.includes('stress')) {
    // Smart dynamic adapter for any custom raw quote/thought
    const words = quote.trim().split(/\s+/);
    if (words.length > 5) {
      const chunk1 = words.slice(0, Math.ceil(words.length / 3)).join(' ');
      const chunk2 = words.slice(Math.ceil(words.length / 3), Math.ceil(words.length * 2 / 3)).join(' ');
      const chunk3 = words.slice(Math.ceil(words.length * 2 / 3)).join(' ');
      lines = [
        'Take a breath and remember:',
        `"${chunk1}`,
        `${chunk2}`,
        `${chunk3}"`,
        'Allah is closer to you than your jugular vein.',
        'Trust His divine plan. 🕊️'
      ];
    }
    title = 'A Gentle Reminder For Your Soul Today 🕊️ | Path to Peace';
  }

  return {
    lines,
    voiceover,
    ytTrack,
    pixabayQuery,
    visualConcept,
    matchedVideoId,
    title,
    description,
    pinnedComment,
    hashtags
  };
}

const DEFAULT_SOCIAL_CHANNELS = [
  {
    id: 'youtube',
    name: 'YouTube & Shorts',
    badge: '🔴 YouTube',
    color: '#ef4444',
    connected: false,
    accountName: '',
    handle: '',
    channelId: '',
    avatar: '🕊️',
    autoPost: true,
    privacy: 'public',
    sessionToken: '',
    connectedAt: null,
    totalPosts: 0
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    badge: '🎵 TikTok',
    color: '#ec4899',
    connected: false,
    accountName: '',
    handle: '',
    channelId: '',
    avatar: '✨',
    autoPost: true,
    privacy: 'public',
    sessionToken: '',
    connectedAt: null,
    totalPosts: 0
  },
  {
    id: 'facebook',
    name: 'Facebook Page & Reels',
    badge: '📘 Facebook',
    color: '#3b82f6',
    connected: false,
    accountName: '',
    handle: '',
    channelId: '',
    avatar: '📖',
    autoPost: true,
    privacy: 'public',
    sessionToken: '',
    connectedAt: null,
    totalPosts: 0
  },
  {
    id: 'instagram',
    name: 'Instagram Reels',
    badge: '📸 Instagram',
    color: '#f43f5e',
    connected: false,
    accountName: '',
    handle: '',
    channelId: '',
    avatar: '🌙',
    autoPost: false,
    privacy: 'public',
    sessionToken: '',
    connectedAt: null,
    totalPosts: 0
  }
];

// Every letter and mark of the Quran is drawn with the bundled Amiri font. If it has not loaded, the canvas would
// fall back to a system font that can drop letters, so nothing is drawn into a video until it has.
const QURAN_FONT_SAMPLE = 'وَجَآءَتۡ سَكۡرَةُ ٱلۡمَوۡتِ بِٱلۡحَقِّۖ ۝١٩';
let quranFontReady = null;
export function ensureQuranFont() {
  if (!document.fonts?.load) return Promise.resolve();
  quranFontReady ??= Promise.all(['bold', 'normal'].map(weight => document.fonts.load(`${weight} 48px 'Amiri'`, QURAN_FONT_SAMPLE)))
    .then(([bold, regular]) => {
      if (!bold?.length || !regular?.length) throw new Error('missing');
    })
    .catch(() => { quranFontReady = null; throw new Error('The Quran font did not load, so no video was made. Check your connection and try again.'); });
  return quranFontReady;
}
/** Whether this browser can hand a video file to the phone's share menu. */
const canShareFiles = file => { try { return !!(navigator.share && navigator.canShare?.({ files: [file] })); } catch { return false; } };
export default function App() {
  const [activeMode, setActiveMode] = useState('lessons'); // 'quran' | 'lessons' | 'reflection' | 'nature'
  const [reflectionQuote, setReflectionQuote] = useState('I feel overwhelmed by stress, like everyone else is moving forward while my prayers feel delayed.');
  const [reflectionTextLines, setReflectionTextLines] = useState([
    'If you feel left behind right now,',
    'read this carefully:',
    'A delay from Allah is never a denial.',
    'He is not making you wait to punish you.',
    'He is preparing you for what you asked for.',
    'Trust His timing. 🤍'
  ]);
  const initialPtpPkg = buildPtpReflectionPackage('I feel overwhelmed by stress, like everyone else is moving forward while my prayers feel delayed.');
  const [reflectionVoiceoverScript, setReflectionVoiceoverScript] = useState(initialPtpPkg.voiceover);

  // Dynamic Font Resizing & Frame-Safe Constraints
  const [arabicFontScale, setArabicFontScale] = useState(1.0); // 0.65 to 1.65x
  const [translationFontScale, setTranslationFontScale] = useState(1.0); // 0.65 to 1.65x
  const [reflectionFontSize, setReflectionFontSize] = useState(50); // 20px to 54px on 1080p
  const [fontPreset, setFontPreset] = useState('normal'); // 'compact' | 'normal' | 'large' | 'cinematic'

  const applyFontPreset = (preset) => {
    setFontPreset(preset);
    if (preset === 'compact') {
      setArabicFontScale(0.8);
      setTranslationFontScale(0.85);
      setReflectionFontSize(26);
    } else if (preset === 'normal') {
      setArabicFontScale(1.0);
      setTranslationFontScale(1.0);
      setReflectionFontSize(34);
    } else if (preset === 'large') {
      setArabicFontScale(1.22);
      setTranslationFontScale(1.18);
      setReflectionFontSize(42);
    } else if (preset === 'cinematic') {
      setArabicFontScale(1.42);
      setTranslationFontScale(1.30);
      setReflectionFontSize(48);
    }
  };

  // Persistent Social Media Accounts & Saved Sessions
  const [socialChannels, setSocialChannels] = useState(() => {
    try {
      const saved = localStorage.getItem('proease_social_sessions_v3');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) return DEFAULT_SOCIAL_CHANNELS.map(channel => ({ ...channel,
        ...(parsed.find(item => item && item.id === channel.id) || {}), connected: false, verified: false }));
    } catch (e) {}
    return DEFAULT_SOCIAL_CHANNELS;
  });

  // Save social channels to localStorage whenever changed
  useEffect(() => {
    try {
      localStorage.setItem('proease_social_sessions_v3', JSON.stringify(socialChannels));
    } catch (e) {}
  }, [socialChannels]);

  // Auto-Post on Recording Complete Toggle (Persisted)
  const [autoPostOnFinish, setAutoPostOnFinish] = useState(() => {
    try {
      const saved = localStorage.getItem('proease_autopost_on_finish');
      if (saved !== null) return JSON.parse(saved) === true;
    } catch (e) {}
    return false;
  });

  useEffect(() => {
    try {
      localStorage.setItem('proease_autopost_on_finish', JSON.stringify(autoPostOnFinish));
    } catch (e) {}
  }, [autoPostOnFinish]);

  // Modals & Panels for Social Accounts & Publishing
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [connectingChannel, setConnectingChannel] = useState(null); // Platform currently connecting in OAuth modal
  const [authConnectingTab, setAuthConnectingTab] = useState('token'); // 'token' | 'oauth'
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authStatusInfo, setAuthStatusInfo] = useState({ callbackUrl: '', configuredProviders: {} });
  const [serviceVersion,setServiceVersion]=useState(0);
  const vaultRestoreTried=useRef(new Set());
  const [serviceState,setServiceState]=useState({connected:false,error:''});

  const [publishModalData, setPublishModalData] = useState(null); // Live auto-posting status data

  // Sync active social sessions from backend server on mount
  useEffect(() => {
    // Direct posting is paused: no account or service is contacted, so nothing can be auto-posted.
    if(!DIRECT_POSTING){setServiceState({connected:false,error:''});setSocialChannels(previous=>previous.map(channel=>({...channel,connected:false,direct:false})));return;}
    if(!serviceConfig().base){
      // No server: YouTube posts directly from this page; other platforms need the service.
      setServiceState({connected:false,error:''});const profile=youtubeProfile();
      setSocialChannels(previous=>previous.map(channel=>channel.id==='youtube'&&profile?{...channel,...profile,connected:true,verified:true,direct:true}:{...channel,connected:false,direct:false}));
      if(profile&&googleClientId())loadGoogleSignIn().catch(()=>{});
      return;}
    const controller=new AbortController();
    // A free server sleeps when idle and takes up to a minute to wake; say so instead of looking broken.
    const waking=setTimeout(()=>setServiceState(previous=>previous.connected?previous:{connected:false,error:'',waking:true}),3500);
    apiFetch('/api/auth/status',{signal:controller.signal})
      .then(async res => {const data=await res.json();if(!res.ok)throw new Error(data.error||'Publishing service could not connect.');return data;})
      .then(async data => {
        if (data && data.sessions) {
          // Free servers lose their saved connections on restart. Keep the encrypted copy it gives us,
          // and hand it back once if it comes back empty.
          const base=serviceConfig().base,stored=readSessionVault(base),anyConnected=Object.values(data.sessions).some(session=>session?.connected);
          if(data.vault)writeSessionVault(base,data.vault);
          else if(!anyConnected&&stored&&!vaultRestoreTried.current.has(base)){
            vaultRestoreTried.current.add(base);
            try{const response=await apiFetch('/api/auth/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({vault:stored}),signal:controller.signal});
              const result=await response.json().catch(()=>({}));
              if(response.ok&&result.restored){setServiceVersion(value=>value+1);return;}
              if(!response.ok)writeSessionVault(base,'');
            }catch(error){if(error.name==='AbortError')return;}
          }
          setServiceState({connected:true,error:''});
          setAuthStatusInfo({
            callbackUrl: data.callbackUrl || '',
            configuredProviders: data.configuredProviders || {}
          });
          setSocialChannels(prev => prev.map(ch => {
            ch = { ...ch, direct: false };
            const s = data.sessions[ch.id];
            if (s && s.connected) {
              return {
                ...ch,
                connected: true,
                accountName: s.accountName || ch.accountName,
                handle: s.handle || ch.handle,
                avatar: s.avatar || ch.avatar,
                channelId: s.channelId || ch.channelId,
                autoPost: s.autoPost !== undefined ? s.autoPost : ch.autoPost,
                privacy: s.privacy || ch.privacy,
                totalPosts: s.totalPosts || ch.totalPosts,
                verified: s.verified || false
              };
            }
            return { ...ch, connected: false, verified: false };
          }));
        }
      })
      .catch(error => {if(error.name==='AbortError')return;setServiceState({connected:false,error:error.message});setSocialChannels(previous=>previous.map(channel=>({...channel,connected:false})));})
      .finally(()=>clearTimeout(waking));
    return()=>{clearTimeout(waking);controller.abort();};
  }, [serviceVersion]);

  // Listen for OAuth Popup PostMessage Completion
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== apiOrigin() || event.source !== oauthPopupRef.current) return;
      if (event.data && event.data.type === 'OAUTH_AUTH_SUCCESS') {
        const { provider, session } = event.data;
        setSocialChannels(prev => prev.map(ch => ch.id === provider ? {
          ...ch,
          connected: true,
          accountName: session.accountName || ch.accountName,
          handle: session.handle || ch.handle,
          avatar: session.avatar || ch.avatar,
          channelId: session.channelId || ch.channelId,
          autoPost: true,
          privacy: session.privacy || ch.privacy,
          verified: true,
          connectedAt: 'Real OAuth Session Active'
        } : ch));
        setConnectingChannel(null);
        setShareStatus(`✓ ${provider.toUpperCase()} Authorized successfully via OAuth!`);
        setTimeout(() => setShareStatus(''), 4500);
      } else if (event.data && event.data.type === 'OAUTH_AUTH_ERROR') {
        setAuthError(`OAuth cancelled or rejected: ${event.data.error || 'Unknown error'}`);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  const [publishedHistory, setPublishedHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('proease_published_history_v1');
      if (saved && Array.isArray(JSON.parse(saved))) return JSON.parse(saved).filter(item => item && typeof item.title === 'string' && typeof item.date === 'string' && typeof item.channelNames === 'string');
    } catch (e) {}
    return [];
  });

  const previewVoiceover = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(reflectionVoiceoverScript);
      utt.rate = 0.95;
      utt.pitch = 1.0;
      window.speechSynthesis.speak(utt);
    }
  };
  const [surahs, setSurahs] = useState([]);
  const [selectedSurah, setSelectedSurah] = useState(null);
  const [selectedLesson, setSelectedLesson] = useState(DEFAULT_LESSON);
  const [lessonCategory, setLessonCategory] = useState('all');
  const [lessonSearch, setLessonSearch] = useState('');
  const [selectedReciter, setSelectedReciter] = useState('Husary_128kbps');
  // The language the meaning is shown in. The recitation itself is always the Arabic, by the chosen reciter.
  const [meaningLanguage, setMeaningLanguageState] = useState(savedMeaning);
  const [meaningOptions, setMeaningOptions] = useState([meaningInfo('en')]);
  const setMeaningLanguage = id => { setMeaningLanguageState(id); saveMeaning(id); };
  useEffect(() => { availableMeanings().then(list => { setMeaningOptions(list); if (!list.some(item => item.id === meaningLanguage)) setMeaningLanguageState('en'); }); }, []);
  useEffect(() => { ensureMeaningFont(meaningLanguage).catch(() => {}); }, [meaningLanguage]);
  const [ayahData, setAyahData] = useState([]);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingComplete, setIsProcessingComplete] = useState(false);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState('gradient');
  const [bgCategory, setBgCategory] = useState('all');
  const [processingSpeed, setProcessingSpeed] = useState(1.0); // 1.0x Normal Speed default (Pristine authentic recitation)
  const [statusText, setStatusText] = useState('Ready');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadFilename, setDownloadFilename] = useState('');
  const [aspectRatio, setAspectRatio] = useState('9:16'); // '16:9' | '9:16'

  // Captions & Reciter Credits State
  const [captionsPlatform, setCaptionsPlatform] = useState('youtube'); // 'youtube' | 'shorts' | 'social'
  const [captionsTitleStyle, setCaptionsTitleStyle] = useState('emotional'); // 'emotional' | 'seo' | 'hook'
  const [copiedField, setCopiedField] = useState(null);
  const [recordedFile, setRecordedFile] = useState(null);
  const [completedAsset, setCompletedAsset] = useState(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [inspectorTab, setInspectorTab] = useState('content');
  const [workspaceTab, setWorkspaceTab] = useState('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [renderPhase, setRenderPhase] = useState('');
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderEngine,setRenderEngine]=useState('browser');
  const [knownDurations,setKnownDurations]=useState({});
  const [exportSize,setExportSizeState]=useState(()=>{try{return EXPORT_SIZES.some(([id])=>id===localStorage.getItem('proease_export_size'))?localStorage.getItem('proease_export_size'):'720p';}catch{return '1080p';}});
  const setExportSize=value=>{setExportSizeState(value);try{localStorage.setItem('proease_export_size',value);}catch{}};
  const [exportSupport,setExportSupport]=useState({fast:false,sizes:{},checked:false});
  // How the last export was made (fast or recorded, and why), shown under the finished video.
  const [exportInfo,setExportInfo]=useState(null);
  // Start loading the Quran font straight away; the preview's drawing loop picks it up once it is ready.
  useEffect(()=>{ensureQuranFont().catch(error=>setStatusText(error.message));},[]);
  const [backgroundStatus,setBackgroundStatus]=useState('ready');
  const [natureDuration,setNatureDuration]=useState(600);
  const [natureSound,setNatureSound]=useState('auto');
  // Nature sound volume (0 to 100) and, for recitations, whether a nature sound plays quietly underneath (off unless chosen).
  const [natureVolume,setNatureVolume]=useState(()=>{try{const saved=localStorage.getItem('proease_nature_volume');return saved!==null&&Number.isFinite(Number(saved))?Number(saved):80;}catch{return 80;}});
  const [natureUnder,setNatureUnder]=useState(()=>{try{return localStorage.getItem('proease_nature_under')==='on';}catch{return false;}});
  useEffect(()=>{try{localStorage.setItem('proease_nature_volume',String(natureVolume));localStorage.setItem('proease_nature_under',natureUnder?'on':'off');}catch{}},[natureVolume,natureUnder]);
  const [capacity,setCapacity]=useState(null);
  useEffect(()=>{exportCapacity().then(setCapacity).catch(()=>{});},[]);
  // A nature video needs scenery: start from an ocean scene instead of the plain gradient.
  useEffect(()=>{if(activeMode==='nature'&&selectedVideoUrl==='gradient'){const scene=PRESET_VIDEOS.find(video=>video.category==='sea');if(scene)setSelectedVideoUrl(scene.videoUrl);}},[activeMode]);
  useEffect(()=>{const changed=()=>setServiceVersion(value=>value+1);window.addEventListener('proease-service-change',changed);return()=>window.removeEventListener('proease-service-change',changed);},[]);
  const [authForm, setAuthForm] = useState({ token: '', pageId: '', privacy: 'public' });
  const [tikTokCreator,setTikTokCreator]=useState(null);
  const [tikTokSettings,setTikTokSettings]=useState({privacy:'',disableDuet:true,disableStitch:true,disableComment:true});
  useEffect(()=>{setTikTokCreator(null);setTikTokSettings(previous=>({...previous,privacy:''}));if(!socialChannels.some(channel=>channel.id==='tiktok'&&channel.connected))return;let active=true;apiFetch('/api/auth/tiktok/creator').then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error);return data;}).then(data=>{if(active)setTikTokCreator(data.creator);}).catch(error=>{if(active)setShareStatus(error.message);});return()=>{active=false;};},[serviceVersion,socialChannels.find(channel=>channel.id==='tiktok')?.connected,socialChannels.find(channel=>channel.id==='tiktok')?.channelId]);
  const [shareStatus, setShareStatus] = useState('');
  const [showAiModal, setShowAiModal] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');

  const logoImgObjRef = useRef(null);
  const oauthPopupRef = useRef(null);
  const playbackGenerationRef = useRef(0);
  const ambientRef = useRef(null);
  const renderOverlayRef = useRef(null);
  const exportDrawRef = useRef(null);
  const activeBackgroundRef = useRef('gradient');
  const backendRenderingRef = useRef(false);
  const renderRequestRef = useRef(null);
  const backgroundKindRef=useRef(selectedVideoUrl);backgroundKindRef.current=selectedVideoUrl;
  const publishInFlightRef = useRef(false);
  const completedAssetRef = useRef(null);
  const autoPostEnabledRef = useRef(autoPostOnFinish);
  const autoPostTimerRef = useRef(null);
  autoPostEnabledRef.current = autoPostOnFinish;
  const setAutoPostEnabled = value => {
    autoPostEnabledRef.current = value;
    setAutoPostOnFinish(value);
    if (!value && autoPostTimerRef.current) { clearTimeout(autoPostTimerRef.current); autoPostTimerRef.current = null; }
  };
  const saveCompletedVideo = (file, metadata, mode, ratio) => {
    const asset = createVideoAsset(file, metadata, mode, ratio);
    completedAssetRef.current = asset;
    setCompletedAsset(asset);
    setRecordedFile(file);
    return asset;
  };
  const updateAsset = asset => { completedAssetRef.current = asset; setCompletedAsset(asset); };
  const queueAutoPost = asset => {
    if (autoPostTimerRef.current) clearTimeout(autoPostTimerRef.current);
    autoPostTimerRef.current = setTimeout(() => {
      autoPostTimerRef.current = null;
      if (autoPostEnabledRef.current && completedAssetRef.current?.id === asset.id && !backendRenderingRef.current) {
        publishToConnectedAccounts(null, completedAssetRef.current, { auto: true });
      }
    }, 900);
  };
  const socialChannelsRef = useRef(socialChannels);
  socialChannelsRef.current = socialChannels;
  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);
  useEffect(() => () => { if (logoUrl.startsWith('blob:')) URL.revokeObjectURL(logoUrl); }, [logoUrl]);
  useEffect(() => () => { if (selectedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(selectedVideoUrl); }, [selectedVideoUrl]);

  useEffect(() => {
    if (!logoUrl) {
      logoImgObjRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = logoUrl;
    img.onload = () => { logoImgObjRef.current = img; };
    img.onerror = () => { logoImgObjRef.current = null; setShareStatus('Could not load the logo. Choose a valid image file.'); };
    return () => { img.onload = null; img.onerror = null; };
  }, [logoUrl]);

  // Background Video Source Tabs & Pexels Search State
  const [bgTab, setBgTab] = useState('presets'); // 'presets' | 'pexels' | 'upload'
  const [searchKeys, setSearchKeys] = useState(() => Object.fromEntries(SEARCH_PROVIDERS.map(provider => [provider.id, searchKey(provider.id)])));
  const [searchQuery, setSearchQuery] = useState('ocean waves');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const updateSearchKey = (id, value) => { saveSearchKey(id, value); setSearchKeys(keys => ({...keys, [id]: value})); };

  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const audioRefA = useRef(null);
  const audioRefB = useRef(null);
  const activeSlotRef = useRef('A'); // Alternating buffer slot: 'A' or 'B'
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const animationFrameIdRef = useRef(null);
  const renderHeartbeatRef = useRef(null);
  const surahCacheRef = useRef({});
  const isPlayingRef = useRef(false);
  const isRecordingRef = useRef(false);
  const currentAyahIndexRef = useRef(0);
  const watchdogTimerRef = useRef(null);
  const reflectionTimerRef = useRef(null);
  const audioCtxRef = useRef(null);
  const masterGainRef = useRef(null);
  const destNodeRef = useRef(null);
  const audioSourceARef = useRef(null);
  const audioSourceBRef = useRef(null);
  const activeBufferSourceRef = useRef(null);
  const scheduledSourcesRef = useRef([]);
  const schedulerTimerRef = useRef(null);
  const audioBufferCacheRef = useRef(new Map());
  const audioLoadingPromisesRef = useRef(new Map());
  const verseChangeTimeRef = useRef(performance.now());
  const lastVideoCanvasRef = useRef(null);
  const lastVideoCacheTimeRef = useRef(0);
  const canvasStreamRef = useRef(null);
  const combinedStreamRef = useRef(null);

  // Continuous Ref Sync for Uninterrupted Canvas Render Loop
  const ayahDataRef = useRef([]);
  const activeModeRef = useRef('surah');
  const selectedLessonRef = useRef(null);
  const selectedSurahRef = useRef(null);
  const aspectRatioRef = useRef('16:9');
  const arabicFontScaleRef = useRef(1.0);
  const translationFontScaleRef = useRef(1.0);
  const reflectionFontSizeRef = useRef(28);
  const reflectionTextLinesRef = useRef([]);

  ayahDataRef.current = ayahData;
  currentAyahIndexRef.current = currentAyahIndex;
  activeModeRef.current = activeMode;
  selectedLessonRef.current = selectedLesson;
  selectedSurahRef.current = selectedSurah;
  aspectRatioRef.current = aspectRatio;
  arabicFontScaleRef.current = arabicFontScale;
  translationFontScaleRef.current = translationFontScale;
  reflectionFontSizeRef.current = reflectionFontSize;
  reflectionTextLinesRef.current = reflectionTextLines;

  // Web Audio Bridge Initializer: Connects audio elements seamlessly to recording stream and speakers
  // Guaranteed persistent references prevent V8 garbage-collection crashes during recording
  const initAudioBridge = () => {
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        audioCtxRef.current = new AudioContextClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const existingTrack = destNodeRef.current ? destNodeRef.current.stream.getAudioTracks()[0] : null;
      const trackIsHealthy = existingTrack && existingTrack.readyState === 'live';

      if (!masterGainRef.current || !destNodeRef.current || !trackIsHealthy) {
        const dest = ctx.createMediaStreamDestination();
        const gain = ctx.createGain();
        gain.gain.value = 1.0;
        gain.connect(dest);
        gain.connect(ctx.destination);

        destNodeRef.current = dest;
        masterGainRef.current = gain;

        if (audioRefA.current) {
          try {
            audioRefA.current.crossOrigin = 'anonymous';
            if (!audioSourceARef.current) {
              const srcA = ctx.createMediaElementSource(audioRefA.current);
              srcA.connect(gain);
              audioSourceARef.current = srcA;
              audioRefA.current._connected = true;
            } else {
              try {
                audioSourceARef.current.disconnect();
                audioSourceARef.current.connect(gain);
              } catch(discErr) {}
            }
          } catch(e) {
            console.warn('AudioSource A attachment notice:', e);
          }
        }

        if (audioRefB.current) {
          try {
            audioRefB.current.crossOrigin = 'anonymous';
            if (!audioSourceBRef.current) {
              const srcB = ctx.createMediaElementSource(audioRefB.current);
              srcB.connect(gain);
              audioSourceBRef.current = srcB;
              audioRefB.current._connected = true;
            } else {
              try {
                audioSourceBRef.current.disconnect();
                audioSourceBRef.current.connect(gain);
              } catch(discErr) {}
            }
          } catch(e) {
            console.warn('AudioSource B attachment notice:', e);
          }
        }
      }
      return destNodeRef.current ? destNodeRef.current.stream : null;
    } catch (e) {
      console.warn('Web Audio bridge initialization:', e);
      return null;
    }
  };

  // Ambient soundtrack for previews: a calm tone for reflections, the chosen nature sound for scenery.
  const sceneCategory = () => PRESET_VIDEOS.find(video => video.videoUrl === backgroundKindRef.current || video.sources.includes(backgroundKindRef.current))?.category;
  const currentAmbientSound = () => activeModeRef.current === 'nature' ? resolveNatureSound(natureSound, sceneCategory()) : 'drone';
  const ambientLevel = () => activeModeRef.current === 'nature' ? natureVolume / 100 : 1;
  // Under a recitation the nature sound stays well below the voice.
  const underRecitation = () => natureUnder && ['lessons', 'quran'].includes(activeModeRef.current) ? { sound: resolveNatureSound(natureSound, sceneCategory()), level: natureVolume / 100 * 0.3 } : null;
  const playAmbientTone = () => {
    try {
      const ctx = audioCtxRef.current;
      if (!ctx || !masterGainRef.current) return null;
      const ambient = createAmbient(ctx, masterGainRef.current, currentAmbientSound(), ambientLevel());
      ambient.start(ctx.currentTime + 0.05);
      return { stop: () => { ambient.stop(); setTimeout(() => ambient.disconnect(), 1500); } };
    } catch (e) {
      return null;
    }
  };

  // Resilient Gapless Audio Buffer Preloader (Single-flight Promise caching & safe PCM decoding)
  const preloadAudioBuffer = async (url) => {
    if (!url) return null;
    if (audioBufferCacheRef.current.has(url)) {
      return audioBufferCacheRef.current.get(url);
    }
    if (audioLoadingPromisesRef.current.has(url)) {
      return audioLoadingPromisesRef.current.get(url);
    }

    const loaderPromise = (async () => {
      try {
        let res = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
        if (!res || !res.ok) {
          res = await apiFetch(`/api/proxy?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15000) }).catch(() => null);
        }
        if (!res || !res.ok) return null;
        const arrayBuffer = await res.arrayBuffer();
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          audioCtxRef.current = new AudioContextClass();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const bufCopy = arrayBuffer.slice(0);
        const decoded = await new Promise((resolve, reject) => {
          ctx.decodeAudioData(bufCopy, resolve, reject);
        });
        audioBufferCacheRef.current.set(url, decoded);
        setKnownDurations(previous => previous[url] === decoded.duration ? previous : Object.fromEntries([...Object.entries(previous).slice(-400), [url, decoded.duration]]));
        while (audioBufferCacheRef.current.size > 12) audioBufferCacheRef.current.delete(audioBufferCacheRef.current.keys().next().value);
        return decoded;
      } catch (err) {
        console.warn('Audio decode notice for', url, err);
        return null;
      } finally {
        audioLoadingPromisesRef.current.delete(url);
      }
    })();

    audioLoadingPromisesRef.current.set(url, loaderPromise);
    return loaderPromise;
  };

  const fetchQuranJson = async (path,signal) => {
    const match=path.match(/^\/surah\/(\d+)/);
    const response=await fetch(assetUrl(match?`quran/${Number(match[1])}.json`:'quran/chapters.json'),{signal});
    if(!response.ok)throw new Error('Quran text could not load. Refresh the page to update its files.');
    const data=await response.json();
    if(!Array.isArray(data)||!data.length)throw new Error('Quran text was incomplete.');
    if(!match)return {code:200,data};
    return {code:200,data:['arabic','transliteration','translation'].map(key=>({ayahs:data.map(verse=>({numberInSurah:verse.numberInSurah,text:verse[key]}))}))};
  };

  // 1. Fetch Surah List on Mount
  useEffect(() => {
    const controller = new AbortController();
    fetchQuranJson('/surah', controller.signal)
      .then(data => {
        if (data.code === 200 && data.data) {
          if (!Array.isArray(data.data) || data.data.some(item => !Number.isInteger(item.number) || typeof item.englishName !== 'string')) throw new Error('The Quran service returned an invalid Surah list. Please retry.');
          setSurahs(data.data);
          setSelectedSurah(previous => data.data.find(item => item.number === previous?.number) || data.data[0]);
        }
      })
      .catch(err => { if (!controller.signal.aborted && ['quran', 'lessons'].includes(activeModeRef.current)) setLoadError(err.message); });
    return () => controller.abort();
  }, [loadVersion]);

  // 2. Fetch Ayah Data when Selected Surah, Lesson, or Reciter Changes
  useEffect(() => {
    if (activeMode === 'reflection' || activeMode === 'nature') { setStatusText('Ready'); return; }
    if (activeMode === 'quran' && !selectedSurah) return;
    const controller = new AbortController();
    setLoadError('');
    setAyahData([]);
    let surahNum = 1;
    let startAyah = 1;
    let endAyah = 999;

    if (activeMode === 'lessons' && selectedLesson) {
      surahNum = selectedLesson.surahNumber;
      startAyah = selectedLesson.startAyah || 1;
      endAyah = selectedLesson.endAyah || 999;
      setStatusText(`Loading: ${selectedLesson.title}...`);
    } else if (selectedSurah) {
      surahNum = selectedSurah.number;
      setStatusText(`Loading Surah ${selectedSurah.englishName}...`);
    }

    const surahPadded = surahNum.toString().padStart(3, '0');
    const reciterFolder = RECITERS_METADATA[selectedReciter] ? RECITERS_METADATA[selectedReciter].folder : 'Husary_128kbps';

    const applyVerses = async (englishList) => {
      if (controller.signal.aborted) return;
      let rawList = englishList;
      try { rawList = await withMeaning(englishList, meaningLanguage, surahNum); }
      catch (error) { if (!controller.signal.aborted) setLoadError(`${error.message} Showing English instead.`); }
      if (controller.signal.aborted) return;
      let verses = rawList.map(item => {
        const numInSurah = item.numberInSurah;
        const ayahPadded = numInSurah.toString().padStart(3, '0');
        return {
          surahNumber: surahNum,
          numberInSurah: numInSurah,
          arabic: item.arabic,
          transliteration: item.transliteration,
          translation: item.translation,
          audioUrl: `https://everyayah.com/data/${reciterFolder}/${surahPadded}${ayahPadded}.mp3`
        };
      });

      if (activeMode === 'lessons' && selectedLesson) {
        verses = verses.filter(v => v.numberInSurah >= startAyah && v.numberInSurah <= endAyah);
      }

      if (!verses.length) throw new Error('No verses were found in this selection. Choose another lesson.');
      setAyahData(verses);
      setCurrentAyahIndex(0);
      currentAyahIndexRef.current = 0;
      const name = activeMode === 'lessons' ? selectedLesson.title : (selectedSurah ? selectedSurah.englishName : 'Surah');
      setStatusText(`Ready: ${name} (${verses.length} Ayats)`);

      // PRELOAD: Buffer audio into Web Audio AudioBuffers & dual slots for true 0ms gapless playback
      if (verses.length > 0 && audioRefA.current) {
        audioRefA.current.src = verses[0].audioUrl;
        audioRefA.current.preload = 'auto';
      }
      if (verses.length > 1 && audioRefB.current) {
        audioRefB.current.src = verses[1].audioUrl;
        audioRefB.current.preload = 'auto';
      }
      verses.slice(0, 6).forEach(v => {
        preloadAudioBuffer(v.audioUrl);
        const p = new Audio();
        p.src = v.audioUrl;
        p.preload = 'auto';
      });
    };

    if (surahCacheRef.current[surahNum]) {
      applyVerses(surahCacheRef.current[surahNum]).catch(err => { if (!controller.signal.aborted) setLoadError(err.message); });
      return () => controller.abort();
    }

    const multiEditionEndpoint = `https://api.alquran.cloud/v1/surah/${surahNum}/editions/quran-uthmani,en.transliteration,en.sahih`;

    fetchQuranJson(`/surah/${surahNum}/editions/quran-uthmani,en.transliteration,en.sahih`, controller.signal)
      .then(json => {
        if (!Array.isArray(json.data) || json.data.length !== 3 || json.data.some(edition => !Array.isArray(edition.ayahs))) throw new Error('The Quran service returned incomplete text. Please retry.');
        if (json.code === 200 && json.data && json.data.length === 3) {
          const uthmani = json.data[0].ayahs;
          const translit = json.data[1].ayahs;
          const trans = json.data[2].ayahs;

          const rawList = uthmani.map((item, idx) => ({
            numberInSurah: item.numberInSurah,
            arabic: item.text,
            transliteration: translit[idx] ? translit[idx].text : '',
            translation: trans[idx] ? trans[idx].text : ''
          }));

          surahCacheRef.current[surahNum] = rawList;
          return applyVerses(rawList);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) { setLoadError(`Failed to load Quran texts: ${err.message}`); setStatusText('Text unavailable'); }
      });
    return () => controller.abort();
  }, [selectedSurah, selectedLesson, activeMode, selectedReciter, meaningLanguage, loadVersion]);

  // 3. Background video. Each scene has backup sources; if one will not load in time, the next is tried.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !selectedVideoUrl) return;
    if (selectedVideoUrl === 'gradient') { activeBackgroundRef.current = 'gradient'; setBackgroundStatus('ready'); v.pause(); v.removeAttribute('src'); v.load(); return; }
    const sources = backgroundSources(selectedVideoUrl);
    let attempt = -1, timer = null, done = false;
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    v.autoplay = true;
    lastVideoCanvasRef.current = null;
    activeBackgroundRef.current = '';
    setBackgroundStatus('loading');
    const next = () => {
      clearTimeout(timer);
      if (done) return;
      attempt++;
      if (attempt >= sources.length) {
        done = true; activeBackgroundRef.current = '';
        setBackgroundStatus('failed');
        setStatusText('This scene would not load. Choose another scene, Studio gradient, or upload your own video.');
        return;
      }
      timer = setTimeout(next, 15000);
      v.src = sources[attempt];
      v.load();
      v.play()?.catch(() => {});
    };
    const ready = () => {
      if (done || v.readyState < 2) return;
      done = true; clearTimeout(timer);
      activeBackgroundRef.current = sources[attempt];
      setBackgroundStatus('ready');
      v.play()?.catch(() => {});
    };
    v.onerror = next;
    v.onloadeddata = ready;
    v.oncanplay = ready;
    next();
    return () => { done = true; clearTimeout(timer); v.onerror = null; v.onloadeddata = null; v.oncanplay = null; };
  }, [selectedVideoUrl, workspaceTab]);

  // 4. Search free stock video from every source the user has a key for.
  const runBackgroundSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const {results, errors, missingKeys} = await searchBackgrounds(searchQuery, {portrait: aspectRatio === '9:16'});
      setSearchResults(results);
      if (missingKeys.length === SEARCH_PROVIDERS.length) setShareStatus('Searched the free libraries. Add a free Pixabay key for many more clips.');
      else if (!results.length) setShareStatus(errors.length ? errors.join(' ') : 'No scenes found. Try other words.');
      else if (errors.length) setShareStatus(errors.join(' '));
    } finally { setSearching(false); }
  };

  // 5. Canvas Render Loop (requestAnimationFrame + 30fps Heartbeat for zero-stall captureStream)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const previewContext = canvas.getContext('2d');

    let isAlive = true;
    let lastPaintTime = Date.now();

    // target: an export canvas of any size. Layout is always worked out at 1080p and scaled up, so 4K text is sharp.
    const drawFrame = (overlayOnly = false, verseIndex = currentAyahIndexRef.current, target = null) => {
      if (!target) lastPaintTime = Date.now();
      const ctx = target ? target.getContext('2d') : previewContext;
      const width = target ? (aspectRatio === '9:16' ? 1080 : 1920) : canvas.width;
      const height = target ? (aspectRatio === '9:16' ? 1920 : 1080) : canvas.height;
      ctx.save();
      if (target) ctx.setTransform(target.width / width, 0, 0, target.height / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!overlayOnly && target) {
        const still = ctx.createLinearGradient(0, 0, width, height);
        still.addColorStop(0, '#040d1a'); still.addColorStop(0.5, '#0a2336'); still.addColorStop(1, '#020710');
        ctx.fillStyle = still; ctx.fillRect(0, 0, width, height);
      } else if (!overlayOnly) {

      // Draw Video Background (Always renders active frame; automatically resumes if paused or ended)
      const v = videoRef.current;
      let videoDrawn = false;
      if (backgroundKindRef.current!=='gradient' && v && v.videoWidth > 0) {
        try {
          const vRatio = v.videoWidth / v.videoHeight;
          const cRatio = width / height;
          let drawW, drawH, drawX, drawY;
          if (vRatio > cRatio) {
            drawH = height;
            drawW = height * vRatio;
            drawX = (width - drawW) / 2;
            drawY = 0;
          } else {
            drawW = width;
            drawH = width / vRatio;
            drawX = 0;
            drawY = (height - drawH) / 2;
          }
          ctx.drawImage(v, drawX, drawY, drawW, drawH);
          videoDrawn = true;

          // Cache pure video scenery frame to guarantee zero black flashes when video loops
          const now = Date.now();
          if (v.readyState >= 2 && !v.seeking && (!lastVideoCanvasRef.current || now - lastVideoCacheTimeRef.current > 400)) {
            if (!lastVideoCanvasRef.current) {
              lastVideoCanvasRef.current = document.createElement('canvas');
            }
            const lvc = lastVideoCanvasRef.current;
            if (lvc.width !== width || lvc.height !== height) {
              lvc.width = width;
              lvc.height = height;
            }
            const lvCtx = lvc.getContext('2d');
            lvCtx.drawImage(v, drawX, drawY, drawW, drawH);
            lastVideoCacheTimeRef.current = now;
          }

          if (v.paused || v.ended) {
            v.play().catch(() => {});
          }
        } catch (err) {
          videoDrawn = false;
        }
      }

      if (!videoDrawn && lastVideoCanvasRef.current) {
        // Paint last good scenery frame seamlessly while video loops
        ctx.drawImage(lastVideoCanvasRef.current, 0, 0);
        videoDrawn = true;
      }

      if (!videoDrawn) {
        const bgGrad = ctx.createLinearGradient(0, 0, width, height);
        bgGrad.addColorStop(0, '#040d1a');
        bgGrad.addColorStop(0.5, '#0a2336');
        bgGrad.addColorStop(1, '#020710');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.font = '30px Inter, sans-serif';
        ctx.textAlign = 'center';
        if(backgroundKindRef.current!=='gradient')ctx.fillText(v?.error ? 'Choose a scene or upload a background.' : 'Loading background scenery...', width / 2, height / 2);
      }

      }
      // Subtle readable overlay scrim (Keeps nature video scenery crisp & text 100% legible)
      if (activeModeRef.current !== 'nature') {
        const scrim = ctx.createLinearGradient(0, 0, 0, height);
        scrim.addColorStop(0, 'rgba(0, 0, 0, 0.40)');
        scrim.addColorStop(0.2, 'rgba(0, 0, 0, 0.20)');
        scrim.addColorStop(0.5, 'rgba(0, 0, 0, 0.40)');
        scrim.addColorStop(0.8, 'rgba(0, 0, 0, 0.50)');
        scrim.addColorStop(1, 'rgba(0, 0, 0, 0.65)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);

        // Top Header Badge & Verse Citation
        const topBadgeY = aspectRatio === '9:16' ? 90 : 50;
        const topSubY = aspectRatio === '9:16' ? 125 : 75;

        const activeM = activeModeRef.current;
        const selL = selectedLessonRef.current;
        const selS = selectedSurahRef.current;
        const refFSize = reflectionFontSizeRef.current;
        const refLines = reflectionTextLinesRef.current || [];
        const curVerses = ayahDataRef.current || [];
        const curVerse = curVerses[verseIndex];

        if (activeM === 'reflection') {
          ctx.fillStyle = '#fef08a';
          ctx.font = aspectRatio === '9:16' ? '700 30px Inter, sans-serif' : '700 26px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = 8;
          ctx.fillText('🕊️ PATH TO PEACE (P.T.P) • SHORT REFLECTION', width / 2, topBadgeY);

          // STRICT SAFE-ZONE CONTAINMENT FOR P.T.P REFLECTION
          const maxContentW = width * (aspectRatio === '9:16' ? 0.86 : 0.82);
          const topMinY = aspectRatio === '9:16' ? 180 : 100;
          const bottomMaxY = aspectRatio === '9:16' ? (height - 220) : (height - 110);
          const availableH = bottomMaxY - topMinY;
          const centerX = width / 2;

          let effFontSize = refFSize;
          const measureReflect = (fSize) => {
            ctx.font = `600 ${fSize}px 'Inter', sans-serif`;
            let allWrapped = [];
            refLines.forEach((origLine, lIdx) => {
              const wrapped = getWrappedLines(ctx, origLine, maxContentW);
              wrapped.forEach((wl) => {
                allWrapped.push({
                  text: wl,
                  isHighlight: lIdx === 2 || lIdx === 4 || lIdx === refLines.length - 1
                });
              });
            });
            const lineH = Math.round(fSize * 1.68);
            const totalH = allWrapped.length * lineH;
            return { allWrapped, lineH, totalH };
          };

          let rMeas = measureReflect(effFontSize);
          if (rMeas.totalH > availableH) {
            effFontSize = Math.max(16, Math.floor((availableH - 20) / (rMeas.allWrapped.length * 1.68)));
            rMeas = measureReflect(effFontSize);
          }

          const startY = topMinY + Math.max(0, (availableH - rMeas.totalH) / 2);
          ctx.save();
          ctx.textAlign = 'center';

          rMeas.allWrapped.forEach((item, idx) => {
            if (item.isHighlight) {
              ctx.fillStyle = '#fde047';
              ctx.font = `700 ${Math.round(effFontSize * 1.15)}px 'Inter', sans-serif`;
              ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
              ctx.shadowBlur = 16;
            } else {
              ctx.fillStyle = '#ffffff';
              ctx.font = `600 ${effFontSize}px 'Inter', sans-serif`;
              ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
              ctx.shadowBlur = 12;
            }
            ctx.fillText(item.text, centerX, startY + (idx * rMeas.lineH));
          });
          ctx.restore();

        } else if (activeM === 'lessons' && selL) {
          ctx.fillStyle = '#fef08a';
          ctx.font = aspectRatio === '9:16' ? '700 30px Inter, sans-serif' : '700 26px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = 8;
          ctx.fillText(selL.badge, width / 2, topBadgeY, width * 0.92);

          if (curVerse) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = aspectRatio === '9:16' ? '600 25px Inter, sans-serif' : '600 23px Inter, sans-serif';
            ctx.fillText(`SURAH ${selL.surahName.toUpperCase()} • AYAH ${curVerse.numberInSurah}`, width / 2, topSubY);
          }
        } else if (selS) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = aspectRatio === '9:16' ? '700 32px Inter, sans-serif' : '700 28px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = 8;
          ctx.fillText(`SURAH ${selS.englishName.toUpperCase()}`, width / 2, topBadgeY);

          if (curVerse) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = aspectRatio === '9:16' ? '600 25px Inter, sans-serif' : '600 23px Inter, sans-serif';
            ctx.fillText(`VERSE ${curVerse.numberInSurah} OF ${selS.numberOfAyahs}`, width / 2, topSubY);
          }
        }

        // Subtitle Text Overlay with Mathematical Frame Containment (Guaranteed Zero Overflow across All Sizes & Modes)
        if (activeM !== 'reflection' && curVerse) {
          ctx.save();
          const elapsedSinceChange = performance.now() - verseChangeTimeRef.current;
          const textAlpha = Math.min(1.0, Math.max(0.12, elapsedSinceChange / 160));
          ctx.globalAlpha = overlayOnly ? 1 : textAlpha;

          const maxContentW = width * (aspectRatio === '9:16' ? 0.86 : 0.82);
          const centerX = width / 2;

          const topMinY = aspectRatio === '9:16' ? 180 : 110;
          const bottomMaxY = aspectRatio === '9:16' ? (height - 230) : (height - 120);
          const availableHeight = bottomMaxY - topMinY;

          const aScale = arabicFontScaleRef.current || 1.0;
          const tScale = translationFontScaleRef.current || 1.0;

          // Base target font sizes scaled by user sliders
          const baseArabicPx = aspectRatio === '9:16' ? Math.round(76 * aScale) : Math.round(68 * aScale);
          const baseLitPx = aspectRatio === '9:16' ? Math.round(36 * tScale) : Math.round(32 * tScale);
          const baseTransPx = aspectRatio === '9:16' ? Math.round(42 * tScale) : Math.round(36 * tScale);

          const arabicFull = curVerse.arabic + ` ۝${curVerse.numberInSurah}`;
          // No English letters under the Arabic: that text was for non-commercial use only.
          const transLitText = curVerse.transliteration ? `"${curVerse.transliteration}"` : '';
          const transText = curVerse.translation;

          // Dynamic measurement helper
          const measureVerseBlock = (aPx, lPx, tPx) => {
            ctx.font = `bold ${aPx}px 'Amiri', serif`;
            const aLines = getWrappedLines(ctx, arabicFull, maxContentW);
            const aLineH = Math.round(aPx * 1.48);
            const aH = aLines.length * aLineH;

            ctx.font = `italic 600 ${lPx}px 'Inter', sans-serif`;
            const lLines = transLitText ? getWrappedLines(ctx, transLitText, maxContentW) : [];
            const lLineH = Math.round(lPx * 1.42);
            const lH = lLines.length * lLineH;

            ctx.font = `500 ${tPx}px 'Inter', 'Noto Sans Tamil', sans-serif`;
            const tLines = getWrappedLines(ctx, transText, maxContentW);
            const tLineH = Math.round(tPx * 1.42);
            const tH = tLines.length * tLineH;

            const gap1 = Math.round(22 * Math.min(1.2, tScale));
            const gap2 = lLines.length ? Math.round(18 * Math.min(1.2, tScale)) : 0;
            const totalH = aH + gap1 + lH + gap2 + tH;

            return { aLines, aLineH, aH, lLines, lLineH, lH, tLines, tLineH, tH, gap1, gap2, totalH };
          };

          let meas = measureVerseBlock(baseArabicPx, baseLitPx, baseTransPx);

          // If block height exceeds available safe vertical area -> proportionally auto-clamp
          if (meas.totalH > availableHeight) {
            const clampRatio = Math.max(0.48, (availableHeight - 20) / meas.totalH);
            const measureAt = ratio => measureVerseBlock(
              Math.max(20, Math.floor(baseArabicPx * ratio)),
              Math.max(12, Math.floor(baseLitPx * ratio)),
              Math.max(13, Math.floor(baseTransPx * ratio))
            );
            // Smaller text also wraps into fewer lines, so the square root nearly always
            // fits and keeps long verses readable on a phone. Otherwise clamp fully.
            meas = measureAt(Math.sqrt(clampRatio) * 0.97);
            if (meas.totalH > availableHeight) meas = measureAt(clampRatio);
          }

          // Perfectly center the text block inside the safe viewport
          const startY = topMinY + Math.max(0, (availableHeight - meas.totalH) / 2);
          let currentY = startY;

          // 1. Draw Arabic
          ctx.font = `bold ${meas.aLineH / 1.48}px 'Amiri', serif`;
          ctx.fillStyle = '#fde047';
          ctx.textAlign = 'center';
          ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
          ctx.shadowBlur = 18;
          meas.aLines.forEach((line) => {
            ctx.fillText(line, centerX, currentY + (meas.aLineH * 0.75));
            currentY += meas.aLineH;
          });
          currentY += meas.gap1;

          // 2. Draw Transliteration
          ctx.font = `italic 600 ${meas.lLineH / 1.42}px 'Inter', sans-serif`;
          ctx.fillStyle = '#fef08a';
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 12;
          meas.lLines.forEach((line) => {
            ctx.fillText(line, centerX, currentY + (meas.lLineH * 0.75));
            currentY += meas.lLineH;
          });
          currentY += meas.gap2;

          // 3. Draw Translation
          ctx.font = `500 ${meas.tLineH / 1.42}px 'Inter', 'Noto Sans Tamil', sans-serif`;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 12;
          meas.tLines.forEach((line) => {
            ctx.fillText(line, centerX, currentY + (meas.tLineH * 0.75));
            currentY += meas.tLineH;
          });

          ctx.restore();
        }
      }

      // Draw Channel Logo Watermark at bottom right (for all video sizes)
      const logoImg = logoImgObjRef.current;
      if (logoImg && logoImg.complete) {
        const maxLogoW = width * 0.12;
        const maxLogoH = height * 0.12;
        const lRatio = logoImg.width / logoImg.height;
        let lW = maxLogoW;
        let lH = maxLogoW / lRatio;
        if (lH > maxLogoH) {
          lH = maxLogoH;
          lW = maxLogoH * lRatio;
        }
        const lX = width - lW - 45;
        const lY = height - lH - 45;
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 14;
        ctx.drawImage(logoImg, lX, lY, lW, lH);
        ctx.restore();
      }
      ctx.restore();
    };

    exportDrawRef.current = { overlay: (index, target) => drawFrame(true, index, target), still: (index, target) => drawFrame(false, index, target) };
    renderOverlayRef.current = (verseIndex) => {
      try { drawFrame(true, verseIndex); return canvas.toDataURL('image/png'); }
      finally { drawFrame(); }
    };
    // A hidden preview (another step on a phone) is not drawn, unless it is being recorded: drawing a long verse with
    // its glow 30 times a second keeps a phone busy for nothing.
    const previewVisible = () => isRecordingRef.current || canvas.offsetParent !== null;
    const render = () => {
      if (!isAlive) return;
      if ((!backendRenderingRef.current || isRecordingRef.current) && previewVisible()) drawFrame();
      animationFrameIdRef.current = requestAnimationFrame(render);
    };

    animationFrameIdRef.current = requestAnimationFrame(render);

    if (renderHeartbeatRef.current) clearInterval(renderHeartbeatRef.current);
    renderHeartbeatRef.current = setInterval(() => {
      if ((!backendRenderingRef.current || isRecordingRef.current) && previewVisible() && Date.now() - lastPaintTime > 45) {
        drawFrame();
      }
    }, 33);

    return () => {
      isAlive = false;
      if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
      if (renderHeartbeatRef.current) clearInterval(renderHeartbeatRef.current);
    };
  }, [aspectRatio, logoUrl, workspaceTab]);

  // 6. Sequential Audio Playback & Synchronized Recording Pipeline
  const [isBackendRendering, setIsBackendRendering] = useState(false);

  const readVideoDataUrl = (file) => new Promise((resolve, reject) => {
    if (!file || !file.size) return reject(new Error('Process a video before posting.'));
    if (file.size > 70 * 1024 * 1024) return reject(new Error('This video exceeds the 70 MB upload limit. Download it and upload it directly to the platform.'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the video file. Please process it again.'));
    reader.readAsDataURL(file);
  });

  useEffect(()=>{let live=true;probeExportSupport(aspectRatio).then(result=>{if(!live)return;setExportSupport({...result,checked:true});if(result.fast)import('./fast-renderer.js').catch(()=>{});});return()=>{live=false;};},[aspectRatio]);
  // Older browsers without WebCodecs (and anyone who sets this switch) record the preview in real time instead.
  const legacyRecorder=()=>{try{return localStorage.getItem('proease_export_engine')==='recorder';}catch{return false;}};
  const handleBrowserVideoRender = async () => {
    if(backendRenderingRef.current||isPlayingRef.current||publishInFlightRef.current)return;
    const verses=['nature','reflection'].includes(activeMode)?[]:[...ayahData];
    if(!verses.length&&!['nature','reflection'].includes(activeMode)){setStatusText('Load the complete Quran selection before exporting.');return;}
    // A nature video too long for this device's memory or disk is stopped before it starts, with the longest that fits.
    if(activeMode==='nature'&&capacity){const chosen=exportSupport.fast&&!legacyRecorder()?usableExportSize(exportSize,exportSupport):'1080p',longest=longestExport(capacity,chosen,'nature');
      if(natureDuration>longest){const minutes=Math.max(1,Math.floor(longest/60)),device=capacity.phone?'phone':'browser';setStatusText(`This ${device} can make nature videos up to about ${minutes} minutes at ${chosen}.`);setShareStatus(`This ${device} can make nature videos up to about ${minutes} minutes at ${chosen}. Pick a shorter length${chosen!=='720p'?' or 720p':''}.`);return;}}
    const controller=new AbortController();renderRequestRef.current=controller;backendRenderingRef.current=true;
    const metadata={...captionsKit,hashtags:[...captionsKit.hashtags]},mode=activeMode,ratio=aspectRatio,background=selectedVideoUrl==='gradient'?'gradient':activeBackgroundRef.current;
    const fast=exportSupport.fast&&!legacyRecorder(),size=fast?usableExportSize(exportSize,exportSupport):'1080p';
    let engine=fast?'fast':'recording',why=fast?'':(legacyRecorder()?'Real-time recording is switched on for this browser.':exportSupport.reason||'');let stats=null;
    if(autoPostTimerRef.current)clearTimeout(autoPostTimerRef.current);
    setIsBackendRendering(true);setIsProcessingComplete(false);setRecordedFile(null);setExportInfo(null);setCurrentAyahIndex(0);setRenderPhase('Preparing your video');setRenderProgress(0);setDownloadUrl('');completedAssetRef.current=null;setCompletedAsset(null);
    const started=performance.now();
    const onVerse=index=>{currentAyahIndexRef.current=index;setCurrentAyahIndex(index);setRenderPhase(`Creating verse ${index+1} of ${verses.length}`);};
    const record=async()=>{
      isRecordingRef.current=true;setIsRecording(true);
      if(background!=='gradient'&&(!background||videoRef.current.readyState<2))throw new Error('The background is not ready. Choose another scene, or Studio gradient, in Scenery.');
      return recordFullVideo({canvas:canvasRef.current,context:audioCtxRef.current,verses,getBuffer:preloadAudioBuffer,speed:processingSpeed,signal:controller.signal,
        duration:mode==='nature'?natureDuration:15,sound:currentAmbientSound(),level:ambientLevel(),onVerse:index=>{onVerse(index);setRenderPhase(`Recording verse ${index+1} of ${verses.length}`);},onProgress:setStatusText});
    };
    try{
      if(!initAudioBridge())throw new Error('Audio is not supported in this browser.');
      await audioCtxRef.current.resume();
      await document.fonts.ready;
      await ensureQuranFont();
      await ensureMeaningFont(meaningLanguage).catch(() => {});
      if(logoUrl&&!logoImgObjRef.current)throw new Error('The logo is still loading. Wait a moment or choose another image.');
      let blob,usedSize=size;
      if(fast){
        const {width,height}=exportDimensions(size,ratio);
        window.__exportPrep=Math.round(performance.now()-started);
        const {renderFastVideo}=await import('./fast-renderer.js');
        const longScene=isLongScene(mode,natureDuration),seconds=mode==='nature'?natureDuration:15;
        const runFast=software=>renderFastVideo({width,height,bitrate:exportBitrate(size,longScene),verses,getBuffer:preloadAudioBuffer,speed:processingSpeed,software,
            level:ambientLevel(),ambientUnder:underRecitation(),estimatedBytes:verses.length?0:estimateExportBytes(size,seconds,longScene),
            duration:mode==='nature'?natureDuration:15,sound:currentAmbientSound(),background:background==='gradient'?{kind:'still'}:{kind:'video',url:background},
            drawOverlay:(index,canvas)=>exportDrawRef.current.overlay(index,canvas),drawStill:(index,canvas)=>exportDrawRef.current.still(index,canvas),
            signal:controller.signal,onVerse,onStats:value=>{stats=value;},onProgress:(fraction,text)=>{setRenderProgress(fraction);const elapsed=(performance.now()-started)/1000;
              setStatusText(fraction>0.05&&fraction<1?`${text} · about ${formatClock(elapsed/fraction-elapsed)} left`:text);}});
        const cancelled=error=>error.name==='AbortError'||controller.signal.aborted;
        try{blob=await runFast(false);}
        catch(error){
          if(cancelled(error))throw new DOMException('Cancelled','AbortError');
          // Some phones' video chips stop partway; the software encoder is slower but still far faster than recording.
          console.warn('Fast export failed with the hardware encoder; retrying in software.',error);
          try{if(error.background||error.unsupported)throw error;setStatusText('Retrying the fast export with software encoding…');blob=await runFast(true);}
          catch(retryError){
            if(cancelled(retryError))throw new DOMException('Cancelled','AbortError');
            console.warn('Fast export failed, recording instead.',retryError);
            setStatusText(`Fast export could not finish (${retryError.message}). Recording in real time instead, so this takes as long as the video.`);usedSize='1080p';engine='recording';why=`Fast export stopped on this device (${retryError.message}), so it was recorded in real time.`;blob=await record();
          }
        }
      }else blob=await record();
      const seconds=(performance.now()-started)/1000;
      const extension=blob.type.includes('webm')?'webm':'mp4';const file=new File([blob],`ProEase_${mode}_${Date.now()}_Full_${usedSize}.${extension}`,{type:extension==='mp4'?'video/mp4':'video/webm'});
      const url=URL.createObjectURL(file);setDownloadUrl(url);setDownloadFilename(file.name);setIsProcessingComplete(true);
      const asset=saveCompletedVideo(file,metadata,mode,ratio);setRenderPhase('Full video ready');setRenderProgress(1);
      setStatusText(`Full ${usedSize} video ready in ${formatClock(seconds)}. Every selected verse is included.`);
      const info={engine,why,seconds,size:usedSize,encoder:stats?.encoder||'',downloadSeconds:stats?.downloadSeconds||0,buildSeconds:stats?.buildSeconds||0,phases:stats?.phases||[]};
      setExportInfo(info);
      window.__lastExport={seconds,size:usedSize,fast:engine==='fast',bytes:file.size,...info};
      // Phones that can share files keep the video on screen with Share and Save buttons; a surprise download prompt
      // there gets in the way. Computers still download it straight away.
      if(!canShareFiles(file)){const link=document.createElement('a');link.href=url;link.download=file.name;link.click();}
      queueAutoPost(asset);
    }catch(error){setStatusText(error.name==='AbortError'?'Video processing cancelled.':error.message);}
    finally{isRecordingRef.current=false;backendRenderingRef.current=false;renderRequestRef.current=null;setIsRecording(false);setIsBackendRendering(false);}
  };
  const handleBackendVideoRender = async () => {
    if(renderEngine==='browser')return handleBrowserVideoRender();
    if (backendRenderingRef.current || isPlayingRef.current || publishInFlightRef.current) return;
    if (activeMode !== 'nature' && activeMode !== 'reflection' && !ayahData.length) {
      setStatusText('Load the Quran verses successfully before processing. Select a lesson or Surah to retry.'); return;
    }
    if (autoPostTimerRef.current) { clearTimeout(autoPostTimerRef.current); autoPostTimerRef.current = null; }
    const renderMetadata = { ...captionsKit, hashtags: [...captionsKit.hashtags] };
    const controller = new AbortController();
    renderRequestRef.current = controller;
    backendRenderingRef.current = true;
    setIsBackendRendering(true);
    setRecordedFile(null);
    completedAssetRef.current = null; setCompletedAsset(null);
    setIsProcessingComplete(false);
    setRenderPhase('Preparing your video');
    setDownloadUrl('');

    let surahNumber = 1;
    let startAyah = 1;
    let endAyah = 999;
    let title = 'QuranRecitation';

    if (activeMode === 'lessons' && selectedLesson) {
      surahNumber = selectedLesson.surahNumber;
      startAyah = selectedLesson.startAyah || 1;
      endAyah = selectedLesson.endAyah || 999;
      title = selectedLesson.title;
    } else if (activeMode === 'reflection') {
      title = 'PathToPeace_Reflection';
    } else if (activeMode === 'nature') {
      title = `Peaceful_Nature_${natureDuration >= 60 ? `${Math.round(natureDuration / 60)}min` : `${natureDuration}s`}`;
    } else if (selectedSurah) {
      surahNumber = selectedSurah.number;
      title = `Surah_${selectedSurah.englishName.replace(/[^a-zA-Z0-9]/g, '')}`;
    }

    const resolvedFolder = (RECITERS_METADATA[selectedReciter] && RECITERS_METADATA[selectedReciter].folder)
      ? RECITERS_METADATA[selectedReciter].folder
      : (selectedReciter || 'Husary_128kbps');

    // Direct audio URLs already prepared in ayahData
    const audioUrls = (activeMode !== 'reflection' && activeMode !== 'nature' && ayahData && ayahData.length > 0)
      ? ayahData.map(v => v.audioUrl).filter(Boolean)
      : [];

    setStatusText('Processing video on backend (fast 1080p render)... Please wait.');

    try {
      // Blob URLs exist only in this browser; send the actual uploaded background.
      const videoDataUrl = selectedVideoUrl.startsWith('blob:')
        ? await readVideoDataUrl(await (await fetch(selectedVideoUrl)).blob())
        : undefined;
      await document.fonts.ready;
      await ensureQuranFont();
      await ensureMeaningFont(meaningLanguage).catch(() => {});
      if (logoUrl && !logoImgObjRef.current) throw new Error('The logo is still loading. Wait a moment or choose another image.');
      const overlays = [];
      const count = activeMode === 'nature' || activeMode === 'reflection' ? 1 : ayahData.length;
      if (!renderOverlayRef.current) throw new Error('Preview is not ready. Please try again.');
      for (let index = 0; index < count; index++) {
        controller.signal.throwIfAborted();
        overlays.push(renderOverlayRef.current(index));
        // Keep the page responsive while preparing long Surahs.
        if (index % 8 === 0) await new Promise(resolve => requestAnimationFrame(resolve));
      }
      setRenderPhase('Rendering your MP4');
      const res = await apiFetch('/api/render-video', {
        signal: controller.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surahNumber,
          startAyah,
          endAyah,
          reciterFolder: resolvedFolder,
          audioUrls,
          videoUrl: selectedVideoUrl.startsWith('blob:') || selectedVideoUrl === 'gradient' ? selectedVideoUrl : activeBackgroundRef.current || selectedVideoUrl,
          videoDataUrl,
          overlays,
          processingSpeed,
          aspectRatio,
          title,
          mode: activeMode,
          durationSeconds: activeMode === 'nature' ? natureDuration : 15,
          natureSound: activeMode === 'nature' ? currentAmbientSound() : 'drone'
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Server responded with ${res.status}`);
      }

      if (!res.headers.get('content-type')?.includes('video/')) {
        throw new Error('The video API is unavailable. Start the app with npm start, or build it and use npm run preview.');
      }
      const blob = await res.blob();
      if (!blob.size) throw new Error('The server returned an empty video. Please try again.');
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      const filename = `ProEase_${title}_1080p.mp4`;
      setDownloadFilename(filename);
      const completedFile = new File([blob], filename, { type: 'video/mp4' });
      const asset = saveCompletedVideo(completedFile, renderMetadata, activeMode, aspectRatio);
      setIsProcessingComplete(true);
      setStatusText('1080p MP4 Video ready');
      setRenderPhase('Export ready');

      // Instant browser file download
      try {
        const dlLink = document.createElement('a');
        dlLink.href = url;
        dlLink.download = filename;
        document.body.appendChild(dlLink);
        dlLink.click();
        document.body.removeChild(dlLink);
      } catch(e) {}

      queueAutoPost(asset);
    } catch (err) {
      console.error('Backend render error:', err);
      setStatusText(err.name === 'AbortError' ? 'Video processing cancelled.' : `Render failed: ${err.message || 'Unknown error'}`);
    } finally {
      if (renderRequestRef.current === controller) renderRequestRef.current = null;
      backendRenderingRef.current = false;
      setIsBackendRendering(false);
    }
  };

  // 6. Look-Ahead Hardware Web Audio Gapless Engine & Synchronized 1080p Recording
  // True 0.00ms gapless sample-accurate recitation with Look-Ahead Web Audio Scheduling
  const startPlaybackOrRecording = async (record = false) => {
    if (isPlayingRef.current || isRecordingRef.current) return;
    const generation = ++playbackGenerationRef.current;
    if (activeModeRef.current === 'reflection' || activeModeRef.current === 'nature') {
      startReflectionPlayback(record);
      return;
    }

    const verses = ayahDataRef.current || [];
    if (!verses.length) {
      setStatusText('Loading verses, please wait a moment...');
      return;
    }

    // Initialize audio bridge
    const audioStream = initAudioBridge();
    const ctx = audioCtxRef.current;
    if (!ctx || !audioStream) { setStatusText('Audio is unavailable in this browser. Please use a browser with Web Audio support.'); return; }
    if (ctx && ctx.state === 'suspended') {
      try { await ctx.resume(); } catch { setStatusText('Audio could not start. Check your browser’s sound permissions.'); return; }
    }
    if (ctx.state !== 'running') { setStatusText('Audio is paused by the browser. Allow sound and try preview again.'); return; }

    // Clear previous audio sources and timers
    if (scheduledSourcesRef.current && scheduledSourcesRef.current.length > 0) {
      scheduledSourcesRef.current.forEach(s => {
        try { s.onended = null; s.stop(); } catch(e){}
      });
      scheduledSourcesRef.current = [];
    }
    if (schedulerTimerRef.current) {
      clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }

    isPlayingRef.current = true;
    isRecordingRef.current = record;
    setIsPlaying(true);
    setIsRecording(record);
    if (record) { setIsProcessingComplete(false); setDownloadUrl(''); setRecordedFile(null); }
    const under = !record && underRecitation();
    if (under) { try { const bed = createAmbient(ctx, masterGainRef.current, under.sound, under.level); bed.start(ctx.currentTime + 0.05); ambientRef.current = { stop: () => { bed.stop(); setTimeout(() => bed.disconnect(), 1500); } }; } catch { /* preview without the nature bed */ } }
    setCurrentAyahIndex(0);
    currentAyahIndexRef.current = 0;
    verseChangeTimeRef.current = performance.now();

    const totalAyats = verses.length;
    const targetLabel = activeModeRef.current === 'lessons' ? (selectedLessonRef.current?.title || 'Lesson') : (selectedSurahRef.current?.englishName || 'Surah');
    setStatusText(record ? `Buffering audio & starting HD recording (${totalAyats} Ayats)...` : `Buffering audio & starting playback...`);

    // Prime Verse 0 buffer immediately to guarantee zero delay on first sound
    let firstBuffer = audioBufferCacheRef.current.get(verses[0].audioUrl);
    if (!firstBuffer) {
      firstBuffer = await preloadAudioBuffer(verses[0].audioUrl);
    }

    if (generation !== playbackGenerationRef.current || !isPlayingRef.current) return;
    if (!firstBuffer) { stopPlayback(); setStatusText('Could not load recitation audio. Check the network or choose another reciter.'); return; }

    // Proactively begin buffering upcoming verses in parallel
    verses.slice(1, 8).forEach(v => preloadAudioBuffer(v.audioUrl));

    if (record) {
      recordedChunksRef.current = [];
      const canvasStream = canvasRef.current.captureStream(30);
      canvasStreamRef.current = canvasStream;
      let combinedStream = new MediaStream();
      combinedStreamRef.current = combinedStream;

      canvasStream.getVideoTracks().forEach(t => combinedStream.addTrack(t));

      if (audioStream) {
        audioStream.getAudioTracks().forEach(t => combinedStream.addTrack(t));
      }

      let mimeType = 'video/webm;codecs=vp8,opus';
      const preferredTypes = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      for (const t of preferredTypes) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) {
          mimeType = t;
          break;
        }
      }

      try {
        const recorder = new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: 3500000,
          audioBitsPerSecond: 192000
        });

        recorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
        };

        recorder.onerror = e => {
          console.error('MediaRecorder error event:', e);
        };

        recorder.onstop = () => {
          const outputMime = mimeType;
          const blob = new Blob(recordedChunksRef.current, { type: outputMime });
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);

          let baseName = 'QuranRecitation';
          if (activeModeRef.current === 'lessons' && selectedLessonRef.current) {
            baseName = `Lesson_${selectedLessonRef.current.key}`;
          } else if (selectedSurahRef.current) {
            baseName = `Surah_${selectedSurahRef.current.englishName.replace(/[^a-zA-Z0-9]/g, '')}`;
          }
          const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
          const filename = `ProEase_${baseName}_1080p.${ext}`;
          setDownloadFilename(filename);

          try {
            const file = new File([blob], filename, { type: outputMime });
            setRecordedFile(file);
          } catch (fileErr) {
            console.warn('File constructor fallback:', fileErr);
          }

          setIsProcessingComplete(true);
          setStatusText(`Video complete (${totalAyats} Ayats)! Ready to download or share.`);

          if (autoPostOnFinish) {
            setTimeout(() => {
              if (autoPostEnabledRef.current) publishToConnectedAccounts(null, saveCompletedVideo(new File([blob], filename, { type: outputMime }), captionsKit, activeModeRef.current, aspectRatioRef.current), { auto: true });
            }, 900);
          }
        };

        // Start continuous recording without timeslice fragmentation
        recorder.start();
        mediaRecorderRef.current = recorder;
      } catch (err) {
        console.error('MediaRecorder start error:', err);
      }
    }

    setStatusText(record ? `Recording ${targetLabel} (${totalAyats} Ayats)...` : `Playing ${targetLabel}...`);

    // Look-Ahead Hardware Web Audio Gapless Scheduler
    let nextStartTime = ctx.currentTime + 0.05;
    let scheduledIndex = 0;
    let waitingSince = 0;

    const scheduleAhead = () => {
      if (!isPlayingRef.current && !isRecordingRef.current) return;
      const currentTime = ctx.currentTime;

      // Schedule upcoming verses into Web Audio queue up to 12 seconds in advance
      while (scheduledIndex < verses.length && nextStartTime < currentTime + 12) {
        const verse = verses[scheduledIndex];
        const buf = audioBufferCacheRef.current.get(verse.audioUrl);

        if (!buf) {
          preloadAudioBuffer(verse.audioUrl).then(buffer => {
            if (!buffer && generation === playbackGenerationRef.current) { stopPlayback(); setStatusText('Could not load a recitation verse. No verses were skipped. Please retry.'); }
          });
          if (!waitingSince) waitingSince = performance.now();
          if (performance.now() - waitingSince > 30000) {
            stopPlayback();
            setStatusText('Audio loading timed out. No verses were skipped. Please retry.');
          }
          break;
        }

        waitingSince = 0;
        nextStartTime = Math.max(nextStartTime, ctx.currentTime + 0.05);
        const source = ctx.createBufferSource();
        source.buffer = buf;
        source.playbackRate.value = processingSpeed;
        source.connect(masterGainRef.current);

        const thisIdx = scheduledIndex;
        source.onended = () => {
          if (!isPlayingRef.current && !isRecordingRef.current) return;
          if (thisIdx + 1 < verses.length) {
            currentAyahIndexRef.current = thisIdx + 1;
            setCurrentAyahIndex(thisIdx + 1);
            verseChangeTimeRef.current = performance.now();
          } else {
            finishPlaybackAndRecording();
          }
        };

        source.start(nextStartTime);
        scheduledSourcesRef.current.push(source);

        const duration = buf.duration / processingSpeed;
        nextStartTime += duration;
        scheduledIndex++;

        // Proactively preload the next few verses
        if (verses[scheduledIndex]) preloadAudioBuffer(verses[scheduledIndex].audioUrl);
        if (verses[scheduledIndex + 1]) preloadAudioBuffer(verses[scheduledIndex + 1].audioUrl);
        if (verses[scheduledIndex + 2]) preloadAudioBuffer(verses[scheduledIndex + 2].audioUrl);
      }
    };

    scheduleAhead();
    schedulerTimerRef.current = setInterval(scheduleAhead, 60);
  };

  // Reflection Mode Player (15-second 9:16 Shorts with ambient tone)
  const startReflectionPlayback = (record) => {
    const audioStream = initAudioBridge();
    if (!audioStream) { setStatusText('Audio is unavailable in this browser.'); return; }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    isPlayingRef.current = true;
    isRecordingRef.current = record;
    setIsPlaying(true);
    setIsRecording(record);
    if (record) { setIsProcessingComplete(false); setDownloadUrl(''); setRecordedFile(null); }

    const synthAmbient = playAmbientTone();
    ambientRef.current = synthAmbient;
    if (activeModeRef.current === 'reflection' && !record && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(reflectionVoiceoverScript);
      utt.rate = 0.95;
      utt.pitch = 1.0;
      window.speechSynthesis.speak(utt);
    }
    const durationSeconds = 15;
    let elapsed = 0;
    setStatusText(`${record ? 'Recording' : 'Previewing'} ${activeModeRef.current === 'nature' ? 'Nature Loop' : 'Reflection Short'} (${durationSeconds}s)...`);

    if (record) {
      recordedChunksRef.current = [];
      const canvasStream = canvasRef.current.captureStream(30);
      canvasStreamRef.current = canvasStream;
      let combinedStream = new MediaStream();
      combinedStreamRef.current = combinedStream;
      canvasStream.getVideoTracks().forEach(t => combinedStream.addTrack(t));
      if (audioStream) {
        audioStream.getAudioTracks().forEach(t => combinedStream.addTrack(t));
      }

      let mimeType = 'video/webm;codecs=vp8,opus';
      const preferredTypes = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      for (const t of preferredTypes) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) {
          mimeType = t;
          break;
        }
      }

      try {
        const recorder = new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: 3000000,
          audioBitsPerSecond: 192000
        });
        recorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.onerror = e => {
          console.error('Reflection MediaRecorder error event:', e);
        };
        recorder.onstop = () => {
          const outputMime = mimeType;
          const blob = new Blob(recordedChunksRef.current, { type: outputMime });
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
          const filename = `ProEase_PathToPeace_Reflection_1080p.${ext}`;
          setDownloadFilename(filename);
          try { setRecordedFile(new File([blob], filename, { type: outputMime })); } catch(e){}
          setIsProcessingComplete(true);
          setStatusText('9:16 Reflection Short Complete! Ready to download or auto-post.');

          if (autoPostOnFinish) {
            setTimeout(() => {
              if (autoPostEnabledRef.current) publishToConnectedAccounts(null, saveCompletedVideo(new File([blob], filename, { type: outputMime }), captionsKit, activeModeRef.current, aspectRatioRef.current), { auto: true });
            }, 900);
          }
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      } catch(err) {
        console.error('MediaRecorder error in reflection mode:', err);
      }
    }

    if (reflectionTimerRef.current) clearInterval(reflectionTimerRef.current);
    reflectionTimerRef.current = setInterval(() => {
      elapsed += 1;
      const remaining = durationSeconds - elapsed;
      if (remaining > 0) {
        setStatusText(record ? `Recording 9:16 Short (${remaining}s remaining)...` : `Previewing (${remaining}s remaining)...`);
      } else {
        clearInterval(reflectionTimerRef.current);
        reflectionTimerRef.current = null;
        finishPlaybackAndRecording();
      }
    }, 1000);
  };

  const stopAmbient = () => {
    ambientRef.current?.stop(); ambientRef.current = null;
    window.speechSynthesis?.cancel();
  };
  const finishPlaybackAndRecording = () => {
    ++playbackGenerationRef.current;
    stopAmbient();
    isPlayingRef.current = false;
    isRecordingRef.current = false;
    setIsPlaying(false);
    setIsRecording(false);
    if (schedulerTimerRef.current) {
      clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    if (scheduledSourcesRef.current && scheduledSourcesRef.current.length > 0) {
      scheduledSourcesRef.current.forEach(s => {
        try { s.onended = null; s.stop(); } catch(e){}
      });
      scheduledSourcesRef.current = [];
    }
    if (watchdogTimerRef.current) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (reflectionTimerRef.current) {
      clearInterval(reflectionTimerRef.current);
      reflectionTimerRef.current = null;
    }
    if (activeBufferSourceRef.current) {
      try {
        activeBufferSourceRef.current.onended = null;
        activeBufferSourceRef.current.stop();
      } catch(e) {}
      activeBufferSourceRef.current = null;
    }
    [audioRefA.current, audioRefB.current].forEach(a => {
      if (a) {
        a.onended = null;
        a.ontimeupdate = null;
        a.onerror = null;
        a.oncanplay = null;
        a.onloadedmetadata = null;
        a.onwaiting = null;
        a.onstalled = null;
        try {
          a.pause();
          a.currentTime = 0;
        } catch(e) {}
      }
    });
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch(e) {
        console.warn('MediaRecorder stop warning:', e);
      }
    }
    setStatusText('Preview complete.');
  };

  const stopPlayback = () => {
    if (autoPostTimerRef.current) { clearTimeout(autoPostTimerRef.current); autoPostTimerRef.current = null; }
    renderRequestRef.current?.abort();
    ++playbackGenerationRef.current;
    stopAmbient();
    isPlayingRef.current = false;
    isRecordingRef.current = false;
    setIsPlaying(false);
    setIsRecording(false);
    if (schedulerTimerRef.current) {
      clearInterval(schedulerTimerRef.current);
      schedulerTimerRef.current = null;
    }
    if (scheduledSourcesRef.current && scheduledSourcesRef.current.length > 0) {
      scheduledSourcesRef.current.forEach(s => {
        try { s.onended = null; s.stop(); } catch(e){}
      });
      scheduledSourcesRef.current = [];
    }
    if (watchdogTimerRef.current) {
      clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (reflectionTimerRef.current) {
      clearInterval(reflectionTimerRef.current);
      reflectionTimerRef.current = null;
    }
    if (activeBufferSourceRef.current) {
      try {
        activeBufferSourceRef.current.onended = null;
        activeBufferSourceRef.current.stop();
      } catch(e) {}
      activeBufferSourceRef.current = null;
    }
    [audioRefA.current, audioRefB.current].forEach(a => {
      if (a) {
        a.onended = null;
        a.ontimeupdate = null;
        a.onerror = null;
        a.oncanplay = null;
        a.onloadedmetadata = null;
        a.onwaiting = null;
        a.onstalled = null;
        try {
          a.pause();
          a.currentTime = 0;
        } catch(e) {}
      }
    });
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch(e) {
        console.warn('MediaRecorder stop warning:', e);
      }
    }
    if (mediaRecorderRef.current) mediaRecorderRef.current.onstop = null;
    canvasStreamRef.current?.getTracks().forEach(track => track.stop());
    setStatusText('Playback stopped.');
  };

  useEffect(() => {
    if (isPlayingRef.current || isRecordingRef.current) stopPlayback();
  }, [activeMode, selectedSurah, selectedLesson, selectedReciter, aspectRatio, processingSpeed]);
  useEffect(() => () => { stopPlayback(); }, []);

  // Captions quote the loaded translation itself, never a retyped version of it.
  const lessonWithQuote = useMemo(() => {
    const loaded = activeMode === 'lessons' && ayahData[0]?.surahNumber === selectedLesson.surahNumber
      && ayahData[0].numberInSurah === selectedLesson.startAyah && ayahData[ayahData.length - 1].numberInSurah === selectedLesson.endAyah;
    return { ...selectedLesson, quote: loaded ? lessonQuote(ayahData) : '', quoteCredit: meaningInfo(meaningLanguage).translator, quoteSource: meaningInfo(meaningLanguage).source };
  }, [activeMode, selectedLesson, ayahData, meaningLanguage]);

  // Filtered Preset Videos
  const filteredPresets = PRESET_VIDEOS.filter(p => {
    if (bgCategory === 'all') return true;
    return p.category === bgCategory;
  });

  const captionsKit = activeMode === 'reflection' ? buildPtpReflectionPackage(reflectionQuote) : generateCaptionsKit({
    mode: activeMode,
    platform: captionsPlatform,
    titleStyle: captionsTitleStyle,
    selectedSurah,
    selectedLesson: lessonWithQuote,
    selectedReciter,
    quality: qualityLabel(renderEngine === 'browser' && exportSupport.fast && !(() => { try { return localStorage.getItem('proease_export_engine') === 'recorder'; } catch { return false; } })() ? usableExportSize(exportSize, exportSupport) : '1080p')
  });

  const copyToClipboard = async (text, fieldName) => {
    if (!text) return false;
    if (await copyText(text)) {
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
      return true;
    }
    setShareStatus('Could not copy to the clipboard. Press and hold the text in the box to select and copy it.');
    return false;
  };

  // Publish the completed artifact, independently of settings for the next video.
  const publishToConnectedAccounts = async (specificChannels = null, asset = completedAssetRef.current, { auto = false } = {}) => {
    if (publishInFlightRef.current) return;
    if (!asset?.file) { setShareStatus('Create a video before posting.'); return; }
    if (autoPostTimerRef.current) { clearTimeout(autoPostTimerRef.current); autoPostTimerRef.current = null; }
    const activeList = (specificChannels || socialChannelsRef.current).filter(channel => channel.connected && channel.autoPost
      && !['uploaded', 'review'].includes(asset.outcomes[publicationTarget(channel)]?.status));
    if (!activeList.length) { setShareStatus('Select a connected account that has not received this video yet.'); return; }
    publishInFlightRef.current = true;
    setIsPublishing(true);
    setPublishModalData({ operationId: crypto.randomUUID(), videoTitle: asset.metadata.title, isPublishing: true,
      channels: activeList.map(channel => ({ ...channel, status: 'preparing', stepMsg: 'Preparing video file' })) });
    const successfulChannels = [];
    try {
      const needsFile=activeList.some(channel=>!channel.direct&&!asset.outcomes[publicationTarget(channel)]?.operationId);
      const videoDataUrl = needsFile?await readVideoDataUrl(asset.file):null;
      for (const channel of activeList) {
        const target = publicationTarget(channel);
        const setChannel = patch => setPublishModalData(previous => previous && ({ ...previous,
          channels: previous.channels.map(item => item.id === channel.id ? { ...item, ...patch } : item) }));
        setChannel({ status: 'uploading', stepMsg: 'Uploading to ' + channel.name });
        if (channel.direct) {
          let outcome;
          try {
            const posted = await uploadToYoutube({ file: asset.file, metadata: asset.metadata, privacy: channel.privacy || 'public', interactive: !auto,
              onProgress: percent => setChannel({ status: 'uploading', stepMsg: `Uploading to YouTube · ${percent}%` }) });
            outcome = { status: 'uploaded', stepMsg: posted.message, postUrl: posted.postUrl, postId: posted.id };
          } catch (error) {
            outcome = { status: error.uncertain ? 'review' : 'failed', stepMsg: error.message, postUrl: 'https://studio.youtube.com/', signInRequired: Boolean(error.signInRequired) };
            if (error.signInRequired) setShareStatus(error.message);
          }
          asset.outcomes[target] = outcome;
          if (completedAssetRef.current?.id === asset.id) updateAsset({ ...asset, outcomes: { ...asset.outcomes } });
          setChannel(outcome);
          if (outcome.status === 'uploaded') {
            successfulChannels.push(channel);
            setSocialChannels(previous => previous.map(item => item.id === channel.id ? { ...item, totalPosts: (Number(item.totalPosts) || 0) + 1, lastPostDate: 'Just now' } : item));
          }
          continue;
        }
        const previousOperation=asset.outcomes[target]?.operationId;
        let { response, data } = previousOperation?await publishingRequest(`/api/publish/status/${encodeURIComponent(previousOperation)}`,{method:'GET'},25000):await publishingRequest(`/api/publish/${channel.id}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `${asset.id}:${target}` },
          body: JSON.stringify({ ...asset.metadata, privacy: channel.privacy || 'public', tiktokPrivacy:tikTokSettings.privacy,disableDuet:tikTokSettings.disableDuet,disableStitch:tikTokSettings.disableStitch,disableComment:tikTokSettings.disableComment,videoDataUrl, videoFileName: asset.file.name }),
        });
        const deadline=Date.now()+60000;
        while(data.pending&&!data.authError&&Date.now()<deadline){
          setChannel({status:'processing',stepMsg:data.message||'The platform is processing this video.'});
          await new Promise(resolve=>setTimeout(resolve,2000));
          ({response,data}=await publishingRequest(`/api/publish/status/${encodeURIComponent(data.operationId)}`,{method:'GET'},25000));
        }
        const outcome = { operationId:data.operationId, status: data.pending?'processing':response.ok && data.success ? 'uploaded' : data.uncertain ? 'review' : 'failed',
          stepMsg: data.warning || data.message || data.error || 'The upload could not be confirmed.',
          postUrl: data.postUrl || ({youtube:'https://studio.youtube.com/',facebook:'https://www.facebook.com/',instagram:'https://www.instagram.com/',tiktok:'https://www.tiktok.com/'})[channel.id],
          postId: data.postId, delivery: data.delivery };
        asset.outcomes[target] = outcome;
        if (completedAssetRef.current?.id === asset.id) updateAsset({ ...asset, outcomes: { ...asset.outcomes } });
        setChannel(outcome);
        if (outcome.status === 'uploaded') {
          successfulChannels.push(channel);
          setSocialChannels(previous => previous.map(item => item.id === channel.id ? { ...item, totalPosts: (Number(item.totalPosts) || 0) + 1, lastPostDate: 'Just now' } : item));
        }
        if (data.authError) setSocialChannels(previous => previous.map(item => item.id === channel.id ? { ...item, connected: false, verified: false } : item));
      }
      if (successfulChannels.length) {
        const entry = { id: `pub_${asset.id}_${Date.now()}`, title: asset.metadata.title, mode: asset.mode, aspectRatio: asset.aspectRatio,
          date: new Date().toLocaleString(), channelNames: successfulChannels.map(channel => channel.name).join(', ') };
        setPublishedHistory(previous => {
          const updated = [entry, ...previous].slice(0, 30);
          try { localStorage.setItem('proease_published_history_v1', JSON.stringify(updated)); } catch { /* History remains visible for this session. */ }
          return updated;
        });
      }
    } catch (error) {
      setShareStatus(error.message || 'Could not prepare this video for upload.');
      setPublishModalData(previous => previous && ({ ...previous, channels: previous.channels.map(channel => ({ ...channel, status: 'failed', stepMsg: error.message })) }));
    } finally {
      publishInFlightRef.current = false;
      // Platforms may rotate tokens while posting; refresh so the saved encrypted copy stays current.
      if (serviceConfig().base) setServiceVersion(value => value + 1);
      setIsPublishing(false);
      setPublishModalData(previous => previous && ({ ...previous, isPublishing: false }));
    }
  };

  const handleToggleAutoPost = async (channelId) => {
    const channel = socialChannelsRef.current.find(item => item.id === channelId);
    if (!channel) return;
    if (channel.direct) {
      const profile = youtubeProfile();
      if (profile) saveYoutubeProfile({ ...profile, autoPost: !channel.autoPost });
      setSocialChannels(prev => prev.map(item => item.id === channelId ? { ...item, autoPost: !channel.autoPost } : item));
      return;
    }
    try {
      const response = await apiFetch('/api/auth/preferences', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: channelId, autoPost: !channel.autoPost }) });
      if (!response.ok) throw new Error('Could not save Auto-Post preference.');
      setSocialChannels(prev => prev.map(item => item.id === channelId ? { ...item, autoPost: !channel.autoPost } : item));
    } catch { setAuthError('Could not save Auto-Post preference. Please retry.'); }
  };

  const handleDisconnectSocial = async (channelId) => {
    if (socialChannelsRef.current.find(item => item.id === channelId)?.direct) {
      disconnectYoutube();
      setSocialChannels(prev => prev.map(c => c.id === channelId ? { ...c, connected: false, verified: false, direct: false, autoPost: false } : c));
      return;
    }
    try {
      const response = await apiFetch('/api/auth/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: channelId })
      });
      if (!response.ok) throw new Error('Disconnect failed.');
      // Forget the saved copy so a restart cannot bring this account back; the refresh stores a new one.
      writeSessionVault(serviceConfig().base,'');setServiceVersion(value=>value+1);
    } catch { setAuthError('Could not disconnect the account. Please retry.'); return; }

    setSocialChannels(prev => prev.map(c => c.id === channelId ? {
      ...c,
      connected: false,
      sessionToken: '',
      connectedAt: null,
      autoPost: false,
      verified: false
    } : c));
  };

  // Real Token Verification & Persistent Session Saving with Provider API
  const handleVerifyAndSaveToken = async (channelId, token, handle, name, privacy, channelRefId) => {
    setVerifyingToken(true);
    setAuthError('');
    try {
      const resp = await apiFetch('/api/auth/save-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: channelId,
          accessToken: token,
          accountName: name,
          handle: handle,
          privacy: privacy || 'public',
          channelId: channelRefId
        })
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        setAuthError(data.error || 'Failed to verify token with provider');
        setVerifyingToken(false);
        return;
      }
      const s = data.session;
      setSocialChannels(prev => prev.map(c => c.id === channelId ? {
        ...c,
        connected: true,
        handle: s.handle || handle || c.handle,
        accountName: s.accountName || name || c.accountName,
        avatar: s.avatar || c.avatar,
        privacy: s.privacy || privacy || 'public',
        channelId: s.channelId || channelRefId || c.channelId,
        verified: s.verified || false,
        connectedAt: 'Persistent Session Saved',
        autoPost: true
      } : c));
      setConnectingChannel(null);
      setShareStatus(data.message || `✓ ${channelId.toUpperCase()} connected.`);
      // Leave expiry warnings on screen long enough to read.
      setTimeout(() => setShareStatus(''), /stops? working/.test(data.message || '') ? 15000 : 4500);
    } catch (err) {
      setAuthError(err.message || 'Verification request failed');
    } finally {
      setVerifyingToken(false);
    }
  };

  // YouTube sign-in straight from this page (no publishing service needed).
  const handleConnectYoutubeDirect = async (clientId, privacy) => {
    setAuthError(''); setVerifyingToken(true);
    try {
      if (clientId !== undefined && clientId !== googleClientId()) saveGoogleClientId(clientId);
      const profile = await connectYoutube(privacy);
      setSocialChannels(prev => prev.map(c => c.id === 'youtube' ? { ...c, ...profile, connected: true, verified: true, direct: true } : c));
      setConnectingChannel(null);
      setShareStatus(`✓ YouTube connected: ${profile.accountName}. Videos upload straight from this page.`);
      setTimeout(() => setShareStatus(''), 6000);
    } catch (error) {
      setAuthError(error.message || 'YouTube could not be connected.');
    } finally { setVerifyingToken(false); }
  };

  // Real 1-Click OAuth Popup Launcher
  const handleLaunchOAuthPopup = async (channelId) => {
    setAuthError('');
    // Open while the click still has browser permission, before awaiting the API.
    oauthPopupRef.current = window.open('about:blank', 'oauth_popup', 'width=600,height=720,status=no,resizable=yes');
    if (!oauthPopupRef.current) { setAuthError('Allow popups for this page, then try connecting again.'); return; }
    try {
      const res = await apiFetch(`/api/auth/${channelId}/url`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start sign-in.');
      if (!data.url) throw new Error(`OAuth credentials are not configured for ${channelId.toUpperCase()}. Add the client ID and secret to .env, or connect using Direct Token.`);
      oauthPopupRef.current.location.href = data.url;
    } catch (err) {
      oauthPopupRef.current?.close(); oauthPopupRef.current = null;
      setAuthError(err.message || 'Could not start sign-in.');
    }
  };

  // Shares the finished video through the phone's own share menu (Save Video, TikTok, Instagram, WhatsApp…).
  // Only the file is shared: some apps drop a video that comes with text, so the caption is copied separately.
  // Must run straight from a tap; after a long export the browser needs a fresh one, which is why this is a button.
  const handleNativeShare = async () => {
    const asset = completedAssetRef.current;
    if (!asset?.file) { setShareStatus('Export a video before sharing it.'); return; }
    if (!canShareFiles(asset.file)) {
      const link = document.createElement('a'); link.href = downloadUrl || URL.createObjectURL(asset.file); link.download = asset.file.name; link.click();
      setShareStatus('This browser cannot share video files, so the video was saved to your downloads instead.'); return;
    }
    // The caption is copied in the same tap, before the share menu opens, so it is ready to paste in TikTok, Instagram or WhatsApp.
    const copying = copyTextNow(fullCaption(asset.metadata));
    copying.then(copied => setShareStatus(copied ? 'Caption copied. Paste it when you post the video.' : 'The caption could not be copied. Tap Copy caption, then paste it when you post.'));
    try {
      await navigator.share({ files: [asset.file], title: asset.metadata.title });
    } catch (error) {
      if (error.name === 'AbortError') return;
      setShareStatus(error.name === 'NotAllowedError' ? 'Your phone needs one more tap to share. Tap Share video again.' : 'The video could not be shared. Tap Save video, then upload it from your gallery.');
    }
  };
  // Starts downloading what an export needs while the person looks at the export step, so pressing Export is quicker.
  const prepareExport = () => {
    if (!exportSupport.fast || backendRenderingRef.current) return;
    const background = selectedVideoUrl === 'gradient' ? '' : activeBackgroundRef.current;
    if (background && !background.startsWith('blob:')) import('./fast-renderer.js').then(module => module.prefetchBackground(background)?.catch(() => {})).catch(() => {});
    for (const verse of (['nature', 'reflection'].includes(activeMode) ? [] : ayahData).slice(0, 40)) preloadAudioBuffer(verse.audioUrl).catch(() => {});
  };

  // Copies the caption for the chosen app, then opens that app on a phone (or its website on a computer).
  const handleOpenInApp = async (platform) => {
    const metadata = completedAssetRef.current?.metadata || captionsKit;
    const copied = await copyToClipboard(shareCaption(platform, metadata), `app-${platform}`);
    const name = SHARE_APPS.find(([id]) => id === platform)?.[1] || platform;
    const link = appLink(platform, navigator.userAgent, navigator.maxTouchPoints);
    setShareStatus(link.kind === 'desktop'
      ? `${copied ? 'Caption copied. ' : ''}Opening ${name} in a new tab. Upload the downloaded video there.`
      : `${copied ? 'Caption copied. ' : ''}Opening ${name}. Choose your saved video there, then paste the caption.`);
    // Muse has no published app address: its normal web address opens the app on a phone that has it, so open it in a new tab and keep this page.
    if (link.kind === 'desktop' || link.universal) window.open(link.url, '_blank', 'noopener');
    else {
      window.location.href = link.url;
      // An iPhone without the app stays on this page; send it to the website instead.
      if (link.kind === 'ios') setTimeout(() => { if (document.visibilityState === 'visible') window.open(link.web, '_blank', 'noopener'); }, 1800);
    }
    setTimeout(() => setShareStatus(''), 6000);
  };

  const handleDirectShare = async (platform) => {
    if (platform === 'youtube') {
      if (!await copyToClipboard(`${captionsKit.title}\n\n${captionsKit.description}`, 'copyYT')) return;
      setShareStatus('✓ Title & Full SEO Description copied! Opening YouTube Studio Upload...');
    } else if (platform === 'tiktok') {
      if (!await copyToClipboard(`${captionsKit.title} ${captionsKit.hashtags.slice(0, 6).join(' ')}`, 'copyTT')) return;
      setShareStatus('✓ Hook & Hashtags copied! Opening TikTok Studio Upload...');
    } else if (platform === 'facebook') {
      if (!await copyToClipboard(`${captionsKit.title}\n\n${captionsKit.hashtags.slice(0, 5).join(' ')}`, 'copyFB')) return;
      setShareStatus('✓ Captions copied! Opening Facebook Share...');
    }
    setTimeout(() => setShareStatus(''), 4500);
  };

  return <StudioView {...{activeMode,setActiveMode,reflectionQuote,setReflectionQuote,reflectionTextLines,setReflectionTextLines,reflectionVoiceoverScript,setReflectionVoiceoverScript,reflectionFontSize,setReflectionFontSize,
 arabicFontScale,setArabicFontScale,translationFontScale,setTranslationFontScale,fontPreset,applyFontPreset,socialChannels,autoPostOnFinish,setAutoPostEnabled,
 showSocialModal,setShowSocialModal,connectingChannel,setConnectingChannel,authConnectingTab,setAuthConnectingTab,verifyingToken,authError,setAuthError,authStatusInfo,
 publishModalData,publishedHistory,previewVoiceover,surahs,selectedSurah,setSelectedSurah,selectedLesson,lessonWithQuote,setSelectedLesson,lessonCategory,setLessonCategory,lessonSearch,setLessonSearch,
 selectedReciter,setSelectedReciter,meaningLanguage,setMeaningLanguage,meaningOptions,ayahData,currentAyahIndex,isPlaying,selectedVideoUrl,setSelectedVideoUrl,bgCategory,setBgCategory,processingSpeed,setProcessingSpeed,statusText,
 downloadUrl,aspectRatio,setAspectRatio,copiedField,shareStatus,setShareStatus,showAiModal,setShowAiModal,logoUrl,setLogoUrl,
 bgTab,setBgTab,searchKeys,updateSearchKey,searchQuery,setSearchQuery,searchResults,searching,runBackgroundSearch,
 canvasRef,videoRef,audioRefA,audioRefB,isBackendRendering,handleBackendVideoRender,startPlaybackOrRecording,stopPlayback,filteredPresets,captionsKit,
 copyToClipboard,publishToConnectedAccounts,handleToggleAutoPost,handleDisconnectSocial,handleVerifyAndSaveToken,handleLaunchOAuthPopup,handleConnectYoutubeDirect,googleClientId,handleNativeShare,handleOpenInApp,
 tikTokCreator,tikTokSettings,setTikTokSettings,renderEngine,setRenderEngine,natureDuration,setNatureDuration,natureSound,setNatureSound,serviceState,serviceVersion,saveServiceConfig,serviceConfig,completedAsset,updateAsset,isPublishing,inspectorTab,setInspectorTab,workspaceTab,setWorkspaceTab,mobileMenuOpen,setMobileMenuOpen,
 setLoadVersion,loadError,backgroundStatus,renderPhase,renderProgress,exportSize,setExportSize,exportSupport,exportInfo,prepareExport,knownDurations,downloadFilename,natureVolume,setNatureVolume,natureUnder,setNatureUnder,capacity,authForm,setAuthForm,PRESET_VIDEOS,RECITERS_METADATA,buildPtpReflectionPackage,generateAIShortsScript}}/>;
}
