// Minifies the site's own scripts in the build output (dist/js/*.js are plain copies of public/js/,
// which Astro serves as they are). Runs after `astro build` in `npm run build`; the sources in
// public/js/ stay readable. Skipped with a notice if esbuild (installed with Astro/Vite) is missing.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(path.resolve(process.env.OUT_DIR || 'dist'), 'js');
let esbuild;
try { esbuild = await import('esbuild'); } catch { console.log('[minify-js] esbuild not available; scripts left as they are.'); process.exit(0); }
if (!fs.existsSync(DIR)) process.exit(0);
let before = 0, after = 0;
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.js'))) {
  const file = path.join(DIR, f);
  const src = fs.readFileSync(file, 'utf8');
  // no `format`: the files stay classic scripts and their top-level names are left alone
  const { code } = await esbuild.transform(src, { minify: true, target: 'es2018', legalComments: 'none' });
  fs.writeFileSync(file, code);
  before += src.length; after += code.length;
}
console.log(`[minify-js] ${DIR}: ${before} → ${after} bytes`);
