// Maker Journals importer: the makers' code, in code boxes. Google Sites keeps code the makers pasted as one
// paragraph (or heading, or list item) per line; this finds those runs of code lines and makes each run one
// { t: 'code', lang, text } block, which the journal page shows as a code box. A line that starts with code and
// ends with an explanation ("lcd.setCursor(10, 0); Here I set the location") is split: the code goes in the box,
// the explanation follows it as text. "code: what it does" and "code --> what it does" lines stay text, with the
// code set as code. Used by convert.mjs; `node scripts/journals/code.mjs` re-runs it on the content files
// already written (it is idempotent).
import fs from 'node:fs';
import path from 'node:path';

const decode = (s) => String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const count = (s, re) => (s.match(re) || []).length;
const depth = (s) => count(s, /\(/g) - count(s, /\)/g);

// C and Arduino types, then library classes (a library class only counts in a whole statement: "Servo myservo;")
const TYPES = 'void|int|long|short|float|double|bool|boolean|char|byte|word|String|unsigned|signed|const|static|volatile|uint8_t|uint16_t|uint32_t|uint64_t|int8_t|int16_t|int32_t|int64_t|size_t|auto|struct|enum|typedef';
const LIBS = 'Servo|LiquidCrystal_I2C|LiquidCrystal|SoftwareSerial|DHT|RTC_DS1307|RTC_DS3231|RTC_DS3232|Adafruit_NeoPixel|DFRobotDFPlayerMini|MFRC522|Stepper|AccelStepper|WiFiClient|WebServer|BluetoothSerial|Keypad|HX711|Adafruit_SSD1306|MD_Parola|MD_MAX72XX|TM1637Display|Encoder|Bounce';
const API = 'pinMode|digitalWrite|digitalRead|analogWrite|analogRead|analogReference|delay|delayMicroseconds|millis|micros|tone|noTone|map|constrain|random|randomSeed|attachInterrupt|detachInterrupt|pulseIn|shiftOut|shiftIn';
const RX = {
  preproc: /^#\s*(?:include\s*[<"]|define\s+\w|ifn?def\s+\w|if\s+(?:defined|!|\d|\w+\s*(?:[=!<>]=?|&&|\|\|))|else\s*$|elif\b|endif\b|pragma\s|undef\s+\w)/,
  // a type, then a name, then = ; , ( : ) or the end: "int x = 0;" is one, "String has extra overhead" is not
  decl: new RegExp(`^(?:${TYPES})\\b[\\s*&]+(?:(?:${TYPES})\\b[\\s*&]+)*[A-Za-z_]\\w*(?:\\[[^\\]]*\\])*(?:\\s+PROGMEM)?\\s*(?:[=;,(:){]|$)`),
  func: new RegExp(`^(?:${TYPES})(?:\\s+(?:${TYPES}))*[\\s*&]+[A-Za-z_]\\w*\\s*\\([^)]*\\)\\s*\\{?\\s*$`),
  ctrl: /^\}?\s*(?:if|else\s+if|for|while|switch)\s*\(.*\)\s*\{?\s*$/,
  ctrlOpen: /^\}?\s*(?:if|else\s+if|for|while|switch)\s*\(/,
  elseLine: /^\}?\s*else\s*\{?\s*$/,
  doLine: /^do\s*\{\s*$/,
  caseLine: /^(?:case\s+[^:]+|default)\s*:/,
  jump: /^(?:break|continue|return(?:\s+[^;]*)?)\s*;/,
  apiCall: new RegExp(`^(?:${API})\\s*\\(`),
  methodCall: /^[A-Za-z_]\w*(?:\s*(?:\.|->)\s*[A-Za-z_]\w*)+\s*\(.*\)\s*;?\s*$/,
  callStmt: /^[A-Za-z_]\w*\s*\([^;]*\)\s*;\s*$/,
  assign: /^[A-Za-z_][\w.\[\]>-]*\s*(?:[-+*/%|&^]?=|\+\+|--)\s*[^=].*;\s*$/,
  incr: /^[A-Za-z_][\w.\[\]]*\s*(?:\+\+|--)\s*;\s*$/,
  // a declaration of a library's own type: "MD_EyePair E[MAX_EYE_PAIR];", "Otto Otto;"
  typedDecl: /^(?=[A-Z_]\w*(?:_|[a-z0-9][A-Z]))[A-Z_][A-Za-z0-9_]*(?:<[^>]+>)?\s+[A-Za-z_]\w*(?:\[[^\]]*\])?(?:\s*\([^)]*\))?\s*;\s*$/,
  typedArray: /^(?=[A-Z_]\w*(?:_|[a-z0-9][A-Z]))[A-Z_][A-Za-z0-9_]*\s+[A-Za-z_]\w*(?:\[[^\]]*\])+\s*=\s*\{\s*$/, // "ToneStep melody[] = {"
  libDecl: new RegExp(`^(?:${LIBS})\\s+[A-Za-z_]\\w*(?:\\[[^\\]]*\\])?(?:\\s*\\([^)]*\\))?\\s*;\\s*$`),
  endsStmt: /;\s*$/,
  braces: /^[\s{}()\[\];,]*$/,
  closeBrace: /^\}\s*[;)]?\s*(?:\/\/.*)?$|^\};?$|^\)\s*;?$|^\}\s*,?\s*$/,
  comment: /^(?:\/\/|\/\*|\*\/|\*\s)/,
  numbered: /^\d+\s*[-.)]\s*\p{L}/u,
  arrayItem: /^(?:"[^"]*"|'[^']*'|0x[0-9a-fA-F]+|0b[01]+|-?\d+(?:\.\d+)?|B[01]{5,8}|[A-Za-z_]\w*)\s*(?:,\s*(?:"[^"]*"|'[^']*'|0x[0-9a-fA-F]+|0b[01]+|-?\d+(?:\.\d+)?|B[01]{5,8}|[A-Za-z_]\w*)\s*)*,?\s*\}?;?\s*$/,
  py: /^(?:import\s+[\w.]+(?:\s+as\s+\w+)?|from\s+[\w.]+\s+import\s+[\w*, ]+|def\s+\w+\s*\(.*\)\s*:|class\s+\w+.*:|(?:el)?if\s+.+:|else\s*:|while\s+.+:|for\s+\w+(?:\s*,\s*\w+)*\s+in\s+.+:|try\s*:|except.*:|print\s*\(.*\)|\w+(?:\.\w+)*\s*=\s*[\w.]+\(.*\)|time\.sleep\(.*\))\s*(?:#.*)?$/,
};
// words that only prose has: a line full of them is an explanation, not code
const PROSE_WORDS = /\b(the|this|that|which|then|when|we|i|my|our|you|your|is|are|was|were|will|would|so|because|here|there|these|those|used|use|using|to|of|and|with|for|on|in|it|be|an|a|if|any|from|by|as|its|what|after|before|also|can|has|have|each|every|all)\b/gi;
// the code a line holds: no comment (a comment can be prose), no stray braces around a statement
const codePart = (t) => t.replace(/\s*\/\/.*$/, '').replace(/\/\*.*?\*\//g, ' ').trim()
  .replace(/^[{}]\s*(?=\S)/, '').replace(/;(?:\s*\})+\s*$/, ';').trim();
function proseish(t) {
  t = t.replace(/"[^"]*"|'[^']*'/g, '""'); // the words of a message the code prints are not prose
  const words = t.match(/[A-Za-z]+/g) || [];
  if (words.length < 3) return false;
  const pw = count(t, PROSE_WORDS), ratio = pw / words.length, punct = count(t, /[;{}()=<>\[\]]/g);
  return pw >= 2 && ratio > 0.2 && (punct <= 2 || (words.length >= 7 && ratio >= 0.3 && punct <= 5));
}

/** 'strong' (code for sure), 'weak' (code only next to code: a brace, a comment, an array item) or null. */
export function lineKind(raw) {
  const t = raw.trim();
  if (!t) return 'weak';
  if (t.length > 240 && !/;\s*(\/\/.*)?$/.test(t)) return null;
  if (RX.comment.test(t)) return 'weak';
  if (RX.braces.test(t) || RX.closeBrace.test(t)) return 'weak';
  if (RX.numbered.test(t)) return null; // "2) The secondary parts;" is a numbered line of text
  const c = codePart(t);
  if (!c) return 'weak';
  if (proseish(c)) return null;
  if (RX.preproc.test(c) || RX.func.test(c) || RX.ctrl.test(c) || RX.elseLine.test(c) || RX.doLine.test(c) || RX.jump.test(c)) return 'strong';
  if (RX.ctrlOpen.test(c) && !proseish(c)) return 'strong';
  if (RX.decl.test(c) && (RX.endsStmt.test(c) || /[=({]/.test(c)) && !proseish(c)) return 'strong';
  if (RX.apiCall.test(c) || RX.methodCall.test(c) || RX.callStmt.test(c) || RX.assign.test(c) || RX.incr.test(c) || RX.typedDecl.test(c) || RX.typedArray.test(c) || RX.libDecl.test(c)) return 'strong';
  if (RX.caseLine.test(c)) return 'strong';
  if (RX.py.test(c) && !proseish(c)) return 'strong';
  if (RX.endsStmt.test(c) && /\w\(|=/.test(c) && !proseish(c)) return 'strong'; // a call (no space before the bracket) or assignment
  // a call or a list split over lines: "display.fillRoundRect(x, y, w, h," then "radius, WHITE);"
  if (depth(c) > 0 && /^[A-Za-z_][\w.\[\]]*\s*(?:\(|=)/.test(c) && /[,(+\-*/&|]\s*$/.test(c)) return 'weak';
  if (depth(c) < 0 && /\)\s*;\s*$/.test(c)) return 'weak';
  if (/^(?:&&|\|\|)\s*\S/.test(c) && !proseish(c)) return 'weak'; // "&& (reading == HIGH)) {"
  if (/^(?:\.{3}|…)$/.test(c)) return 'weak'; // "..." for code left out
  if (RX.arrayItem.test(c) && /[,"'{}]|0x|0b|^\d+$|^B[01]{5,8}$/.test(c)) return 'weak';
  return null;
}

// is this code on its own (the start of a "code: what it does" line)? Only plain signs of code count here:
// a #include, a signature, an if/for, a typed declaration, a call written name(...) with no space before the bracket.
function isCode(s) {
  s = s.trim();
  if (!s || depth(s) !== 0 || count(s, /"/g) % 2) return false;
  if (RX.preproc.test(s) || RX.func.test(s) || RX.ctrl.test(s) || /^case\s+\S+$|^default$/.test(s)) return true;
  if (/[;}]$/.test(s) && lineKind(s) === 'strong' && !/^[A-Z][a-z]+\s+[a-z]/.test(s)) return true;
  const c = s.replace(/\s*[;{]\s*$/, '');
  if (/^[A-Za-z_][\w.]*(?:->\w+)*\((?:[^()]|\([^()]*\))*\)$/.test(c)) return true;
  return RX.decl.test(c) && !proseish(c);
}
// is this an explanation (the rest of such a line)? Brackets may hold anything; outside them, no code.
function isProse(s, needWord) {
  const bare = s.replace(/\([^()]*\)/g, ' ').replace(/;\s*$/, '');
  if (!/^\p{L}/u.test(s) || /[;={}]/.test(bare)) return false;
  if (count(s, /\p{L}+/gu) < 3 || lineKind(s) === 'strong') return false;
  return !needWord || /[؀-ۿ]/.test(s) || count(s, PROSE_WORDS) >= 1;
}

/** "code explanation" -> [code, explanation]: the start is code up to a ; { } or ), the rest a sentence. */
function splitTail(t) {
  for (let k = t.length - 1; k > 0; k--) {
    if (!';{})'.includes(t[k])) continue;
    const code = t.slice(0, k + 1).trim();
    const rest = t.slice(k + 1).replace(/^\s*(?::|-+>|→)?\s*/, '');
    if (!rest || !isProse(rest, true) || !isCode(code)) continue;
    return [code, rest];
  }
  return null;
}

/** "code: what it does" or "code --> what it does": the text, with the code set as code. */
function labelled(t) {
  const inc = t.match(/^(#\s*include\s*[<"][^>"]+[>"])\s+(\p{L}.*)$/u); // "#include <Servo.h> to call the library"
  if (inc && isProse(inc[2], false)) return `<code>${esc(inc[1])}</code> ${esc(inc[2])}`;
  const re = /\s*:\s+|\s+(?:-{1,3}>|→|⟶)\s+/g;
  let m;
  while ((m = re.exec(t))) {
    const code = t.slice(0, m.index), rest = t.slice(m.index + m[0].length);
    if (!isCode(code) || !isProse(rest, false)) continue;
    const sep = m[0].includes(':') ? ': ' : ' → ';
    return `<code>${esc(code.trim())}</code>${sep}${esc(rest.trim())}`;
  }
  return null;
}

/** One line: [{ line, kind }] for code, [{ html }] for text, or null for a line to leave as it is. */
function classify(line) {
  const t = line.trim();
  if (!t) return [{ line, kind: 'weak' }];
  const lab = labelled(t);
  if (lab) return [{ html: lab }];
  const sp = splitTail(t);
  if (sp) return [{ line: sp[0], kind: 'strong' }, { html: esc(sp[1]) }];
  const kind = lineKind(t);
  return kind ? [{ line, kind }] : null;
}

function language(lines) {
  const py = lines.filter((l) => RX.py.test(codePart(l.trim())) && !/;\s*$|[{}]/.test(l)).length;
  const c = lines.filter((l) => /;\s*(\/\/.*)?$|^\s*#\s*(include|define)|[{}]\s*$|^\s*\/\//.test(l)).length;
  if (py >= 2 && py > c) return lines.some((l) => /\b(machine|utime|network)\b/.test(l)) ? 'micropython' : 'python';
  return 'arduino';
}

/** Groups a part's blocks: runs of code lines become one code block. Blocks already grouped are left alone. */
export function groupCode(blocks) {
  // 1. one entry per line: { line, kind } for code, { html } for text from a split line, { b } for a block as it is
  const items = [];
  // the lines of a /* comment */ that code opened are code too, whatever they say (up to 40 of them)
  let inComment = 0;
  const cls = (line) => {
    if (inComment) {
      inComment = line.includes('*/') || inComment > 40 ? 0 : inComment + 1;
      return [{ line, kind: 'weak' }];
    }
    const r = classify(line);
    if (r && r[0].line !== undefined && /\/\*(?!.*\*\/)/.test(line)) inComment = 1;
    return r;
  };
  for (const b of blocks) {
    if (!['p', 'h', 'li'].includes(b.t) || /<a\s|<code>/i.test(b.html || '')) { items.push({ b }); inComment = 0; continue; }
    const like = (html) => (b.t === 'h' ? { t: 'h', text: decode(html), html } : { ...b, html });
    const lines = decode(b.html ?? b.text ?? '').split('\n').map((l) => l.replace(/\s+$/, ''));
    const parts = lines.map(cls);
    if (lines.length === 1) {
      const p = parts[0];
      if (!p) items.push({ b });
      else for (const x of p) items.push(x.html !== undefined ? { html: x.html, like } : { ...x, b: p.length === 1 ? b : undefined });
      continue;
    }
    // a block of several lines: split it only if one of them is surely code
    if (!parts.some((p) => p && p.some((x) => x.kind === 'strong'))) { items.push({ b }); continue; }
    lines.forEach((l, i) => {
      if (parts[i]) for (const x of parts[i]) items.push(x.html !== undefined ? { html: x.html, like } : x);
      else if (l.trim()) items.push({ html: esc(l.trim()), like });
    });
  }
  // 2. a run of code lines with two that are surely code (or one, ending a statement) becomes a box
  const out = [];
  let run = [];
  const flush = () => {
    while (run.length && !run[run.length - 1].line.trim()) run.pop();
    while (run.length && !run[0].line.trim()) run.shift();
    if (!run.length) return;
    const strong = run.filter((x) => x.kind === 'strong').length;
    const first = codePart(run[0].line.trim());
    const ok = strong >= 2 || (strong >= 1 && run.length >= 2) || (strong === 1 && /[;{}]$|^#\s*include/.test(first));
    if (ok) {
      const lines = run.map((x) => x.line);
      out.push({ t: 'code', lang: language(lines), text: lines.join('\n') });
    } else {
      // not a box after all: each line back as it was; a lone signature or #define is set as code
      for (const x of run) {
        const t = x.line.trim();
        const inline = x.kind === 'strong' && (RX.func.test(t) || RX.preproc.test(t) || RX.ctrl.test(t)) ? `<code>${esc(t)}</code>` : null;
        if (x.b) out.push(inline ? (x.b.t === 'h' ? { t: 'h', text: t, html: inline } : { ...x.b, html: inline }) : x.b);
        else if (t) out.push({ t: 'p', html: inline || esc(t) });
      }
    }
    run = [];
  };
  for (const it of items) {
    if (it.line !== undefined) { run.push(it); continue; }
    flush();
    out.push(it.html !== undefined ? it.like(it.html) : it.b);
  }
  flush();
  return out;
}

// CLI: re-run on the content files already written
if (import.meta.url === `file://${process.argv[1]}`) {
  const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const dir = `${REPO}/src/content/journals`;
  let boxes = 0, lines = 0, journals = 0;
  for (const f of fs.readdirSync(dir)) {
    const j = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
    let n = 0;
    for (const p of j.parts) {
      p.blocks = groupCode(p.blocks);
      for (const b of p.blocks) if (b.t === 'code') { n++; lines += b.text.split('\n').length; }
    }
    boxes += n; if (n) journals++;
    fs.writeFileSync(`${dir}/${f}`, JSON.stringify(j, null, 1) + '\n');
  }
  console.log(`code boxes ${boxes} (${lines} lines) in ${journals} journals`);
}
