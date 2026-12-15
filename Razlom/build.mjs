import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
const r = await build({ entryPoints:['src/main.js'], bundle:true, minify:true, format:'iife', write:false, charset:'utf8', legalComments:'inline' });
const js = r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const page = readFileSync('src/page.html','utf8') + '<script>\n' + js + '</script>\n';
mkdirSync('dist',{recursive:true});
writeFileSync('dist/page.html', page);
writeFileSync('dist/razlom.html', '<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n</head>\n<body>\n' + page + '</body>\n</html>\n');
