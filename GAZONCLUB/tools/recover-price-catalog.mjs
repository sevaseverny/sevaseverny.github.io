import fs from 'node:fs';
import path from 'node:path';
const workspace=process.argv[2];
const es=JSON.parse(fs.readFileSync(path.join(workspace,'data/estimates/line-items.json'))).estimates;
const rates={RUB:1,USD:78.9615,EUR:90.9698};
const fixed=new Set(['Комплект фитингов','Фильтр 1"','Шаровой кран 1"ВВ','Клапанный бокс Юниор','Комплект подключения гидранта','Поплавковый клапан']);
const map=new Map();
for(const e of es)for(const s of e.sections)for(const p of s.products){
 const item=map.get(p.name)??{name:p.name,country:p.country,min:0,max:Infinity,sources:[]};
 item.min=Math.max(item.min,p.displayedUnitPrice-.5,(p.displayedAmount-.5)/p.quantity);
 item.max=Math.min(item.max,p.displayedUnitPrice+.5,(p.displayedAmount+.5)/p.quantity);
 item.sources.push({source:p.source,page:p.page,quantity:p.quantity,amount:p.displayedAmount});map.set(p.name,item);
}
const items=[...map.values()].map(p=>{
 const currency=p.country==='Россия'||fixed.has(p.name)?'RUB':p.country==='США'?'USD':'EUR';
 const value=(p.min+p.max)/2;
 const basePrice=Math.round(value/rates[currency]*(currency==='RUB'?1:100))/(currency==='RUB'?1:100);
 const unitPrice=basePrice*rates[currency];
 return {...p,currency,basePrice,unitPrice,intervalMatches:unitPrice>=p.min&&unitPrice<p.max};
});
// Where a rounded one-unit price admits two foreign-cent prices, select a
// shared catalog value by all subtotal constraints, never a per-estimate patch.
const catalogScore=()=>{
 const lookup=new Map(items.map(i=>[i.name,i.unitPrice]));let score=0;
 for(const e of es){let total=0;for(const s of e.sections){const raw=s.products.reduce((sum,p)=>sum+lookup.get(p.name)*p.quantity,0)*(1-s.discountPercent/100);score+=Math.abs(Math.round(raw)-s.total.value);total+=raw;}score+=Math.abs(Math.round(total)-e.materialsTotal);}
 return score;
};
for(let pass=0;pass<3;pass++){
 let changed=false;
 for(const item of items){if(item.currency==='RUB')continue;
  let best=catalogScore(),selected=item.basePrice;const original=item.basePrice;
  const lo=Math.ceil(item.min/rates[item.currency]*100),hi=Math.ceil(item.max/rates[item.currency]*100)-1;
  for(let cents=lo;cents<=hi;cents++){
   item.basePrice=cents/100;item.unitPrice=item.basePrice*rates[item.currency];const score=catalogScore();
   if(score<best){best=score;selected=item.basePrice;}
  }
  item.basePrice=selected;item.unitPrice=selected*rates[item.currency];
  if(selected!==original){item.selectionNote='Ambiguous rounded unit price resolved against shared section/material constraints';changed=true;}
 }
 if(!changed)break;
}
const prices=new Map(items.map(i=>[i.name,i.unitPrice]));
const rowMismatches=[],sectionMismatches=[],materialMismatches=[];
for(const e of es){let total=0;for(const s of e.sections){let subtotal=0;for(const p of s.products){const price=prices.get(p.name);subtotal+=price*p.quantity;if(Math.round(price*p.quantity)!==p.displayedAmount)rowMismatches.push({source:p.source,page:p.page,name:p.name,predicted:Math.round(price*p.quantity),observed:p.displayedAmount});}const discounted=subtotal*(1-s.discountPercent/100);total+=discounted;if(Math.round(discounted)!==s.total.value)sectionMismatches.push({source:e.source,section:s.name,predicted:Math.round(discounted),observed:s.total.value});}if(Math.round(total)!==e.materialsTotal)materialMismatches.push({source:e.source,predicted:Math.round(total),observed:e.materialsTotal});}
const report={rates,rateStatus:'Inferred hypothesis: shared rates and cent-denominated import prices. Not independently verified exchange-rate source.',items,rowMismatches,sectionMismatches,materialMismatches};
fs.writeFileSync(path.join(workspace,'data/estimates/price-recovery.json'),JSON.stringify(report,null,2)+'\n');
const catalog={schemaVersion:1,rates,rateStatus:report.rateStatus,items:items.map(({name,currency,basePrice})=>({name,currency,basePrice}))};
fs.writeFileSync(path.join(workspace,'model/price-catalog.json'),JSON.stringify(catalog,null,2)+'\n');
console.log(JSON.stringify({items:items.length,intervalMismatches:items.filter(i=>!i.intervalMatches),rowMismatches,sectionMismatches,materialMismatches},null,2));
