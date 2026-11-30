const digitMap = Object.fromEntries('०१२३४५६७८९'.split('').map((digit, index) => [digit, String(index)]));
const numberWords = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, ek: 1, aik: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  cheh: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, tera: 13,
  chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19, bees: 20,
  tees: 30, chalis: 40, pachaas: 50, pachis: 25, saath: 60, sattar: 70, assi: 80, nabbe: 90,
  शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, तेरह: 13, चौदह: 14, पंद्रह: 15, पन्द्रह: 15, सोलह: 16, सत्रह: 17,
  अठारह: 18, उन्नीस: 19, बीस: 20, तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70, अस्सी: 80, नब्बे: 90
};
const materialTypes = [
  { name: 'Cement', terms: 'cement|सीमेंट' },
  { name: 'Sand', terms: 'sand|रेत|balu|baalu|बालू' },
  { name: 'Bricks', terms: 'bricks?|ईंट(?:ें)?|eent' },
  { name: 'Sariya', terms: 'sariya|सरिया|steel rods?|लोहे की छड़ें?' },
  { name: 'Steel', terms: 'steel|स्टील' },
  { name: 'Aggregate', terms: 'aggregate|गिट्टी|gravel' },
  { name: 'Water', terms: 'water|पानी' }
];
const unitPattern = 'bags?|bag|बोरी|बोरे|trolleys?|trolley|ट्रॉली|brass|cft|feet|foot|ft|मीटर|metres?|meters?|rods?|pieces?|pcs|ईंट|kg|kgs|किलो|tons?|टन|litres?|liters?|लीटर|units?';
const numberWordPattern = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|ek|aik|do|teen|char|chaar|paanch|panch|cheh|chhe|saat|aath|nau|das|gyarah|barah|tera|chaudah|pandrah|solah|satrah|atharah|unnis|bees|tees|chalis|pachaas|pachis|saath|sattar|assi|nabbe|sau|hundred|hazaar|hazar|thousand|शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह|पन्द्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे|सौ|हजार)';
const numberToken = `(?:[०-९\\d][०-९\\d,.]*|${numberWordPattern}(?:[\\s-]+${numberWordPattern}){0,3})`;

function numberValue(value) {
  const normalized = String(value).toLowerCase().replace(/[०-९]/g, (digit) => digitMap[digit]);
  const digits = normalized.match(/\d[\d,]*(?:\.\d+)?/);
  if (digits) return Number(digits[0].replace(/,/g, ''));
  let total = 0;
  let current = 0;
  for (const token of normalized.match(/[a-z]+|[ऀ-ॿ]+/gu) || []) {
    if (numberWords[token] !== undefined) current += numberWords[token];
    else if (['sau', 'hundred', 'सौ'].includes(token)) current = (current || 1) * 100;
    else if (['hazaar', 'hazar', 'thousand', 'हजार'].includes(token)) {
      total += (current || 1) * 1000;
      current = 0;
    }
  }
  return total + current;
}

function safeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function editDistance(left, right) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = row[0];
    row[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const previous = row[rightIndex];
      row[rightIndex] = Math.min(row[rightIndex] + 1, row[rightIndex - 1] + 1, diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1));
      diagonal = previous;
    }
  }
  return row[right.length];
}

function romanizeHindi(value) {
  const consonants = {
    क: 'k', ख: 'kh', ग: 'g', घ: 'gh', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh',
    ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
    प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v',
    श: 'sh', ष: 'sh', स: 's', ह: 'h', ङ: 'ng', ञ: 'ny'
  };
  const vowels = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri' };
  const signs = { 'ा': 'aa', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri' };
  let output = '';
  for (const character of value) {
    if (consonants[character]) output += `${consonants[character]}a`;
    else if (vowels[character]) output += vowels[character];
    else if (signs[character]) output = `${output.slice(0, -1)}${signs[character]}`;
    else if (character === '्') output = output.slice(0, -1);
    else if (character === 'ं' || character === 'ँ') output += 'n';
    else if (character === 'ः') output += 'h';
  }
  return output.endsWith('a') ? output.slice(0, -1) : output;
}

function occurrences(transcript, workers) {
  const normalized = transcript.toLocaleLowerCase('en-IN');
  const matches = [];
  for (const worker of workers) {
    const fullName = String(worker.name || '').trim();
    const firstName = fullName.split(/\s+/)[0];
    for (const alias of new Set([fullName, firstName])) {
      if (!alias) continue;
      const regex = new RegExp(`(^|[^\\p{L}\\p{N}])(${safeRegex(alias)})(?=$|[^\\p{L}\\p{N}])`, 'giu');
      for (const match of normalized.matchAll(regex)) {
        matches.push({
          worker, start: match.index + match[1].length,
          end: match.index + match[0].length,
          spoken: match[2]
        });
      }
    }
  }
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const exact = matches.filter((match) => !matches.some((other) => other.start === match.start && other.end > match.end));
  const uniqueExact = exact.filter((match, index) => !exact.slice(0, index).some((prior) =>
    prior.start === match.start && prior.end === match.end && prior.worker.name === match.worker.name
  ));

  const tokens = [...normalized.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const candidates = [];
  for (const token of tokens) {
    if (uniqueExact.some((match) => token.index >= match.start && token.index < match.end)) continue;
    const spoken = /[\u0900-\u097f]/.test(token[0]) ? romanizeHindi(token[0]) : token[0];
    if (spoken.length < 4) continue;
    const compared = workers.map((worker) => {
      const firstName = worker.name.trim().split(/\s+/)[0].toLowerCase();
      return { worker, firstName, distance: editDistance(spoken, firstName) };
    }).filter(({ firstName, distance }) => firstName.length >= 4 && distance <= 1);
    if (!compared.length) continue;
    const nearestDistance = Math.min(...compared.map((candidate) => candidate.distance));
    for (const candidate of compared.filter((item) => item.distance === nearestDistance)) {
      candidates.push({
        worker: candidate.worker,
        start: token.index,
        end: token.index + token[0].length,
        spoken: token[0],
        suggested: candidate.distance > 0
      });
    }
  }
  return [...uniqueExact, ...candidates].sort((a, b) => a.start - b.start || b.end - a.end);
}

function clauseAround(transcript, index) {
  const boundaries = /[,;.!?।\n]/g;
  let start = 0;
  let end = transcript.length;
  for (const match of transcript.matchAll(boundaries)) {
    if (match.index < index) start = match.index + 1;
    else {
      end = match.index;
      break;
    }
  }
  return transcript.slice(start, end).trim();
}

function parseDate(transcript, localDate) {
  const text = transcript.toLowerCase();
  const current = /^\d{4}-\d{2}-\d{2}$/.test(localDate || '') ? new Date(`${localDate}T00:00:00Z`) : new Date();
  const offset = (days) => {
    const date = new Date(current);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  if (/\b(parso|परसों)\b/.test(text)) {
    if (/\b(aayega|aayegi|aayenge|kal aana|tomorrow|will|denge|hoga|hog[iy])\b|आएगा|आएंगे|देंगे|होगा/.test(text)) return { date: offset(2) };
    if (/\b(tha|thi|the|aaya|aayi|aaye|diya|diye|hui|hua|received|came|kal se pehle)\b|था|थी|थे|आया|आए|दिया|दिए|हुई|हुआ/.test(text)) return { date: offset(-2) };
    return { date: localDate || offset(0), clarification: '“Parso” can mean two days ago or two days from now. Please clarify the date before saving.' };
  }
  if (/\b(kal|yesterday|tomorrow)\b|कल|बीते कल|आने वाले कल/.test(text)) {
    if (/\b(tomorrow|aayega|aayegi|aayenge|will|denge|hoga|hog[iy]|aana hai)\b|आएगा|आएगी|आएंगे|देंगे|होगा|होगी|आना है|आने वाले कल/.test(text)) return { date: offset(1) };
    if (/\b(yesterday|tha|thi|the|aaya|aayi|aaye|diya|diye|hui|hua|received|came|absent)\b|था|थी|थे|आया|आए|दिया|दिए|हुई|हुआ|अनुपस्थित|बीते कल/.test(text)) return { date: offset(-1) };
    return { date: localDate || offset(0), clarification: '“Kal” is ambiguous here. Please clarify whether you mean yesterday or tomorrow.' };
  }
  return { date: localDate || offset(0) };
}

function parseMaterials(transcript) {
  const materials = [];
  const allMaterialTerms = materialTypes.map(({ terms }) => `(?:${terms})`).join('|');
  const quantityFirst = new RegExp(`(${numberToken})\\s*(?:(${unitPattern})\\s*(?:of\\s+)?)?(${allMaterialTerms})(?:\\s*(${unitPattern}))?`, 'giu');
  const materialFirst = new RegExp(`(${allMaterialTerms})\\s*(?:ki\\s*|की\\s*)?(${numberToken})\\s*(${unitPattern})?`, 'giu');
  const classify = (match, materialText, unitText) => {
    const definition = materialTypes.find(({ terms }) => new RegExp(`^(?:${terms})$`, 'i').test(materialText));
    if (!definition) return;
    const text = `${materialText} ${unitText || ''}`.toLowerCase();
    const inferredUnit = /rods?/i.test(materialText) ? 'rods' : '';
    let unit = unitText || inferredUnit || 'units';
    if (/bag|बोरी/.test(text)) unit = 'bags';
    else if (/trolley|ट्रॉली/.test(text)) unit = 'trolley';
    else if (/brass/.test(text)) unit = 'brass';
    else if (/feet|foot|ft/.test(text)) unit = 'feet';
    else if (/cft/.test(text)) unit = 'cft';
    else if (/rods?/.test(text)) unit = 'rods';
    else if (/piece|pcs|ईंट/.test(text)) unit = 'pieces';
    else if (/kg|किलो/.test(text)) unit = 'kg';
    else if (/ton|टन/.test(text)) unit = 'ton';
    else if (/litre|liter|लीटर/.test(text)) unit = 'litres';
    materials.push({ materialName: definition.name, quantity: numberValue(match), unit, needsUnit: !unitText && !inferredUnit });
  };
  for (const match of transcript.matchAll(quantityFirst)) {
    const materialText = match[3];
    classify(match[1], materialText, match[2] || match[4]);
  }
  for (const match of transcript.matchAll(materialFirst)) {
    classify(match[2], match[1], match[3]);
  }
  return materials.filter((item, index) => item.quantity > 0 && materials.findIndex((other) =>
    other.materialName === item.materialName && other.quantity === item.quantity && other.unit === item.unit
  ) === index);
}

function localParse(transcript, workers, localDate) {
  const text = transcript.toLowerCase();
  const attendance = [];
  const advances = [];
  const materials = parseMaterials(transcript);
  const matches = occurrences(transcript, workers);
  const ambiguousNames = [];
  const dates = parseDate(transcript, localDate);
  const reportQuery = /\b(report|summary|kya kaam hua|kaam kya hua|site par kya|progress dikhao|report dikhao|रिपोर्ट|काम हुआ)\b/i.test(transcript);
  const paymentQuery = /\b(total payment|kitni payment|payment kitni|salary kitni|total wage|wages kitne|कुल भुगतान|कितनी पेमेंट)\b/i.test(transcript);
  const queryNameCandidates = matches[0] ? matches.filter((item) => item.start === matches[0].start && item.end === matches[0].end) : [];
  const queryWorkerNeedsSelection = !matches.length || matches[0]?.suggested || queryNameCandidates.length > 1;

  if (reportQuery || paymentQuery) {
    return {
      attendance, advances, materials, parser: 'local',
      intent: paymentQuery ? 'payment-query' : 'report-query',
      query: { type: paymentQuery ? 'payment' : 'report', workerName: queryWorkerNeedsSelection ? '' : matches[0]?.worker.name || '' },
      date: dates.date,
      dateClarification: dates.clarification || '',
      clarification: paymentQuery && queryWorkerNeedsSelection
        ? 'Select the registered worker to view their payment information.'
        : ''
    };
  }

  for (const [index, match] of matches.entries()) {
    const sameNameCandidates = matches.filter((candidate) => candidate.start === match.start && candidate.end === match.end);
    const ambiguous = sameNameCandidates.length > 1;
    if (ambiguous && match !== sameNameCandidates[0]) continue;
    if (ambiguous) {
      ambiguousNames.push(match.spoken);
    }
    const clause = clauseAround(transcript, match.start);
    const nextWorkerStart = matches.slice(index + 1).find((next) => next.start > match.end)?.start ?? clause.length + match.start;
    const localSegment = transcript.slice(match.end, Math.min(nextWorkerStart, transcript.length));
    const lowerClause = clause.toLowerCase();
    const advanceIntent = /\b(advance|udhaar|loan|paise|rupaye|rupees?|₹|diya|diye|gave)\b|उधार|रुपये|दिए/.test(lowerClause);
    const attendancePattern = /\b(aaya|aayi|aaye|aya|ayi|came|worked|present|absent|full\s*day|half\s*day|kaam\s*par|duty\s*par|attendance|nahi\s*aaya|nahin\s*aaya)\b|आए|आया|आई|अनुपस्थित|हाज़िर|नहीं आया|नही आया/;
    const workerAttendanceText = attendancePattern.test(localSegment) ? localSegment.toLowerCase() : lowerClause;
    const attendanceIntent = attendancePattern.test(lowerClause);
    if (advanceIntent) {
      const amountMatch = localSegment.match(new RegExp(`(${numberToken})\\s*(?:rup(?:aye|ay|yae)?|rupees?|rs\\.?|₹)?`, 'i'));
      const fallbackAmounts = [...clause.matchAll(new RegExp(numberToken, 'gi'))];
      const value = amountMatch ? numberValue(amountMatch[1]) : fallbackAmounts.length === 1 ? numberValue(fallbackAmounts[0][0]) : 0;
      if (value > 0) advances.push({
        workerName: match.suggested || ambiguous ? '' : match.worker.name,
        suggestedWorkerName: match.suggested && !ambiguous ? match.worker.name : '',
        possibleWorkers: ambiguous ? sameNameCandidates.map((candidate) => candidate.worker.name) : [],
        needsWorkerConfirmation: Boolean(match.suggested || ambiguous),
        amount: value
      });
    } else if (attendanceIntent) {
      const absent = /\b(absent|nahi\s*aaya|nahin\s*aaya|not\s+present)\b|अनुपस्थित|नहीं आया|नही आया/.test(workerAttendanceText);
      const halfDay = /\b(half\s*day|aadha\s*din)\b|आधा दिन/.test(workerAttendanceText);
      attendance.push({
        workerName: match.suggested || ambiguous ? '' : match.worker.name,
        suggestedWorkerName: match.suggested && !ambiguous ? match.worker.name : '',
        possibleWorkers: ambiguous ? sameNameCandidates.map((candidate) => candidate.worker.name) : [],
        needsWorkerConfirmation: Boolean(match.suggested || ambiguous),
        role: ambiguous ? '' : match.worker.role || '',
        dayType: absent ? 'Absent' : halfDay ? 'Half Day' : 'Full Day',
        dailyRate: Number(match.worker.dailyRate || 0),
        wage: absent ? 0 : Math.round(Number(match.worker.dailyRate || 0) * (halfDay ? 0.5 : 1))
      });
    }
  }

  const allWorkersCommand = /\b(sabhi|saare|sab|all)\s+(?:the\s+)?workers\b|सभी (?:workers|मजदूर|कर्मचारियों)/.test(text);
  if (allWorkersCommand &&
      /\b(attendance|aaye|aaya|present|absent|full\s*day|half\s*day)\b|आए|आया|हाज़िर|अनुपस्थित/.test(text)) {
    const absent = /\b(absent|nahi|nahin)\b|अनुपस्थित/.test(text);
    const halfDay = /\bhalf\s*day|aadha\s*din\b|आधा दिन/.test(text);
    for (const worker of workers) {
      if (!attendance.some((item) => item.workerName === worker.name)) {
        attendance.push({
          workerName: worker.name, role: worker.role || '',
          dayType: absent ? 'Absent' : halfDay ? 'Half Day' : 'Full Day',
          dailyRate: Number(worker.dailyRate || 0),
          wage: absent ? 0 : Math.round(Number(worker.dailyRate || 0) * (halfDay ? 0.5 : 1))
        });
      }
    }
  }

  const clarification = [];
  if (ambiguousNames.length) clarification.push(`“${[...new Set(ambiguousNames)].join(', ')}” matches more than one project worker. Use a full name to identify the correct person.`);
  if (matches.some((match) => match.suggested)) clarification.push('A spoken worker name was a close match. Select the correct registered worker in each flagged row before saving.');
  if (!matches.length && !allWorkersCommand && !materials.length && /\b(advance|udhaar|loan|attendance|aaye|aaya|absent|kaam par|workers?)\b|उधार|आए|आया/.test(text)) {
    clarification.push('No registered worker could be matched. Choose a worker from the project or add them in Workers Management.');
  }
  if (/\b(advance|udhaar|loan)\b/.test(text) && !advances.length) {
    clarification.push('I could not identify both a registered worker and an amount for the advance. Please clarify.');
  }
  if (materials.length === 0 && /\b(cement|sand|balu|bricks?|sariya|steel|aggregate|water|delivery|aaye|aayi)\b|सीमेंट|रेत|बालू|ईंट|सरिया/.test(text) &&
      /\b(cement|sand|balu|bricks?|sariya|steel|aggregate|water)\b|सीमेंट|रेत|बालू|ईंट|सरिया/.test(text)) {
    clarification.push('I could not identify a material and quantity. Please include both, for example “20 cement bags”.');
  }
  if (materials.some((item) => item.needsUnit)) clarification.push('One or more material units are unclear. Choose the correct unit for each material before saving.');
  return {
    attendance, advances, materials, parser: 'local',
    intent: attendance.length || advances.length || materials.length ? 'entries' : 'unrecognized',
    date: dates.date,
    dateClarification: dates.clarification || '',
    clarification: clarification.join(' ')
  };
}

function normalizeParsed(value, workers, localDate) {
  if (!value || typeof value !== 'object') throw new Error('The AI parser returned an invalid response.');
  const workerByName = new Map(workers.map((worker) => [worker.name.toLowerCase(), worker]));
  const matchWorker = (name) => {
    const value = String(name || '').trim().toLowerCase();
    const exact = workerByName.get(value);
    if (exact) return exact;
    const firstNames = workers.filter((worker) => worker.name.split(/\s+/)[0].toLowerCase() === value);
    return firstNames.length === 1 ? firstNames[0] : null;
  };
  const attendance = (Array.isArray(value.attendance) ? value.attendance : []).map((item) => {
    const worker = matchWorker(item.workerName);
    const dayType = ['Full Day', 'Half Day', 'Absent'].includes(item.dayType) ? item.dayType : 'Full Day';
    const dailyRate = Number(worker?.dailyRate ?? item.dailyRate ?? 0);
    return {
      workerName: worker?.name || String(item.workerName || ''),
      role: worker?.role || String(item.role || ''),
      dayType, dailyRate,
      wage: dayType === 'Absent' ? 0 : Math.round(dailyRate * (dayType === 'Half Day' ? 0.5 : 1))
    };
  });
  const advances = (Array.isArray(value.advances) ? value.advances : []).map((item) => ({
    workerName: matchWorker(item.workerName)?.name || String(item.workerName || ''),
    amount: Number(item.amount || 0)
  }));
  const materials = (Array.isArray(value.materials) ? value.materials : []).map((item) => ({
    materialName: String(item.materialName || ''),
    quantity: Number(item.quantity || 0),
    unit: String(item.unit || 'units')
  }));
  return {
    attendance, advances, materials, parser: 'gemini', date: localDate || new Date().toISOString().slice(0, 10),
    intent: attendance.length || advances.length || materials.length ? 'entries' : 'unrecognized',
    clarification: '',
    dateClarification: ''
  };
}

async function geminiParse(transcript, workers, localDate) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const prompt = `Extract only explicit construction-site entries from the Hinglish/Hindi/English transcript. Return JSON with keys attendance, advances, materials. attendance items: workerName, dayType ("Full Day", "Half Day", or "Absent"). advances: workerName, amount. materials: materialName, quantity, unit. Match only registered workers from this list: ${JSON.stringify(workers.map(({ name, role, dailyRate }) => ({ name, role, dailyRate })))}. Do not invent workers, amounts, or materials. Do not infer a missing amount. Transcript date reference today is ${localDate || 'unknown'}. Transcript: ${transcript}`;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Gemini parsing failed (${response.status}): ${details.slice(0, 300)}`);
  }
  const payload = await response.json();
  const output = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
  if (!output) throw new Error('Gemini returned an empty parsing result.');
  return normalizeParsed(JSON.parse(output), workers, localDate);
}

export async function parseVoice(transcript, workers = [], localDate) {
  const local = localParse(transcript, workers, localDate);
  if (local.intent === 'report-query' || local.intent === 'payment-query' || !process.env.GEMINI_API_KEY) return local;
  if (local.dateClarification || [...local.attendance, ...local.advances].some((item) => item.needsWorkerConfirmation) ||
      local.materials.some((item) => item.needsUnit)) return local;
  try {
    const parsed = await geminiParse(transcript, workers, localDate);
    if (!parsed) return local;
    const hasMissingWorker = [...parsed.attendance, ...parsed.advances].some((item) =>
      !workers.some((worker) => worker.name.toLowerCase() === item.workerName.toLowerCase())
    );
    if (hasMissingWorker || (parsed.intent === 'unrecognized' && local.intent !== 'unrecognized')) return local;
    return { ...parsed, date: local.date, clarification: local.clarification, dateClarification: local.dateClarification };
  } catch (error) {
    console.warn(`Gemini parser unavailable; using local parser: ${error.message}`);
    return local;
  }
}
