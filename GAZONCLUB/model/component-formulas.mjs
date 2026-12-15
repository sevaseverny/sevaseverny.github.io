import defaultSettings from '../config/calculator-defaults.json' with {type:'json'};

export function dripQuantities({lawnAreaSotka,plants=[]},settings=defaultSettings){
 const rules=settings.quantities.drip.plantingTypes;
 if(plants.some(p=>!Object.hasOwn(rules,p)))throw new Error('Unknown planting type');
 const sum=key=>plants.reduce((n,p)=>n+(rules[p][key]??0),0);
 const effectiveArea=lawnAreaSotka>0?lawnAreaSotka:settings.extrapolation?.enabled?settings.extrapolation.noLawnReferenceArea:0;
 const needsArea=plants.some(p=>(rules[p].compensatedHosePerLawnSotka??0)>0&&(lawnAreaSotka>0||!Object.hasOwn(rules[p],'compensatedHoseWithoutLawn')));
 if(needsArea&&(!Number.isFinite(effectiveArea)||effectiveArea<=0))throw new Error('Для нормы шланга на сотку нужна площадь');
 const compensatedHose=plants.reduce((n,p)=>n+(lawnAreaSotka>0||!Object.hasOwn(rules[p],'compensatedHoseWithoutLawn')?(rules[p].compensatedHose??0)+(rules[p].compensatedHosePerLawnSotka??0)*effectiveArea:rules[p].compensatedHoseWithoutLawn),0);
 const result={dripLines:Number(plants.some(p=>rules[p].sharedLine))+plants.filter(p=>!rules[p].sharedLine).length,compensatedHose,plantingTypes:plants.length};
 for(const key of ['blankHose','tee16','tee25','elbow16','elbow25','stakes','taps','endCaps'])result[key]=sum(key);
 return result;
}
export function sprinklerInfrastructure({rotors=0,mp=0,staticNozzles=0,largeDiameter=false},settings=defaultSettings){
 for(const n of [rotors,mp,staticNozzles])if(!Number.isInteger(n)||n<0)throw new Error('Nonnegative integer head counts required');
 const r=settings.quantities.sprinklers[largeDiameter?'large':'small'],b=settings.quantities.branchPipe,h=settings.quantities.headConnections;
 return {lawnLines:Math.ceil(rotors/r.rotorsPerZone)+Math.ceil(mp/r.mpPerZone)+Math.ceil(staticNozzles/r.staticPerZone),distributionPipe:b.rotorMeters*rotors+b.mpMeters*mp+b.staticMeters*staticNozzles,staticBodies:(mp+staticNozzles)*h.bodiesPerNozzle,smallSwingJoints:(mp+staticNozzles)*h.smallSwingPerNozzle,largeSwingJoints:rotors*h.largeSwingPerRotor};
}
export function infrastructureQuantities(lines,settings=defaultSettings){
 if(!Number.isInteger(lines)||lines<1)throw new Error('Positive line count required');
 const r=settings.quantities.infrastructure;
 return {cable2:r.cable2MetersPerLine*lines,cable4:r.cable4MetersPerLine*lines,valveBoxes:r.boxPerLine*lines};
}
export function workTariffs({lines,hasTank,hasPump},settings=defaultSettings){
 if(!Number.isInteger(lines)||lines<1)throw new Error('Positive line count required');
 const l=settings.labor,rate=key=>{const band=l[key].bands.find(b=>lines>=b.from&&lines<=b.to);if(!band||!Number.isFinite(band.rate))throw new Error('Нет тарифа работ: '+key);return band.rate;};
 return {assembly:lines*rate('mounting'),commissioning:lines*l.commissioningPerLine,tankBinding:hasTank?rate('tankBinding'):0,pumpBinding:hasPump?rate('pumpBinding'):0,controllerSetup:l.controllerSetup,waterConnection:l.waterConnection,equipmentDelivery:l.equipmentDelivery};
}
