import fs from 'node:fs';
const dir=new URL('../data/estimates/observations/',import.meta.url);
const rows=[];
const archive=JSON.parse(fs.readFileSync(new URL('../data/estimates/line-items.json',import.meta.url))).estimates;
const registry=JSON.parse(fs.readFileSync(new URL('../data/estimates/registry.json',import.meta.url))).estimates;
for(const e of archive){
 const c=e.configuration;if(!c.lawnEnabled)continue;
 const products=e.sections.flatMap(s=>s.products);
 const quantity=pattern=>products.filter(p=>pattern.test(p.name)).reduce((n,p)=>n+p.quantity,0);
 const tank=e.sections.find(s=>s.name==='Накопительные емкости')?.products[0];
 const pump=e.sections.find(s=>s.name==='Насосное оборудование')?.products[0];
 const work=registry.find(r=>r.id===e.id)?.workRows.find(r=>r.name==='Монтажные работы');
 rows.push({id:e.id,source:e.source,area:c.lawnAreaSotka,shape:c.shape,tier:c.tankTier,pumpTier:c.pumpTier,plants:c.plants,heads:{rotors:quantity(/Спринклер роторный/),mp:quantity(/Сопло ротатор/),staticNozzles:quantity(/Сопло статическое/)},lines:work?.quantity,tankCount:tank?.quantity??null,pumpAmount:pump?.displayedAmount??null});
}
for(const file of fs.readdirSync(dir).filter(f=>/^batch-0[1-6].*\.json$/.test(f)&&!f.includes('before'))){
 const f=JSON.parse(fs.readFileSync(new URL(file,dir)));
 const resolve=e=>e.sections??resolve(f.estimates.find(a=>a.id===e.sameSectionsAs)).map(s=>e.pipeSection&&s[0]===e.pipeSection[0]?e.pipeSection:s);
 for(const e of f.estimates){
  const input=e.input??{...f.commonInput,lawnAreaSotka:e.area,shape:e.shape??f.commonInput?.shape,plants:e.plants??f.commonInput?.plants??[],tankTier:e.tier??f.commonInput?.tankTier,pumpTier:e.tier??f.commonInput?.pumpTier};
  if(!input.lawnAreaSotka)continue;
  const heads=Array.isArray(e.heads)?{rotors:e.heads[0],mp:e.heads[1],staticNozzles:e.heads[2]}:e.heads;
  const sections=[...(e.commonSections??[]).map(k=>f.commonSections[k]),...resolve(e)];
  const tank=sections.find(s=>(Array.isArray(s)?s[0]:s.name)==='Накопительные емкости');
  const pump=sections.find(s=>(Array.isArray(s)?s[0]:s.name)==='Насосное оборудование');
  rows.push({id:e.id,source:file,area:input.lawnAreaSotka,shape:input.shape,tier:input.tankTier,pumpTier:input.pumpTier,plants:input.plants,heads,lines:e.lines,main:e.mainLength,outlets:e.outlets,tankCount:tank?(Array.isArray(tank)?tank[2]:tank.rows)[0][0]:null,pumpAmount:pump?(Array.isArray(pump)?pump[2]:pump.rows)[0][1]:null});
 }
}
const unique=rs=>[...new Map(rs.map(r=>[r.area,r])).values()].sort((a,b)=>a.area-b.area);
// Exact feasibility (up to floating-point tolerance) of ceil(k*A+b)=y:
// y-1 < k*A+b <= y. Pairwise inequalities bound k; then intersect b intervals.
function affineFeasibility(points){
 let lo=-Infinity,hi=Infinity;
 for(const p of points)for(const q of points){const d=q.x-p.x;if(!d)continue;const bound=(q.y-p.y-1)/d;if(d>0)lo=Math.max(lo,bound);else hi=Math.min(hi,bound);}
 lo=Math.max(lo,0);
 if(!(lo<hi))return {feasible:false,lowerSlopeExclusive:lo,upperSlopeExclusive:hi};
 const k=Number.isFinite(hi)?(lo+hi)/2:lo+1;const lower=Math.max(...points.map(p=>p.y-1-k*p.x)),upper=Math.min(...points.map(p=>p.y-k*p.x));
 return {feasible:lower<upper,k,b:(lower+upper)/2,lowerSlopeExclusive:lo,upperSlopeExclusive:Number.isFinite(hi)?hi:null};
}
const complex=unique(rows.filter(r=>r.shape==='Сложная много посадок'));
const terrain=unique(rows.filter(r=>r.shape==='Нестандартный рельеф'));
const candidates=[];
for(const shape of ['Сложная много посадок','Нестандартный рельеф'])for(const key of ['mp','staticNozzles']){
 const observed=unique(rows.filter(r=>r.shape===shape));
 for(const mode of ['small','large']){
  const points=observed.filter(r=>(r.area>=17)===(mode==='large')).map(r=>({x:r.area,y:r.heads[key]/(key==='mp'?(mode==='small'?10:14):(mode==='small'?9:12))}));
  if(points.length)candidates.push({shape,key,mode,points,ceilAffine:affineFeasibility(points)});
 }
}
const terrainCheck=terrain.map(r=>({area:r.area,actual:[r.heads.mp,r.heads.staticNozzles],predicted:[(r.area<17?10:14)*Math.ceil(r.area/5),(r.area<17?9:12)*Math.ceil(r.area/6)]}));
const tanks={};
for(const tier of ['Premium','Standard']){
 const observed=unique(rows.filter(r=>r.tier===tier&&r.tankCount!==null));
 const simpleSteps=[];for(let step=1;step<=60;step++)if(observed.every(r=>Math.ceil(r.area/step)===r.tankCount))simpleSteps.push(step);
 const shifted=[];for(let step=1;step<=60;step++)for(let offset=0;offset<=30;offset++)if(observed.every(r=>Math.max(1,Math.ceil((r.area-offset)/step))===r.tankCount))shifted.push({step,offset,nextThreeToFour:offset+3*step+1});
 tanks[tier]={points:observed.map(r=>({area:r.area,count:r.tankCount,lines:r.lines})),simpleIntegerSteps:simpleSteps,shiftedCandidates:shifted};
 const lower=Math.max(...observed.map(r=>r.area/r.tankCount));
 const upper=Math.min(...observed.filter(r=>r.tankCount>1).map(r=>r.area/(r.tankCount-1)));
 tanks[tier].anyRealStep={feasible:lower<upper,minimumStepInclusive:lower,maximumStepExclusive:Number.isFinite(upper)?upper:null};
 tanks[tier].lineCountCounterexample=rows.filter(r=>r.tier===tier&&r.tankCount!==null).flatMap((r,i,rs)=>rs.slice(i+1).filter(q=>q.lines===r.lines&&q.tankCount!==r.tankCount).map(q=>({lines:r.lines,a:r.id,b:q.id,counts:[r.tankCount,q.tankCount]}))).slice(0,3);
}
const pumpConflicts=[];
for(const tier of ['Premium','Standard']){
 const rs=rows.filter(r=>r.pumpTier===tier&&r.pumpAmount!==null);
 for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++)if(rs[i].lines===rs[j].lines&&rs[i].pumpAmount!==rs[j].pumpAmount)pumpConflicts.push({tier,lines:rs[i].lines,a:rs[i].id,b:rs[j].id,amounts:[rs[i].pumpAmount,rs[j].pumpAmount]});
}
// Do not infer catalog model identity from a row amount alone: these are counterexamples
// to a unique selection by line count under the common price catalogue, not hydraulic proofs.
const staticCandidates=[];
for(let step=1;step<=60;step++)for(let offset=0;offset<=30;offset++)if(complex.every(r=>Math.max(0,Math.ceil((r.area-offset)/step))===r.heads.staticNozzles/(r.area<17?9:12)))staticCandidates.push({step,offset});
const staticDiscriminators=[];
for(let area=1;area<=50;area++){
 const predictions=staticCandidates.map(c=>Math.max(0,Math.ceil((area-c.offset)/c.step))*(area<17?9:12));
 if(new Set(predictions).size>1&&!complex.some(r=>r.area===area))staticDiscriminators.push({area,predictions});
}
const report={scope:'Observed quantities only: original line-items archive and batches 01–06. No engine outputs or stored final totals used for fitting. This is an in-sample hypothesis study, not new independent validation.',observations:rows.length,complexPoints:complex.map(r=>({area:r.area,mp:r.heads.mp,static:r.heads.staticNozzles})),affineCandidates:candidates,complexStatic:{formula:'Cs * max(0,ceil((A-offset)/step))',candidates:staticCandidates,discriminatingAreas:staticDiscriminators},terrainCheck,tanks,pumpLineCountConflicts:pumpConflicts};
fs.writeFileSync(new URL('../data/estimates/formula-hypotheses.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
