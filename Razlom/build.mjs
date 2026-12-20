import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = f=>readFileSync(f,'utf8');
const r = await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,charset:'utf8',legalComments:'inline'});
const js = r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const css=read('src/ui.css').replace(/asset\(([^)]+)\)/g,(_,file)=>{
  const ext=file.split('.').pop();
  return 'url(data:'+(ext==='webp'?'image/':'font/')+ext+';base64,'+readFileSync('assets/'+file).toString('base64')+')';
});
const licenses=['assets/Inter-OFL.txt','assets/Russo-OFL.txt','node_modules/three/LICENSE'].map(read).join('\n');
const page=read('src/page.html').replace('/*UI*/',()=>css);
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Razlom-2.2.html',page+'\n<script>\n'+js+'</script>\n<!--\n'+licenses+'\n-->\n</body>\n</html>\n');
