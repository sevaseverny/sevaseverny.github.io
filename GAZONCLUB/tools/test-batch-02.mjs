import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-02-shapes-standard.json',import.meta.url)));
const phase=process.argv[2]??'test';assert(['before','test'].includes(phase));
const sort=rows=>rows.map(([q,a])=>`${q}:${a}`).sort();
const inputFor=e=>({...fixture.commonInput,lawnAreaSotka:e.area,shape:e.shape,plants:e.plants,tankTier:e.tier,pumpTier:e.tier});
const report=[];let productRows=0,sectionTotals=0;
for(const e of fixture.estimates){
 const input=inputFor(e),r=calculateEstimate(input),differences=[];
 const check=(label,predicted,expected)=>{if(JSON.stringify(predicted)!==JSON.stringify(expected))differences.push({label,predicted,expected});};
 for(const k of ['rotors','mp','staticNozzles'])check(k,r.quantities.heads[k],e.heads[k]);
 check('lines',r.quantities.lines,e.lines);check('main',r.quantities.mainLength,e.mainLength);check('outlets',r.quantities.outlets,e.outlets);check('branch',r.quantities.hydraulics.distributionPipe,e.branchLength);
 check('materials',r.materialsTotal,e.materials);check('labor',r.labor.total,e.labor);check('total',r.total,e.total);
 const sections=[...e.commonSections.map(k=>fixture.commonSections[k]),...e.sections];check('section count',r.sections.length,sections.length);
 for(const s of sections){const actual=r.sections.find(a=>a.name===s.name);check(s.name+' total',actual?.displayedAmount,s.total);check(s.name+' rows',sort(actual?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(s.rows));productRows+=s.rows.length;sectionTotals++;}
 const products=r.sections.flatMap(s=>s.products);check('pump',products.some(p=>p.name===e.pump),true);check('tank',products.some(p=>p.name.includes(e.tankContains)),true);check('controller',products.some(p=>p.name.includes(e.controllerContains)),true);
 report.push({id:e.id,input,predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,heads:r.quantities.heads,differences});
}
if(phase==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-02-before.json',import.meta.url),JSON.stringify({phase,note:'Prediction before batch-02 corrections; calibration is not independent validation.',results:report},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report.map(r=>({id:r.id,predicted:r.predictedTotal,expected:r.expectedTotal,difference:r.difference})),null,2));
}else{
 assert(report.every(r=>r.differences.length===0),JSON.stringify(report.filter(r=>r.differences.length),null,2));
 // Reconstruct a revision-2 save: migration adds only missing new measurements.
 const old=structuredClone(defaults);old.calculationRevision=2;
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(b=>b.from!==12);
 old.quantities.shapes['Нестандартный рельеф']=old.quantities.shapes['Нестандартный рельеф'].filter(b=>b.from!==15&&b.from!==17);
 old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(p=>p.area!==12);
 old.equipmentRules.tank.standard=old.equipmentRules.tank.standard.filter(b=>b.from<12||b.from>16);old.equipmentRules.tank.standard.push({from:15,to:15,productId:'tank-sl-2000',quantity:1});
 old.equipmentRules.pump.standard=old.equipmentRules.pump.standard.filter(b=>b.from<12||b.from>16);old.equipmentRules.pump.standard.push({from:15,to:15,productId:'pump-aquario-220-10p',quantity:1});
 old.products[0].name='Моя ёмкость';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.equal(migrated.products[0].name,'Моя ёмкость');assert.equal(migrated.products[0].basePrice,12345);assert.equal(old.calculationRevision,2);
 for(const e of fixture.estimates)assert.equal(calculateEstimate(inputFor(e),migrated).total,e.total,e.id+' migration');
 const custom=structuredClone(old);custom.equipmentRules.tank.standard.push({from:12,to:14,productId:custom.products[0].id,quantity:2});custom.extrapolation.layoutAnchors.push({area:12,mainMeters:350,outlets:8});custom.extrapolation.layoutAnchors.sort((a,b)=>a.area-b.area);
 const upgraded=upgradeSettings(custom);assert.equal(upgraded.equipmentRules.tank.standard.find(b=>b.from===12).quantity,2);assert.equal(upgraded.extrapolation.layoutAnchors.find(p=>p.area===12).outlets,8);
 console.log(JSON.stringify({status:'PASS',estimates:report.length,productRows,sectionTotals,results:report.map(r=>({id:r.id,total:r.predictedTotal,difference:r.difference})),migration:'PASS; edits preserved',note:'Post-calibration consistency, not independent validation'},null,2));
}
