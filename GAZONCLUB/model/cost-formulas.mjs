import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};
import {workTariffs} from './component-formulas.mjs';

export function roundMoney(value,kind,settings=defaultSettings){
 const policy=settings.money,factor=10**policy[kind+'Decimals'];
 const rounded=policy.mode==='down'?Math.floor(value*factor):policy.mode==='up'?Math.ceil(value*factor):Math.round(value*factor);
 return rounded/factor;
}
export function areaPolicy(area,settings=defaultSettings){
 const scope=settings.thresholds.area;
 if(!Number.isInteger(area)||area<0||area>scope.max||(area>0&&(area<scope.min||(area-scope.min)%scope.step!==0)))throw new Error('Площадь вне настроенного диапазона');
 const issues=[],earth=settings.thresholds.earthwork.bands.find(b=>area>=b.from&&area<=b.to),travel=settings.thresholds.travel.bands.find(b=>area>=b.from&&area<=b.to);
 const earthRate=area===0?0:earth?.rate??(settings.extrapolation?.enabled?settings.extrapolation.earthworkRate:null);
 if(earthRate===null)issues.push('Не установлен тариф земли для '+area+' соток');
 if(!travel)issues.push('Не установлена доставка рабочих для '+area+' соток');
 const threshold=settings.thresholds.discounts,stage=area>=threshold.secondFromArea?'secondPercent':area>=threshold.firstFromArea?'firstPercent':null;
 const percent=group=>stage?settings.discounts.groups[group][stage]:0;
 return {earthRate,earthCost:earthRate===null?null:area*earthRate,travelDays:travel?.days??null,travelRate:travel?.dayRate??null,travelCost:travel?travel.days*travel.dayRate:null,mainDiscount:percent('mainEquipment'),secondaryDiscount:percent('dripAndOutlets'),issues};
}
export function laborCost({area,lines,hasTank,hasPump},settings=defaultSettings){
 const areaCosts=areaPolicy(area,settings),tariffs=workTariffs({lines,hasTank,hasPump},settings);
 const consumables=area>0?settings.labor.consumablesWithLawn:settings.labor.consumablesWithoutLawn;
 if(areaCosts.issues.length)return {total:null,tariffs,areaCosts,consumables,issues:areaCosts.issues};
 return {total:roundMoney(Object.values(tariffs).reduce((s,n)=>s+n,0)+areaCosts.earthCost+areaCosts.travelCost+consumables,'total',settings),tariffs,areaCosts,consumables,issues:[]};
}
export function sectionDiscount(section,area,settings=defaultSettings){
 const group=settings.discounts.sectionGroups[section];if(!group||group==='none')return 0;
 const t=settings.thresholds.discounts,stage=area>=t.secondFromArea?'secondPercent':area>=t.firstFromArea?'firstPercent':null;
 return stage?settings.discounts.groups[group][stage]:0;
}
export function fittingItems({lines,lawnLines,heads,largeDiameter},settings=defaultSettings){
 const role=settings.productRoles[largeDiameter?'large':'small'],q=settings.quantities.fittings;
 const result=[],add=(id,quantity)=>{const p=settings.products.find(p=>p.id===id);if(!p)throw new Error('Нет товара '+id);result.push({id,name:p.name,quantity});};
 add(settings.productRoles.box,lines*settings.quantities.infrastructure.boxPerLine);
 for(const prefix of ['coupling','tee','elbow'])for(const end of ['Branch','Main'])add(role[prefix+end],lines*q[{coupling:'couplingsPerLine',tee:'teesPerLine',elbow:'elbowsPerLine'}[prefix]]);
 if(lawnLines>0){add(role.headElbow,q.endpointsPerLawnLine*lawnLines);add(role.headTee,Math.max(0,heads*q.connectionsPerHead-q.endpointsPerLawnLine*lawnLines));}
 return result;
}
export function lawnFittings(input,settings=defaultSettings){
 const result={};for(const p of fittingItems(input,settings))result[p.name]=(result[p.name]??0)+p.quantity;return result;
}
export function priceSections(sections,catalog,area){
 const settings=catalog.products?catalog:defaultSettings,sourceItems=catalog.items??catalog.products;
 const items=new Map(sourceItems.map(i=>[i.name,i])),ids=new Map(sourceItems.filter(i=>i.id).map(i=>[i.id,i]));let rawTotal=0;
 const priced=sections.map(section=>{
  const products=section.products.map(({id,name,quantity})=>{
   const item=id?ids.get(id):items.get(name);if(!item)throw new Error('Нет товара: '+name);if(item.active===false)throw new Error('Товар выключен: '+name);
   const rate=item.currency==='RUB'?1:(catalog.rates[item.currency]?.value??catalog.rates[item.currency]),rawUnitPrice=item.basePrice*rate;
   return {id:item.id,name:item.name,quantity,rawUnitPrice,rawAmount:quantity*rawUnitPrice,displayedUnitPrice:roundMoney(rawUnitPrice,'unit',settings),displayedAmount:roundMoney(quantity*rawUnitPrice,'row',settings)};
  });
  const discountPercent=sectionDiscount(section.name,area,settings),rawAmount=products.reduce((s,p)=>s+p.rawAmount,0)*(1-discountPercent/100);rawTotal+=rawAmount;
  return {name:section.name,products,discountPercent,rawAmount,displayedAmount:roundMoney(rawAmount,'section',settings)};
 });
 return {sections:priced,rawTotal,total:roundMoney(rawTotal,'total',settings)};
}
