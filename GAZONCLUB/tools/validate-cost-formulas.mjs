import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {areaPolicy,sectionDiscount,lawnFittings,priceSections} from '../model/cost-formulas.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const root=path.join(process.argv[2],'data/estimates');
const es=JSON.parse(fs.readFileSync(path.join(root,'line-items.json'))).estimates;
const catalog=JSON.parse(fs.readFileSync(path.join(process.argv[2],'model/price-catalog.json')));
const results=[];
for(const e of es){
 const checks=[];
 const check=(rule,predicted,observed,page)=>checks.push({rule,predicted,observed,matches:predicted===observed,source:e.source,page});
 const area=e.configuration.lawnEnabled?e.configuration.lawnAreaSotka:0;
 const policy=areaPolicy(area);
 const earth=e.workRows.find(w=>w.name.startsWith('Земельные'));
 const travel=e.workRows.find(w=>w.name==='Доставка рабочих на объект');
 check('earth.rate',policy.earthRate,earth?.displayedUnitPrice??0,earth?.page);
 check('earth.amount',policy.earthCost,earth?.displayedAmount??0,earth?.page);
 check('travel.days',policy.travelDays,travel.quantity,travel.page);
 check('travel.rate',policy.travelRate,travel.displayedUnitPrice,travel.page);
 const products=e.sections.flatMap(s=>s.products);
 const lawnLines=products.find(p=>/^Электромагнитный клапан Hunter PGV/.test(p.name))?.quantity??0;
 const lines=e.workRows.find(w=>w.name==='Монтажные работы').quantity;
 const heads=products.filter(p=>/^Спринклер (роторный|статический)/.test(p.name)).reduce((s,p)=>s+p.quantity,0);
 const largeDiameter=products.some(p=>/^Труба ПНД 40мм/.test(p.name));
 const fits=lawnFittings({lines,lawnLines,heads,largeDiameter});
 const observed=e.sections.find(s=>s.name==='Фитинги и короба').products;
 for(const [name,quantity] of Object.entries(fits))check('fittings.'+name,quantity,observed.find(p=>p.name===name)?.quantity??0,observed[0].page);
 for(const p of observed)check('fittings.noUnexpected.'+p.name,fits[p.name]??0,p.quantity,p.page);
 const priced=priceSections(e.sections,catalog,area);
 for(let j=0;j<e.sections.length;j++){
  const actual=e.sections[j],predicted=priced.sections[j];
  check('discount.'+actual.name,sectionDiscount(actual.name,area),actual.discountPercent,actual.page);
  check('price.section.'+actual.name,predicted.displayedAmount,actual.total.value,actual.total.page);
  for(let k=0;k<actual.products.length;k++){
   check('price.row',predicted.products[k].displayedAmount,actual.products[k].displayedAmount,actual.products[k].page);
   check('price.unit',predicted.products[k].displayedUnitPrice,actual.products[k].displayedUnitPrice,actual.products[k].page);
  }
 }
 check('price.materials',priced.total,e.materialsTotal,e.sections.at(-1).total.page);
 results.push({id:e.id,checks});
}
assert.equal(areaPolicy(7).earthCost,63000);
const strict=structuredClone(defaults);strict.extrapolation.enabled=false;
assert.equal(areaPolicy(7,strict).earthCost,63000);
const all=results.flatMap(r=>r.checks);
const report={scope:'Cost formulas tested with observed product quantities, head counts and lines. This is NOT end-to-end validation from area alone.',summary:{documents:es.length,checks:all.length,matched:all.filter(c=>c.matches).length,mismatches:all.filter(c=>!c.matches).length},results};
fs.writeFileSync(path.join(root,'cost-validation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary:report.summary,mismatches:all.filter(c=>!c.matches)},null,2));
if(report.summary.mismatches)process.exitCode=1;
