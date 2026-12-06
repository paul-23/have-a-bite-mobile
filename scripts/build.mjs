import sharp from 'sharp';
import { build, transform } from 'esbuild';
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const at=(...parts)=>path.join(root,...parts);
await rm(at('www'),{recursive:true,force:true});
await mkdir(at('www'),{recursive:true});
await cp(at('src','lobby'),at('www'),{recursive:true});
const games=['hdp','virus','dobble','mind','stop'];
for(const game of games)await cp(at('src',game),at('www',game),{recursive:true});
await cp(at('src','brand.svg'),at('www','brand.svg'));
try { await sharp(at('ios','App','App','Assets.xcassets','AppIcon.appiconset','AppIcon-512@2x.png')).resize(256,256).png().toFile(at('www','brand.png')); } catch { await sharp(at('src','brand.svg')).resize(256,256).png().toFile(at('www','brand.png')); }
await cp(at('src','mobile.css'),at('www','mobile.css'));
await cp(at('src','config.js'),at('www','config.js'));
await build({entryPoints:[at('src','bridge.js')],outfile:at('www','bridge.js'),bundle:true,minify:true,legalComments:'eof',target:'es2020',format:'iife'});
for(const file of ['app.js',...games.map(g=>`${g}/app.js`),'hdp/card-format.js','stop/categories.js']){const target=at('www',file);const result=await transform(await readFile(target,'utf8'),{minify:true,target:'es2020',loader:'js'});await writeFile(target,result.code);}
