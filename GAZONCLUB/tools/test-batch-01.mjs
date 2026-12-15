import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-01-shapes.json',import.meta.url)));
const phase=process.argv[2]??'test';
assert(['before','test'].includes(phase));
const sort=rows=>rows.map(([quantity,amount])=>`${quantity}:${amount}`).sort();
const report=[];
for(const e of fixture.estimates){
 const input={...fixture.commonInput,lawnAreaSotka:e.area,shape:e.shape};
 const r=calculateEstimate(input),differences=[];
 const check=(label,predicted,expected)=>{if(JSON.stringify(predicted)!==JSON.stringify(expected))differences.push({label,predicted,expected});};
 for(const key of ['rotors','mp','staticNozzles'])check(key,r.quantities.heads[key],e.heads[key]);
 check('lines',r.quantities.lines,e.lines);check('mainLength',r.quantities.mainLength,e.mainLength);check('outlets',r.quantities.outlets,e.outlets);check('branchLength',r.quantities.hydraulics.distributionPipe,e.branchLength);
 check('materials',r.materialsTotal,e.materials);check('labor',r.labor.total,e.labor);check('total',r.total,e.total);
 const sections=[fixture.commonSections.tank,fixture.commonSections[e.pumpSection],...e.sections];
 check('section count',r.sections.length,sections.length);
 for(const expected of sections){const actual=r.sections.find(s=>s.name===expected.name);check(expected.name+' total',actual?.displayedAmount,expected.total);check(expected.name+' quantities and row amounts',sort(actual?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(expected.rows));}
 const products=r.sections.flatMap(s=>s.products);
 check('pump',products.some(p=>p.name===e.pump),true);check('controller',products.some(p=>p.name.includes(e.controllerContains)),true);
 report.push({id:e.id,input,predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,heads:r.quantities.heads,differences});
}
if(phase==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-01-before.json',import.meta.url),JSON.stringify({phase,note:'Prediction captured before this batch changed the model. Same samples become calibration after update.',results:report},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report.map(r=>({id:r.id,predicted:r.predictedTotal,expected:r.expectedTotal,difference:r.difference})),null,2));
}else{
 assert(report.every(r=>r.differences.length===0),JSON.stringify(report.filter(r=>r.differences.length),null,2));
 const old=structuredClone(defaults);old.calculationRevision=1;delete old.extrapolation.complexShape;
 old.quantities.shapes['Нестандартный рельеф']=old.quantities.shapes['Нестандартный рельеф'].filter(b=>b.from!==8);
 old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(p=>p.area!==14);
 old.equipmentRules.pump.premium.find(b=>b.from===14).from=15;
 old.products[0].name='Моё название';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.equal(migrated.products[0].basePrice,12345);assert.equal(migrated.products[0].name,'Моё название');assert.equal(old.calculationRevision,1);
 for(const e of fixture.estimates)assert.equal(calculateEstimate({...fixture.commonInput,lawnAreaSotka:e.area,shape:e.shape},migrated).total,e.total);
 const custom=structuredClone(old);custom.extrapolation.layoutAnchors.push({area:14,mainMeters:350,outlets:8});custom.extrapolation.layoutAnchors.sort((a,b)=>a.area-b.area);
 custom.quantities.shapes['Нестандартный рельеф'].push({from:8,to:8,rotors:0,mp:30,staticNozzles:9});
 const preserved=upgradeSettings(custom);assert.equal(preserved.extrapolation.layoutAnchors.find(p=>p.area===14).outlets,8);assert.equal(preserved.quantities.shapes['Нестандартный рельеф'].find(p=>p.from===8).mp,30);
 const invalid=structuredClone(defaults);invalid.extrapolation.complexShape.mpAreaStep=0;assert(validateSettings(invalid).length>0);
 console.log(JSON.stringify({status:'PASS',estimates:report.length,productRows:fixture.estimates.reduce((sum,e)=>sum+fixture.commonSections.tank.rows.length+fixture.commonSections[e.pumpSection].rows.length+e.sections.reduce((n,s)=>n+s.rows.length,0),0),sectionTotals:35,results:report.map(r=>({id:r.id,total:r.predictedTotal,difference:r.difference})),note:'Post-calibration consistency, not independent validation'},null,2));
}
