import type { Match, QuoteCategory } from '../types/quote';

export type CatalogRow = { categoryId: string; name: string; ids: string[] };
export type Candidate = CatalogRow & { category: string; terms: string[]; aliases: string[]; shorthand: string[] };

// Only attach a phrase to a known service in its original category. A renamed
// or retired service loses the alias until the mapping is reviewed.
const aliases: Record<string, string[]> = {
  '15:condensing coils cleaning with chemicals': [
    'chemical wash of outdoor condenser', 'chemical condenser coil cleaning',
    'clean outdoor condenser coils with chemicals', 'chemical condenser cleaning',
  ],
  '25:performance operation inspection': ['AC checkup', 'AC inspection', 'HVAC inspection', 'check AC'],
  '25:emergency service call / trip': ['emergency service call', 'emergency trip fee'],
  '58:preventative maintenance': ['AC maintenance', 'HVAC maintenance'],
  '17:drain line cleaning/flush': [
    'clear blocked condensate pipe', 'condensate drain flush', 'drain line flush',
    'clean AC drain line', 'unclog condensate drain line',
  ],
  '17:unclog & clear primary drain line': ['clear blocked primary condensate pipe'],
  '30:replace outdoor dual capacitor including capacitor': [
    'outdoor dual capacitor replacement', 'replace outdoor dual run capacitor',
  ],
  '30:replace indoor capacitor including capacitor': ['indoor capacitor replacement'],
  '30:labor - replace condenser fan motor': ['replace condenser fan motor labor only'],
  '35:replace thermostat (including basic thermostat)': ['replace basic thermostat'],
  '62:replace gfci outlet': ['replace GFCI receptacle'],
};

// Common descriptions omit details. These are plausible defaults, distinct
// from exact equivalents. When several fit, prefer the more frequently
// recorded service. A more specific description always takes precedence.
const shorthand: Record<string, string[]> = {
  '30:replace outdoor dual capacitor including capacitor': [
    'capacitor', 'replace capacitor', 'dual capacitor', 'replace dual capacitor',
    'outdoor capacitor', 'replace outdoor capacitor', 'outdoor dual capacitor',
    'dual run capacitor', 'replace dual run capacitor', 'condenser capacitor replacement',
  ],
  '30:replace indoor capacitor including capacitor': ['capacitor', 'replace capacitor', 'indoor capacitor'],
  '35:replace thermostat (including basic thermostat)': ['thermostat', 'thermostat replacement'],
  '25:precision tune-up per system cool or heat': ['tune up', 'tuneup'],
  '25:performance operation inspection': ['inspection', 'checkup', 'system inspection', 'system check'],
  '25:diagnostic analysis single': ['diagnostic', 'diagnosis', 'diagnostic fee'],
  '17:drain line cleaning/flush': ['drain cleaning', 'drain line', 'clear condensate line'],
  '15:condensing coils cleaning with chemicals': ['chemical coil cleaning', 'coil cleaning', 'condenser cleaning'],
  '58:condenser coil cleaning': ['coil cleaning', 'condenser cleaning', 'outdoor condenser coil cleaning', 'outdoor coil cleaning'],
  '31:clean outdoor condenser': ['condenser cleaning'],
  '24:refrigerant r-410a per pound': ['R410a refrigerant', 'R410a recharge', 'add R410a per lb'],
  '24:refrigerant r-454b per pound': ['R454b refrigerant', 'R454b recharge', 'add R454b per lb'],
  '33:replace air filter': ['air filter', 'filter change'],
};

const vocabulary: Record<string, string> = {
  swap: 'replace', change: 'replace', changing: 'replace', replacement: 'replace', replacements: 'replace', replacing: 'replace', replaced: 'replace', repl: 'replace',
  installation: 'install', installing: 'install', installed: 'install', insall: 'install',
  inspection: 'inspect', checkup: 'inspect', inspections: 'inspect',
  maintenance: 'maintain', preventive: 'preventative',
  cleaning: 'clean', cleaned: 'clean', wash: 'clean', washing: 'clean',
  flush: 'clean', flushing: 'clean', unclog: 'clean', clear: 'clean', clearing: 'clean',
  coils: 'coil', chemicals: 'chemical', condensing: 'condenser', evap: 'evaporator',
  capacitors: 'capacitor', motors: 'motor', filters: 'filter', outlets: 'outlet',
  receptacle: 'outlet', receptacles: 'outlet', testing: 'test', repairs: 'repair',
  condensation: 'condensate', labour: 'labor', parts: 'material', materials: 'material',
  freon: 'refrigerant', lbs: 'pound', lb: 'pound', pounds: 'pound', feet: 'ft',
  hours: 'hour', hr: 'hour', furnance: 'furnace', outside: 'outdoor', inside: 'indoor',
};
const filler = new Set(['a', 'the', 'of', 'and', 'with', 'for', 'to', 'new', 'faulty', 'broken', 'dirty', 'blocked', 'bad', 'failed', 'please', 'my']);
const actions = new Set(['replace', 'install', 'repair', 'inspect', 'clean', 'maintain', 'test', 'reset', 'rewire', 'remove', 'adjust']);
const qualifiers = [
  ['indoor', 'outdoor'], ['evaporator', 'condenser'], ['dual', 'single'],
  ['primary', 'secondary'], ['high', 'low'], ['gas', 'electric'], ['supply', 'return'],
];

function terms(text: string) {
  const normalized = text.toLowerCase()
    .replace(/\ba[./ ]c\b|air condition(?:ing|er)/g, 'ac')
    .replace(/\b(?:on |in )?(?:(?:the|my) )?ac unit\b/g, 'ac')
    .replace(/\b(?:change|swap)[- ]out\b/g, 'replace')
    .replace(/\bcheck[- ]up\b/g, 'checkup').replace(/\br-(\d)/g, 'r$1')
    .replace(/\bw\/o\b/g, 'without').replace(/\bw\//g, 'with ')
    .replace(/\bparts? only\b/g, 'material only')
    .replace(/\binlcuding\b/g, 'including')
    .replace(/\b(\d+)\s*\/\s*(\d+)\b/g, '$1over$2');
  const words = normalized.match(/[a-z0-9]+(?:\.\d+)?/g) ?? [];
  return [...new Set(words.map(w => Object.hasOwn(vocabulary, w) ? vocabulary[w] : w)
    .filter(w => !filler.has(w)))];
}

const signature = (tokens: string[]) => [...tokens].sort().join(' ');

export function catalogIndex(rows: CatalogRow[], categories: QuoteCategory[]) {
  const index = new Map<string, Candidate>();
  for (const row of rows) {
    const category = categories.find(c => c.categoryId === row.categoryId);
    if (!category) continue;
    const name = row.name.replace(/[>*\s]+$/, '').trim().replace(/\s+/g, ' ')
      .replace(/inlcuding/gi, 'including');
    if (!name || /\b(discount|tax|bundle|package|recall|credit|coupon|surcharge)\b/i.test(name)) continue;
    const key = row.categoryId + ':' + name.toLowerCase();
    const prior = index.get(key);
    if (prior) prior.ids.push(...row.ids);
    else index.set(key, {
      categoryId: row.categoryId, category: category.label, ids: [...row.ids], name,
      shorthand: (shorthand[key] ?? []).map(phrase => signature(terms(phrase))),
      terms: terms(name), aliases: (aliases[key] ?? []).map(alias => signature(terms(alias))),
    });
  }
  for (const entry of index.values()) {
    entry.ids.sort((a, b) => a.length - b.length || a.localeCompare(b));
  }
  return [...index.values()];
}

// A single edit or adjacent transposition in a long word. Never fuzz model
// numbers, size, voltage, or short acronyms.
function nearWord(a: string, b: string) {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length
    ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && b[i] === a[i + 1] && a.slice(i + 2) === b.slice(i + 2));
}

function inclusion(words: string[]) {
  if (words.includes('labor')) return words.includes('material') ? 'both' : 'labor';
  if (words.includes('material')) return 'material';
  if (words.includes('including')) return 'both';
  return 'unspecified';
}

function relevance(query: string[], candidate: Candidate) {
  const target = candidate.terms;
  const key = signature(query);
  if (key === signature(target)) return 1;
  if (candidate.aliases.includes(key)) return 0.99;
  const core = query.filter(w => w !== 'ac' && w !== 'hvac');
  const base = signature(core);
  if (candidate.aliases.includes(base)) return 0.97;
  if (candidate.shorthand.includes(base)) return 0.92;
  if (inclusion(target) === 'both' && query.includes('including') && !query.includes('only')) {
    const included = signature(core.filter(w => !['including', 'part', 'material'].includes(w)));
    if (candidate.aliases.includes(included) || candidate.shorthand.includes(included)) return 0.92;
  }
  if (core.length >= 2 && core.length < query.length && signature(core) === signature(target)) return 0.96;
  // A homeowner may spell out an inclusion the catalog names explicitly.
  if (inclusion(query) === 'both' && inclusion(target) === 'both' && query.includes('labor')) {
    const core = signature(query.filter(w => !['material', 'labor', 'included'].includes(w)));
    if (candidate.aliases.includes(core)) return 0.98;
  }
  if (query.length > 1 && candidate.aliases.some(alias => {
    const words = alias.split(' ');
    const missing = words.filter(w => !query.includes(w));
    const extra = query.filter(w => !words.includes(w));
    return missing.length === 1 && extra.length === 1 && nearWord(missing[0], extra[0]);
  })) return 0.95;
  if (query.some(w => ['no', 'without', 'excluding', 'except', 'not', 'supplied', 'only'].includes(w))
    && !query.includes('labor') && !query.includes('material')) return 0;
  const scope = inclusion(query);
  if (scope !== 'unspecified' && scope !== inclusion(target)) return 0;
  if (target.includes('without') !== query.includes('without')) return 0;
  for (const pair of qualifiers) {
    if (pair.some(w => query.includes(w) && !target.includes(w))) return 0;
  }

  const wanted = query.filter(w => actions.has(w));
  const offered = target.filter(w => actions.has(w));
  if (wanted.some(w => !offered.includes(w))) return 0;
  if (target.includes('warranty') && !query.includes('warranty')) return 0;
  if (query.includes('ac') && query.includes('system') && !target.includes('ac') && !target.includes('hvac')) return 0;

  // Require the subject of the work, including all specified components.
  // A motor job that also includes a capacitor is not a capacitor job.
  const equipment = [['motor', 'capacitor'], ['batteries', 'thermostat'], ['drier', 'filter']];
  if (equipment.some(([main, secondary]) => target.includes(main) && !query.includes(main) && query.includes(secondary))) return 0;
  let fuzzy = 0;
  let hits = 0;
  let subject = false;
  for (const word of query) {
    if (!target.includes(word)) {
      if (target.some(t => nearWord(word, t))) fuzzy++;
      else if (word === 'only' || word === 'ac') continue;
      else return 0;
    }
    hits++;
    if (!actions.has(word) && !['only', 'labor', 'material', 'per', 'including', 'ac'].includes(word)) subject = true;
  }
  if (!subject || !hits) return 0;
  const overlap = 2 * hits / (query.length + target.length);
  if (overlap === 1 && fuzzy === 1 && query.length >= 2 &&
    target.every(t => query.some(w => w === t || nearWord(w, t)))) return 0.95;
  // Ignore harmless wording differences for an otherwise complete match.
  // Unspecified actions, equipment, sizes and inclusions stay suggestions.
  const missing = target.filter(w => !query.includes(w));
  if (!fuzzy && hits >= 2 && missing.every(w => ['cost', 'service', 'existing', 'standard'].includes(w))) return 0.91;
  return Math.min(0.89, overlap - fuzzy * 0.04);
}

export function rankServices(item: string, catalog: Candidate[]) {
  const query = terms(item);
  if (!query.length) return [];
  const choices: Match[] = [];
  for (const candidate of catalog) {
    const score = relevance(query, candidate);
    if (score < 0.32) continue;
    choices.push({
      id: candidate.ids[0], categoryId: candidate.categoryId, category: candidate.category,
      name: candidate.name, confidence: Math.round(score * 100),
    });
  }
  const literal = item.trim().replace(/[>*]+$/, '').toLowerCase();
  return choices.sort((a, b) => b.confidence - a.confidence ||
    Number(b.name.toLowerCase() === literal) - Number(a.name.toLowerCase() === literal)).slice(0, 6);
}

export function resolveMatch(choices: Match[], confirmedId?: string) {
  if (confirmedId) return choices.find(choice => choice.id === confirmedId);
  const first = choices[0];
  return first?.confidence >= 90 ? first : undefined;
}

// Prefixes help complete an entry but never count as a priceable match.
export function suggestions(item: string, catalog: Candidate[], ranked: Match[]) {
  const query = terms(item);
  if (!query.length || item.trim().length < 2) return [];
  const results = ranked.filter(c => c.confidence >= 90);
  for (const c of catalog) {
    if (results.length >= 4) break;
    if (results.some(r => r.id === c.ids[0])) continue;
    const phrases = [c.terms, ...c.aliases.map(a => a.split(' ')), ...c.shorthand.map(a => a.split(' '))];
    if (phrases.some(words => query.every(q => words.some(w => w.startsWith(q))))) {
      results.push({ id: c.ids[0], name: c.name, category: c.category, categoryId: c.categoryId, confidence: 0 });
    }
  }
  for (const choice of ranked) {
    if (!results.some(r => r.id === choice.id)) results.push(choice);
  }
  return results.slice(0, 4);
}
