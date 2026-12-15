import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};

// Candidate reconstruction. All business constants come from settings.
export function lawnQuantities({lawnEnabled,lawnAreaSotka,shape},settings=defaultSettings){
 if(!lawnEnabled)return {area:0,rotors:0,mp:0,staticNozzles:0,largeDiameter:false,status:'observed-no-lawn'};
 const area=lawnAreaSotka,scope=settings.thresholds.area;
 if(!Number.isInteger(area)||area<scope.min||area>scope.max||((area-scope.min)%scope.step)!==0)throw new Error('Площадь вне настроенного диапазона');
 if(!['Простая прямоугольная',...Object.keys(settings.quantities.shapes)].includes(shape))throw new Error('Unknown plot shape');
 const largeDiameter=area>=settings.thresholds.sprinklerDiameter.largeMinArea;
 const r=settings.quantities.sprinklers[largeDiameter?'large':'small'];
 if(shape!=='Простая прямоугольная'){
  const rows=settings.quantities.shapes[shape];
  const row=rows.find(b=>area>=b.from&&area<=b.to);
  if(!row){
   if(!settings.extrapolation?.enabled)return {area,largeDiameter,status:'unresolved',issue:'Нет правила формы для этой площади: '+shape};
   const complex=settings.extrapolation.complexShape;
   if(shape==='Сложная много посадок'&&complex){
    // Zone-sized steps, fitted to 2, 8, 14, 15, 16 and 17 sotka.
    // Capacity changes with diameter; never interpolate across that boundary.
    return {area,largeDiameter,rotors:0,mp:r.mpPerZone*(Math.floor(area/complex.mpAreaStep)+complex.mpZoneOffset),staticNozzles:r.staticPerZone*Math.max(0,Math.ceil((area-complex.staticOffset)/complex.staticAreaStep)),status:'candidate-shape-formula'};
   }
   const terrain=settings.extrapolation.terrainShape;
   if(shape==='Нестандартный рельеф'&&terrain){
    const zones=Math.ceil(area/terrain.areaStep);
    return {area,largeDiameter,rotors:0,mp:r.mpPerZone*(Math.ceil(area/(terrain.mpAreaStep??terrain.areaStep))+(largeDiameter?terrain.largeExtraMpZones:0)),staticNozzles:r.staticPerZone*zones,status:'candidate-shape-formula'};
   }
   if(!rows.length)return {area,largeDiameter,status:'unresolved',issue:'Нет правила формы для этой площади: '+shape};
   const sorted=[...rows].sort((a,b)=>a.from-b.from);
   const lower=sorted.filter(b=>b.to<area).at(-1),upper=sorted.find(b=>b.from>area);
   if(lower&&upper){
    const fraction=(area-lower.to)/(upper.from-lower.to);
    const count=key=>Math.max(0,Math.ceil(lower[key]+fraction*(upper[key]-lower[key])-1e-9));
    return {area,largeDiameter,rotors:count('rotors'),mp:count('mp'),staticNozzles:count('staticNozzles'),status:'extrapolated'};
   }
   const anchor=lower??upper;
   const referenceArea=lower?anchor.to:anchor.from;
   const scale=(area/referenceArea)**settings.extrapolation.shapeScalePower;
   return {area,largeDiameter,rotors:Math.ceil(anchor.rotors*scale),mp:Math.ceil(anchor.mp*scale),staticNozzles:Math.ceil(anchor.staticNozzles*scale),status:'extrapolated'};
  }
  return {area,rotors:row.rotors,mp:row.mp,staticNozzles:row.staticNozzles,largeDiameter,status:'configured-shape'};
 }
 return {area,rotors:area<settings.quantities.rotorMinArea?0:r.rotorsPerZone*Math.ceil(area/r.rotorAreaStep),mp:r.mpPerZone*Math.ceil(area/(r.mpAreaFactor*r.mpPerZone)),staticNozzles:r.staticPerZone*Math.max(0,Math.ceil((area-r.staticOffset)/r.staticAreaStep)),largeDiameter,status:'candidate-nonunique'};
}
function selectEquipment(type,area,tier,settings){
 if(tier==='отсутствует')return {products:[],status:'observed-absence'};
 const rows=settings.equipmentRules[type][String(tier).toLowerCase()];
 if(!rows)throw new Error('Unknown equipment tier: '+tier);
 const confirmed=rows.find(r=>area>=r.from&&area<=r.to);
 const row=confirmed??(settings.extrapolation?.enabled?settings.extrapolation.equipment[type]?.[String(tier).toLowerCase()]?.find(r=>area>=r.from&&area<=r.to):null);
 if(!row)return {status:'unresolved',issue:`Нет правила ${type}/${tier} для площади ${area}`};
 const product=settings.products.find(p=>p.id===row.productId);
 if(!product||!product.active)return {status:'unresolved',issue:'Оборудование отсутствует или неактивно: '+row.productId};
 return {products:[{id:product.id,name:product.name,quantity:row.quantity}],status:confirmed?'configured':'extrapolated'};
}
export function tankSelection({area,tier},settings=defaultSettings){return selectEquipment('tank',area,tier,settings);}
export function pumpSelection({area,tier},settings=defaultSettings){return selectEquipment('pump',area,tier,settings);}
export function controllerSelection({lines,control},settings=defaultSettings){
 const rules=settings.equipmentRules.controllers;
 if(!Number.isInteger(lines)||lines<1||lines>(settings.extrapolation?.enabled?Math.max(rules.maxLines,settings.extrapolation.maxLines):rules.maxLines))return {status:'unresolved',issue:'Число линий вне диапазона подбора контроллера'};
 const type={'Классический пульт':'classic','Wi-fi пульт Smart System':'wifi','Беспроводной пульт':'wireless'}[control];
 if(!type)throw new Error('Unknown controller choice');
 const rows=[...rules[type]].sort((a,b)=>a.capacity-b.capacity),products=[];
 if(!rows.length)return {status:'unresolved',issue:'Таблица контроллеров не заполнена'};
 const add=(row,quantity)=>{const p=settings.products.find(p=>p.id===row.productId);products.push({id:p.id,name:p.name,quantity});};
 if(type==='classic'||type==='wifi'){
  const row=rows.find(r=>r.capacity>=lines);
  if(row)add(row,1);
  else if(type==='classic'&&rules.classicRepeat||type==='wifi'&&settings.extrapolation?.enabled&&settings.extrapolation.wifiRepeat){
   const biggest=rows.at(-1),whole=Math.floor(lines/biggest.capacity),remainder=lines%biggest.capacity;
   if(type==='classic'){
    const count=Math.ceil(lines/biggest.capacity);
    add(rules.classicBalancedRepeat?rows.find(r=>r.capacity*count>=lines):biggest,count);
   }
   else{if(whole)add(biggest,whole);if(remainder)add(rows.find(r=>r.capacity>=remainder),1);}
  }
  else return {status:'unresolved',issue:'Нет контроллера для требуемого числа линий'};
 }else{
  const biggest=rows.at(-1),whole=Math.floor(lines/biggest.capacity),remainder=lines%biggest.capacity;
  if(whole)add(biggest,whole);
  if(remainder){
   if(lines<=rules.wirelessSplitUpTo&&rules.wirelessSplitRemainders.includes(remainder)){
    const first=rows.filter(r=>r.capacity<remainder).at(-1),second=first&&rows.find(r=>r.capacity>=remainder-first.capacity);
    if(!first||!second)return {status:'unresolved',issue:'Не удалось разбить линии между беспроводными пультами'};
    add(first,1);add(second,1);
   }else add(rows.find(r=>r.capacity>=remainder),1);
  }
 }
 return {products,status:type==='wifi'&&lines>rows.at(-1).capacity?'extrapolated':'candidate-capacity-selection'};
}

// Piecewise interpolation of measured quantities, not stored estimate totals.
export function extrapolatedLayout(area,settings=defaultSettings){
 const policy=settings.extrapolation;if(!policy?.enabled)return null;
 const points=policy.layoutAnchors;
 let right=points.findIndex(p=>p.area>=area);
 let a,b;
 if(right===0){a=points[0];b=points[1];}
 else if(right<0){a=points.at(-2);b=points.at(-1);}
 else{a=points[right-1];b=points[right];}
 const fraction=(area-a.area)/(b.area-a.area);
 const interpolate=key=>a[key]+fraction*(b[key]-a[key]);
 const round=settings.quantities.layout.mainRoundTo;
 return {mainLength:Math.max(0,round*Math.ceil((interpolate('mainMeters')-1e-9)/round)),outlets:Math.max(0,Math.ceil(interpolate('outlets')-1e-9))};
}
