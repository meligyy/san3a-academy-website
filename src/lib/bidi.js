// Arabic text with Latin names in it: keep short Latin runs ("Girls Make", "Manshia 2.0") and bracketed
// Latin ("(Physical AI)") on one line, isolated with <bdi>, so a line break never splits them into
// reversed-looking pieces. Returns escaped HTML for set:html; English text is only escaped.
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MAX = 16; // longer Latin runs may still wrap, so a phone never overflows

export function bidiHtml(text, lang) {
  const s = esc(text);
  if (lang !== 'ar') return s;
  // One pass, so a run is never matched again inside a tag this inserted: year ranges (2022–2026) keep one
  // visual order; bracketed Latin and short Latin runs stay on one line (a run stops before a year range).
  return s.replace(/(\(?\d{4}–\d{4}\)?)|\(([A-Za-z0-9 .+\-]+)\)|[A-Za-z][A-Za-z0-9.+\-]*(?: (?!\d{4}–)[A-Za-z0-9][A-Za-z0-9.+\-]*)+/g, (m, yr, br) =>
    yr ? `<bdi dir="ltr" class="nowrap">${m}</bdi>` : br || m.length <= MAX ? `<bdi class="nowrap">${m}</bdi>` : m);
}
