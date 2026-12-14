import fs from 'node:fs';
import path from 'node:path';
import {lawnQuantities,tankSelection,pumpSelection,controllerSelection} from '../model/area-formulas.mjs';
import {dripQuantities,sprinklerInfrastructure} from '../model/component-formulas.mjs';
import {laborCost} from '../model/cost-formulas.mjs';
const root=path.join(process.argv[2],'data/estimates');
const es=JSON.parse(fs.readFileSync(path.join(root,'line-items.json'))).estimates;
const registry=JSON.parse(fs.readFileSync(path.join(root,'registry.json')));
const results=[];
for(const e of es){
 const checks=[],c=e.configuration;
 const products=e.sections.flatMap(s=>s.products);
 const qty=re=>products.filter(p=>re.test(p.name)).reduce((s,p)=>s+p.quantity,0);
 const check=(rule,predicted,observed,page)=>checks.push({rule,predicted,observed,matches:JSON.stringify(predicted)===JSON.stringify(observed),source:e.source,page});
 const h=lawnQuantities(c),d=dripQuantities(c);
 const hi=sprinklerInfrastructure(h);
 const lines=hi.lawnLines+d.dripLines;
 const lineRow=e.workRows.find(w=>w.name==='Монтажные работы');
 check('area.rotors',h.rotors,qty(/^Спринклер роторный/),2);
 check('area.mp',h.mp,qty(/^Сопло ротатор/),2);
 check('area.staticNozzles',h.staticNozzles,qty(/^Сопло статическое/),2);
 check('area.largeDiameter',h.largeDiameter,products.some(p=>/^Труба ПНД 40мм/.test(p.name)),2);
 check('area.totalLines',lines,lineRow.quantity,lineRow.page);
 const area=c.lawnEnabled?c.lawnAreaSotka:0;
 const predictedTank=tankSelection({area,tier:c.tankTier});
 const predictedPump=pumpSelection({area,tier:c.pumpTier});
 const predictedController=controllerSelection({lines,control:c.control});
 const simplify=ps=>ps.map(({name,quantity})=>({name,quantity})).sort((a,b)=>a.name.localeCompare(b.name));
 for(const [key,predicted,regex] of [['tank',predictedTank,/^Емкость /],['pump',predictedPump,/^Насос /],['controller',predictedController,/^(?:Пульт управления|Wi-fi пульт управления)/]]){
  if(predicted.status==='unresolved')throw new Error('Unresolved observed selection '+e.id+' '+key);
  check('area.'+key,simplify(predicted.products),simplify(products.filter(p=>regex.test(p.name))),1);
 }
 const labor=laborCost({area,lines,hasTank:c.tankTier!=='отсутствует',hasPump:c.pumpTier!=='отсутствует'});
 const r=registry.estimates.find(r=>r.id===e.id);
 check('area.laborTotal',labor.total,r.totals.laborAndExpenses.value,r.totals.laborAndExpenses.page);
 results.push({id:e.id,checks});
}
const all=results.flatMap(r=>r.checks);
const report={scope:'Area/shape -> head counts, lines, equipment selectors, and full labor total. No intermediate observed values used as function arguments. Main pipe length, water outlets and full material generation remain unresolved.',validation:'Candidate rules reconstructed from the same archive. Not independent holdout validation.',summary:{documents:es.length,checks:all.length,matched:all.filter(c=>c.matches).length,mismatches:all.filter(c=>!c.matches).length},results};
fs.writeFileSync(path.join(root,'area-validation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary:report.summary,mismatches:all.filter(c=>!c.matches)},null,2));
if(report.summary.mismatches)process.exitCode=1;
