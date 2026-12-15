import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-04-targeted.json',import.meta.url)));
const phase=process.argv[2]??'test';assert(['before','test'].includes(phase));
const sorted=rows=>rows.map(row=>JSON.stringify(row)).sort();
let productRows=0,sectionTotals=0;
const report=fixture.estimates.map(e=>{
 const r=calculateEstimate(e.input),differences=[];
 const check=(label,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))differences.push({label,actual,expected});};
 check('heads',['rotors','mp','staticNozzles'].map(k=>r.quantities.heads[k]),e.heads);
 for(const [key,value]of Object.entries({lines:r.quantities.lines,mainLength:r.quantities.mainLength,outlets:r.quantities.outlets,branchLength:r.quantities.hydraulics.distributionPipe,materials:r.materialsTotal,labor:r.labor.total,total:r.total}))check(key,value,e[key]);
 if(e.dripHose!==undefined)check('drip hose',r.quantities.drip.compensatedHose,e.dripHose);
 if(e.controller)check('controller',r.sections.flatMap(s=>s.products).some(p=>p.name.includes(e.controller)),true);
 check('section count',r.sections.length,e.sections.length);
 for(const [name,total,rows]of e.sections){const actual=r.sections.find(s=>s.name===name);check(name+' total',actual?.displayedAmount,total);check(name+' rows',sorted(actual?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sorted(rows));productRows+=rows.length;sectionTotals++;}
 return {id:e.id,input:e.input,predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,differences};
});
if(phase==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-04-before.json',import.meta.url),JSON.stringify({phase,note:'Model predictions captured before batch-04 corrections',results:report},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(report.map(({id,predictedTotal,expectedTotal,difference})=>({id,predictedTotal,expectedTotal,difference})),null,2));
}else{
 assert(report.every(r=>!r.differences.length),JSON.stringify(report.filter(r=>r.differences.length),null,2));
 const old=structuredClone(defaults);old.calculationRevision=4;
 old.products=old.products.filter(p=>p.id!=='controller-phc-2401');old.equipmentRules.controllers.wifi=old.equipmentRules.controllers.wifi.filter(b=>b.capacity!==24);
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(b=>b.from!==49);
 old.quantities.shapes['Нестандартный рельеф']=old.quantities.shapes['Нестандартный рельеф'].filter(b=>b.from!==16);
 for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(b=>b.from!==30);
 delete old.quantities.drip.plantingTypes['Туи вдоль забора'].compensatedHoseWithoutLawn;
 old.quantities.noLawnAllowed=old.quantities.noLawnAllowed.filter(p=>p!=='Туи вдоль забора');
 old.products[0].name='Custom tank';old.products[0].basePrice=20700;
 const migrated=upgradeSettings(old);assert.equal(old.calculationRevision,4);assert.equal(migrated.products[0].name,'Custom tank');assert.equal(migrated.products[0].basePrice,20700);assert.deepEqual(validateSettings(migrated),[]);
 for(const e of fixture.estimates)assert.equal(calculateEstimate(e.input,migrated).total,e.total,e.id+' migration');
 const custom=structuredClone(old);custom.equipmentRules.tank.standard.push({from:30,to:30,quantity:4,productId:'tank-sl-2000'});custom.quantities.drip.plantingTypes['Туи вдоль забора'].compensatedHoseWithoutLawn=175;
 const kept=upgradeSettings(custom);assert.equal(kept.equipmentRules.tank.standard.find(b=>b.from===30).quantity,4);assert.equal(kept.quantities.drip.plantingTypes['Туи вдоль забора'].compensatedHoseWithoutLawn,175);
 const invalid=structuredClone(defaults);invalid.quantities.drip.plantingTypes['Туи вдоль забора'].compensatedHoseWithoutLawn=-1;assert(validateSettings(invalid).length);
 console.log(JSON.stringify({status:'PASS',estimates:report.length,productRows,sectionTotals,results:report.map(({id,predictedTotal,difference})=>({id,total:predictedTotal,difference})),migration:'PASS; custom edits preserved',note:'Post-calibration consistency, not independent accuracy'},null,2));
}
