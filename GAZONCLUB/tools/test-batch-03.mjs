import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-03-boundaries-large.json',import.meta.url)));
const phase=process.argv[2]??'test';assert(['before','test'].includes(phase));
const sort=rows=>rows.map(([q,a])=>`${q}:${a}`).sort();
const inputFor=e=>({...fixture.commonInput,lawnAreaSotka:e.area,shape:e.shape,plants:e.plants,tankTier:e.tier,pumpTier:e.tier});
let productRows=0,sectionTotals=0;const report=[];
for(const e of fixture.estimates){
 const input=inputFor(e),r=calculateEstimate(input),differences=[];
 const check=(label,predicted,expected)=>{if(JSON.stringify(predicted)!==JSON.stringify(expected))differences.push({label,predicted,expected});};
 for(const k of ['rotors','mp','staticNozzles'])check(k,r.quantities.heads[k],e.heads[k]);
 for(const [key,predicted]of [['lines',r.quantities.lines],['mainLength',r.quantities.mainLength],['outlets',r.quantities.outlets],['branchLength',r.quantities.hydraulics.distributionPipe],['materials',r.materialsTotal],['labor',r.labor.total],['total',r.total]])check(key,predicted,e[key]);
 const sections=[...e.commonSections.map(k=>fixture.commonSections[k]),...e.sections];check('section count',r.sections.length,sections.length);
 for(const s of sections){const actual=r.sections.find(a=>a.name===s.name);check(s.name+' total',actual?.displayedAmount,s.total);check(s.name+' rows',sort(actual?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(s.rows));productRows+=s.rows.length;sectionTotals++;}
 const products=r.sections.flatMap(s=>s.products);check('pump',products.some(p=>p.name===e.pump),true);check('tank',products.some(p=>p.name.includes(e.tankContains)),true);check('controller',products.some(p=>p.name.includes(e.controllerContains)),true);
 report.push({id:e.id,input,predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,heads:r.quantities.heads,differences});
}
if(phase==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-03-before.json',import.meta.url),JSON.stringify({phase,note:'Prediction captured before batch-03 corrections; later fitting is calibration.',results:report},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report.map(r=>({id:r.id,predicted:r.predictedTotal,expected:r.expectedTotal,difference:r.difference})),null,2));
}else{
 assert(report.every(r=>r.differences.length===0),JSON.stringify(report.filter(r=>r.differences.length),null,2));
 const old=structuredClone(defaults);old.calculationRevision=3;delete old.extrapolation.terrainShape;
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(b=>b.from!==50);
 old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(p=>p.area!==13);
 for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(b=>b.from!==13);
 old.products[0].name='Изменённое имя';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.equal(old.calculationRevision,3);assert.equal(migrated.products[0].name,'Изменённое имя');assert.equal(migrated.products[0].basePrice,12345);
 // The first catalog item is not used by these configurations.
 for(const e of fixture.estimates)assert.equal(calculateEstimate(inputFor(e),migrated).total,e.total,e.id+' old config');
 const custom=structuredClone(old);custom.extrapolation.layoutAnchors.push({area:13,mainMeters:350,outlets:9});custom.extrapolation.layoutAnchors.sort((a,b)=>a.area-b.area);custom.equipmentRules.pump.standard.push({from:13,to:13,quantity:2,productId:custom.equipmentRules.pump.standard[0].productId});
 assert.equal(upgradeSettings(custom).extrapolation.layoutAnchors.find(p=>p.area===13).outlets,9);assert.equal(upgradeSettings(custom).equipmentRules.pump.standard.find(b=>b.from===13).quantity,2);
 console.log(JSON.stringify({status:'PASS',estimates:report.length,productRows,sectionTotals,results:report.map(r=>({id:r.id,total:r.predictedTotal,difference:r.difference})),migration:'PASS',note:'Post-calibration consistency; complex-30 matched even before fitting this batch'},null,2));
}
