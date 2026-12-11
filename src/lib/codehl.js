// Syntax colours for the makers' code in Maker Journal code boxes (JournalView), done at build time so the page
// needs no highlighting script. Arduino sketches are C++; Python and MicroPython get their own keywords. Each
// line comes back as <span class="cl">…</span> (the box numbers the lines in CSS), with tokens as
// <span class="c-…">: com(ment), str(ing), pre(processor), num(ber), kw (keyword), ty(pe), const(ant), fn (call).

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const set = (s) => new Set(s.split(/\s+/));

const C = {
  kw: set('if else for while do switch case default break continue return goto sizeof new delete this class public private protected struct enum typedef namespace using template typename virtual static const volatile extern inline unsigned signed register operator friend PROGMEM'),
  ty: set('void int long short float double bool boolean char byte word String uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t size_t auto unsigned_long Servo LiquidCrystal LiquidCrystal_I2C SoftwareSerial DHT RTC_DS1307 RTC_DS3231 RTC_DS3232 RTClib DateTime Adafruit_NeoPixel Adafruit_SSD1306 DFRobotDFPlayerMini MFRC522 Stepper AccelStepper WiFiClient WebServer BluetoothSerial Keypad HX711 MD_Parola MD_MAX72XX TM1637Display'),
  lit: set('true false NULL nullptr HIGH LOW INPUT OUTPUT INPUT_PULLUP LED_BUILTIN CHANGE RISING FALLING'),
};
const PY = {
  kw: set('def class return if elif else while for in not and or is import from as try except finally raise with pass break continue lambda global nonlocal yield assert del async await'),
  ty: set('int float str bool list dict tuple set bytes object Pin PWM ADC I2C SPI UART Timer'),
  lit: set('True False None'),
};

/** A token list [cls, text] for the code; cls '' is plain text. */
function tokens(src, py) {
  const K = py ? PY : C;
  const out = [];
  let i = 0, lineStart = true;
  const push = (cls, text) => { if (text) out.push([cls, text]); };
  const at = (re) => { re.lastIndex = i; const m = re.exec(src); return m ? m[0] : null; };
  while (i < src.length) {
    const ch = src[i];
    let m;
    if (ch === '\n') { push('', ch); i++; lineStart = true; continue; }
    if (ch === ' ' || ch === '\t') { m = at(/[ \t]+/y); push('', m); i += m.length; continue; }
    if (!py && (m = at(/\/\*[\s\S]*?(?:\*\/|$)/y))) { push('c-com', m); i += m.length; lineStart = false; continue; }
    if (!py && (m = at(/\/\/[^\n]*/y))) { push('c-com', m); i += m.length; continue; }
    if (py && (m = at(/#[^\n]*/y))) { push('c-com', m); i += m.length; continue; }
    if (!py && lineStart && (m = at(/#[ \t]*[A-Za-z]+/y))) {
      push('c-pre', m); i += m.length; lineStart = false;
      if (/include/.test(m) && (m = at(/[ \t]*<[^>\n]*>/y))) { push('c-str', m); i += m.length; }
      continue;
    }
    lineStart = false;
    if (py && (m = at(/(?:[rRbBfFuU]{0,2})("""|''')[\s\S]*?(?:\1|$)/y))) { push('c-str', m); i += m.length; continue; }
    if ((m = at(/"(?:\\.|[^"\\\n])*"?/y))) { push('c-str', m); i += m.length; continue; }
    if ((m = at(/'(?:\\.|[^'\\\n])*'?/y))) { push('c-str', m); i += m.length; continue; }
    // (a name never starts with a digit, so a number needs no word boundary: no backtracking on long digit runs)
    if ((m = at(/(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)[uUlLfF]*/y))) { push('c-num', m); i += m.length; continue; }
    if ((m = at(/[A-Za-z_]\w*/y))) {
      i += m.length;
      const next = (src.slice(i).match(/^\s*(\S)/) || [])[1];
      const cls = K.kw.has(m) ? 'c-kw'
        : K.ty.has(m) ? 'c-ty'
        : K.lit.has(m) || /^B[01]{4,8}$/.test(m) || (!py && /^A\d{1,2}$/.test(m)) ? 'c-const'
        : next === '(' ? 'c-fn'
        : /^[A-Z][A-Z0-9_]{2,}$/.test(m) ? 'c-const' // a #define or an enum value
        : '';
      push(cls, m);
      continue;
    }
    m = at(/[^\sA-Za-z0-9_"'\/#]+|[\/#]/y) || ch;
    push('', m); i += m.length;
  }
  return out;
}

/** { html, lines }: the code as numbered, coloured lines. */
export function highlight(code, lang = 'arduino') {
  const py = /python/.test(lang);
  const text = String(code).replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/\s+$/, '');
  const lines = [];
  let cur = '';
  for (const [cls, t] of tokens(text, py)) {
    const parts = t.split('\n');
    parts.forEach((part, k) => {
      if (k > 0) { lines.push(cur); cur = ''; }
      if (part) cur += cls ? `<span class="${cls}">${esc(part)}</span>` : esc(part);
    });
  }
  lines.push(cur);
  return { html: lines.map((l) => `<span class="cl">${l}</span>`).join('\n'), lines: lines.length };
}

export const LANG_LABEL = {
  arduino: { en: 'Arduino (C++)', ar: 'Arduino (C++)' },
  python: { en: 'Python', ar: 'Python' },
  micropython: { en: 'MicroPython', ar: 'MicroPython' },
  code: { en: 'Code', ar: 'كود' },
};
