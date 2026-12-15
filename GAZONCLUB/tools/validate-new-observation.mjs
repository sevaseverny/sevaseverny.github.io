import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import catalog from '../model/price-catalog.json' with {type:'json'};
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {priceSections} from '../model/cost-formulas.mjs';
const root=path.join(process.argv[2],'data/estimates');
const phase=process.argv[3];
if(!['before','after'].includes(phase))throw new Error('Specify before or after');
const o=JSON.parse(fs.readFileSync(path.join(root,'observations/8-sotka-thuja.json')));
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const strict=structuredClone(defaults);strict.extrapolation.enabled=false;
const r=calculateEstimate(o.configuration,strict);
const predicted=r.sections.flatMap(s=>s.products);
const explicitUnknown=new Set(['Труба ПНД 32мм (магистральная)','Водозаборная розетка','Комплект подключения гидранта']);
if(r.gaps.some(g=>g.includes('Premium pump')))explicitUnknown.add('Насос Espa ASPRI 25 5 M');
const quantities=o.sections.flatMap(s=>s.rows.map(([name,quantity])=>({name,page:s.page,predicted:explicitUnknown.has(name)?null:predicted.find(p=>p.name===name)?.quantity??0,observed:quantity,status:explicitUnknown.has(name)?'unresolved-before-comparison':(predicted.find(p=>p.name===name)?.quantity??0)===quantity?'matched':'mismatch'})));
// Only quantities actually supplied by the new document are used for this
// separate price-only test. This must NOT be called an end-to-end prediction.
const priced=priceSections(o.sections.map(s=>({name:s.name,products:s.rows.map(([name,quantity])=>({name,quantity}))})),catalog,8);
const priceChecks=[];
for(let i=0;i<o.sections.length;i++){
 const expected=o.sections[i],actual=priced.sections[i];
 priceChecks.push({name:expected.name,page:expected.page,predicted:actual.displayedAmount,observed:expected.total});
 for(let j=0;j<expected.rows.length;j++)priceChecks.push({name:expected.rows[j][0],page:expected.page,predicted:actual.products[j].displayedAmount,observed:expected.rows[j][2]});
}
priceChecks.push({name:'materials',page:3,predicted:priced.total,observed:o.totals.materials});
const report={source:o.source,phase,method:'New observation excluded from original 56-document fitting archive; before report precedes model adaptation. Price test uses new observed quantities and the unchanged shared catalog.',modelStatus:r.status,modelTotal:r.total,gaps:r.gaps,quantitySummary:{total:quantities.length,matched:quantities.filter(q=>q.status==='matched').length,unresolved:quantities.filter(q=>q.status==='unresolved-before-comparison').length,mismatched:quantities.filter(q=>q.status==='mismatch').length},quantities,priceSummary:{checks:priceChecks.length,matched:priceChecks.filter(p=>p.predicted===p.observed).length},priceChecks,laborPrediction:r.labor.total,laborObserved:o.totals.laborAndExpenses};
const file=path.join(root,`observations/8-sotka-thuja-${phase}.json`);
fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n',{flag:phase==='before'?'wx':'w'});
console.log(JSON.stringify({phase,quantitySummary:report.quantitySummary,priceSummary:report.priceSummary,laborPrediction:r.labor.total,laborObserved:o.totals.laborAndExpenses,gaps:r.gaps},null,2));
assert.equal(report.quantitySummary.mismatched,0);
assert.equal(report.priceSummary.matched,report.priceSummary.checks);
assert.equal(r.total,null,'Overall total must remain unresolved until layout formula is known');
if(phase==='after')assert.equal(r.labor.total,o.totals.laborAndExpenses);
