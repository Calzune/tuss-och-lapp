// VERSION i main.js måste stämma med ?v= i index.html, annars kan mobilerna blanda gamla och nya filer.
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('..', import.meta.url), html = readFileSync(new URL('index.html', root), 'utf8');
const v = /const VERSION = (\d+)/.exec(readFileSync(new URL('js/main.js', root), 'utf8'))[1];
const bad = [...html.matchAll(/\?v=(\d+)/g)].filter((m) => m[1] !== v).length;
const missing = readdirSync(new URL('js', root)).filter((f) => !html.includes(`"./js/${f}":"./js/${f}?v=${v}"`));
console.log(bad || missing.length ? `FEL version: ${bad} fel nummer, saknas: ${missing}` : `OK   version ${v}`);
process.exit(bad || missing.length ? 1 : 0);
