import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const fixture=JSON.parse(fs.readFileSync(new URL('../data/estimates/observations/batch-06-standard-boundaries.json',import.meta.url)));
const input=e=>({...fixture.commonInput,lawnAreaSotka:e.area,tankTier:e.tier,pumpTier:e.tier});
const sections=e=>e.sections??fixture.estimates.find(a=>a.id===e.sameSectionsAs).sections.map(s=>s[0]===e.pipeSection[0]?e.pipeSection:s);
const sort=rows=>rows.map(r=>JSON.stringify(r)).sort();
function check(e,settings=defaults){
 const r=calculateEstimate(input(e),settings),differences=[];
 const compare=(label,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))differences.push({label,actual,expected});};
 compare('heads',['rotors','mp','staticNozzles'].map(k=>r.quantities.heads[k]),e.heads);
 for(const [k,v]of Object.entries({lines:r.quantities.lines,mainLength:r.quantities.mainLength,branchLength:r.quantities.hydraulics.distributionPipe,outlets:r.quantities.outlets,materials:r.materialsTotal,labor:r.labor.total,total:r.total}))compare(k,v,e[k]);
 compare('section count',r.sections.length,sections(e).length);
 for(const [name,total,rows]of sections(e)){const a=r.sections.find(s=>s.name===name);compare(name+' total',a?.displayedAmount,total);compare(name+' rows',sort(a?.products.map(p=>[p.quantity,p.displayedAmount])??[]),sort(rows));}
 return {id:e.id,input:input(e),predictedTotal:r.total,expectedTotal:e.total,difference:r.total-e.total,differences};
}
const results=fixture.estimates.map(e=>check(e));
if(process.argv[2]==='before'){
 fs.writeFileSync(new URL('../data/estimates/observations/batch-06-before.json',import.meta.url),JSON.stringify({note:'Predictions before batch-06 changes',results},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(results.map(({id,predictedTotal,expectedTotal,difference})=>({id,predictedTotal,expectedTotal,difference})),null,2));
}else{
 assert(results.every(r=>!r.differences.length),JSON.stringify(results.filter(r=>r.differences.length),null,2));
 const old=structuredClone(defaults);old.calculationRevision=6;
 for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(r=>![17,18,25].includes(r.from));
 old.equipmentRules.pump.premium=old.equipmentRules.pump.premium.filter(r=>r.from!==35);
 old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(r=>![24,35].includes(r.from));
 old.products[0].name='Custom name';old.products[0].basePrice=12345;
 const migrated=upgradeSettings(old);assert.equal(old.calculationRevision,6);assert.equal(migrated.products[0].name,'Custom name');assert.equal(migrated.products[0].basePrice,12345);assert.deepEqual(validateSettings(migrated),[]);
 for(const e of fixture.estimates)assert.deepEqual(check(e,migrated).differences,[],e.id+' migration');
 const custom=structuredClone(old);custom.equipmentRules.tank.standard.push({from:17,to:18,quantity:2,productId:'tank-sl-2000'});custom.quantities.shapes['Сложная много посадок'].push({from:24,to:24,rotors:0,mp:126,staticNozzles:24});
 const kept=upgradeSettings(custom);assert.equal(kept.equipmentRules.tank.standard.find(r=>r.from===17).quantity,2);assert.equal(kept.quantities.shapes['Сложная много посадок'].find(r=>r.from===24).mp,126);
 console.log(JSON.stringify({status:'PASS',estimates:results.length,productRows:fixture.estimates.reduce((n,e)=>n+sections(e).reduce((n,s)=>n+s[2].length,0),0),sectionTotals:fixture.estimates.reduce((n,e)=>n+sections(e).length,0),results:results.map(({id,predictedTotal,difference})=>({id,total:predictedTotal,difference})),migration:'PASS; custom values preserved',note:'Post-calibration consistency, not universal formula validation'},null,2));
}
