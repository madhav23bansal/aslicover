import type { Passage } from './facts';

const NOT_NAMES = new Set(
  'insured person persons policy age date dob gender relationship relation sum nominee details name of the proposer address product plan insurer company period number no id occupation member members type contact mobile email and is as with to for shall will means any customer sir madam policyholder valued'.split(
    ' ',
  ),
);
const NAME = `([A-Z][A-Za-z.']*(?:[ ]+[A-Z][A-Za-z.']*){0,4})`;
const LABEL =
  /\b(?:name of (?:the )?(?:proposer|policy ?holder|insured(?: person)?|nominee|customer)|(?:proposer|policy ?holder|insured(?: person)?|nominee|customer|member)(?:'s|’s)? name|dear|(?:proposer|policy ?holder|nominee)(?=[ ]{0,8}[:|]))/gi;
const AFTER_LABEL = new RegExp(
  String.raw`^[ :|\-\n]*(?:(?:Mr|Mrs|Ms|Miss|Master|Dr|Shri|Smt)\b\.?[ ]+)?${NAME}`,
);
const TITLED = new RegExp(
  String.raw`\b(?:Mr|Mrs|Ms|Miss|Master|Dr|Shri|Smt|MR|MRS|MS|MASTER|DR|SHRI|SMT)\b\.?[ ]+${NAME}`,
  'g',
);

const cleanName = (raw: string) => {
  const words: string[] = [];
  for (const w of raw.split(/\s+/)) {
    if (NOT_NAMES.has(w.toLowerCase().replace(/[.']/g, ''))) break;
    words.push(w);
  }
  return words.join(' ');
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PATTERNS: [string, RegExp, string][] = [
  ['email', /[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,5}/g, '[email]'],
  ['PAN', /\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN]'],
  [
    'ID number',
    /((?:policy|certificate|proposal|customer|member|client|application|receipt|e-?card|uhid|ckyc|abha|gstin|account|a\/c)[ ]{0,8}(?:no|number|id|#)?\.?[ ]{0,8}[:|#-]{0,4}[ \n]{0,8})(?!uin)((?=[A-Z0-9/-]{0,60}\d{4})[A-Z0-9][A-Z0-9/-]{6,})/gi,
    '$1[ID number]',
  ],
  ['Aadhaar', /(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/g, '[Aadhaar]'],
  ['bank code', /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[bank code]'],
  ['phone', /(?<![\d,.])(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?![\d,])/g, '[phone]'],
  ['address', /((?:address|residing at)[ ]{0,8}[:|-]{1,4}[ ]{0,8})([^\n|]{6,})/gi, '$1[address]'],
  ['pin code', /(pin ?(?:code)?[ ]{0,8}[:|-]{0,4}[ ]{0,8})\d{3} ?\d{3}\b/gi, '$1[pin]'],
  [
    'date of birth',
    /((?:date of birth|d\.?o\.?b\.?)[ ]{0,8}[:|-]{0,4}[ ]{0,8})\d{1,2}[ /.-][A-Za-z\d]{2,9}[ /.-]\d{2,4}/gi,
    '$1[date of birth]',
  ],
  ['date of birth', /\b\d{1,2}[/.-](?:\d{1,2}|[A-Za-z]{3})[/.-]19\d{2}\b/g, '[date of birth]'],
];

/** Real policies name a handful of people. The cap keeps a hostile file from tying up the server. */
const MAX_NAMES = 300;

/** Pattern-based masking. It can miss things. Every repeat has a limit, so no text can make it run for long. */
export function redact(passages: Passage[]) {
  const counts: Record<string, number> = {};
  const names = new Set<string>();
  const addName = (raw?: string) => {
    const name = raw ? cleanName(raw) : '';
    if (name.replace(/[^A-Za-z]/g, '').length >= 3 && names.size < MAX_NAMES) names.add(name);
  };
  for (const { text } of passages) {
    for (const m of text.matchAll(LABEL)) addName(text.slice(m.index + m[0].length).match(AFTER_LABEL)?.[1]);
    for (const m of text.matchAll(TITLED)) addName(m[1]);
  }
  const swap = (text: string, kind: string, re: RegExp, to: string) =>
    text.replace(re, (...a) => {
      counts[kind] = (counts[kind] ?? 0) + 1;
      return to.replace('$1', typeof a[1] === 'string' ? a[1] : '');
    });
  const nameRes = [...names]
    .sort((a, b) => b.length - a.length)
    .map((n) => new RegExp(String.raw`\b${n.split(/\s+/).map(esc).join(String.raw`\s+`)}(?!\w)`, 'gi'));
  const out = passages.map((p) => {
    let text = p.text;
    for (const [kind, re, to] of PATTERNS) text = swap(text, kind, re, to);
    for (const re of nameRes) text = swap(text, 'name', re, '[name]');
    return { ...p, text };
  });
  return { passages: out, counts };
}
