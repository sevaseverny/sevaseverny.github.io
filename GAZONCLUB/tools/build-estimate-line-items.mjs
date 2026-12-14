import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.join(process.argv[2],'data/estimates');
const layout=JSON.parse(fs.readFileSync(path.join(root,'layout-rows.json')));
const registry=JSON.parse(fs.readFileSync(path.join(root,'registry.json')));
const num=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const names=['Накопительные емкости','Насосное оборудование','Система управления','Спринклерная система','Фитинги и короба','Трубы и электрокабель','Водяные розетки','Капельный полив'];
const estimates=[];
for(const document of layout){
 const sections=[];let section=null,pending='',lastProduct=null,inProducts=false;
 const unparsed=[];
 for(const p of document.pages){
  for(const row of p.rows){
   const text=row.text.trim(); const compact=text.replace(/\s+/g,' ');
   if(names.includes(compact)){section={name:compact,source:document.source,page:p.page,products:[],discountPercent:0,total:null};sections.push(section);inProducts=true;pending='';lastProduct=null;continue;}
   if(/^Стоимость оборудования и материалов|^Работы$/.test(compact)){inProducts=false;pending='';lastProduct=null;}
   if(!inProducts||!section||/^Товары\s+Страна/.test(compact))continue;
   let m=compact.match(/^(.*?)\s*(Россия|Венгрия|Китай|Италия|Испания|США)\s+(\d+(?:[.,]\d+)?)\s+([\d\s]+)\s*₽\s+([\d\s]+)\s*₽$/);
   if(m){lastProduct={name:[pending,m[1]].filter(Boolean).join(' ').replace(/\s+/g,' '),country:m[2],quantity:num(m[3]),displayedUnitPrice:num(m[4]),displayedAmount:num(m[5]),source:document.source,page:p.page};pending='';section.products.push(lastProduct);continue;}
   m=compact.match(/^[CС]кидка за объём:\s*(\d+)%$/);
   if(m){section.discountPercent=Number(m[1]);lastProduct=null;continue;}
   m=compact.match(/^Итого(?: с учётом скидки)?:\s*([\d\s]+)\s*₽$/);
   if(m){section.total={value:num(m[1]),source:document.source,page:p.page};lastProduct=null;continue;}
   if(/₽/.test(text)){unparsed.push({text,source:document.source,page:p.page});continue;}
   if(lastProduct && /^(?:HUNTER$|фильтром и редуктором|зажимы$)/.test(compact)){lastProduct.name+=' '+compact;lastProduct=null;}
   else {pending=[pending,compact].filter(Boolean).join(' ');lastProduct=null;}
  }
 }
 for(const s of sections){s.sumPrintedRowAmounts=s.products.reduce((n,x)=>n+x.displayedAmount,0);s.roundedDiscountedRowSum=Math.round(s.sumPrintedRowAmounts*(1-s.discountPercent/100));s.roundingResidual=s.total?s.total.value-s.roundedDiscountedRowSum:null;}
 const existing=registry.estimates.find(r=>r.source===document.source);
 const sectionSum=sections.reduce((s,x)=>s+(x.total?.value??0),0);
 estimates.push({id:existing.id,source:document.source,configuration:existing.configuration,sections,unparsedRows:unparsed,sectionTotalSum:sectionSum,materialsTotal:existing.totals.materials.value,sectionSumResidual:existing.totals.materials.value-sectionSum,workRows:existing.workRows});
}
assert.equal(estimates.length,registry.estimates.length);
const result={schemaVersion:1,method:'PDFKit line selections grouped by physical row; rows retain PDF page references. Not an image/OCR verification.',estimates};
fs.writeFileSync(path.join(root,'line-items.json'),JSON.stringify(result,null,2)+'\n',{flag:'w'});
for(const e of estimates)console.log(JSON.stringify({id:e.id,products:e.sections.reduce((s,x)=>s+x.products.length,0),unparsed:e.unparsedRows,residual:e.sectionSumResidual,sections:e.sections.filter(s=>!s.total||Math.abs(s.roundingResidual)>3).map(s=>({name:s.name,residual:s.roundingResidual}))}));
