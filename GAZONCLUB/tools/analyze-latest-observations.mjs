import fs from 'node:fs';
import {lawnQuantities} from '../model/area-formulas.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const root=new URL('../data/estimates/',import.meta.url);
const points=JSON.parse(fs.readFileSync(new URL('formula-hypotheses.json',root))).complexPoints;
for(const batch of [8,9,10]){
 const report=JSON.parse(fs.readFileSync(new URL(`observations/batch-${String(batch).padStart(2,'0')}-before.json`,root)));
 for(const r of report.results)if(r.input.shape==='Сложная много посадок'){
  const p={area:r.input.lawnAreaSotka,mp:r.expected.mp,static:r.expected.staticNozzles};
  const existing=points.find(v=>v.area===p.area);
  if(existing){if(existing.mp!==p.mp||existing.static!==p.static)throw Error('Conflicting reference '+p.area);}else points.push(p);
 }
}
const recent=JSON.parse(fs.readFileSync(new URL('observations/batch-07-static-discrimination.json',root)));
for(const e of recent.estimates)if(!points.some(p=>p.area===e.area))points.push({area:e.area,mp:e.heads[1],static:e.heads[2]});
points.sort((a,b)=>a.area-b.area);
const formula=structuredClone(defaults);formula.quantities.shapes['Сложная много посадок']=[];
const comparisons=points.map(p=>{const r=lawnQuantities({lawnEnabled:true,lawnAreaSotka:p.area,shape:'Сложная много посадок'},formula);return {...p,formulaMp:r.mp,formulaStatic:r.staticNozzles};});
// Complete bounded search of a single affine rounded staircase on MP-zone counts.
// Separate diameters too; rejection is about this family, not all mathematics.
const searches=[];
for(const mode of ['all','small','large'])for(const key of ['mp','static']){
 const data=points.filter(p=>mode==='all'||(p.area<17)===(mode==='small'));
 let tested=0,best=null;
 for(const rounding of ['ceil','floor','round'])for(let slope=0;slope<=100;slope++)for(let offset=-100;offset<=200;offset++){
  tested++;const differences=data.map(p=>{const cap=key==='mp'?(p.area<17?10:14):(p.area<17?9:12);return {area:p.area,expected:p[key]/cap,predicted:Math.max(0,Math[rounding](slope*p.area/100+offset/100))};}).filter(p=>p.expected!==p.predicted);
  if(!best||differences.length<best.errors)best={rounding,slope:slope/100,offset:offset/100,errors:differences.length,counterexamples:differences};
 }
 searches.push({mode,key,tested,best});
}
const report={scope:'Reference quantities from original archive analysis and batches 07–10. No final prices fitted. Bounded staircase search is not a proof that no other formula exists.',points:comparisons,searches,implementation:'Preserve existing fallback; add only measured missing areas. Do not promote the contradicted complex-shape fallback to a universal formula.'};
fs.writeFileSync(new URL('complex-shape-analysis-latest.json',root),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({points:points.length,fallbackCounterexamples:comparisons.filter(p=>p.mp!==p.formulaMp||p.static!==p.formulaStatic),searches},null,2));
