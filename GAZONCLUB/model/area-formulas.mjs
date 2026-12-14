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
  const row=settings.quantities.shapes[shape].find(b=>area>=b.from&&area<=b.to);
  if(!row)return {area,largeDiameter,status:'unresolved',issue:'Нет правила формы для этой площади: '+shape};
  return {area,rotors:row.rotors,mp:row.mp,staticNozzles:row.staticNozzles,largeDiameter,status:'configured-shape'};
 }
 return {area,rotors:area<settings.quantities.rotorMinArea?0:r.rotorsPerZone*Math.ceil(area/r.rotorAreaStep),mp:r.mpPerZone*Math.ceil(area/(r.mpAreaFactor*r.mpPerZone)),staticNozzles:r.staticPerZone*Math.max(0,Math.ceil((area-r.staticOffset)/r.staticAreaStep)),largeDiameter,status:'candidate-nonunique'};
}
function selectEquipment(type,area,tier,settings){
 if(tier==='отсутствует')return {products:[],status:'observed-absence'};
 const rows=settings.equipmentRules[type][String(tier).toLowerCase()];
 if(!rows)throw new Error('Unknown equipment tier: '+tier);
 const row=rows.find(r=>area>=r.from&&area<=r.to);
 if(!row)return {status:'unresolved',issue:`Нет правила ${type}/${tier} для площади ${area}`};
 const product=settings.products.find(p=>p.id===row.productId);
 if(!product||!product.active)return {status:'unresolved',issue:'Оборудование отсутствует или неактивно: '+row.productId};
 return {products:[{id:product.id,name:product.name,quantity:row.quantity}],status:'configured'};
}
export function tankSelection({area,tier},settings=defaultSettings){return selectEquipment('tank',area,tier,settings);}
export function pumpSelection({area,tier},settings=defaultSettings){return selectEquipment('pump',area,tier,settings);}
export function controllerSelection({lines,control},settings=defaultSettings){
 const rules=settings.equipmentRules.controllers;
 if(!Number.isInteger(lines)||lines<1||lines>rules.maxLines)return {status:'unresolved',issue:'Число линий вне диапазона подбора контроллера'};
 const type={'Классический пульт':'classic','Wi-fi пульт Smart System':'wifi','Беспроводной пульт':'wireless'}[control];
 if(!type)throw new Error('Unknown controller choice');
 const rows=[...rules[type]].sort((a,b)=>a.capacity-b.capacity),products=[];
 if(!rows.length)return {status:'unresolved',issue:'Таблица контроллеров не заполнена'};
 const add=(row,quantity)=>{const p=settings.products.find(p=>p.id===row.productId);products.push({id:p.id,name:p.name,quantity});};
 if(type==='classic'||type==='wifi'){
  const row=rows.find(r=>r.capacity>=lines);
  if(row)add(row,1);
  else if(type==='classic'&&rules.classicRepeat)add(rows.at(-1),Math.ceil(lines/rows.at(-1).capacity));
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
 return {products,status:'candidate-capacity-selection'};
}
