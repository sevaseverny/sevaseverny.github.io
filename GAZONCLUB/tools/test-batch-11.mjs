import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calculateEstimate} from '../model/calculate-estimate.mjs';
import {upgradeSettings,validateSettings} from '../model/settings-validation.mjs';
import defaults from '../config/calculator-defaults.json' with {type:'json'};
// Reference quantities and amounts transcribed from the three supplied PDF pages.
const input={lawnEnabled:true,lawnAreaSotka:37,plants:['Открытые грядки'],shape:'Нестандартный рельеф',tankTier:'Premium',pumpTier:'Standard',control:'Беспроводной пульт'};
const sections=[
 ['Накопительные емкости',143350,[['R 2000',3,135000],['Врезка',1,400],['Комплект фитингов',1,2000],['Поплавковый',1,1700],['Фильтр',1,1650],['Шаровой',2,2600]]],
 ['Насосное оборудование',47400,[['AMH-220-10P',1,29600],['PRESSCONTROL',1,6300],['Защитный',1,6000],['Комплект обвязки',1,5500]]],
 ['Система управления',128782,[['PGV-101',14,48220],['для капельного',1,12179],['Node-600',2,63548],['Node-400',1,27561],['RAIN CLIK',1,0]]],
 ['Спринклерная система',272628,[['PROS-04',182,70130],['Сопло ротатор',98,140526],['Сопло статическое',84,18107],['Гибкая подводка',182,91974]]],
 ['Фитинги и короба',110715,[['Клапанный бокс',15,19500],['Муфта PN-16 32',15,3343],['Муфта PN-16 40',15,5936],['Тройник PN-16 32х32х32',15,6714],['Тройник PN-16 40х40х40',15,11776],['Угол PN-16 32х32',15,5799],['Угол PN-16 40х40',15,10029],['Угол PN-16 32х3/4',28,9297],['Тройник PN-16 32х3/4',154,57859]]],
 ['Трубы и электрокабель',168400,[['40мм',550,55000],['32мм',882,66150],['1,5мм²*2',150,9750],['1,5мм²*4',375,37500]]],
 ['Водяные розетки',52985,[['Водозаборная',8,53672],['подключения гидранта',8,5200]]],
 ['Капельный полив',23925,[['без капельниц',15,1365],['компенсированный',100,14555],['Тройник 16',12,1856],['Тройник 25',6,2085],['Угол 16',24,2729],['Угол 25',6,982],['Стойка',50,1410],['Кран со штуцером',8,1186],['Заглушка',6,415]]]
];
function compare(settings=defaults){
 const r=calculateEstimate(input,settings),differences=[];
 const eq=(label,actual,expected)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))differences.push({label,actual,expected});};
 eq('total',r.total,1525685);eq('materials',r.materialsTotal,948185);eq('labor',r.labor.total,577500);
 eq('heads',[r.quantities.heads.mp,r.quantities.heads.staticNozzles],[98,84]);eq('lines',r.quantities.lines,15);eq('main',r.quantities.mainLength,550);eq('branch',r.quantities.hydraulics.distributionPipe,882);eq('outlets',r.quantities.outlets,8);
 eq('section count',r.sections.length,sections.length);
 for(const [name,total,rows]of sections){const s=r.sections.find(s=>s.name===name);eq(name+' total',s?.displayedAmount,total);eq(name+' count',s?.products.length,rows.length);for(const [match,q,amount]of rows){const matches=s?.products.filter(p=>p.name.includes(match))??[];eq(name+' '+match+' matches',matches.length,1);eq(name+' '+match,matches.map(p=>[p.quantity,p.displayedAmount]),[[q,amount]]);}}
 eq('assembly',r.labor.tariffs.assembly,255000);eq('commissioning',r.labor.tariffs.commissioning,90000);eq('earth',r.labor.areaCosts.earthCost,185000);eq('travel days',r.labor.areaCosts.travelDays,10);
 return {input,expected:{total:1525685,materials:948185,labor:577500,sections},actual:r,differences};
}
if(process.argv[2]==='before'){
 const result=compare();fs.writeFileSync(new URL('../data/estimates/observations/batch-11-before.json',import.meta.url),JSON.stringify({date:'2026-12-15',note:'Independent prediction preserved before batch-11 calibration',result},null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({total:result.actual.total,differences:result.differences},null,2));
}else{
 assert.deepEqual(validateSettings(defaults),[]);assert.deepEqual(compare().differences,[]);
 const old=structuredClone(defaults);old.calculationRevision=10;
 old.quantities.shapes[input.shape]=old.quantities.shapes[input.shape].filter(b=>b.from!==37);
 old.equipmentRules.pump.standard=old.equipmentRules.pump.standard.filter(b=>b.from!==37);
 old.extrapolation.layoutAnchors=old.extrapolation.layoutAnchors.filter(b=>b.area!==37);
 old.products[0].basePrice=12345;old.products[0].name='Custom';
 const migrated=upgradeSettings(old);assert.deepEqual(validateSettings(migrated),[]);assert.deepEqual(compare(migrated).differences,[]);assert.equal(migrated.products[0].basePrice,12345);assert.equal(migrated.products[0].name,'Custom');assert.equal(old.calculationRevision,10);assert.deepEqual(upgradeSettings(migrated),migrated);
 const custom=structuredClone(old);custom.quantities.shapes[input.shape].push({from:36,to:38,rotors:0,mp:42,staticNozzles:24});custom.equipmentRules.pump.standard.push({from:36,to:38,productId:'pump-aquario-220-10p',quantity:2});custom.extrapolation.layoutAnchors.push({area:37,mainMeters:900,outlets:12});custom.extrapolation.layoutAnchors.sort((a,b)=>a.area-b.area);
 const kept=upgradeSettings(custom);assert.deepEqual(validateSettings(kept),[]);assert.equal(kept.quantities.shapes[input.shape].find(b=>b.from===36).mp,42);assert.equal(kept.equipmentRules.pump.standard.find(b=>b.from===36).quantity,2);assert.equal(kept.extrapolation.layoutAnchors.find(b=>b.area===37).mainMeters,900);
 console.log(JSON.stringify({status:'PASS',productRows:sections.reduce((n,s)=>n+s[2].length,0),sections:sections.length,total:1525685,migration:'PASS; custom rules and prices retained',note:'Post-calibration match at measured area 37, not validation of a universal terrain formula'},null,2));
}
