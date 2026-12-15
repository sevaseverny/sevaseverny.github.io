import fs from 'node:fs';
const source=JSON.parse(fs.readFileSync(new URL('../data/estimates/formula-hypotheses.json',import.meta.url)));
const points=source.complexPoints.map(p=>({...p,groups:p.mp/(p.area<17?10:14)}));
const best=new Map();let tested=0,exact=0;
function test(family,label,fn,parameters){
 tested++;const predictions=points.map(p=>fn(p.area));const differences=predictions.map((v,i)=>v-points[i].groups);const errors=differences.filter(x=>x!==0).length;const absoluteError=differences.reduce((n,x)=>n+Math.abs(x),0);
 if(!errors)exact++;
 const old=best.get(family);
 if(!old||errors<old.errors||errors===old.errors&&absoluteError<old.absoluteError)best.set(family,{family,label,parameters,errors,absoluteError,points:points.map((p,i)=>({area:p.area,actualGroups:p.groups,predictedGroups:predictions[i]}))});
}
// A small, explicitly bounded search: quantity groups, not money or final totals.
const rounding={ceil:x=>Math.ceil(x-1e-10),round:Math.round,floor:x=>Math.floor(x+1e-10)};
for(const [name,round]of Object.entries(rounding)){
 for(let k=1;k<=60;k++)for(let b=-8;b<=12;b++)test('linear',`${name}(${k}/100*A + ${b}/4)`,a=>Math.max(0,round(k*a/100+b/4)),{k:k/100,b:b/4});
 for(let d1=2;d1<=30;d1++)for(let d2=d1;d2<=40;d2++)for(let b=-2;b<=2;b++)test('two-steps',`${name}(A/${d1}) + ${name}(A/${d2}) + ${b}`,a=>Math.max(0,round(a/d1)+round(a/d2)+b),{d1,d2,b});
 for(let step=2;step<=10;step++)for(let k=1;k<=60;k++)for(let b=-4;b<=8;b++)test('rounded-area',`${name}(${k}/100 * (${step}*ceil(A/${step})) + ${b}/4)`,a=>Math.max(0,round(k/100*step*Math.ceil(a/step)+b/4)),{step,k:k/100,b:b/4});
 for(let k=5;k<=40;k++)for(let p=-10;p<=20;p++)for(let b=-8;b<=8;b++)test('area-perimeter',`${name}(${k}/100*A + ${p}/10*sqrt(A) + ${b}/4)`,a=>Math.max(0,round(k*a/100+p/10*Math.sqrt(a)+b/4)),{k:k/100,p:p/10,b:b/4});
}
const tanks=source.tanks.Standard;
const report={scope:'Simple bounded candidate search on previously observed complex-shape MP groups. In-sample fitting, not validation. Different diameters change heads per group (10/14), not the candidate group formula. No estimate engine changed.',observedAreas:points.length,tested,exactFits:exact,bestByFamily:[...best.values()],standardTankCandidates:tanks.shiftedCandidates};
fs.writeFileSync(new URL('../data/estimates/simple-formula-search.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
