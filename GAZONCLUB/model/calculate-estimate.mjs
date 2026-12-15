import {validateSettings,upgradeSettings} from './settings-validation.mjs';
import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};
import {lawnQuantities,tankSelection,pumpSelection,controllerSelection,extrapolatedLayout} from './area-formulas.mjs';
import {dripQuantities,sprinklerInfrastructure,infrastructureQuantities} from './component-formulas.mjs';
import {fittingItems,priceSections,laborCost,roundMoney} from './cost-formulas.mjs';

// Parameters -> quantities -> catalog prices. No reference estimate is imported.
export function calculateEstimate(config,settings=defaultSettings){
 settings=upgradeSettings(settings);
 const errors=validateSettings(settings);if(errors.length)throw new Error('Некорректные настройки: '+errors.join('; '));
 const {lawnEnabled,lawnAreaSotka,plants,shape,tankTier,pumpTier,control}=config;
 if(typeof lawnEnabled!=='boolean'||!Array.isArray(plants))throw new Error('Explicit lawnEnabled and plants are required');
 if(new Set(plants).size!==plants.length)throw new Error('Duplicate planting flags');
 if(!lawnEnabled&&lawnAreaSotka!=null&&lawnAreaSotka!==0)throw new Error('Disabled lawn cannot carry a positive area');
 if(!lawnEnabled&&plants.length===0)throw new Error('At least one irrigation target required');
 const area=lawnEnabled?lawnAreaSotka:0,gaps=[],assumptions=[];
 const heads=lawnQuantities(config,settings);
 if(heads.status==='unresolved')return {status:'incomplete',total:null,gaps:[heads.issue]};
 assumptions.push('Расчётная модель реконструирована по архиву; новые сочетания требуют проверки');
 if(heads.status==='extrapolated')assumptions.push('Количество дождевателей для выбранной формы масштабировано по площади от ближайшего наблюдения.');
 if(!lawnEnabled&&plants.some(p=>!settings.quantities.noLawnAllowed.includes(p))){
  if(!settings.extrapolation?.enabled)return {status:'incomplete',total:null,gaps:['Не настроен полив без газона для выбранных посадок']};
  assumptions.push('Посадки без газона рассчитаны по типовым нормам; для туй принята условная площадь '+settings.extrapolation.noLawnReferenceArea+' сот.');
 }
 const drip=dripQuantities(config,settings),hydraulics=sprinklerInfrastructure(heads,settings),lines=hydraulics.lawnLines+drip.dripLines;
 const infrastructure=infrastructureQuantities(lines,settings),sections=[],roles=settings.productRoles;
 const add=(group,id,quantity)=>{
  if(!Number.isFinite(quantity)||quantity<0)throw new Error('Некорректное количество товара '+id);
  if(quantity===0)return;
  const product=settings.products.find(p=>p.id===id);if(!product)throw new Error('Нет товара '+id);
  let section=sections.find(s=>s.name===group);if(!section){section={name:group,products:[]};sections.push(section);}
  const existing=section.products.find(p=>p.id===id);if(existing)existing.quantity+=quantity;else section.products.push({id,name:product.name,quantity});
 };
 const tank=tankSelection({area,tier:tankTier},settings),pump=pumpSelection({area,tier:pumpTier},settings),controller=controllerSelection({lines,control},settings);
 for(const [selection,group]of [[tank,'Накопительные емкости'],[pump,'Насосное оборудование'],[controller,'Система управления']]){
  if(selection.status==='unresolved')gaps.push(selection.issue);else for(const p of selection.products)add(group,p.id,p.quantity);
  if(selection.status==='extrapolated')assumptions.push(group+': применён оценочный диапазон подбора.');
 }
 const accessories=settings.equipmentRules.accessories;
 const addAccessories=(group,key)=>{for(const p of accessories[key])add(group,p.productId,p.quantity);};
 if(tankTier!=='отсутствует')addAccessories('Накопительные емкости','tank');
 if(pumpTier!=='отсутствует')addAccessories('Насосное оборудование',pumpTier==='Standard'?'pumpStandard':'pumpPremium');
 addAccessories('Система управления','control');
 add('Система управления',roles.lawnValve,hydraulics.lawnLines);add('Система управления',roles.dripValve,drip.dripLines);
 for(const [key,quantity]of [['rotor',heads.rotors],['body',hydraulics.staticBodies],['mp',heads.mp],['staticNozzle',heads.staticNozzles],['smallSwing',hydraulics.smallSwingJoints],['largeSwing',hydraulics.largeSwingJoints]])add('Спринклерная система',roles[key],quantity);
 for(const p of fittingItems({lines,lawnLines:hydraulics.lawnLines,heads:heads.rotors+heads.mp+heads.staticNozzles,largeDiameter:heads.largeDiameter},settings))add('Фитинги и короба',p.id,p.quantity);
 const layout=settings.quantities.layout,known=area<=layout.knownMaxArea;
 const mainCoefficient=known?layout.mainMetersPerSotka:layout.aboveKnownMainMetersPerSotka;
 const outletStep=known?layout.outletAreaStep:layout.aboveKnownOutletAreaStep;
 const estimatedLayout=extrapolatedLayout(area,settings);
 const mainLength=!lawnEnabled?layout.noLawnMainMeters:mainCoefficient===null?estimatedLayout?.mainLength??null:layout.mainRoundTo*Math.ceil(mainCoefficient*area/layout.mainRoundTo);
 const outlets=!lawnEnabled?layout.noLawnOutlets:outletStep===null?estimatedLayout?.outlets??null:Math.ceil(area/outletStep);
 if(lawnEnabled&&!known&&estimatedLayout&&(mainCoefficient===null||outletStep===null))assumptions.push('Магистраль и розетки рассчитаны интерполяцией между опорными количествами из смет с округлением вверх.');
 if(mainLength===null)gaps.push('Main-pipe length for area >= 4: no dependable formula identified');
 if(outlets===null)gaps.push('Water outlet count for area >= 4: no dependable formula identified');
 if(!known&&(mainCoefficient!==null||outletStep!==null))assumptions.push('Для большой площади применена пользовательская гипотеза магистрали/розеток');
 const pipes=roles[heads.largeDiameter?'large':'small'];
 if(mainLength!==null)add('Трубы и электрокабель',pipes.mainPipe,mainLength);
 add('Трубы и электрокабель',pipes.branchPipe,lawnEnabled?hydraulics.distributionPipe:layout.noLawnBranchMeters);
 add('Трубы и электрокабель',roles.cable2,infrastructure.cable2);add('Трубы и электрокабель',roles.cable4,infrastructure.cable4);
 if(outlets!==null){add('Водяные розетки',roles.outlet,outlets);add('Водяные розетки',roles.outletKit,outlets);}
 for(const [key,id]of Object.entries(roles.drip))add('Капельный полив',id,drip[key]);
 const materials=priceSections(sections,settings,area),labor=laborCost({area,lines,hasTank:tankTier!=='отсутствует',hasPump:pumpTier!=='отсутствует'},settings);
 gaps.push(...labor.issues);
 if(pumpTier==='Standard'&&area===0){if(settings.extrapolation?.enabled)assumptions.push('Standard-насос для посадок без газона подобран по оценочному малому диапазону.');else gaps.push('Standard pump for planting-only configuration is unobserved');}
 if(area>0&&settings.extrapolation?.enabled&&!settings.thresholds.earthwork.bands.some(b=>area>=b.from&&area<=b.to&&b.rate!==null))assumptions.push('Земляные работы: оценочный тариф '+settings.extrapolation.earthworkRate+' ₽/сотку.');
 return {status:gaps.length?'incomplete':'candidate-complete',total:gaps.length?null:roundMoney(materials.rawTotal+labor.total,'total',settings),materialsTotal:gaps.length?null:materials.total,knownMaterialsSubtotal:materials.total,labor,sections:materials.sections,quantities:{area,heads,drip,hydraulics,lines,infrastructure,mainLength,outlets},gaps,assumptions};
}
