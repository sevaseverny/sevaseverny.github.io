import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
const reports=[8,9,10].flatMap(n=>JSON.parse(fs.readFileSync(new URL(`../data/estimates/observations/batch-${String(n).padStart(2,'0')}-before.json`,import.meta.url))).results);
const tank=n=>[[n,42400*n],[1,400],[1,2000],[1,1700],[1,1650],[2,2600]];
const pump=price=>[[1,price],[1,6300],[1,6000],[1,5500]];
// Independently transcribed quantity/row amounts from supplied PDF pages, not engine output.
const rows={
 7:[tank(1),pump(27450),[[4,13777],[1,27561],[1,0]],[[40,15413],[40,57358],[40,20214]],[[4,5200],[4,691],[4,892],[4,1390],[4,1790],[4,1237],[4,1546],[8,2183],[32,9053]],[[200,15000],[240,13200],[40,2600],[100,10000]],[[3,20127],[3,1950]]],
 9:[tank(1),pump(27450),[[5,17222],[1,27561],[1,17052],[1,0]],[[49,18881],[40,57358],[9,1940],[49,24762]],[[5,6500],[5,864],[5,1114],[5,1738],[5,2238],[5,1546],[5,1933],[10,2729],[39,11034]],[[200,15000],[271.5,14933],[50,3250],[125,12500]],[[4,26836],[4,2600]]],
 15:[tank(1),pump(29600),[[6,20666],[1,31774],[1,0]],[[59,22735],[50,71697],[9,1940],[59,29816]],[[6,7800],[6,1037],[6,1337],[6,2085],[6,2685],[6,1856],[6,2320],[12,3275],[47,13297]],[[300,22500],[331.5,18233],[60,3900],[150,15000]],[[5,33545],[5,3250]]],
 21:[tank(2),pump(29600),[[8,27554],[1,31774],[1,23347],[1,0]],[[110,42387],[98,140526],[12,2587],[110,55589]],[[8,10400],[8,1783],[8,3166],[8,3581],[8,6281],[8,3093],[8,5349],[16,5313],[94,35316]],[[400,40000],[630,47250],[80,5200],[200,20000]],[[6,40254],[6,3900]]],
 22:[tank(2),pump(29600),[[9,30999],[1,31774],[1,27561],[1,0]],[[124,47781],[112,160601],[12,2587],[124,62664]],[[9,11700],[9,2006],[9,3561],[9,4028],[9,7066],[9,3480],[9,6018],[18,5977],[106,39825]],[[400,40000],[714,53550],[90,5850],[225,22500]],[[6,40254],[6,3900]]]
};
rows[8]=rows[7];rows[10]=rows[9];rows[23]=structuredClone(rows[22]);rows[23][6]=[[7,46963],[7,4550]];
const sorted=v=>v.map(r=>JSON.stringify(r)).sort();
function check(record,s){
 const {input,expected:e}=record,r=calculateEstimate(input,s);
 const actual={total:r.total,materials:r.materialsTotal,labor:r.labor.total,mp:r.quantities.heads.mp,staticNozzles:r.quantities.heads.staticNozzles,lines:r.quantities.lines,branch:r.quantities.hydraulics.distributionPipe,main:r.quantities.mainLength,outlets:r.quantities.outlets};
 for(const [key,value]of Object.entries(actual))assert.equal(value,e[key],`${input.lawnAreaSotka} ${key}`);
 if(e.sections)assert.deepEqual(r.sections.map(s=>s.displayedAmount),e.sections);
 if(!input.plants.length){
  const expectedRows=rows[input.lawnAreaSotka];assert.equal(r.sections.length,expectedRows.length);
  r.sections.forEach((section,i)=>assert.deepEqual(sorted(section.products.map(p=>[p.quantity,p.displayedAmount])),sorted(expectedRows[i]),`${input.lawnAreaSotka} section ${section.name}`));
  assert(r.sections[0].products[0].name.includes('SL 2000'));
  assert(r.sections[1].products[0].name.includes(input.lawnAreaSotka<13?'AMH-150-9P':'AMH-220-10P'));
 }
 return {area:input.lawnAreaSotka,plants:input.plants.length,total:r.total};
}
assert.deepEqual(validateSettings(defaults),[]);
const results=reports.map(r=>check(r,defaults));
const old=structuredClone(defaults);old.calculationRevision=8;
const areas=[7,8,9,10,21,22,23];
old.quantities.shapes['Сложная много посадок']=old.quantities.shapes['Сложная много посадок'].filter(r=>!areas.includes(r.from));
for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(r=>!areas.includes(r.from));
old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(r=>![22,23].includes(r.area));
old.products[0].name='Custom name';old.products[0].basePrice=12345;
const migrated=upgradeSettings(old);assert.deepEqual(validateSettings(migrated),[]);
assert.equal(old.calculationRevision,8);assert.equal(migrated.calculationRevision,defaults.calculationRevision);assert.equal(migrated.products[0].name,'Custom name');assert.equal(migrated.products[0].basePrice,12345);
for(const r of reports)check(r,migrated);
assert.deepEqual(upgradeSettings(migrated),migrated);
const custom=structuredClone(old);
custom.quantities.shapes['Сложная много посадок'].push({from:7,to:10,rotors:0,mp:99,staticNozzles:18});
custom.equipmentRules.tank.standard.push({from:7,to:10,productId:'tank-sl-2000',quantity:3});
custom.extrapolation.layoutAnchors.push({area:22,mainMeters:900,outlets:20});
const kept=upgradeSettings(custom);assert.deepEqual(validateSettings(kept),[]);
assert.equal(kept.quantities.shapes['Сложная много посадок'].find(r=>r.from===7).mp,99);
assert.equal(kept.equipmentRules.tank.standard.find(r=>r.from===7).quantity,3);
assert.equal(kept.extrapolation.layoutAnchors.find(r=>r.area===22).outlets,20);
console.log(JSON.stringify({status:'PASS',estimates:results.length,referenceProductRows:reports.filter(r=>!r.input.plants.length).reduce((n,r)=>n+rows[r.input.lawnAreaSotka].flat().length,0),migration:'PASS; prices and custom ranges retained',results,note:'Post-calibration consistency. Only supplied reference points confirmed; no new universal formula claimed.'},null,2));
