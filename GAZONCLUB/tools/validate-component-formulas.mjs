import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {dripQuantities,sprinklerInfrastructure,infrastructureQuantities,workTariffs} from '../model/component-formulas.mjs';
const root=path.join(process.argv[2],'data/estimates');
const es=JSON.parse(fs.readFileSync(path.join(root,'line-items.json'))).estimates;
const results=[];
for(const e of es){
 const products=e.sections.flatMap(s=>s.products);
 const qty=(pattern)=>products.filter(p=>pattern.test(p.name)).reduce((n,p)=>n+p.quantity,0);
 const observedLineRow=e.workRows.find(w=>w.name==='Монтажные работы');
 const lines=observedLineRow.quantity;
 const checks=[];
 const check=(rule,predicted,observed,sourcePage)=>checks.push({rule,predicted,observed,matches:predicted===observed,source:e.source,page:sourcePage});
 const d=dripQuantities(e.configuration);
 const dripMapping={dripLines:/^Электромагнитный клапан для капельного/,compensatedHose:/^Шланг кап.полива компенсированный/,blankHose:/^Шланг кап.полива без капельниц/,tee16:/^Тройник 16\*/,tee25:/^Тройник 25х25х25$/,elbow16:/^Угол 16\*/,elbow25:/^Угол 25х3\/4/,stakes:/^Стойка на/,taps:/^Кран со штуцером/,endCaps:/^Заглушка 16$/};
 for(const [key,pattern] of Object.entries(dripMapping))check('drip.'+key,d[key],qty(pattern),products.find(p=>pattern.test(p.name))?.page??1);
 const rotors=qty(/^Спринклер роторный/),mp=qty(/^Сопло ротатор/),staticNozzles=qty(/^Сопло статическое/);
 const largeDiameter=products.some(p=>/^Труба ПНД 40мм/.test(p.name));
 const h=sprinklerInfrastructure({rotors,mp,staticNozzles,largeDiameter});
 const lawnValve=products.find(p=>/^Электромагнитный клапан Hunter PGV/.test(p.name));
 check('hydraulics.lawnLines',h.lawnLines,lawnValve?.quantity??0,lawnValve?.page??1);
 check('lines.combined',h.lawnLines+d.dripLines,lines,observedLineRow.page);
 if(e.configuration.lawnEnabled){
  const pipe=products.find(p=>p.name===(largeDiameter?'Труба ПНД 32мм':'Труба ПНД 25мм'));
  check('distributionPipe.fromHeads',h.distributionPipe,pipe?.quantity,pipe?.page);
 }
 check('heads.staticBodies',h.staticBodies,qty(/^Спринклер статический/),products.find(p=>/^Спринклер статический/.test(p.name))?.page??2);
 check('heads.smallSwingJoints',h.smallSwingJoints,qty(/^Гибкая подводка.*3\/4\*1\/2/),2);
 check('heads.largeSwingJoints',h.largeSwingJoints,qty(/^Гибкая подводка.*3\/4\*3\/4/),2);
 const infra=infrastructureQuantities(lines);
 for(const [k,re] of Object.entries({cable2:/^Контрольный кабель.*\*2$/,cable4:/^Контрольный кабель.*\*4$/,valveBoxes:/^Клапанный бокс/}))check('infrastructure.'+k,infra[k],qty(re),products.find(p=>re.test(p.name))?.page);
 const tariffs=workTariffs({lines,hasTank:e.configuration.tankTier!=='отсутствует',hasPump:e.configuration.pumpTier!=='отсутствует'});
 const rows={assembly:'Монтажные работы',commissioning:'Пусконаладочные работы',tankBinding:'Обвязка накопительной емкости',pumpBinding:'Обвязка насосной станции',controllerSetup:'Установка и настройка контроллера',waterConnection:'Подключение к водоисточнику',equipmentDelivery:'Доставка оборудования на объект'};
 for(const [k,name] of Object.entries(rows)){const w=e.workRows.find(w=>w.name===name);check('work.'+k,tariffs[k],w?.displayedAmount??0,w?.page??observedLineRow.page);}
 results.push({id:e.id,checks});
}
// Unseen combinations: demonstrate arithmetic composition, not fixture return.
assert.equal(dripQuantities({lawnAreaSotka:7,plants:['Кустарники','Туи вдоль забора','Теплица']}).compensatedHose,290);
assert.equal(dripQuantities({lawnAreaSotka:7,plants:['Кустарники','Туи вдоль забора','Теплица']}).dripLines,2);
assert.equal(infrastructureQuantities(7).cable4,175);
assert.equal(workTariffs({lines:11,hasTank:false,hasPump:true}).assembly,187000);
const checks=results.flatMap(x=>x.checks);
const byRule={};for(const c of checks){const s=byRule[c.rule]??{tested:0,matched:0};s.tested++;s.matched+=Number(c.matches);byRule[c.rule]=s;}
const report={scope:'Component formula checks only. Not an end-to-end calculator validation. Head counts, pipe diameter and total lines still use observed inputs where indicated.',validation:'Same-archive consistency, not independent holdout validation; repeated documents are not independent evidence.',summary:{documents:es.length,checks:checks.length,matched:checks.filter(x=>x.matches).length,mismatches:checks.filter(x=>!x.matches).length},byRule,results};
fs.writeFileSync(path.join(root,'component-validation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary:report.summary,byRule,mismatches:checks.filter(x=>!x.matches)},null,2));
if(checks.some(x=>!x.matches))process.exitCode=1;
