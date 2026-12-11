// Maker Journals importer: the makers' code, in code boxes. Google Sites keeps code the makers pasted as one
// paragraph (or heading, or list item) per line; this finds those runs of code lines and makes each run one
// { t: 'code', lang, text } block, which the journal page shows as a code box. A line in a listing that ends with
// an explanation ("lcd.setCursor(10, 0); Here I set the location") is split: the code stays in the box, the
// explanation follows it as text. A line of code that explains itself on its own ("pinMode(BUZZER, OUTPUT); sets the
// buzzer as an output", "lcd.init() starts the LCD", "#include <Wire.h>: talks to the OLED", "void dot () --> one
// beep") stays text, with the code set as code. Used by convert.mjs; `node scripts/journals/code.mjs` re-runs it on
// the content files already written (running it twice changes nothing).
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
const ITEM = `(?:"[^"]*"|'[^']*'|0x[0-9a-fA-F]+|0b[01]+|-?\\d+(?:\\.\\d+)?|B[01]{5,8}|[A-Za-z_]\\w*)`;
const RX = {
  preproc: /^#\s*(?:include\s*[<"]|define\s+\w|ifn?def\s+\w|if\s*(?:\(|defined|!|\d|\w+\s*(?:[=!<>]=?|&&|\|\|))|else\s*$|elif\b|endif\b|pragma\s|undef\s+\w)/,
  // a type, then a name, then = ; , ( : ) { or the end: "int x = 0;" is one, "String has extra overhead" is not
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
  // a declaration of a library's own type: "MD_EyePair E[MAX_EYE_PAIR];" (an underscore or CamelCase, not "Input Type;")
  typedDecl: /^(?=[A-Z_]\w*(?:_|[a-z0-9][A-Z]))[A-Z_][A-Za-z0-9_]*(?:<[^>]+>)?\s+[A-Za-z_]\w*(?:\[[^\]]*\])?(?:\s*\([^)]*\))?\s*;\s*$/,
  typedArray: /^(?=[A-Z_]\w*(?:_|[a-z0-9][A-Z]))[A-Z_][A-Za-z0-9_]*\s+[A-Za-z_]\w*(?:\[[^\]]*\])+\s*=\s*\{\s*$/, // "ToneStep melody[] = {"
  libDecl: new RegExp(`^(?:${LIBS})\\s+[A-Za-z_]\\w*(?:\\[[^\\]]*\\])?(?:\\s*\\([^)]*\\))?\\s*;\\s*$`),
  // code only next to code: "Otto Otto;", "Oscillator servo[N_SERVOS];", "timeHH = 0, timeM = 0,"
  objDecl: /^[A-Z][A-Za-z0-9_]*\s+[A-Za-z_]\w*(?:\[[^\]]*\])*\s*;\s*$/,
  assignList: /^(?:[A-Za-z_]\w*(?:\[[^\]]*\])?\s*=\s*[^,=;]+,\s*)+$/,
  endsStmt: /;\s*$/,
  braces: /^[\s{}()\[\];,]*$/,
  closeBrace: /^\}\s*[;)]?\s*(?:\/\/.*)?$|^\};?$|^\)\s*;?$|^\}\s*,?\s*$/,
  comment: /^(?:\/\/|\/\*|\*\/|\*\s)/,
  numbered: /^\d+\s*[-.)]\s*\p{L}/u,
  arrayItem: new RegExp(`^${ITEM}\\s*(?:,\\s*${ITEM}\\s*)*,?\\s*\\}?\\s*[,;]?\\s*$`),
  py: /^(?:import\s+[\w.]+(?:\s+as\s+\w+)?|from\s+[\w.]+\s+import\s+[\w*, ]+|def\s+\w+\s*\(.*\)\s*:|class\s+\w+.*:|(?:el)?if\s+.+:|else\s*:|while\s+.+:|for\s+\w+(?:\s*,\s*\w+)*\s+in\s+.+:|try\s*:|except.*:|print\s*\(.*\)|\w+(?:\.\w+)*\s*=\s*[\w.]+\(.*\)|time\.sleep\(.*\))\s*(?:#.*)?$/,
};
// words that only prose has: a line full of them is an explanation, not code
const PROSE_WORDS = /\b(the|this|that|which|then|when|we|i|my|our|you|your|is|are|was|were|will|would|so|because|here|there|these|those|used|use|using|to|of|and|with|for|on|in|it|be|an|a|if|any|from|by|as|its|what|after|before|also|can|has|have|each|every|all)\b/gi;
// keywords, which code has side by side ("unsigned long", "else if", "for x in")
const KW = new Set('if else for while do switch case default break continue return goto void int long short float double bool boolean char byte word unsigned signed const static volatile struct enum typedef auto new delete true false and or not in is def class import from as with pass lambda elif try except'.split(' '));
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
// three plain words in a row (not keywords), outside strings and comments: a sentence, whatever else the line has
const wordy = (t) => (t.replace(/"[^"]*"|'[^']*'/g, '""').replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, ' ')
  .match(/(?:\b[A-Za-z][a-z]+\b +){2,}\b[A-Za-z][a-z]+\b/g) || []).some((m) => m.split(/ +/).filter((w) => !KW.has(w)).length >= 3);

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
  if (proseish(c) || wordy(c)) return null;
  if (RX.preproc.test(c) || RX.func.test(c) || RX.ctrl.test(c) || RX.elseLine.test(c) || RX.doLine.test(c) || RX.jump.test(c)) return 'strong';
  if (RX.ctrlOpen.test(c)) return 'strong';
  if (RX.decl.test(c) && (RX.endsStmt.test(c) || /[=({]/.test(c))) return 'strong';
  if (RX.apiCall.test(c) || RX.methodCall.test(c) || RX.callStmt.test(c) || RX.assign.test(c) || RX.incr.test(c) || RX.typedDecl.test(c) || RX.typedArray.test(c) || RX.libDecl.test(c)) return 'strong';
  if (RX.caseLine.test(c)) return 'strong';
  if (RX.py.test(c)) return 'strong';
  if (RX.endsStmt.test(c) && /\w\(|=/.test(c)) return 'strong'; // a call (no space before the bracket) or assignment
  // a call or a list split over lines: "display.fillRoundRect(x, y, w, h," then "radius, WHITE);"
  if (depth(c) > 0 && /^[A-Za-z_][\w.\[\]]*\s*(?:\(|=)/.test(c) && /[,(+\-*/&|]\s*$/.test(c)) return 'weak';
  if (depth(c) < 0 && /\)\s*;\s*$/.test(c)) return 'weak';
  if (/^(?:&&|\|\|)\s*\S/.test(c)) return 'weak'; // "&& (reading == HIGH)) {"
  if (/^(?:\.{3}|…)$/.test(c)) return 'weak'; // "..." for code left out
  if (RX.objDecl.test(c) || RX.assignList.test(c)) return 'weak';
  if (RX.arrayItem.test(c) && /[,"'{}]|0x|0b|^\d+$|^B[01]{5,8}$/.test(c)) return 'weak';
  return null;
}

// is this code on its own (the start of a "code: what it does" line)? Only plain signs of code count here:
// a #include, a signature, an if/for, a typed declaration, a call written name(...) with no space before the bracket.
function isCode(s) {
  s = s.trim();
  if (!s || depth(s) !== 0 || count(s, /"/g) % 2 || wordy(s)) return false;
  if (RX.preproc.test(s) || RX.func.test(s) || RX.ctrl.test(s) || /^case\s+\S+$|^default$|^\}?\s*else$/.test(s)) return true;
  if (/[;}]$/.test(s) && lineKind(s) === 'strong' && !/^[A-Z][a-z]+\s+[a-z]/.test(s)) return true;
  const c = s.replace(/\s*[;{]\s*$/, '');
  if (/^[A-Za-z_][\w.]*(?:->\w+)*\((?:[^()]|\([^()]*\))*\)$/.test(c)) {
    // "MISOI(violet wire)" is a label: two plain words in the brackets, the first not a type ("lookDirection(int dir)" is code)
    const w = c.slice(c.indexOf('(') + 1, -1).match(/^\s*([A-Za-z]+)\s+[A-Za-z]+/);
    return !(w && !new RegExp(`^(?:${TYPES})$`).test(w[1]) && !/[,"'=<>+*\/-]/.test(c.slice(c.indexOf('('))));
  }
  // a library object made with its settings: "Adafruit_SSD1306 display(...)", "Servo myservo(9)" (not "Servo Motor (SG90)")
  if (new RegExp(`^(?:${LIBS}|[A-Z][A-Za-z0-9]*_\\w*)\\s+[a-z_]\\w*\\(.*\\)$`).test(c)) return true;
  return RX.decl.test(c) && !proseish(c);
}
// is this an explanation (the rest of such a line)? Brackets may hold anything; outside them, no code.
function isProse(s, needWord, minWords = 3) {
  const bare = s.replace(/\([^()]*\)/g, ' ').replace(/;\s*$/, '').replace(/;\s+(?=[a-z])/g, ', ');
  if (!/^\p{L}/u.test(s) || /[;={}]/.test(bare)) return false;
  if (count(s, /\p{L}+/gu) < minWords || lineKind(s) === 'strong') return false;
  return !needWord || /[؀-ۿ]/.test(s) || count(s, PROSE_WORDS) >= 1;
}

/** A line in a listing with an explanation after it: [code, explanation], the code a whole statement (; { or }). */
function splitTail(t) {
  const cut = t.search(/\/\/|\/\*/); // a comment is the maker's own note: it stays with the code
  for (let k = (cut >= 0 ? cut : t.length) - 1; k > 0; k--) {
    if (!';{}'.includes(t[k])) continue;
    const code = t.slice(0, k + 1).trim();
    const rest = t.slice(k + 1).replace(/^\s*(?::|-+>|→)?\s*/, '');
    if (!rest || !isProse(rest, true) || !isCode(code)) continue;
    return [code, rest];
  }
  return null;
}

/** "increaseValue() and decreaseValue()", "relayOff(), relayOn()": html with each one set as code, or null. */
function codeList(s) {
  const parts = [];
  let depthAt = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depthAt++;
    else if (s[i] === ')') depthAt--;
    if (depthAt !== 0) continue;
    const m = /^(?:\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or|&)\s+|\s*\/\s*)/.exec(s.slice(i));
    if (m && m[0].length && i > start) { parts.push(s.slice(start, i), m[0]); i += m[0].length - 1; start = i + 1; }
  }
  parts.push(s.slice(start));
  if (parts.length < 3) return null;
  for (let i = 0; i < parts.length; i += 2) if (!isCode(parts[i])) return null;
  return parts.map((x, i) => (i % 2 ? esc(x) : `<code>${esc(x.trim())}</code>`)).join('');
}

/** A line of text that starts with code: the text, with the code set as code. "code: what it does",
 *  "code --> what it does", "#include <Servo.h> to call the library", "lcd.init() starts the LCD". */
function labelled(t) {
  const inc = t.match(/^(#\s*include\s*[<"][^>"]+[>"])\s+(\p{L}.*)$/u);
  if (inc && isProse(inc[2], false)) return `<code>${esc(inc[1])}</code> ${esc(inc[2])}`;
  const cut = t.search(/\/\/|\/\*/), lim = cut >= 0 ? cut : t.length; // nothing after a comment mark is a separator
  const re = /\s*:\s+|\s+(?:-{1,3}>|→|⟶)\s+/g;
  let m;
  while ((m = re.exec(t)) && m.index < lim) {
    const code = t.slice(0, m.index), rest = t.slice(m.index + m[0].length);
    const colon = m[0].includes(':');
    if (!isProse(rest, false, colon ? 3 : 1)) continue; // after an arrow one word is enough
    const html = isCode(code) ? `<code>${esc(code.trim())}</code>` : codeList(code);
    if (!html) continue;
    return `${html}${colon ? ': ' : ' → '}${esc(rest.trim())}`;
  }
  // a call or a condition that is the subject of the sentence: "lcd.init() initializes the LCD." (the longest one first,
  // so "safeAngle() and angleToPulse() keep..." sets both)
  for (let k = lim - 1; k > 0; k--) {
    if (t[k] !== ')' || !/\s/.test(t[k + 1] || '')) continue;
    const code = t.slice(0, k + 1), rest = t.slice(k + 1).trim();
    if (depth(code) !== 0 || !isProse(rest, true)) continue;
    const html = isCode(code) ? `<code>${esc(code.trim())}</code>` : codeList(code);
    if (html) return `${html} ${esc(rest)}`;
  }
  return null;
}

/** One line: [{ line, kind, tail? }] for code, [{ html }] for text, or null for a line to leave as it is. */
function classify(line) {
  const t = line.trim();
  if (!t) return [{ line, kind: 'weak' }];
  const lab = labelled(t);
  if (lab) return [{ html: lab }];
  const sp = splitTail(t);
  if (sp) return [{ line: sp[0], kind: 'strong', tail: labelled(sp[1]) || esc(sp[1]) }];
  const kind = lineKind(t);
  return kind ? [{ line, kind }] : null;
}

/** Text that marks code with backticks ("the `analogRead()` function reads the `Sensor` pin"): the code set as code.
 *  Only when there are two or more and each is a name or a call, so a backtick used as an apostrophe stays. */
function backticks(b) {
  const h = b.html ?? esc(b.text ?? '');
  const spans = h.match(/`[^`\n]+`/g);
  if (!spans || spans.length < 2 || !spans.every((s) => /^`[A-Za-z_][\w.]*(?:\([^()`]*\))?`$/.test(s))) return null;
  const html = h.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  return b.t === 'h' ? { t: 'h', text: decode(html), html } : { ...b, html };
}

function language(lines) {
  const py = lines.filter((l) => RX.py.test(codePart(l.trim())) && !/;\s*$|[{}]/.test(l)).length;
  const c = lines.filter((l) => /;\s*(\/\/.*)?$|^\s*#\s*(include|define)|[{}]\s*$|^\s*\/\//.test(l)).length;
  if (py >= 2 && py > c) return lines.some((l) => /\b(machine|utime|network)\b/.test(l)) ? 'micropython' : 'python';
  return 'arduino';
}

/** Groups a part's blocks: runs of code lines become one code block. Blocks already grouped are left alone. */
export function groupCode(blocks) {
  // 1. one entry per line: { line, kind, tail? } for code, { html } for text from a split block, { b } for a block as it is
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
    const tick = backticks(b);
    if (tick) { items.push({ b: tick }); continue; }
    const like = (html) => (b.t === 'h' ? { t: 'h', text: decode(html), html } : { ...b, html });
    const lines = (b.html !== undefined ? decode(b.html) : String(b.text ?? '')).split('\n').map((l) => l.replace(/\s+$/, ''));
    const parts = lines.map(cls);
    if (lines.length === 1) {
      const p = parts[0];
      if (!p) items.push({ b });
      else if (p[0].html !== undefined) items.push({ html: p[0].html, like });
      else items.push({ ...p[0], b, like });
      continue;
    }
    // a block of several lines: split it only if one of them is surely code
    if (!parts.some((p) => p && p[0].kind === 'strong')) { items.push({ b }); continue; }
    lines.forEach((l, i) => {
      const p = parts[i];
      if (!p) { if (l.trim()) items.push({ html: esc(l.trim()), like }); return; }
      items.push(p[0].html !== undefined ? { html: p[0].html, like } : { ...p[0], like });
    });
  }
  // a stray character between two code lines ("a", "}ر", "/ comment" for "// comment") is part of the code
  for (let i = 1; i < items.length - 1; i++) {
    const x = items[i];
    if (x.line !== undefined || !x.b || !['p', 'li'].includes(x.b.t)) continue;
    const t = decode(x.b.html ?? '').trim();
    if (!(t.length <= 2 || /^\}.{1,2}$/u.test(t) || /^\/ \S/.test(t))) continue;
    if (items[i - 1].line !== undefined && items[i + 1].line !== undefined) items[i] = { line: t, kind: 'weak', b: x.b };
  }
  // 2. a run of code lines with one that is surely code (and a lone line, a whole statement) becomes a box
  const out = [];
  let run = [];
  // a line that is not in a box: back as it was; code that explains itself, or a lone signature, set as code
  const lone = (x) => {
    const t = x.line.trim();
    const back = (html) => (x.like ? x.like(html) : { t: 'p', html });
    if (x.tail !== undefined) return back(`<code>${esc(t)}</code> ${x.tail}`);
    if (x.kind === 'strong' && (RX.func.test(t) || RX.preproc.test(t) || RX.ctrl.test(t))) return back(`<code>${esc(t)}</code>`);
    return x.b || back(esc(t));
  };
  const flush = () => {
    while (run.length && !run[run.length - 1].line.trim()) run.pop();
    while (run.length && !run[0].line.trim()) run.shift();
    if (!run.length) return;
    const strong = run.filter((x) => x.kind === 'strong').length;
    const first = codePart(run[0].line.trim());
    const last = run[run.length - 1];
    const ok = run.length > 1 ? strong >= 1 : strong === 1 && last.tail === undefined && /[;{}]$|^#\s*(?:include|define)\b/.test(first);
    if (ok) {
      const lines = run.map((x) => x.line);
      out.push({ t: 'code', lang: language(lines), text: lines.join('\n') });
      if (last.tail !== undefined) out.push(last.like(last.tail)); // the explanation of the box's last line
    } else {
      for (const x of run) if (x.line.trim() || x.b) out.push(lone(x));
    }
    run = [];
  };
  for (const it of items) {
    if (it.line !== undefined) {
      run.push(it);
      if (it.tail !== undefined) flush(); // the explanation follows its line, so a box ends there
      continue;
    }
    flush();
    out.push(it.html !== undefined ? it.like(it.html) : it.b);
  }
  flush();
  // 3. two or more "one line of code, then a line explaining it" in a row: each pair is one line of text with the code set
  //    as code, like "pixels.begin(); Initializes the matrix" written on one line
  const oneLine = (x) => x && x.t === 'code' && !x.text.trim().includes('\n');
  const note = (x) => x && (x.t === 'li' || x.t === 'p') && x.html && !/<code>|<a\s/i.test(x.html) && !decode(x.html).includes('\n') && !lineKind(decode(x.html)) && /^\p{L}/u.test(decode(x.html).trim());
  for (let i = 0; i < out.length; i++) {
    let n = 0;
    while (oneLine(out[i + 2 * n]) && note(out[i + 2 * n + 1])) n++;
    if (n < 2) continue;
    const merged = [];
    for (let k = 0; k < n; k++) merged.push({ ...out[i + 2 * k + 1], html: `<code>${esc(out[i + 2 * k].text.trim())}</code> ${out[i + 2 * k + 1].html}` });
    out.splice(i, 2 * n, ...merged);
    i += n - 1;
  }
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
