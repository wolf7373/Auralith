/**
 * Rule-based Unicode transliteration engine for Indic scripts to Hinglish-style Latin.
 * Supports Devanagari, Gurmukhi (Punjabi), Bengali, Tamil, Telugu, Kannada, and Malayalam without external packages.
 */

export function hasNonLatinScript(text: string): boolean {
  if (!text) return false
  return /[\u0900-\u0D7F]/.test(text)
}

// -------------------------------------------------------------
// 1. DEVANAGARI (Hindi, Marathi)
// -------------------------------------------------------------
const devanagariVowels: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'अं': 'an', 'अः': 'ah'
}

const devanagariMatras: Record<string, string> = {
  'ा': 'aa', 'ਿ': 'i', 'ी': 'ee', 'ु': 'u', 'ੂ': 'oo', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': ''
}

const devanagariConsonants: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ਧ': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ੜ': 'r', 'ढ़': 'rh', 'फ़': 'f'
}

function transliterateDevanagariWord(word: string): string {
  const normalized = word
    .replace(/\u0915\u093C/g, 'क़')
    .replace(/\u0916\u093C/g, 'ख़')
    .replace(/\u0917\u093C/g, 'ग़')
    .replace(/\u091C\u093C/g, 'ज़')
    .replace(/\u0921\u093C/g, 'ੜ')
    .replace(/\u0922\u093C/g, 'ढ़')
    .replace(/\u092B\u093C/g, 'फ़')

  let res = ''
  const chars = Array.from(normalized)

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    if (devanagariVowels[ch]) {
      res += devanagariVowels[ch]
    } else if (devanagariConsonants[ch]) {
      res += devanagariConsonants[ch]
      if (next && devanagariMatras[next] !== undefined) {
        // Matra will handle vowel on next iteration
      } else if (next === '्' || i === chars.length - 1) {
        // Terminal schwa deletion
      } else {
        res += 'a'
      }
    } else if (devanagariMatras[ch] !== undefined) {
      res += devanagariMatras[ch]
    } else {
      res += ch
    }
  }

  return res
    .replace(/\bhee\b/g, 'hi')
    .replace(/hhoon\b/g, 'hoon')
    .replace(/hhuun\b/g, 'hoon')
    .replace(/hhn\b/g, 'hain')
    .replace(/pahale/g, 'pehle')
    .replace(/rahanaa/g, 'rehna')
    .replace(/rahana/g, 'rehna')
}

// -------------------------------------------------------------
// 2. GURMUKHI (Punjabi)
// -------------------------------------------------------------
const gurmukhiVowels: Record<string, string> = {
  'ਅ': 'a', 'ਆ': 'aa', 'ਇ': 'i', 'ਈ': 'ee', 'ਉ': 'u', 'ਊ': 'oo',
  'ਏ': 'e', 'ਐ': 'ai', 'ਓ': 'o', 'ਔ': 'au'
}

const gurmukhiMatras: Record<string, string> = {
  'ਾ': 'aa', 'ਿ': 'i', 'ੀ': 'ee', 'ੁ': 'u', 'ੂ': 'oo',
  'ੇ': 'e', 'ੈ': 'ai', 'ੋ': 'o', 'ੌ': 'au', 'ਂ': 'n', 'ੰ': 'n', '੍': ''
}

const gurmukhiConsonants: Record<string, string> = {
  'ਕ': 'k', 'ਖ': 'kh', 'ਗ': 'g', 'ਘ': 'gh', 'ਙ': 'ng',
  'ਚ': 'ch', 'ਛ': 'chh', 'ਜ': 'j', 'ਝ': 'jh', 'ਞ': 'ny',
  'ਟ': 't', 'ਠ': 'th', 'ਡ': 'd', 'ਢ': 'dh', 'ਣ': 'n',
  'ਤ': 't', 'ਥ': 'th', 'ਦ': 'd', 'ਧ': 'dh', 'ਨ': 'n',
  'ਪ': 'p', 'ਫ': 'ph', 'ਬ': 'b', 'ਭ': 'bh', 'ਮ': 'm',
  'ਯ': 'y', 'ਰ': 'r', 'ਲ': 'l', 'ਵ': 'v', 'ੜ': 'r',
  'ਸ਼': 'sh', 'ਖ਼': 'kh', 'ਗ਼': 'gh', 'ਜ਼': 'z', 'ਫ਼': 'f', 'ਸ': 's', 'ਹ': 'h',
  'ਲ਼': 'l', 'ਃ': 'h'
}

function transliterateGurmukhiWord(word: string): string {
  const normalized = word
    .replace(/ੴ/g, 'Ik Onkar')
    .replace(/\u0A32\u0A3C/g, 'ਲ਼') // LLA
    .replace(/\u0A38\u0A3C/g, 'ਸ਼') // SHA
    .replace(/\u0A16\u0A3C/g, 'ਖ਼') // KHHA
    .replace(/\u0A17\u0A3C/g, 'ਗ਼') // GHHA
    .replace(/\u0A1C\u0A3C/g, 'ਜ਼') // ZA
    .replace(/\u0A2B\u0A3C/g, 'ਫ਼') // FA
    .replace(/\u0A75/g, 'y')       // Yakash

  let res = ''
  const chars = Array.from(normalized)

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    // Handle Addak ੱ (U+0A71): geminates the following consonant
    if (ch === 'ੱ' || ch === '\u0A71') {
      if (next && gurmukhiConsonants[next]) {
        const nextTrans = gurmukhiConsonants[next]
        const doubleChar =
          nextTrans.length > 1 && nextTrans.endsWith('h')
            ? nextTrans[0]
            : nextTrans[0] || ''
        res += doubleChar
      }
      continue
    }

    if (gurmukhiVowels[ch]) {
      res += gurmukhiVowels[ch]
    } else if (gurmukhiConsonants[ch]) {
      res += gurmukhiConsonants[ch]
      if (next && gurmukhiMatras[next] !== undefined) {
        // Matra next
      } else if (next === '੍' || i === chars.length - 1) {
        // Schwa deletion
      } else {
        res += 'a'
      }
    } else if (gurmukhiMatras[ch] !== undefined) {
      res += gurmukhiMatras[ch]
    } else {
      res += ch
    }
  }

  return res
}

// -------------------------------------------------------------
// 3. BENGALI
// -------------------------------------------------------------
const bengaliVowels: Record<string, string> = {
  'অ': 'o', 'আ': 'aa', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo', 'ঋ': 'ri',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou'
}

const bengaliMatras: Record<string, string> = {
  'া': 'aa', 'ਿ': 'i', 'ী': 'ee', 'ু': 'u', 'ূ': 'oo', 'ৃ': 'ri',
  'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', 'ং': 'ng', 'ঃ': 'h', 'ঁ': 'n', '্': ''
}

const bengaliConsonants: Record<string, string> = {
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
  'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'ny',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ਧ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't'
}

function transliterateBengaliWord(word: string): string {
  let res = ''
  const chars = Array.from(word)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]
    if (bengaliVowels[ch]) {
      res += bengaliVowels[ch]
    } else if (bengaliConsonants[ch]) {
      res += bengaliConsonants[ch]
      if (next && bengaliMatras[next] !== undefined) {
        // Matra next
      } else if (next === '্' || i === chars.length - 1) {
        // Terminal schwa deletion
      } else {
        res += 'o'
      }
    } else if (bengaliMatras[ch] !== undefined) {
      res += bengaliMatras[ch]
    } else {
      res += ch
    }
  }
  return res
}

// -------------------------------------------------------------
// 4. TELUGU
// -------------------------------------------------------------
function getIndicAnusvara(prevHadMatra: boolean, nextChar?: string): string {
  let nasal = 'm'
  if (nextChar) {
    if (/[కఖగఘಕಖಗಘകഖഗഘकखगघ]/.test(nextChar)) nasal = 'ng'
    else if (/[చఛజఝಚಛಜಝചഛജഝचछजझ]/.test(nextChar)) nasal = 'n'
    else if (/[టఠడఢణతథదధనసశషరలళಟಠಡಢಣತಥದಧನಸಶಷರಲಳടഠഡഢണതഥദധനസശഷരലളटठडढणतथदधनसशषरल]/.test(nextChar)) nasal = 'n'
    else if (/[పఫబభమవಪಫಬಭಮವപഫബഭമവനपफबभमव]/.test(nextChar)) nasal = 'm'
  }
  return prevHadMatra ? nasal : 'a' + nasal
}

const teluguVowels: Record<string, string> = {
  'అ': 'a', 'ఆ': 'aa', 'ఇ': 'i', 'ఈ': 'ee', 'ఉ': 'u', 'ఊ': 'oo', 'ఋ': 'ru',
  'ఎ': 'e', 'ఏ': 'e', 'ఐ': 'ai', 'ఒ': 'o', 'ఓ': 'o', 'ఔ': 'au', 'అం': 'am'
}

const teluguMatras: Record<string, string> = {
  'ా': 'aa', 'ి': 'i', 'ీ': 'ee', 'ు': 'u', 'ూ': 'oo', 'ృ': 'ru',
  'ె': 'e', 'ే': 'e', 'ై': 'ai', 'ొ': 'o', 'ో': 'o', 'ౌ': 'au',
  'ః': 'h', '్': ''
}

const teluguConsonants: Record<string, string> = {
  'క': 'k', 'ఖ': 'kh', 'గ': 'g', 'ఘ': 'gh', 'ఙ': 'ng',
  'చ': 'ch', 'ఛ': 'chh', 'జ': 'j', 'ఝ': 'jh', 'ఞ': 'ny',
  'ట': 't', 'ఠ': 'th', 'డ': 'd', 'ఢ': 'dh', 'ణ': 'n',
  'త': 'th', 'థ': 'th', 'ద': 'd', 'ధ': 'dh', 'న': 'n',
  'ప': 'p', 'ఫ': 'ph', 'బ': 'b', 'భ': 'bh', 'మ': 'm',
  'య': 'y', 'ర': 'r', 'ల': 'l', 'వ': 'v',
  'శ': 'sh', 'ష': 'sh', 'స': 's', 'హ': 'h', 'ళ': 'l'
}

function transliterateTeluguWord(word: string): string {
  let res = ''
  const chars = Array.from(word)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    if (ch === 'ం') {
      const prev = chars[i - 1]
      const prevHadMatra = Boolean(prev && (teluguMatras[prev] !== undefined || teluguVowels[prev]))
      res += getIndicAnusvara(prevHadMatra, next)
      continue
    }

    if (teluguVowels[ch]) {
      res += teluguVowels[ch]
    } else if (teluguConsonants[ch]) {
      res += teluguConsonants[ch]
      if (next && teluguMatras[next] !== undefined) {
        // Matra next
      } else if (next === 'ం') {
        // Anusvara will handle vowel + nasal
      } else if (next === '్') {
        // Virama
      } else {
        res += 'a'
      }
    } else if (teluguMatras[ch] !== undefined) {
      res += teluguMatras[ch]
    } else {
      res += ch
    }
  }
  return res
}

// -------------------------------------------------------------
// 5. TAMIL
// -------------------------------------------------------------
const tamilVowels: Record<string, string> = {
  'அ': 'a', 'ஆ': 'aa', 'இ': 'i', 'ஈ': 'ee', 'உ': 'u', 'ஊ': 'oo',
  'எ': 'e', 'ஏ': 'e', 'ஐ': 'ai', 'ஒ': 'o', 'ஓ': 'o', 'ஔ': 'au', 'ஃ': 'h'
}
const tamilMatras: Record<string, string> = {
  'ா': 'aa', 'ி': 'i', 'ீ': 'ee', 'ு': 'u', 'ூ': 'oo',
  'ெ': 'e', 'ே': 'e', 'ை': 'ai', 'ொ': 'o', 'ோ': 'o', 'ௌ': 'au', '்': ''
}
const tamilConsonants: Record<string, string> = {
  'க': 'k', 'ங': 'ng', 'ச': 's', 'ஞ': 'nj', 'ட': 't', 'ண': 'n',
  'த': 'th', 'ந': 'n', 'ப': 'p', 'ம': 'm', 'ய': 'y', 'ர': 'r',
  'ல': 'l', 'வ': 'v', 'ழ': 'zh', 'ள': 'l', 'ற': 'r', 'ன': 'n',
  'ஜ': 'j', 'ஷ': 'sh', 'ஸ': 's', 'ஹ': 'h'
}

function transliterateTamilWord(word: string): string {
  let res = ''
  const chars = Array.from(word)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    // ற்ற (ற + ் + ற) -> 'tr'
    if (ch === 'ற' && next === '்' && chars[i + 2] === 'ற') {
      res += 'tr'
      const after = chars[i + 3]
      if (after && tamilMatras[after] !== undefined) {
        // Matra will be handled on next step
      } else {
        res += 'a'
      }
      i += 2
      continue
    }

    if (tamilVowels[ch]) {
      res += tamilVowels[ch]
    } else if (tamilConsonants[ch]) {
      res += tamilConsonants[ch]
      if (next && tamilMatras[next] !== undefined) {
        // Matra next
      } else if (next === '்') {
        // Virama
      } else {
        res += 'a'
      }
    } else if (tamilMatras[ch] !== undefined) {
      res += tamilMatras[ch]
    } else {
      res += ch
    }
  }
  return res
    .replace(/thth/g, 'tth')
    .replace(/nth/g, 'ndh')
    .replace(/ntha/g, 'ndha')
    .replace(/njs/g, 'nj')
    .replace(/njsa/g, 'nja')
    .replace(/njsai/g, 'njai')
}

// -------------------------------------------------------------
// 6. KANNADA
// -------------------------------------------------------------
const kannadaVowels: Record<string, string> = {
  'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ee', 'ಉ': 'u', 'ಊ': 'oo', 'ಋ': 'ru',
  'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au', 'ಅಂ': 'am', 'ಅಃ': 'ah'
}
const kannadaMatras: Record<string, string> = {
  'ಾ': 'aa', 'ಿ': 'i', 'ೀ': 'ee', 'ು': 'u', 'ೂ': 'oo', 'ೃ': 'ru',
  'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au', 'ಂ': 'm', 'ಃ': 'h', '್': ''
}
const kannadaConsonants: Record<string, string> = {
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'ng',
  'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'ny',
  'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n',
  'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n',
  'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm',
  'ಯ': 'y', 'ರ': 'r', 'ಲ': 'l', 'ವ': 'v', 'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h',
  'ಳ': 'l'
}

function transliterateKannadaWord(word: string): string {
  let res = ''
  const chars = Array.from(word)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    if (ch === 'ಂ') {
      const prev = chars[i - 1]
      const prevHadMatra = Boolean(prev && (kannadaMatras[prev] !== undefined || kannadaVowels[prev]))
      res += getIndicAnusvara(prevHadMatra, next)
      continue
    }

    if (kannadaVowels[ch]) {
      res += kannadaVowels[ch]
    } else if (kannadaConsonants[ch]) {
      res += kannadaConsonants[ch]
      if (next && kannadaMatras[next] !== undefined) {
        // Matra next
      } else if (next === 'ಂ') {
        // Anusvara will handle vowel + nasal
      } else if (next === '್') {
        // Virama
      } else {
        res += 'a'
      }
    } else if (kannadaMatras[ch] !== undefined) {
      res += kannadaMatras[ch]
    } else {
      res += ch
    }
  }
  return res
}

// -------------------------------------------------------------
// 7. MALAYALAM
// -------------------------------------------------------------
const malayalamVowels: Record<string, string> = {
  'അ': 'a', 'ആ': 'aa', 'ഇ': 'i', 'ഈ': 'ee', 'ഉ': 'u', 'ഊ': 'oo', 'ഋ': 'ru',
  'എ': 'e', 'ഏ': 'e', 'ഐ': 'ai', 'ഒ': 'o', 'ഓ': 'o', 'ഔ': 'au', 'അം': 'am'
}
const malayalamMatras: Record<string, string> = {
  'ാ': 'aa', 'ി': 'i', 'ീ': 'ee', 'ു': 'u', 'ൂ': 'oo', 'ൃ': 'ru',
  'െ': 'e', 'േ': 'e', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'o', 'ൌ': 'au', 'ഃ': 'h', '്': ''
}
const malayalamConsonants: Record<string, string> = {
  'ക': 'k', 'ഖ': 'kh', 'ഗ': 'g', 'ഘ': 'gh', 'ങ': 'ng',
  'ച': 'ch', 'ഛ': 'chh', 'ജ': 'j', 'ഝ': 'jh', 'ഞ': 'ny',
  'ട': 't', 'ഠ': 'th', 'ഡ': 'd', 'ഢ': 'dh', 'ണ': 'n',
  'ത': 'th', 'ഥ': 'th', 'ദ': 'd', 'ധ': 'dh', 'ന': 'n',
  'പ': 'p', 'ഫ': 'ph', 'ബ': 'b', 'ഭ': 'bh', 'മ': 'm',
  'യ': 'y', 'ര': 'r', 'ല': 'l', 'വ': 'v', 'ശ': 'sh', 'ഷ': 'sh', 'സ': 's', 'ഹ': 'h',
  'ള': 'l', 'ഴ': 'zh', 'റ': 'r',
  'ൺ': 'n', 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'l', 'ൿ': 'k'
}

const malayalamChillus: Record<string, string> = {
  'ൺ': 'n', 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'l', 'ൿ': 'k'
}

function transliterateMalayalamWord(word: string): string {
  let res = ''
  const chars = Array.from(word)
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (!ch) continue
    const next = chars[i + 1]

    if (malayalamChillus[ch]) {
      res += malayalamChillus[ch]
      continue
    }

    if (ch === 'ം') {
      const prev = chars[i - 1]
      const prevHadMatra = Boolean(prev && (malayalamMatras[prev] !== undefined || malayalamVowels[prev]))
      res += prevHadMatra ? 'm' : 'am'
      continue
    }

    if (malayalamVowels[ch]) {
      res += malayalamVowels[ch]
    } else if (malayalamConsonants[ch]) {
      res += malayalamConsonants[ch]
      if (next && malayalamMatras[next] !== undefined) {
        // Matra next
      } else if (next === 'ം') {
        // Anusvara will append 'am'
      } else if (next === '്') {
        // Chandrakkala
      } else {
        res += 'a'
      }
    } else if (malayalamMatras[ch] !== undefined) {
      res += malayalamMatras[ch]
    } else {
      res += ch
    }
  }
  return res.replace(/tt/g, 't')
}

export type IndicScriptFamily = 'devanagari' | 'south_indic' | 'other_indic' | 'latin'

export function detectScriptFamily(text: string): IndicScriptFamily {
  if (!text) return 'latin'
  if (/[\u0B80-\u0D7F]/.test(text)) return 'south_indic' // Tamil, Telugu, Kannada, Malayalam
  if (/[\u0900-\u097F]/.test(text)) return 'devanagari'  // Hindi, Marathi
  if (/[\u0980-\u0AFF]/.test(text)) return 'other_indic' // Bengali, Gurmukhi, Gujarati
  return 'latin'
}

// -------------------------------------------------------------
// MAIN TRANSLITERATION FUNCTION
// -------------------------------------------------------------
export function transliterateToRoman(text: string): string {
  if (!text) return ''
  const transliterated = text
    .split('\n')
    .map((line) => {
      return line
        .split(' ')
        .map((word) => {
          if (/[\u0900-\u097F]/.test(word)) return transliterateDevanagariWord(word)
          if (/[\u0980-\u09FF]/.test(word)) return transliterateBengaliWord(word)
          if (/[\u0A00-\u0A7F]/.test(word)) return transliterateGurmukhiWord(word)
          if (/[\u0B80-\u0BFF]/.test(word)) return transliterateTamilWord(word)
          if (/[\u0C00-\u0C7F]/.test(word)) return transliterateTeluguWord(word)
          if (/[\u0C80-\u0CFF]/.test(word)) return transliterateKannadaWord(word)
          if (/[\u0D00-\u0D7F]/.test(word)) return transliterateMalayalamWord(word)
          return word
        })
        .join(' ')
    })
    .join('\n')

  // Universal Final Safety Guarantee:
  // All Indic characters (U+0900 to U+0D7F) are stripped if any unmapped marks remained
  return transliterated
    .replace(/[\u0900-\u0D7F]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
}
