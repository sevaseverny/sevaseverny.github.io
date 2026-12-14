import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};

export function upgradeSettings(source){
 if(!source||typeof source!=='object'||source.formulaVersion!==undefined)return source;
 // v1 never used these fields: introduce their factory values while retaining
 // all previously editable products, prices, rules, rates and coefficients.
 const s=structuredClone(source);s.formulaVersion=2;
 s.money=structuredClone(defaultSettings.money);s.productRoles=structuredClone(defaultSettings.productRoles);
 if(s.quantities)for(const key of ['rotorMinArea','fittings','headConnections','layout','shapes','noLawnAllowed'])s.quantities[key]=structuredClone(defaultSettings.quantities[key]);
 if(s.equipmentRules)for(const key of ['controllers','accessories'])s.equipmentRules[key]=structuredClone(defaultSettings.equipmentRules[key]);
 if(s.discounts)s.discounts.sectionGroups=structuredClone(defaultSettings.discounts.sectionGroups);
 if(s.labor)s.labor.consumablesWithoutLawn=defaultSettings.labor.consumablesWithoutLawn;
 if(s.thresholds){s.thresholds.area=structuredClone(defaultSettings.thresholds.area);delete s.thresholds.tank;}
 return s;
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
  for(const key of ['compensatedHose','compensatedHosePerLawnSotka'])if(Object.hasOwn(rule,key))number(rule[key],name+' '+key);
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
 const c=s.equipmentRules.controllers;number(c.maxLines,'Максимум линий',{positive:true,integer:true});number(c.wirelessSplitUpTo,'Порог разбиения Node',{integer:true});bool(c.classicRepeat,'Повтор пультов');
 for(const type of ['classic','wifi','wireless']){if(!Array.isArray(c[type]))errors.push('Нет таблицы контроллеров');else{const capacities=new Set();for(const row of c[type]){number(row.capacity,'Зон пульта',{positive:true,integer:true});if(capacities.has(row.capacity))errors.push('Повтор ёмкости пульта');capacities.add(row.capacity);ref(row.productId);}}}
 if(!Array.isArray(c.wirelessSplitRemainders))errors.push('Нет остатков Node');else for(const n of c.wirelessSplitRemainders)number(n,'Остаток Node',{positive:true,integer:true});
 for(const key of ['tank','pumpPremium','pumpStandard','control']){const rows=s.equipmentRules.accessories[key];if(!Array.isArray(rows))errors.push('Нет обвязки '+key);else for(const row of rows){ref(row.productId);number(row.quantity,'Количество обвязки',{positive:true});}}
 const roleTree=(value,base)=>{for(const [key,def]of Object.entries(base)){if(typeof def==='string')ref(value?.[key]);else roleTree(value?.[key],def);}};roleTree(s.productRoles,defaultSettings.productRoles);
 for(const key of ['unitDecimals','rowDecimals','sectionDecimals','totalDecimals'])number(s.money[key],'Округление '+key,{integer:true,max:6});if(!['nearest','down','up'].includes(s.money.mode))errors.push('Неизвестный способ округления');
 return [...new Set(errors)];
}
