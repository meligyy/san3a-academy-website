// Markdown tables: wrap each one in a sideways scroller that is a labelled region, so keyboard and
// screen-reader users can reach and scroll the columns a phone hides (WCAG 2.1.1). The label is the
// nearest heading above the table (else its column headers). tabindex="0" ships in the HTML so it works
// without JS; site.js drops it while the table fits, so there's no empty tab stop on wide screens.
const text = (n) => (n.type === 'text' ? n.value : (n.children || []).map(text).join(''));
const find = (n, tag, out = []) => {
  if (n.type === 'element' && n.tagName === tag) out.push(n);
  (n.children || []).forEach((c) => find(c, tag, out));
  return out;
};

export default function rehypeTableScroll() {
  return (tree) => {
    const walk = (parent) => {
      let heading = '';
      (parent.children || []).forEach((node, i) => {
        if (node.type !== 'element') return;
        if (/^h[2-6]$/.test(node.tagName)) heading = text(node).replace(/\s+/g, ' ').trim();
        if (node.tagName === 'table') {
          const label = heading || find(node, 'th').map((th) => text(th).trim()).filter(Boolean).join(', ');
          parent.children[i] = {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-scroll'], role: 'region', ariaLabel: label || undefined, tabIndex: 0 },
            children: [node],
          };
        } else walk(node);
      });
    };
    walk(tree);
  };
}
