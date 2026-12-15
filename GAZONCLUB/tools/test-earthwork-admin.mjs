import assert from 'node:assert/strict';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import {areaPolicy} from '../model/cost-formulas.mjs';
const old=structuredClone(defaults);old.calculationRevision=9;
old.thresholds.earthwork.bands=[{from:1,to:3,rate:10000},{from:4,to:4,rate:9000},{from:5,to:7,rate:null},{from:8,to:8,rate:9000},{from:9,to:20,rate:7000},{from:21,to:30,rate:6000},{from:31,to:50,rate:5000}];
const snapshot=JSON.stringify(old);
const migrated=upgradeSettings(old);
assert.equal(JSON.stringify(old),snapshot);
assert.deepEqual(migrated.thresholds.earthwork.bands,defaults.thresholds.earthwork.bands);
assert.equal(migrated.calculationRevision,defaults.calculationRevision);assert.deepEqual(validateSettings(migrated),[]);
for(let area=1;area<=50;area++){
 assert.equal(areaPolicy(area,old).earthCost,areaPolicy(area,migrated).earthCost,'Tariff changed on '+area);
 assert.equal(areaPolicy(area,migrated).earthCost,area*(area<=3?10000:area<=8?9000:area<=20?7000:area<=30?6000:5000));
}
for(const rate of [0,8500,9500]){
 const custom=structuredClone(old);custom.thresholds.earthwork.bands[2].rate=rate;
 const upgraded=upgradeSettings(custom);assert.deepEqual(upgraded.thresholds.earthwork,custom.thresholds.earthwork);assert.deepEqual(validateSettings(upgraded),[]);
}
const other=structuredClone(old);other.thresholds.earthwork.bands[0].rate=12345;other.labor.controllerSetup=22222;other.products[0].basePrice=54321;
const kept=upgradeSettings(other);assert.equal(kept.thresholds.earthwork.bands[0].rate,12345);assert.equal(kept.labor.controllerSetup,22222);assert.equal(kept.products[0].basePrice,54321);
const customFallback=structuredClone(old);customFallback.extrapolation.earthworkRate=8500;
assert.deepEqual(upgradeSettings(customFallback).thresholds.earthwork,customFallback.thresholds.earthwork);
assert.equal(areaPolicy(6,upgradeSettings(customFallback)).earthRate,8500);
const split=structuredClone(old);split.thresholds.earthwork.bands.splice(2,1,{from:5,to:6,rate:8500},{from:7,to:7,rate:9000});
assert.deepEqual(upgradeSettings(split).thresholds.earthwork,split.thresholds.earthwork);
assert.deepEqual(upgradeSettings(migrated),migrated);
console.log('PASS: five earthwork bands; all 50 area tariffs unchanged; old factory migration; custom and zero tariffs, split ranges, prices retained; migration idempotent');
