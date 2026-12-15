import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {lawnQuantities,controllerSelection} from '../model/area-formulas.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-05-formula-boundaries.json',import.meta.url)));
const phase=process.argv[2]??'test';assert(['before','test'].includes(phase));
const sort=rows=>rows.map(row=>JSON.stringify(row)).sort();
let productRows=0,sectionTotals=0;
function checkEstimate(e,settings=defaults){
 const r=calculateEstimate(e.input,settings),differences=[];
 const check=(label,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))differences.push({label,actual,expected});};
 check('heads',['rotors','mp','staticNozzles'].map(k=>r.quantities.heads[k]),e.heads);
 for(const [key,value]of Object.entries({lines:r.quantities.lines,mainLength:r.quantities.mainLength,outlets:r.quantities.outlets,branchLength:r.quantities.hydraulics.distributionPipe,materials:r.materialsTotal,labor:r.labor.total,total:r.total}))check(key,value,e[key]);
 const sections=e.sections??fixture.estimates.find(a=>a.id===e.sameSectionsAs).sections;
 check('section count',r.sections.length,sections.length);
 for(const [name,total,rows]of sections){const actual=r.sections.find(s=>s.name===name);check(name+' total',actual?.displayedAmount,total);check(name+' rows',sort(actual?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(rows));}
 return {id:e.id,input:e.input,predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,differences};
}
const report=fixture.estimates.map(e=>{const sections=e.sections??fixture.estimates.find(a=>a.id===e.sameSectionsAs).sections;productRows+=sections.reduce((n,s)=>n+s[2].length,0);sectionTotals+=sections.length;return checkEstimate(e);});
if(phase==='before'){
 const candidate=fixture.estimates.filter(e=>e.input.shape==='Нестандартный рельеф').map(e=>{const a=e.input.lawnAreaSotka,r=defaults.quantities.sprinklers[a>=defaults.thresholds.sprinklerDiameter.largeMinArea?'large':'small'];return {id:e.id,predeclaredHypothesis:'MP ceil(area/5); static ceil(area/6)',heads:[0,r.mpPerZone*Math.ceil(a/5),r.staticPerZone*Math.ceil(a/6)],expected:e.heads};});
 fs.writeFileSync(new URL('../data/estimates/observations/batch-05-before.json',import.meta.url),JSON.stringify({phase,note:'Shipped-model predictions before corrections; proposed 5/6 terrain hypothesis was stated before receiving PDFs',candidate,results:report},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({candidate,results:report.map(({id,predictedTotal,expectedTotal,difference})=>({id,predictedTotal,expectedTotal,difference}))},null,2));
}else{
 assert(report.every(r=>!r.differences.length),JSON.stringify(report.filter(r=>r.differences.length),null,2));
 // Remove explicit observed terrain rows: test the general formula against every observed area.
 const formula=structuredClone(defaults);formula.quantities.shapes['Нестандартный рельеф']=[];
 for(const [area,mp,staticNozzles]of [[2,10,9],[8,20,18],[11,30,18],[15,30,27],[16,40,27],[17,56,36],[25,70,60],[30,84,60],[50,140,108]]){
  const r=lawnQuantities({lawnEnabled:true,lawnAreaSotka:area,shape:'Нестандартный рельеф'},formula);assert.equal(r.mp,mp,'MP '+area);assert.equal(r.staticNozzles,staticNozzles,'static '+area);
 }
 const old=structuredClone(defaults);old.calculationRevision=5;old.extrapolation.terrainShape={areaStep:6,largeExtraMpZones:1};delete old.equipmentRules.controllers.classicBalancedRepeat;
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(b=>![19,20].includes(b.from));
 for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(b=>![19,20].includes(b.from));
 old.equipmentRules.pump.premium=old.equipmentRules.pump.premium.filter(b=>b.from!==40);
 old.products[0].name='Custom name';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.equal(old.calculationRevision,5);assert.equal(migrated.products[0].basePrice,12345);assert.equal(migrated.products[0].name,'Custom name');assert.deepEqual(validateSettings(migrated),[]);
 for(const e of fixture.estimates)assert.deepEqual(checkEstimate(e,migrated).differences,[],e.id+' migration');
 const custom=structuredClone(old);custom.extrapolation.terrainShape.areaStep=7;custom.equipmentRules.controllers.classicBalancedRepeat=false;custom.equipmentRules.tank.standard.push({from:19,to:20,quantity:4,productId:'tank-sl-2000'});
 const kept=upgradeSettings(custom);assert.equal(kept.extrapolation.terrainShape.areaStep,7);assert.equal(kept.equipmentRules.controllers.classicBalancedRepeat,false);assert.equal(kept.equipmentRules.tank.standard.find(b=>b.from===19).quantity,4);
 const controls=defaults.equipmentRules.controllers.classic;
 for(let lines=1;lines<=60;lines++){const selected=controllerSelection({lines,control:'Классический пульт'},defaults);assert(selected.products.reduce((n,p)=>n+controls.find(c=>c.productId===p.id).capacity*p.quantity,0)>=lines);}
 for(const bad of [0,-1,NaN]){const s=structuredClone(defaults);s.extrapolation.terrainShape.mpAreaStep=bad;assert(validateSettings(s).length);}
 console.log(JSON.stringify({status:'PASS',estimates:report.length,productRows,sectionTotals,results:report.map(({id,predictedTotal,difference})=>({id,total:predictedTotal,difference})),terrain:'9 observed areas matched without explicit shape rows',migration:'PASS; custom edits preserved',note:'New terrain points support the predeclared 5/6 hypothesis; other corrected cases are calibration'},null,2));
}
