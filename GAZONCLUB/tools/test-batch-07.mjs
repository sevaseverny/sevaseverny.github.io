import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {lawnQuantities} from '../model/area-formulas.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-07-static-discrimination.json',import.meta.url)));
const input=e=>({...fixture.commonInput,lawnAreaSotka:e.area});
const sort=rows=>rows.map(r=>JSON.stringify(r)).sort();
function check(e,s=defaults){
 const r=calculateEstimate(input(e),s),differences=[];
 const compare=(label,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))differences.push({label,actual,expected});};
 compare('heads',['rotors','mp','staticNozzles'].map(k=>r.quantities.heads[k]),e.heads);
 for(const [k,v]of Object.entries({lines:r.quantities.lines,mainLength:r.quantities.mainLength,branchLength:r.quantities.hydraulics.distributionPipe,outlets:r.quantities.outlets,materials:r.materialsTotal,labor:r.labor.total,total:r.total}))compare(k,v,e[k]);
 const sections=[...fixture.commonSections,...e.sections];compare('section count',r.sections.length,sections.length);
 for(const [name,total,rows]of sections){const a=r.sections.find(s=>s.name===name);compare(name+' total',a?.displayedAmount,total);compare(name+' rows',sort(a?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(rows));}
 return {id:e.id,input:input(e),predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,differences};
}
const results=fixture.estimates.map(e=>check(e));
const survivors=fixture.predeclaredStaticCandidates.filter(c=>fixture.estimates.every(e=>12*Math.max(0,Math.ceil((e.area-c.offset)/c.step))===e.heads[2]));
assert.deepEqual(survivors.map(c=>[c.step,c.offset]),[[15,9]]);
if(process.argv[2]==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-07-before.json',import.meta.url),JSON.stringify({note:'Shipped-model prediction before batch-07 changes; the three static candidates were stated before receiving PDFs',survivingPredeclaredCandidates:survivors,results},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({survivors,results:results.map(({id,predictedTotal,expectedTotal,difference})=>({id,predictedTotal,expectedTotal,difference}))},null,2));
}else{
 assert(results.every(r=>!r.differences.length),JSON.stringify(results.filter(r=>r.differences.length),null,2));
 const points=JSON.parse(fs.readFileSync(new URL('../data/estimates/formula-hypotheses.json',import.meta.url))).complexPoints;
 const formula=structuredClone(defaults);formula.quantities.shapes['Сложная много посадок']=[];
 for(const p of [...points,...fixture.estimates.map(e=>({area:e.area,static:e.heads[2]}))])assert.equal(lawnQuantities({...fixture.commonInput,lawnAreaSotka:p.area},formula).staticNozzles,p.static,'static formula '+p.area);
 const old=structuredClone(defaults);old.calculationRevision=7;old.extrapolation.complexShape.staticOffset=8;old.extrapolation.complexShape.staticAreaStep=12;
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(b=>![38,39].includes(b.from));
 old.equipmentRules.pump.premium=old.equipmentRules.pump.premium.filter(b=>![38,39].includes(b.from));
 old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(p=>![35,38,39,40].includes(p.area));
 old.products[0].name='Custom';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.deepEqual(validateSettings(migrated),[]);assert.equal(migrated.products[0].basePrice,12345);assert.equal(migrated.products[0].name,'Custom');assert.equal(old.calculationRevision,7);
 for(const e of fixture.estimates)assert.deepEqual(check(e,migrated).differences,[]);
 const previous=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-06-standard-boundaries.json',import.meta.url))).estimates.find(e=>e.area===35);
 const previousInput={...fixture.commonInput,lawnAreaSotka:35};
 assert.equal(calculateEstimate(previousInput,migrated).quantities.mainLength,550);
 assert.equal(calculateEstimate(previousInput,migrated).total,previous.total);
 assert.equal(migrated.extrapolation.layoutAnchors.find(p=>p.area===40).mainMeters,600);
 const custom=structuredClone(old);custom.extrapolation.complexShape.staticOffset=7;custom.extrapolation.layoutAnchors.push({area:38,mainMeters:650,outlets:10});custom.extrapolation.layoutAnchors.sort((a,b)=>a.area-b.area);custom.equipmentRules.pump.premium.push({from:38,to:39,quantity:2,productId:custom.equipmentRules.pump.premium[0].productId});
 const kept=upgradeSettings(custom);assert.equal(kept.extrapolation.complexShape.staticOffset,7);assert.equal(kept.extrapolation.complexShape.staticAreaStep,12);assert.equal(kept.extrapolation.layoutAnchors.find(p=>p.area===38).outlets,10);assert.equal(kept.equipmentRules.pump.premium.find(b=>b.from===38).quantity,2);
 console.log(JSON.stringify({status:'PASS',estimates:2,productRows:64,sectionTotals:14,results:results.map(({id,predictedTotal,difference})=>({id,total:predictedTotal,difference})),staticFormula:'Cs * max(0,ceil((A-9)/15)); all loaded complex-shape points checked without explicit rows',migration:'PASS; custom edits retained',note:'New static counts distinguish predeclared candidates; other corrected fields are calibration'},null,2));
}
