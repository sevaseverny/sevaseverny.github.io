import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]??process.cwd(),file=path.join(root,'config/calculator-defaults.json');
const s=JSON.parse(fs.readFileSync(file,'utf8'));
if(s.formulaVersion===2){console.log('Formula defaults already upgraded');process.exit(0);}
const ref=name=>{const p=s.products.find(p=>p.name===name);if(!p)throw new Error('Missing default product '+name);return p.id;};
s.formulaVersion=2;
delete s.thresholds.tank;
s.thresholds.area={min:1,max:50,step:1};
s.quantities.rotorMinArea=2;
s.quantities.fittings={couplingsPerLine:1,teesPerLine:1,elbowsPerLine:1,endpointsPerLawnLine:2,connectionsPerHead:1};
s.quantities.headConnections={bodiesPerNozzle:1,smallSwingPerNozzle:1,largeSwingPerRotor:1};
s.quantities.layout={knownMaxArea:3,mainMetersPerSotka:20,mainRoundTo:50,noLawnMainMeters:3,noLawnBranchMeters:10,outletAreaStep:2,noLawnOutlets:0,aboveKnownMainMetersPerSotka:null,aboveKnownOutletAreaStep:null};
s.quantities.shapes={'Сложная много посадок':[{from:2,to:2,rotors:0,mp:20,staticNozzles:0}],'Нестандартный рельеф':[{from:2,to:2,rotors:0,mp:10,staticNozzles:9}]};
s.quantities.noLawnAllowed=['Кустарники'];
s.labor.consumablesWithoutLawn=0;
s.money={unitDecimals:0,rowDecimals:0,sectionDecimals:0,totalDecimals:0,mode:'nearest'};
s.discounts.sectionGroups={'Накопительные емкости':'none','Насосное оборудование':'none','Система управления':'mainEquipment','Спринклерная система':'mainEquipment','Фитинги и короба':'mainEquipment','Трубы и электрокабель':'none','Водяные розетки':'dripAndOutlets','Капельный полив':'dripAndOutlets'};
s.equipmentRules.controllers={maxLines:20,classic:[4,6,8,14].map(capacity=>({capacity,productId:ref(`Пульт управления X2-${capacity}01-E наружный/внутренний (HUNTER) ready Wi-Fi (${capacity} зон)`)})),classicRepeat:true,wifi:[6,12].map(capacity=>({capacity,productId:ref(`Wi-fi пульт управления Hunter PHC-${capacity}01-E наруж (${capacity} зон)`)})),wireless:[1,2,4,6].map(capacity=>({capacity,productId:ref(`Пульт управления Hunter (беспроводной на батарейках 9V) Node-${capacity}00 (${capacity} зон)`)})),wirelessSplitUpTo:6,wirelessSplitRemainders:[3,5]};
const item=(name,quantity=1)=>({productId:ref(name),quantity});
s.equipmentRules.accessories={tank:[item('Врезка 1"'),item('Комплект фитингов'),item('Поплавковый клапан'),item('Фильтр 1"'),item('Шаровой кран 1"ВВ',2)],pumpPremium:[item('Блок управления насосом Espa KIT 08'),item('Защитный метал. шкаф для насоса и комплектующие'),item('Комплект обвязки насосной станции и узел продувки')],pumpStandard:[item('Aquario PRESSCONTROL TYPE-IV/3.0'),item('Защитный метал. шкаф для насоса и комплектующие'),item('Комплект обвязки насосной станции и узел продувки')],control:[item('Датчик дождя Hunter RAIN CLIK В ПОДАРОК!!!')]};
s.productRoles={rotor:ref('Спринклер роторный Hunter PGP-04 Ultra'),body:ref('Спринклер статический Hunter PROS-04'),mp:ref('Сопло ротатор Hunter МР в ассортименте'),staticNozzle:ref('Сопло статическое Hunter в ассортименте'),smallSwing:ref('Гибкая подводка дождевателя в сборе (3/4*1/2, 30 см), HUNTER'),largeSwing:ref('Гибкая подводка дождевателя в сборе (3/4*3/4, 30 см), HUNTER'),lawnValve:ref('Электромагнитный клапан Hunter PGV-101-GB'),dripValve:ref('Электромагнитный клапан для капельного полива с фильтром и редуктором в комплекте Hunter'),cable2:ref('Контрольный кабель КВВГ 1,5мм²*2'),cable4:ref('Контрольный кабель КВВГ 1,5мм²*4'),box:ref('Клапанный бокс Юниор'),outlet:ref('Водозаборная розетка'),outletKit:ref('Комплект подключения гидранта'),drip:{blankHose:ref('Шланг кап.полива без капельниц Poliext 16мм 33см'),compensatedHose:ref('Шланг кап.полива компенсированный Poliext 16мм 33см'),tee16:ref('Тройник 16*16*16'),tee25:ref('Тройник 25х25х25'),elbow16:ref('Угол 16*16'),elbow25:ref('Угол 25х3/4"В'),stakes:ref('Стойка на 16-20 мм'),taps:ref('Кран со штуцером 16х3/4"Н'),endCaps:ref('Заглушка 16')}};
for(const [mode,branch,main]of [['small',25,32],['large',32,40]])s.productRoles[mode]={mainPipe:ref(`Труба ПНД ${main}мм (магистральная)`),branchPipe:ref(`Труба ПНД ${branch}мм`),couplingBranch:ref(`Муфта PN-16 ${branch}х1"Н`),couplingMain:ref(`Муфта PN-16 ${main}х1"Н`),teeBranch:ref(`Тройник PN-16 ${branch}х${branch}х${branch}`),teeMain:ref(`Тройник PN-16 ${main}х${main}х${main}`),elbowBranch:ref(`Угол PN-16 ${branch}х${branch}`),elbowMain:ref(`Угол PN-16 ${main}х${main}`),headElbow:ref(`Угол PN-16 ${branch}х3/4"В`),headTee:ref(`Тройник PN-16 ${branch}х3/4"Вх${branch}`)};
// Preserve the existing equipment defaults: unknown ranges are not invented.
fs.writeFileSync(file,JSON.stringify(s,null,2)+'\n');console.log('Added formula constants, product roles and controller rules');
