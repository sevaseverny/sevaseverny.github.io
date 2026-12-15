import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};

const plants=Object.keys(defaults.quantities.drip.plantingTypes);
const shapes=['Простая прямоугольная',...Object.keys(defaults.quantities.shapes)];
const tanks=['Standard','Premium','Economy','отсутствует'];
const pumps=['Standard','Premium','отсутствует'];
const controls=['Классический пульт','Wi-fi пульт Smart System','Беспроводной пульт'];
const registry=JSON.parse(fs.readFileSync(new URL('../data/estimates/registry.json',import.meta.url))).estimates;
for(const entry of registry){const result=calculateEstimate(entry.configuration);assert.equal(result.total,entry.totals.total.value,entry.id);}
const saved=structuredClone(defaults);delete saved.extrapolation;saved.products[0].basePrice+=123;
const migrated=upgradeSettings(saved);assert(migrated.extrapolation.enabled);assert.equal(migrated.products[0].basePrice,saved.products[0].basePrice);
const input={lawnEnabled:true,lawnAreaSotka:15,plants:['Клумбы'],shape:'Сложная много посадок',tankTier:'Standard',pumpTier:'Standard',control:'Классический пульт'};
const customer=calculateEstimate(input);assert.equal(customer.gaps.length,0);assert.equal(customer.total,732869);
let checked=0;
for(let area=0;area<=50;area++)for(let mask=0;mask<32;mask++){
 if(!area&&!mask)continue;
 const selected=plants.filter((_,i)=>mask&(1<<i));
 for(const shape of shapes)for(const tankTier of tanks)for(const pumpTier of pumps)for(const control of controls){
  const config={lawnEnabled:area>0,lawnAreaSotka:area||null,plants:selected,shape,tankTier,pumpTier,control};
  const result=calculateEstimate(config);
  assert.equal(result.gaps.length,0,JSON.stringify(config));assert(Number.isFinite(result.total)&&result.total>0,JSON.stringify(config));
  assert.equal(result.total,Math.round(result.sections.reduce((sum,s)=>sum+s.rawAmount,0)+result.labor.total));
  checked++;
 }
}
const strict=structuredClone(defaults);strict.extrapolation.enabled=false;
assert.equal(calculateEstimate({...input,lawnAreaSotka:14},strict).total,null);
console.log(JSON.stringify({status:'PASS',archiveTotalsMatched:registry.length,combinationsChecked:checked,customer:{input,total:customer.total,assumptions:customer.assumptions},oldSettingsMigration:'preserves edits and enables estimation',note:'Coverage and archive consistency, not independent accuracy of extrapolation'},null,2));
