// Add an explicit, editable approximation policy. No estimate totals enter it.
import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2]??process.cwd();
const file=path.join(root,'config/calculator-defaults.json');
const s=JSON.parse(fs.readFileSync(file,'utf8'));
if(s.extrapolation)throw new Error('Extrapolation policy already exists; do not overwrite edited rules');
const byName=part=>{const p=s.products.find(p=>p.name.includes(part));if(!p)throw new Error(part);return p.id;};
const band=(from,to,part,quantity=1)=>({from,to,productId:byName(part),quantity});
s.extrapolation={
 enabled:true,
 sourceStatus:'user-authorized-estimation-2026-12-14',
 description:'Оценочная модель: линейная интерполяция количеств между наблюдениями; масштабирование форм по площади; явные диапазоны подбора оборудования. Не исходный алгоритм и не гидравлический проект.',
 shapeScalePower:1,
 noLawnReferenceArea:2,
 wifiRepeat:true,
 maxLines:200,
 earthworkRate:9000,
 layoutAnchors:[
  [1,50,1],[2,50,1],[3,100,2],[4,150,2],[8,200,3],[9,200,4],
  [10,200,4],[11,250,4],[15,300,5],[16,300,5],[17,300,5],
  [18,350,5],[19,350,5],[20,350,5],[21,400,6],[24,400,7],
  [25,450,7],[30,500,7],[31,500,7],[50,700,10]
 ].map(([area,mainMeters,outlets])=>({area,mainMeters,outlets})),
 equipment:{
  tank:{standard:[band(0,3,'S 1000'),band(4,18,'R 2000'),band(19,30,'R 2000',2),band(31,50,'R 2000',3)],economy:[band(19,30,'G 2000',2),band(31,50,'G 2000',3)]},
  pump:{premium:[band(5,7,'ASPRI 25 5 M'),band(12,14,'ASPRI 35 4 M'),band(32,49,'ASPRI 35 5 M')],standard:[band(0,4,'AMH-125-6P'),band(5,50,'AMH-150-9P')]}
 }
};
// Keep existing confirmed rules unchanged. Fallbacks only supply missing ranges.
fs.writeFileSync(file,JSON.stringify(s,null,2)+'\n');
console.log('Added explicit extrapolation policy with '+s.extrapolation.layoutAnchors.length+' measured quantity anchors');
