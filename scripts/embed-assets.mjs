import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const base64 = async name => (await readFile(new URL('assets/' + name, root))).toString('base64');
let source = await readFile(new URL('worker/index.js', root), 'utf8');
source = source.replace('/* ASSET:logo.webp */ ""', JSON.stringify(await base64('logo.webp')));
source = source.replace('/* ASSET:route.png */ ""', JSON.stringify(await base64('route.png')));
source = source.replace('/* ASSET:extra-routes */ []', '[' + (await Promise.all([1,2,3,4,5].map(i => base64('route-'+i+'.png')))).map(v => JSON.stringify(v)).join(', ') + ']');
await writeFile(new URL('dist/server/index.js', root), source);
