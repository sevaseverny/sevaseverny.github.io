import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
// Measured from three pages supplied in chat. Source PDF is not saved locally.
// Expected quantities and totals are test evidence only; never passed to core.
const input={lawnEnabled:true,lawnAreaSotka:15,plants:['Клумбы'],shape:'Сложная много посадок',tankTier:'Standard',pumpTier:'Standard',control:'Классический пульт'};
const r=calculateEstimate(input);
assert.equal(r.total,732869);assert.equal(r.materialsTotal,411369);assert.equal(r.labor.total,321500);
const totals=[50750,47400,52988,113569,34991,62783,34955,13933];
assert.deepEqual(r.sections.map(s=>s.displayedAmount),totals);
// Quantity and printed line-amount pairs in PDF section order.
const expected=[
 [[1,42400],[1,400],[1,2000],[1,1700],[1,1650],[2,2600]],
 [[1,29600],[1,6300],[1,6000],[1,5500]],
 [[6,20666],[1,12179],[1,26031],[1,0]],
 [[59,22735],[50,71697],[9,1940],[59,29816]],
 [[7,9100],[7,1210],[7,1560],[7,2433],[7,3133],[7,2165],[7,2706],[12,3275],[47,13297]],
 [[300,22500],[331.5,18233],[70,4550],[175,17500]],
 [[5,33545],[5,3250]],
 [[10,910],[50,7278],[6,928],[4,1390],[12,1365],[4,655],[50,1410],[4,593],[2,138]]
];
// The core groups controllers first and drip products by stable role order;
// compare independently of the presentation order, without ignoring any rows.
const sort=rows=>rows.map(([q,a])=>`${q}:${a}`).sort();
for(let i=0;i<expected.length;i++)assert.deepEqual(sort(r.sections[i].products.map(p=>[p.quantity,p.displayedAmount])),sort(expected[i]),r.sections[i].name);
assert.equal(r.quantities.lines,7);assert.equal(r.quantities.hydraulics.lawnLines,6);
assert.equal(r.quantities.heads.mp,50);assert.equal(r.quantities.heads.staticNozzles,9);
const old=structuredClone(defaults);delete old.calculationRevision;
old.products=old.products.filter(p=>!['tank-sl-2000','pump-aquario-220-10p'].includes(p.id));
old.quantities.shapes[input.shape]=old.quantities.shapes[input.shape].filter(b=>b.from!==15);
for(const type of ['tank','pump'])old.equipmentRules[type].standard=old.equipmentRules[type].standard.filter(b=>b.from!==15);
old.products[0].basePrice=12345;
const migrated=upgradeSettings(old);assert.equal(migrated.products[0].basePrice,12345);assert.equal(calculateEstimate(input,migrated).total,732869);
assert.equal(old.calculationRevision,undefined);
const custom=structuredClone(old);custom.equipmentRules.tank.standard.push({from:4,to:50,productId:custom.products[0].id,quantity:2});
assert.equal(upgradeSettings(custom).equipmentRules.tank.standard.find(b=>b.from===4).quantity,2);
console.log('PASS: 42 product quantities and row amounts; 8 sections; materials; labor; grand total 732869; old-browser migration; custom edits retained');
