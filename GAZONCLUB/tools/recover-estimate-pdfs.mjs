// Local-only archive recovery. Never executes document contents.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const workspace = process.argv[2];
if (!workspace || !path.isAbsolute(workspace)) throw new Error('Absolute workspace required');
const out = path.join(workspace, 'data/estimates');
fs.mkdirSync(path.join(out, 'sources'), {recursive:true});
const files = fs.readdirSync(path.join(workspace,'docs')).filter(x=>/\.pdf$/i.test(x)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
const manifest=[];
for (const file of files) {
  const source='docs/'+file;
  let next=1, pageCount=null;
  const pages=[], batches=[];
  do {
    const result=JSON.parse(execFileSync('/usr/local/bin/node',['/Users/seva/ai-shell/pdf-reader.mjs',workspace,source,String(next),String(next+4)],{encoding:'utf8',maxBuffer:8*1024*1024}));
    if (result.firstPage!==next || !Array.isArray(result.pages)) throw new Error('Unexpected reader result '+file);
    pageCount=result.pageCount;
    pages.push(...result.pages);
    batches.push({firstPage:result.firstPage,lastPage:result.lastPage});
    if(result.nextPage!==null && result.nextPage<=next) throw new Error('Nonadvancing pagination');
    next=result.nextPage;
  } while(next!==null);
  if(pages.length!==pageCount || pages.some((p,i)=>p.page!==i+1)) throw new Error('Missing pages '+file);
  const sha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(workspace,source))).digest('hex');
  const record={source,sha256,pageCount,batches,complete:true,pages};
  fs.writeFileSync(path.join(out,'sources',file.replace(/\.pdf$/i,'.json')),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
  manifest.push({source,sha256,pageCount,batches,complete:true,needsVisualReading:pages.filter(p=>p.needsVisualReading||!p.text.trim()).map(p=>p.page)});
  console.log(JSON.stringify({source,pageCount,complete:true,needsVisualReading:manifest.at(-1).needsVisualReading}));
}
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({schemaVersion:1,reader:'AIBOLIT local PDFKit-reader',batchSize:5,documents:manifest},null,2)+'\n',{flag:'wx'});
