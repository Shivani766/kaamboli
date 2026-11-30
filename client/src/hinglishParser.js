const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function clauseAround(text, index) {
  const boundaries = /[,;.!?।\n]/g;
  let start = 0;
  let end = text.length;
  for (const match of text.matchAll(boundaries)) {
    if (match.index < index) start = match.index + 1;
    else {
      end = match.index;
      break;
    }
  }
  return text.slice(start, end);
}

export function parseHinglishLocally(transcript, workers = []) {
  const text = transcript.toLowerCase();
  const attendance = [];
  const advances = [];
  const materials = [];

  const firstNameCounts = new Map();
  for (const worker of workers) {
    const firstName = worker.name.trim().split(/\s+/)[0].toLowerCase();
    firstNameCounts.set(firstName, (firstNameCounts.get(firstName) || 0) + 1);
  }
  for (const worker of [...workers].sort((a, b) => b.name.length - a.name.length)) {
    const firstName = worker.name.trim().split(/\s+/)[0];
    const fullNamePattern = escaped(worker.name);
    const shortNamePattern = firstNameCounts.get(firstName.toLowerCase()) === 1 ? escaped(firstName) : fullNamePattern;
    const pattern = new RegExp(`\\b(?:${fullNamePattern}|${shortNamePattern})\\b`, 'i');
    const match = pattern.exec(text);
    if (!match) continue;
    const foundAt = match.index;
    const context = clauseAround(text, foundAt);
    const advance = context.match(/(?:ko|ke liye)\s*(?:₹\s*)?(\d[\d,]*)\s*(?:rup(?:aye|ay|yae)?|rs\.?|rupees?)?\s*(?:ka\s+)?advance|advance\s*(?:diya|given)?\s*(?:₹\s*)?(\d[\d,]*)/i);
    if (advance) {
      advances.push({ workerName: worker.name, amount: Number((advance[1] || advance[2]).replace(/,/g, '')) });
    } else if (/(?:aaya|aayi|aaye|aya|ayi|came|present|kaam\s+par|duty\s+par|full\s+day|half\s+day)/i.test(context)) {
      const dayType = /(?:half\s+day|aadha\s+din|half\s+din)/i.test(context) ? 'Half Day' : 'Full Day';
      attendance.push({
        workerName: worker.name,
        role: worker.role,
        dayType,
        dailyRate: Number(worker.dailyRate),
        wage: Math.round(Number(worker.dailyRate) * (dayType === 'Half Day' ? 0.5 : 1))
      });
    }
  }

  const patterns = [
    { regex: /(\d[\d,]*(?:\.\d+)?)\s*(?:cement|सीमेंट)\s*(bags?|bag|बोरी|बोरे)?/gi, materialName: 'Cement', unit: 'bags' },
    { regex: /(\d[\d,]*(?:\.\d+)?)\s*(?:trolley|trolleys|ट्रॉली)\s*(?:of\s+)?(?:sand|रेत|balu|बालू)/gi, materialName: 'Sand', unit: 'trolley' },
    { regex: /(\d[\d,]*(?:\.\d+)?)\s*(?:sand|रेत|balu|बालू)\s*(?:ki\s*)?(?:trolley|trolleys|ट्रॉली)/gi, materialName: 'Sand', unit: 'trolley' },
    { regex: /(\d[\d,]*(?:\.\d+)?)\s*(?:bricks?|ईंट(?:ें)?|eent)/gi, materialName: 'Bricks', unit: 'pieces' },
    { regex: /(\d[\d,]*(?:\.\d+)?)\s*(?:sariya|सरिया)/gi, materialName: 'Sariya', unit: 'kg' }
  ];
  for (const { regex, materialName, unit } of patterns) {
    for (const match of transcript.matchAll(regex)) {
      materials.push({ materialName, quantity: Number(match[1].replace(/,/g, '')), unit });
    }
  }
  return { attendance, advances, materials, parser: 'local' };
}

export function summarizeParsed(parsed) {
  const parts = [];
  if (parsed.attendance.length) {
    parts.push(`Aaj kaam par ${parsed.attendance.map((item) => `${item.workerName}, ${item.dayType}`).join(' aur ')}`);
  }
  if (parsed.advances.length) {
    parts.push(`Advance diya: ${parsed.advances.map((item) => `${item.workerName} ko ${item.amount} rupaye`).join(', ')}`);
  }
  if (parsed.materials.length) {
    parts.push(`Samaan aaya: ${parsed.materials.map((item) => `${item.quantity} ${item.unit} ${item.materialName}`).join(', ')}`);
  }
  return parts.join('. ') || 'Koi site entry nahi mili.';
}
