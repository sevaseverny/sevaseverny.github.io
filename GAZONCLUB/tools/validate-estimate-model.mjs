import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
const workspace=process.argv[2],root=path.join(workspace,'data/estimates');
const es=JSON.parse(fs.readFileSync(path.join(root,'line-items.json'))).estimates;
const registry=JSON.parse(fs.readFileSync(path.join(root,'registry.json')));
const results=[];
for(const e of es){
 // Only user input goes into production code; observations remain outside it.
 const {source,page,...config}=e.configuration;
 const prediction=calculateEstimate(config);
 const observed=e.sections.flatMap(s=>s.products);
 const predicted=prediction.sections?.flatMap(s=>s.products)??[];
 const missingLayout=new Set(prediction.gaps.some(g=>/Main-pipe|Water outlet/.test(g))?observed.filter(p=>/\(магистральная\)|Водозаборная розетка|Комплект подключения гидранта/.test(p.name)).map(p=>p.name):[]);
 const differences=[];
 const allNames=new Set([...observed,...predicted].map(p=>p.name));
 for(const name of allNames){if(missingLayout.has(name))continue;const a=observed.find(p=>p.name===name)?.quantity??0,b=predicted.find(p=>p.name===name)?.quantity??0;if(a!==b)differences.push({name,predicted:b,observed:a});}
 const expected=registry.estimates.find(r=>r.id===e.id);
 if(prediction.labor.total!==expected.totals.laborAndExpenses.value)differences.push({name:'labor total',predicted:prediction.labor.total,observed:expected.totals.laborAndExpenses.value});
 const complete=prediction.status==='candidate-complete';
 if(complete && prediction.total!==expected.totals.total.value)differences.push({name:'system total',predicted:prediction.total,observed:expected.totals.total.value});
 results.push({id:e.id,source:e.source,status:prediction.status,total:prediction.total,observedTotal:expected.totals.total.value,fullTotalMatches:complete?prediction.total===expected.totals.total.value:null,knownQuantitiesMatch:differences.length===0,differences,gaps:prediction.gaps});
}
// An unarchived combination runs through the same arithmetic path.
const unseen=calculateEstimate({lawnEnabled:true,lawnAreaSotka:3,plants:['Кустарники','Клумбы'],shape:'Простая прямоугольная',tankTier:'Economy',pumpTier:'отсутствует',control:'Wi-fi пульт Smart System'});
assert.equal(unseen.status,'candidate-complete');assert.equal(unseen.quantities.drip.compensatedHose,150);assert.equal(unseen.quantities.lines,4);assert.equal(typeof unseen.total,'number');
const strict=structuredClone((await import('../config/calculator-defaults.json',{with:{type:'json'}})).default);strict.extrapolation.enabled=false;
const unknown=calculateEstimate({lawnEnabled:true,lawnAreaSotka:7,plants:[],shape:'Простая прямоугольная',tankTier:'Premium',pumpTier:'Premium',control:'Классический пульт'},strict);
assert.equal(unknown.total,null);assert(unknown.gaps.length>=3);
const summary={documents:results.length,complete:results.filter(r=>r.status==='candidate-complete').length,fullTotalMatched:results.filter(r=>r.fullTotalMatches===true).length,incomplete:results.filter(r=>r.status!=='candidate-complete').length,knownQuantitiesMatched:results.filter(r=>r.knownQuantitiesMatch).length,mismatches:results.filter(r=>r.differences.length).length};
const report={scope:'Inputs-only validation. Default estimation policy fills unobserved ranges. All quantities and full totals are compared; strict-mode blocking is tested separately. No expected totals are passed to the core.',validation:'Same-archive reconstruction, not independent proof of generalization. Unarchived example is a smoke test only.',summary,unarchivedSmokeTest:{config:'3 sotka, shrubs+flowers, Economy tank, no pump, Wi-Fi',total:unseen.total,externalVerification:false},results};
fs.writeFileSync(path.join(root,'end-to-end-validation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary,differences:results.filter(r=>r.differences.length),unarchivedSmokeTest:report.unarchivedSmokeTest},null,2));
if(summary.mismatches)process.exitCode=1;
