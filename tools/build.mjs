import {build} from 'esbuild';
import fs from 'node:fs/promises';
import {join,extname} from 'node:path';

const portable=process.argv.includes('--portable');
const test=process.argv.includes('--test');
const outDir=test?(process.env.TEST_OUTPUT||'test-dist'):'dist';
const html=await fs.readFile('src/index.html','utf8');
const css=await fs.readFile('src/base.css','utf8')+await fs.readFile('src/style.css','utf8');
const result=await build({entryPoints:['src/main.js'],format:'iife',target:'es2020',bundle:true,
  write:false,legalComments:'inline',minify:true,define:{__TEST__:String(test)}});
const js=result.outputFiles[0].text;
await fs.mkdir(outDir,{recursive:true});
await fs.cp('public',outDir,{recursive:true});
await fs.writeFile(join(outDir,'style.css'),css);
await fs.writeFile(join(outDir,'index.html'),html);
await fs.writeFile(join(outDir,'duskwake.js'),js);
if(portable){
  const files={};
  for(const dir of ['art','fonts','audio']) for(const name of await fs.readdir(join('public',dir))){
    const path=dir+'/'+name, mime={'.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg'}[extname(name)];
    if(mime) files[path]='data:'+mime+';base64,'+(await fs.readFile(join('public',path))).toString('base64');
  }
  const credits=await Promise.all(['three-license.txt','meshoptimizer-license.txt','fonts/cinzel-LICENSE.txt','fonts/eb-garamond-LICENSE.txt'].map(f=>fs.readFile('public/'+f,'utf8')));
  const inline=x=>x.replace(/(art|fonts)\/[\w-]+\.(?:webp|woff2)/g,k=>files[k]||k);
  // Reuse the two sky maps already embedded for WebGL. Each CSS use used to
  // repeat the entire panorama in the single-file build.
  const sheet=css.replace(/url\(['"]art\/(sky|peaks)\.webp['"]\)/g,(_,name)=>'var(--embedded-'+name+')');
  const template=inline(html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+sheet+'</style>'));
  for(const path in files)if(path.startsWith('fonts/')||path==='art/icons.webp'||path==='art/relics.webp')delete files[path];
  const bind=`for(const image of ["sky","peaks"]){
    document.documentElement.style.setProperty("--embedded-"+image,"url("+window.localAssets["art/"+image+".webp"]+")");
  }\n`;
  const out=template
    .replace('<script src="duskwake.js"></script>',()=>'<script>window.localAssets='+JSON.stringify(files)+';\n'+bind+js.replaceAll('</script','<\\/script')+'</script>')
    +'\n<!--\n'+credits.join('\n')+'\n-->';
  await fs.writeFile('../Duskwake.html',out);
  console.log('Offline HTML '+Math.round(out.length/1e5)/10+' MB');
}
console.log('Built',js.length,'bytes of JavaScript.');
