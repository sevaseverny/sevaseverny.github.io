import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};

export function upgradeSettings(source){
 if(!source||typeof source!=='object')return source;
 if(source.formulaVersion!==undefined){
  // Older browser saves keep their edited values; only the new policy is added.
  if(source.formulaVersion===2){
   if(source.calculationRevision===defaultSettings.calculationRevision&&Object.hasOwn(source,'extrapolation'))return source;
   const next=structuredClone(source);
   if(!Object.hasOwn(next,'extrapolation'))next.extrapolation=structuredClone(defaultSettings.extrapolation);
   if(!next.calculationRevision){
    // Add newly measured 15-sotka rules only into missing ranges. Never
    // overwrite a custom price, product or explicitly assigned area band.
    if(Array.isArray(next.products))for(const id of ['tank-sl-2000','pump-aquario-220-10p'])if(!next.products.some(p=>p.id===id))next.products.push(structuredClone(defaultSettings.products.find(p=>p.id===id)));
    const shape=next.quantities?.shapes?.['Сложная много посадок'];
    if(Array.isArray(shape)&&!shape.some(b=>b.from<=15&&b.to>=15))shape.push(structuredClone(defaultSettings.quantities.shapes['Сложная много посадок'].find(b=>b.from===15)));
    for(const type of ['tank','pump']){const rows=next.equipmentRules?.[type]?.standard;if(Array.isArray(rows)&&!rows.some(b=>b.from<=15&&b.to>=15))rows.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===15)));}
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<2){
    if(!Object.hasOwn(next.extrapolation,'complexShape'))next.extrapolation.complexShape=structuredClone(defaultSettings.extrapolation.complexShape);
    const terrain=next.quantities?.shapes?.['Нестандартный рельеф'];
    if(Array.isArray(terrain)&&!terrain.some(b=>b.from<=8&&b.to>=8))terrain.push(structuredClone(defaultSettings.quantities.shapes['Нестандартный рельеф'].find(b=>b.from===8)));
    const anchors=next.extrapolation.layoutAnchors;
    if(Array.isArray(anchors)&&!anchors.some(p=>p.area===14)){anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===14)));anchors.sort((a,b)=>a.area-b.area);}
    const pumps=next.equipmentRules?.pump?.premium;
    if(Array.isArray(pumps)&&!pumps.some(b=>b.from<=14&&b.to>=14)){const factory=defaultSettings.equipmentRules.pump.premium.find(b=>b.from<=14&&b.to>=14);pumps.push({...structuredClone(factory),from:14,to:14});pumps.sort((a,b)=>a.from-b.from);}
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<3){
    for(const [name,area]of [['Сложная много посадок',12],['Нестандартный рельеф',15],['Нестандартный рельеф',17]]){
     const rows=next.quantities?.shapes?.[name];
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.quantities.shapes[name].find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
    }
    const anchors=next.extrapolation.layoutAnchors;
    if(Array.isArray(anchors)&&!anchors.some(p=>p.area===12)){anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===12)));anchors.sort((a,b)=>a.area-b.area);}
    for(const type of ['tank','pump'])for(const area of [12,14,16]){
     const rows=next.equipmentRules?.[type]?.standard;
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<4){
    if(!Object.hasOwn(next.extrapolation,'terrainShape'))next.extrapolation.terrainShape=structuredClone(defaultSettings.extrapolation.terrainShape);
    const rows=next.quantities?.shapes?.['Сложная много посадок'];
    if(Array.isArray(rows)&&!rows.some(b=>b.from<=50&&b.to>=50)){rows.push(structuredClone(defaultSettings.quantities.shapes['Сложная много посадок'].find(b=>b.from===50)));rows.sort((a,b)=>a.from-b.from);}
    const anchors=next.extrapolation.layoutAnchors;
    if(Array.isArray(anchors)&&!anchors.some(p=>p.area===13)){anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===13)));anchors.sort((a,b)=>a.area-b.area);}
    for(const type of ['tank','pump']){
     const bands=next.equipmentRules?.[type]?.standard;
     if(Array.isArray(bands)&&!bands.some(b=>b.from<=13&&b.to>=13)){bands.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===13)));bands.sort((a,b)=>a.from-b.from);}
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<5){
    const id='controller-phc-2401';
    if(Array.isArray(next.products)&&!next.products.some(p=>p.id===id))next.products.push(structuredClone(defaultSettings.products.find(p=>p.id===id)));
    const wifi=next.equipmentRules?.controllers?.wifi;
    if(Array.isArray(wifi)&&!wifi.some(b=>b.capacity===24)){wifi.push({capacity:24,productId:id});wifi.sort((a,b)=>a.capacity-b.capacity);}
    for(const [name,area]of [['Сложная много посадок',49],['Нестандартный рельеф',16]]){
     const rows=next.quantities?.shapes?.[name];
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.quantities.shapes[name].find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
    }
    for(const type of ['tank','pump']){
     const rows=next.equipmentRules?.[type]?.standard;
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=30&&b.to>=30)){rows.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===30)));rows.sort((a,b)=>a.from-b.from);}
    }
    const thuja=next.quantities?.drip?.plantingTypes?.['Туи вдоль забора'];
    if(thuja&&!Object.hasOwn(thuja,'compensatedHoseWithoutLawn'))thuja.compensatedHoseWithoutLawn=defaultSettings.quantities.drip.plantingTypes['Туи вдоль забора'].compensatedHoseWithoutLawn;
    const allowed=next.quantities?.noLawnAllowed;
    if(Array.isArray(allowed)&&!allowed.includes('Туи вдоль забора'))allowed.push('Туи вдоль забора');
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<6){
    const terrain=next.extrapolation.terrainShape;
    // Upgrade the exact previous factory formula, not a user-edited formula.
    if(terrain&&terrain.areaStep===6&&terrain.largeExtraMpZones===1&&!Object.hasOwn(terrain,'mpAreaStep')){
     terrain.mpAreaStep=defaultSettings.extrapolation.terrainShape.mpAreaStep;
     terrain.largeExtraMpZones=defaultSettings.extrapolation.terrainShape.largeExtraMpZones;
    }
    const controllers=next.equipmentRules?.controllers;
    if(controllers&&!Object.hasOwn(controllers,'classicBalancedRepeat'))controllers.classicBalancedRepeat=defaultSettings.equipmentRules.controllers.classicBalancedRepeat;
    for(const area of [19,20]){
     const shapes=next.quantities?.shapes?.['Сложная много посадок'];
     if(Array.isArray(shapes)&&!shapes.some(b=>b.from<=area&&b.to>=area)){shapes.push(structuredClone(defaultSettings.quantities.shapes['Сложная много посадок'].find(b=>b.from===area)));shapes.sort((a,b)=>a.from-b.from);}
     for(const type of ['tank','pump']){
      const rows=next.equipmentRules?.[type]?.standard;
      if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
     }
    }
    const pumps=next.equipmentRules?.pump?.premium;
    if(Array.isArray(pumps)&&!pumps.some(b=>b.from<=40&&b.to>=40)){pumps.push(structuredClone(defaultSettings.equipmentRules.pump.premium.find(b=>b.from===40)));pumps.sort((a,b)=>a.from-b.from);}
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<7){
    for(const area of [17,18,25])for(const type of ['tank','pump']){
     const rows=next.equipmentRules?.[type]?.standard;
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.equipmentRules[type].standard.find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
    }
    for(const area of [24,35]){
     const rows=next.quantities?.shapes?.['Сложная много посадок'];
     if(Array.isArray(rows)&&!rows.some(b=>b.from<=area&&b.to>=area)){rows.push(structuredClone(defaultSettings.quantities.shapes['Сложная много посадок'].find(b=>b.from===area)));rows.sort((a,b)=>a.from-b.from);}
    }
    const pumps=next.equipmentRules?.pump?.premium;
    if(Array.isArray(pumps)&&!pumps.some(b=>b.from<=35&&b.to>=35)){pumps.push(structuredClone(defaultSettings.equipmentRules.pump.premium.find(b=>b.from===35)));pumps.sort((a,b)=>a.from-b.from);}
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<8){
    const complex=next.extrapolation.complexShape;
    if(complex&&complex.staticOffset===8&&complex.staticAreaStep===12){
     complex.staticOffset=defaultSettings.extrapolation.complexShape.staticOffset;
     complex.staticAreaStep=defaultSettings.extrapolation.complexShape.staticAreaStep;
    }
    for(const area of [38,39]){
     const shapes=next.quantities?.shapes?.['Сложная много посадок'];
     if(Array.isArray(shapes)&&!shapes.some(b=>b.from<=area&&b.to>=area)){shapes.push(structuredClone(defaultSettings.quantities.shapes['Сложная много посадок'].find(b=>b.from===area)));shapes.sort((a,b)=>a.from-b.from);}
     const pumps=next.equipmentRules?.pump?.premium;
     if(Array.isArray(pumps)&&!pumps.some(b=>b.from<=area&&b.to>=area)){pumps.push(structuredClone(defaultSettings.equipmentRules.pump.premium.find(b=>b.from===area)));pumps.sort((a,b)=>a.from-b.from);}
     const anchors=next.extrapolation.layoutAnchors;
     if(Array.isArray(anchors)&&!anchors.some(p=>p.area===area)){anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===area)));anchors.sort((a,b)=>a.area-b.area);}
    }
    for(const area of [35,40]){
     const anchors=next.extrapolation.layoutAnchors;
     if(Array.isArray(anchors)&&!anchors.some(p=>p.area===area)){anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===area)));anchors.sort((a,b)=>a.area-b.area);}
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<9){
    // Only fill missing measured ranges; preserve explicitly edited rules and prices.
    const addMissing=(rows,factory,predicate)=>{
     if(!Array.isArray(rows))return;
     for(const row of factory.filter(predicate))if(!rows.some(b=>row.from<=b.to&&row.to>=b.from))rows.push(structuredClone(row));
     rows.sort((a,b)=>a.from-b.from);
    };
    const areas=[7,8,9,10,21,22,23];
    const measured=row=>areas.includes(row.from)&&row.from===row.to;
    const shape='Сложная много посадок';
    addMissing(next.quantities?.shapes?.[shape],defaultSettings.quantities.shapes[shape],measured);
    for(const type of ['tank','pump'])addMissing(next.equipmentRules?.[type]?.standard,defaultSettings.equipmentRules[type].standard,measured);
    const anchors=next.extrapolation.layoutAnchors;
    if(Array.isArray(anchors)){
     for(const area of [22,23])if(!anchors.some(p=>p.area===area))anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===area)));
     anchors.sort((a,b)=>a.area-b.area);
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<10){
    const rows=next.thresholds?.earthwork?.bands;
    // Upgrade only the former factory 4/5–7/8 split. Never replace custom rates/ranges.
    const expected=[{from:4,to:4,rate:9000},{from:5,to:7,rate:null},{from:8,to:8,rate:9000}];
    if(next.extrapolation?.earthworkRate===9000&&Array.isArray(rows)&&expected.every(e=>rows.some(r=>r.from===e.from&&r.to===e.to&&r.rate===e.rate))&&rows.filter(r=>r.from<=8&&r.to>=4).length===3){
     const replacement=structuredClone(defaultSettings.thresholds.earthwork.bands.find(r=>r.from===4&&r.to===8));
     next.thresholds.earthwork.bands=[...rows.filter(r=>r.to<4||r.from>8),replacement].sort((a,b)=>a.from-b.from);
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   if((source.calculationRevision??0)<11){
    // Measured 37-sotka reference: fill only uncovered ranges, not custom rules.
    for(const [rows,factory]of [
     [next.quantities?.shapes?.['Нестандартный рельеф'],defaultSettings.quantities.shapes['Нестандартный рельеф']],
     [next.equipmentRules?.pump?.standard,defaultSettings.equipmentRules.pump.standard]
    ])if(Array.isArray(rows)&&!rows.some(b=>b.from<=37&&b.to>=37)){
     rows.push(structuredClone(factory.find(b=>b.from===37&&b.to===37)));rows.sort((a,b)=>a.from-b.from);
    }
    const anchors=next.extrapolation.layoutAnchors;
    if(Array.isArray(anchors)&&!anchors.some(p=>p.area===37)){
     anchors.push(structuredClone(defaultSettings.extrapolation.layoutAnchors.find(p=>p.area===37)));anchors.sort((a,b)=>a.area-b.area);
    }
    next.calculationRevision=defaultSettings.calculationRevision;
   }
   return next;
  }
  return source;
 }
 // v1 never used these fields: introduce their factory values while retaining
 // all previously editable products, prices, rules, rates and coefficients.
 const s=structuredClone(source);s.formulaVersion=2;s.extrapolation=structuredClone(defaultSettings.extrapolation);
 s.money=structuredClone(defaultSettings.money);s.productRoles=structuredClone(defaultSettings.productRoles);
 if(s.quantities)for(const key of ['rotorMinArea','fittings','headConnections','layout','shapes','noLawnAllowed'])s.quantities[key]=structuredClone(defaultSettings.quantities[key]);
 if(s.equipmentRules)for(const key of ['controllers','accessories'])s.equipmentRules[key]=structuredClone(defaultSettings.equipmentRules[key]);
 if(s.discounts)s.discounts.sectionGroups=structuredClone(defaultSettings.discounts.sectionGroups);
 if(s.labor)s.labor.consumablesWithoutLawn=defaultSettings.labor.consumablesWithoutLawn;
 if(s.thresholds){s.thresholds.area=structuredClone(defaultSettings.thresholds.area);delete s.thresholds.tank;}
 return upgradeSettings(s);
}
export function validateSettings(source){
 try{return validateSettingsObject(upgradeSettings(source));}catch{return ['Некорректная структура настроек: проверьте разделы, таблицы и типы полей'];}
}
function validateSettingsObject(s){
 const errors=[];
 if(!s||typeof s!=='object')return ['Настройки должны быть объектом'];
 if(s.schemaVersion!==1||s.formulaVersion!==2)errors.push('Неподдерживаемая версия настроек');
 const number=(v,label,{positive=false,integer=false,max=Infinity,signed=false}={})=>{if(typeof v!=='number'||!Number.isFinite(v)||(!signed&&v<0)||(positive&&v<=0)||(integer&&!Number.isInteger(v))||v>max)errors.push(label+': недопустимое число');};
 const bool=(v,label)=>{if(typeof v!=='boolean')errors.push(label+': нужен флаг');};
 const bands=(rows,label,rate=false,nullable=false)=>{
  if(!Array.isArray(rows)){errors.push(label+': нужен список');return;}
  const sorted=[...rows].sort((a,b)=>a.from-b.from);
  sorted.forEach((b,i)=>{number(b.from,label+' от',{integer:true});number(b.to,label+' до',{integer:true});if(b.from>b.to)errors.push(label+': начало больше конца');if(i&&b.from<=sorted[i-1].to)errors.push(label+': пересечение диапазонов');if(rate&&!(nullable&&b.rate===null))number(b.rate,label+' тариф');});
 };
 if(!Array.isArray(s.products)||!s.products.length)return ['Отсутствует каталог товаров'];
 const ids=new Set();
 for(const p of s.products){if(typeof p.id!=='string'||!p.id||ids.has(p.id))errors.push('ID товаров должны быть уникальными');ids.add(p.id);if(typeof p.name!=='string'||!p.name.trim())errors.push('Название товара не заполнено');if(!['RUB','USD','EUR'].includes(p.currency))errors.push('Неизвестная валюта товара');number(p.basePrice,'Цена '+p.name);bool(p.active,'Активность товара');}
 const ref=id=>{const p=s.products.find(p=>p.id===id);if(!p)errors.push('Правило ссылается на отсутствующий товар');else if(!p.active)errors.push('Правило ссылается на неактивный товар');};
 for(const key of ['USD','EUR'])number(s.rates?.[key]?.value,'Курс '+key,{positive:true});
 const q=s.quantities,t=s.thresholds,l=s.labor;
 if(!q||!t||!l||!s.discounts||!s.equipmentRules||!s.productRoles||!s.money)return [...errors,'Отсутствуют обязательные разделы настроек'];
 number(t.area.min,'Минимальная площадь',{positive:true,integer:true});number(t.area.max,'Максимальная площадь',{positive:true,integer:true});number(t.area.step,'Шаг площади',{positive:true,integer:true});if(t.area.min>t.area.max)errors.push('Область площади перевернута');
 number(q.rotorMinArea,'Порог роторов');
 for(const mode of ['small','large']){
  const r=q.sprinklers[mode];
  for(const key of ['rotorsPerZone','mpPerZone','staticPerZone'])number(r[key],mode+'.'+key,{positive:true,integer:true});
  for(const key of ['rotorAreaStep','mpAreaFactor','staticAreaStep'])number(r[key],mode+'.'+key,{positive:true});
  number(r.staticOffset,mode+'.staticOffset',{signed:true});
 }
 for(const [group,keys]of [['branchPipe',['rotorMeters','mpMeters','staticMeters']],['infrastructure',['cable2MetersPerLine','cable4MetersPerLine','boxPerLine']],['headConnections',['bodiesPerNozzle','smallSwingPerNozzle','largeSwingPerRotor']],['fittings',['couplingsPerLine','teesPerLine','elbowsPerLine','endpointsPerLawnLine','connectionsPerHead']]])for(const key of keys)number(q[group][key],group+'.'+key);
 for(const name of ['Кустарники','Туи вдоль забора','Клумбы','Открытые грядки','Теплица']){
  const rule=q.drip.plantingTypes[name];bool(rule.sharedLine,name+' общая линия');
  for(const key of ['blankHose','tee16','tee25','elbow16','elbow25','stakes','taps','endCaps'])number(rule[key],name+' '+key);
  if(!Object.hasOwn(rule,'compensatedHose')&&!Object.hasOwn(rule,'compensatedHosePerLawnSotka'))errors.push(name+': нет нормы шланга');
  for(const key of ['compensatedHose','compensatedHosePerLawnSotka','compensatedHoseWithoutLawn'])if(Object.hasOwn(rule,key))number(rule[key],name+' '+key);
 }
 if(!Array.isArray(q.noLawnAllowed)||q.noLawnAllowed.some(p=>!Object.hasOwn(q.drip.plantingTypes,p)))errors.push('Неизвестная посадка без газона');
 const layout=q.layout;
 for(const key of ['knownMaxArea','mainMetersPerSotka','noLawnMainMeters','noLawnBranchMeters','noLawnOutlets'])number(layout[key],'Разводка '+key);
 for(const key of ['mainRoundTo','outletAreaStep'])number(layout[key],'Разводка '+key,{positive:true});
 for(const key of ['aboveKnownMainMetersPerSotka','aboveKnownOutletAreaStep'])if(layout[key]!==null)number(layout[key],'Гипотеза '+key,{positive:key.includes('Step')});
 for(const shape of ['Сложная много посадок','Нестандартный рельеф']){bands(q.shapes[shape],shape);for(const row of q.shapes[shape])for(const key of ['rotors','mp','staticNozzles'])number(row[key],shape+' '+key,{integer:true});}
 number(t.sprinklerDiameter.smallMaxArea,'Малый диаметр до',{integer:true});number(t.sprinklerDiameter.largeMinArea,'Большой диаметр от',{positive:true,integer:true});if(t.sprinklerDiameter.largeMinArea!==t.sprinklerDiameter.smallMaxArea+1)errors.push('Диаметры: соседние границы должны отличаться на 1 сотку');
 number(t.discounts.firstFromArea,'Первая скидка',{integer:true});number(t.discounts.secondFromArea,'Вторая скидка',{integer:true});if(t.discounts.secondFromArea<=t.discounts.firstFromArea)errors.push('Вторая скидка должна начинаться позже первой');
 for(const key of ['mainEquipment','dripAndOutlets'])for(const stage of ['firstPercent','secondPercent'])number(s.discounts.groups[key][stage],'Процент скидки',{max:100});
 for(const group of Object.values(s.discounts.sectionGroups))if(group!=='none'&&!Object.hasOwn(s.discounts.groups,group))errors.push('Неизвестная группа скидок');
 bands(t.earthwork.bands,'Земляные работы',true,true);bands(t.travel.bands,'Доставка рабочих');for(const b of t.travel.bands){number(b.days,'Дни',{integer:true});number(b.dayRate,'Цена дня');}
 for(const key of ['mounting','tankBinding','pumpBinding'])bands(l[key].bands,key,true);
 for(const key of ['commissioningPerLine','controllerSetup','waterConnection','equipmentDelivery','consumablesWithLawn','consumablesWithoutLawn'])number(l[key],'Работы '+key);
 for(const [type,tiers]of [['tank',['premium','standard','economy']],['pump',['premium','standard']]])for(const tier of tiers){const rows=s.equipmentRules[type][tier];bands(rows,type+'/'+tier);for(const row of rows){number(row.quantity,'Количество оборудования',{positive:true,integer:true});ref(row.productId);}}
 const c=s.equipmentRules.controllers;if(Object.hasOwn(c,'classicBalancedRepeat'))bool(c.classicBalancedRepeat,'Равномерный подбор повторных пультов');number(c.maxLines,'Максимум линий',{positive:true,integer:true});number(c.wirelessSplitUpTo,'Порог разбиения Node',{integer:true});bool(c.classicRepeat,'Повтор пультов');
 for(const type of ['classic','wifi','wireless']){if(!Array.isArray(c[type]))errors.push('Нет таблицы контроллеров');else{const capacities=new Set();for(const row of c[type]){number(row.capacity,'Зон пульта',{positive:true,integer:true});if(capacities.has(row.capacity))errors.push('Повтор ёмкости пульта');capacities.add(row.capacity);ref(row.productId);}}}
 if(!Array.isArray(c.wirelessSplitRemainders))errors.push('Нет остатков Node');else for(const n of c.wirelessSplitRemainders)number(n,'Остаток Node',{positive:true,integer:true});
 for(const key of ['tank','pumpPremium','pumpStandard','control']){const rows=s.equipmentRules.accessories[key];if(!Array.isArray(rows))errors.push('Нет обвязки '+key);else for(const row of rows){ref(row.productId);number(row.quantity,'Количество обвязки',{positive:true});}}
 const roleTree=(value,base)=>{for(const [key,def]of Object.entries(base)){if(typeof def==='string')ref(value?.[key]);else roleTree(value?.[key],def);}};roleTree(s.productRoles,defaultSettings.productRoles);
 for(const key of ['unitDecimals','rowDecimals','sectionDecimals','totalDecimals'])number(s.money[key],'Округление '+key,{integer:true,max:6});if(!['nearest','down','up'].includes(s.money.mode))errors.push('Неизвестный способ округления');
 const x=s.extrapolation;
 if(!x||typeof x!=='object')errors.push('Нет политики экстраполяции');
 else{
  bool(x.enabled,'Экстраполяция');bool(x.wifiRepeat,'Повтор Wi-Fi пультов');
  number(x.shapeScalePower,'Степень масштабирования формы',{positive:true,max:2});
  number(x.noLawnReferenceArea,'Условная площадь посадок без газона',{positive:true});
  number(x.maxLines,'Предел линий экстраполяции',{positive:true,integer:true});
  if(x.complexShape){
   for(const key of ['mpAreaStep','staticAreaStep'])number(x.complexShape[key],'Сложная форма '+key,{positive:true});
   number(x.complexShape.mpZoneOffset,'Сложная форма: добавочные MP-линии',{integer:true});
   number(x.complexShape.staticOffset,'Сложная форма: сдвиг статических сопел');
  }
  if(x.terrainShape){
   number(x.terrainShape.areaStep,'Рельеф: шаг площади',{positive:true});
   if(Object.hasOwn(x.terrainShape,'mpAreaStep'))number(x.terrainShape.mpAreaStep,'Рельеф: шаг MP',{positive:true});
   number(x.terrainShape.largeExtraMpZones,'Рельеф: добавочные группы MP',{integer:true});
  }
  number(x.earthworkRate,'Оценочный тариф земли');
  if(!Array.isArray(x.layoutAnchors)||x.layoutAnchors.length<2)errors.push('Нужны минимум две опорные точки разводки');
  else x.layoutAnchors.forEach((p,i)=>{number(p.area,'Площадь опорной точки',{positive:true,integer:true});number(p.mainMeters,'Магистраль опорной точки');number(p.outlets,'Розетки опорной точки',{integer:true});if(i&&p.area<=x.layoutAnchors[i-1].area)errors.push('Опорные точки должны возрастать по площади');});
  for(const [type,tiers]of [['tank',['standard','economy']],['pump',['premium','standard']]])for(const tier of tiers){const rows=x.equipment?.[type]?.[tier];bands(rows,'Экстраполяция '+type+'/'+tier);if(Array.isArray(rows))for(const row of rows){number(row.quantity,'Оценочное количество оборудования',{positive:true,integer:true});ref(row.productId);}}
 }
 return [...new Set(errors)];
}
