import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import catalog from '../model/price-catalog.json' with {type:'json'};
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {priceSections} from '../model/cost-formulas.mjs';
const workspace=process.argv[2],root=path.join(workspace,'data/estimates');
const phase=process.argv[3]; if(!['before','after'].includes(phase))throw new Error('Specify before or after');
const o=JSON.parse(fs.readFileSync(path.join(root,'observations/9-sotka-thuja.json')));
const r=calculateEstimate(o.configuration); const pred=r.sections.flatMap(s=>s.products);
const unknown=new Set(['Труба ПНД 32мм (магистральная)','Водозаборная розетка','Комплект подключения гидранта']);
const q=[];for(const s of o.sections)for(const [name,observed] of s.rows){const p=pred.find(x=>x.name===name)?.quantity??0;q.push({name,observed,predicted:unknown.has(name)?null:p,status:unknown.has(name)?'unresolved':p===observed?'matched':'mismatch'});}
const priced=priceSections(o.sections.map(s=>({name:s.name,products:s.rows.map(([name,quantity])=>({name,quantity}))})),catalog,9);const prices=[];
for(let i=0;i<o.sections.length;i++){prices.push({name:o.sections[i].name,predicted:priced.sections[i].displayedAmount,observed:o.sections[i].total});for(let j=0;j<o.sections[i].rows.length;j++)prices.push({name:o.sections[i].rows[j][0],predicted:priced.sections[i].products[j].displayedAmount,observed:o.sections[i].rows[j][2]});}prices.push({name:'materials',predicted:priced.total,observed:o.totals.materials});
const report={phase,source:o.source,modelStatus:r.status,modelTotal:r.total,gaps:r.gaps,quantitySummary:{total:q.length,matched:q.filter(x=>x.status==='matched').length,unresolved:q.filter(x=>x.status==='unresolved').length,mismatched:q.filter(x=>x.status==='mismatch').length},priceSummary:{checks:prices.length,matched:prices.filter(x=>x.predicted===x.observed).length},laborPrediction:r.labor.total,laborObserved:o.totals.laborAndExpenses,quantities:q,priceChecks:prices};
fs.writeFileSync(path.join(root,`observations/9-sotka-thuja-${phase}.json`),JSON.stringify(report,null,2)+'\n',{flag:phase==='before'?'wx':'w'});
console.log(JSON.stringify({phase,quantitySummary:report.quantitySummary,priceSummary:report.priceSummary,laborPrediction:r.labor.total,laborObserved:o.totals.laborAndExpenses,gaps:r.gaps},null,2));
assert.equal(report.quantitySummary.mismatched,0);assert.equal(report.priceSummary.matched,report.priceSummary.checks);assert.equal(r.total,null);if(phase==='after')assert.equal(r.labor.total,o.totals.laborAndExpenses);
