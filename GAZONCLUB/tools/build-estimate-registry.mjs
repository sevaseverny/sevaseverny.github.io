import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const workspace=process.argv[2];
const root=path.join(workspace,'data/estimates');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const money=s=>Number(s.replace(/\s/g,''));
const records=[];
for(const doc of manifest.documents){
 const raw=JSON.parse(fs.readFileSync(path.join(root,'sources',path.basename(doc.source).replace('.pdf','.json')),'utf8'));
 const text=raw.pages.map(p=>p.text).join('\n');
 const locate=(re)=>{for(const p of raw.pages){const m=p.text.match(re);if(m)return {value:m[1].trim(),source:doc.source,page:p.page};}return null;};
 const numeric=re=>{const r=locate(re);return r?{...r,value:money(r.value)}:null;};
 const block=(a,b)=>{const start=text.indexOf(a); const end=text.indexOf(b,start+a.length);return start<0||end<0?null:text.slice(start+a.length,end).trim();};
 const irrigation=block('Поливаем','Форма участка');
 const lawn=irrigation?.match(/Газон\s*\(([\d.,]+)\s*соток?\)/);
 const plants=irrigation?.split('\n').map(x=>x.replace(/^[-–]\s*/, '').trim()).filter(x=>x&&!x.startsWith('Газон'))??[];
 const materials=numeric(/Стоимость оборудования и материалов\s+([\d\s]+)\s*₽/);
 let labor=numeric(/Стоимость работ и сопутствующих издержек\s*"ПОД КЛЮЧ"\s+([\d\s]+)\s*₽/);
 // These printed totals are separated from their labels by PDF column ordering.
 // Reviewed against the complete extracted page, not inferred by subtraction.
 const reviewedMaterials={'Smeta-avtopoliv.pdf':247792,'Smeta-avtopoliv-3.pdf':239776,'Smeta-avtopoliv-5.pdf':253796,'Smeta-avtopoliv-29.pdf':245689,'Smeta-avtopoliv-54.pdf':202971};
 if(!materials && reviewedMaterials[path.basename(doc.source)]!==undefined){
  const value=reviewedMaterials[path.basename(doc.source)];
  const page=raw.pages.find(p=>p.page===2);
  assert(page.text.includes(new Intl.NumberFormat('ru-RU').format(value).replace(/ /g,' ')+' ₽'));
  var reviewedMaterial={value,source:doc.source,page:2,method:'Manual review of extracted column text; not visual verification'};
 } else {var reviewedMaterial=null;}
 if(!labor && path.basename(doc.source)==='Smeta-avtopoliv-54.pdf')labor={value:65000,source:doc.source,page:2,method:'Manual review of extracted column text; not visual verification'};
 const total=numeric(/ОБЩАЯ СТОИМОСТЬ СИСТЕМЫ АВТОМАТИЧЕСКОГО ПОЛИВА\s+([\d\s]+)\s*₽/);
 const item={id:path.basename(doc.source,'.pdf'),source:doc.source,sha256:doc.sha256,pageCount:doc.pageCount,allPagesExtracted:doc.complete,
 configuration:{source:doc.source,page:1,lawnEnabled:!!lawn,lawnAreaSotka:lawn?Number(lawn[1].replace(',','.')):null,plants,shape:block('Форма участка','Накопительная емкость')?.replace(/^-\s*/,''),tankTier:block('Накопительная емкость','Напорное оборудование')?.replace(/^-\s*/,''),pumpTier:block('Напорное оборудование','Управление поливом')?.replace(/^-\s*/,''),control:block('Управление поливом','Каталог от')?.replace(/^-\s*/,'')},
 equipment:{tank:locate(/(Емкость [^\n]*?Polimer group)/),pump:locate(/(Насос (?:Espa|Aquario) [^\n]*?)(?:\s+(?:Россия|Испания|Блок управления|Aquario PRESSCONTROL)|\n)/),controller:locate(/((?:Wi-fi пульт управления Hunter|Пульт управления)[\s\S]*?\(\d+ зон\))/)},
 totals:{materials:materials??reviewedMaterial,laborAndExpenses:labor,total,arithmeticMatches:!!((materials??reviewedMaterial)&&labor&&total&&(materials??reviewedMaterial).value+labor.value===total.value)},
 workRows:[],discountMentions:[],issues:[],sourceText:'sources/'+path.basename(doc.source).replace('.pdf','.json')};
 for(const p of raw.pages){
  for(const line of p.text.split('\n')){
   if(/^(?:Земельные работы|Монтажные работы|Обвязка накопительной емкости|Обвязка насосной станции|Пусконаладочные работы|Установка и настройка контроллера|Подключение к водоисточнику|Доставка рабочих на объект|Доставка оборудования на объект)/.test(line)){
    const m=line.match(/^(.*?)\s+(сотка|линия|шт\.|день|газель)\s+([\d.]+)\s+([\d\s]+?)\s*₽\s+([\d\s]+)\s*₽$/);
    item.workRows.push(m?{name:m[1],unit:m[2],quantity:Number(m[3]),displayedUnitPrice:money(m[4]),displayedAmount:money(m[5]),source:doc.source,page:p.page}:{rawText:line,source:doc.source,page:p.page,needsReview:true});
   }
   if(/скидк|выгода/i.test(line))item.discountMentions.push({text:line,source:doc.source,page:p.page});
  }
 }
 if(item.id==='Smeta-avtopoliv-54'){
  const reviewed=[['Монтажные работы','линия',1,19000,19000],['Обвязка накопительной емкости','шт.',1,8000,8000],['Обвязка насосной станции','шт.',1,10000,10000],['Пусконаладочные работы','линия',1,6000,6000],['Установка и настройка контроллера','шт.',1,10000,10000],['Подключение к водоисточнику','шт.',1,5000,5000],['Доставка рабочих на объект','день',2,1000,2000],['Доставка оборудования на объект','газель',1,5000,5000]];
  item.workRows=reviewed.map(([name,unit,quantity,displayedUnitPrice,displayedAmount])=>({name,unit,quantity,displayedUnitPrice,displayedAmount,source:doc.source,page:2,method:'Manual review of extracted column text; not visual verification'}));
 }
 if(!item.totals.arithmeticMatches)item.issues.push('Missing totals or materials + labor differs from stated total');
 if(doc.needsVisualReading.length)item.issues.push('Pages require visual reading/OCR: '+doc.needsVisualReading.join(','));
 if(item.workRows.some(x=>x.needsReview))item.issues.push('Some work rows need manual column review');
 if(!irrigation||!item.configuration.control)item.issues.push('Incomplete parameter block');
 records.push(item);
}
const groups=new Map();
for(const r of records){const key=JSON.stringify(r.configuration, (k,v)=>['source','page'].includes(k)?undefined:v);const group=groups.get(key)||[];group.push(r.id);groups.set(key,group);}
const result={schemaVersion:1,scope:'Document observations only; no calculator rules changed',tablePolicy:'Raw page text retained. Product quantity/price associations are not automatically verified; rounded printed prices must not be multiplied to reconstruct hidden precision.',estimates:records,duplicateConfigurationGroups:[...groups.values()].filter(x=>x.length>1)};
fs.writeFileSync(path.join(root,'registry.json'),JSON.stringify(result,null,2)+'\n',{flag:'w'});
const fmt=x=>x==null?'—':new Intl.NumberFormat('ru-RU').format(x);
const lines=['# Реестр восстановленных PDF-смет','','Источник: локальная папка `docs`. Это база наблюдений, не новые формулы калькулятора.','','Все ссылки на страницы относятся к исходному PDF. Полный текст каждой страницы сохранён в `sources/*.json`. Количества товаров и цены в таблицах могут требовать визуальной сверки: PDFKit иногда извлекает колонки раздельно.','','| Файл | Стр. | Газон, сотки | Посадки | Форма | Емкость / насос / управление | Материалы, ₽ | Работы, ₽ | Всего, ₽ |','|---|---:|---:|---|---|---|---:|---:|---:|'];
for(const r of records){const c=r.configuration;lines.push(`| [${r.id}](../../${r.source}) | ${r.pageCount} | ${c.lawnEnabled?c.lawnAreaSotka:'нет'} | ${c.plants.join(', ')||'нет'} | ${c.shape} | ${c.tankTier} / ${c.pumpTier} / ${c.control} | ${fmt(r.totals.materials?.value)} | ${fmt(r.totals.laborAndExpenses?.value)} | ${fmt(r.totals.total?.value)} |`);}
lines.push('','## Контроль полноты','',`- PDF: ${records.length}; страниц: ${records.reduce((s,r)=>s+r.pageCount,0)}.`,`- Проверка «материалы + работы = общий итог»: ${records.filter(r=>r.totals.arithmeticMatches).length}/${records.length}.`,`- Документов с замечаниями: ${records.filter(r=>r.issues.length).length}.`,'','## Замечания','');
for(const r of records.filter(r=>r.issues.length))lines.push(`- ${r.id}: ${r.issues.join('; ')}.`);
lines.push('','## Повторяющиеся наборы параметров','',...result.duplicateConfigurationGroups.map(g=>'- '+g.join(', ')), '', 'Совпадение параметров не доказывает идентичность файлов: сметы сохранены отдельно, исходные SHA-256 — в manifest.json.','');
fs.writeFileSync(path.join(root,'README.md'),lines.join('\n'),{flag:'w'});
assert.equal(records.length,manifest.documents.length);
console.log(lines.join('\n'));
