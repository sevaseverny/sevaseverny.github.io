// Draft editing is separate from the applied snapshot used by the calculator.
function createAdminState(defaults,storage,validate,calculate,migrate=value=>value){
 const key='gazonclub-calculator-config-v1';
 const safePath=path=>{if(!Array.isArray(path)||path.some(k=>['__proto__','constructor','prototype'].includes(String(k))))throw new Error('Недопустимый путь');return path;};
 const get=(object,path)=>safePath(path).reduce((o,k)=>o?.[k],object);
 const put=(object,path,value)=>{safePath(path);if(!path.length)throw new Error('Нужен путь поля');const parent=get(object,path.slice(0,-1));if(!parent||typeof parent!=='object')throw new Error('Неизвестное поле');parent[path.at(-1)]=value;};
 let saved=structuredClone(defaults),warning='';
 try{const raw=storage.getItem(key);if(raw){const parsed=migrate(JSON.parse(raw)),errors=validate(parsed);if(errors.length)throw new Error(errors.join('; '));saved=parsed;}}
 catch(error){warning='Сохранённые настройки не загружены: '+error.message;}
 let draft=structuredClone(saved);
 return {
  get draft(){return draft;},get saved(){return saved;},get warning(){return warning;},
  get dirty(){return JSON.stringify(draft)!==JSON.stringify(saved);},
  set(path,value){put(draft,path,value);},
  save(){const errors=validate(draft);if(errors.length)throw new Error(errors.join('\n'));const next=structuredClone(draft);storage.setItem(key,JSON.stringify(next));saved=next;warning='';},
  importJSON(text){
   // Parse + validate fully before replacing the draft. Never execute imported data.
   if(typeof text!=='string'||text.length>2_000_000)throw new Error('Файл настроек слишком большой');
   const parsed=JSON.parse(text,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw new Error('Недопустимый ключ JSON');return v;});
   const next=migrate(parsed);
   const errors=validate(next);if(errors.length)throw new Error(errors.join('\n'));
   draft=structuredClone(next);
  },
  addBand(path,row){const rows=get(draft,path);if(!Array.isArray(rows))throw new Error('Нет таблицы диапазонов');rows.push(structuredClone(row));},
  removeBand(path,index){const rows=get(draft,path);if(!Array.isArray(rows)||!Number.isInteger(index)||index<0||index>=rows.length)throw new Error('Нет строки диапазона');rows.splice(index,1);},
  resetField(path){
   safePath(path);
   // Products are matched by immutable ID, never by their array position.
   if(path[0]==='products'){
    const current=draft.products[path[1]],factory=defaults.products.find(p=>p.id===current?.id);
    if(!factory)throw new Error('У новой позиции нет заводского значения');
    const relative=path.slice(2);if(!relative.length)draft.products[path[1]]=structuredClone(factory);
    else put(draft,path,structuredClone(get(factory,relative)));
   }else{const value=get(defaults,path);if(value===undefined)throw new Error('Нет заводского значения');put(draft,path,structuredClone(value));}
  },
  resetSection(section){
   const paths={products:[['products']],rules:[['equipmentRules'],['productRoles'],['thresholds','area'],['thresholds','sprinklerDiameter']],quantity:[['quantities'],['extrapolation']],labor:[['labor'],['thresholds','earthwork'],['thresholds','travel']],discounts:[['discounts'],['thresholds','discounts']],rates:[['rates'],['money']]};
   if(!paths[section])throw new Error('Неизвестный раздел');
   if(section==='products'){
    // Keep custom positions referenced by rules; do not create dangling IDs.
    const custom=draft.products.filter(p=>!defaults.products.some(f=>f.id===p.id));draft.products=[...structuredClone(defaults.products),...custom];return;
   }
   for(const path of paths[section])this.resetField(path);
  },
  discard(){draft=structuredClone(saved);},
  reset(){draft=structuredClone(defaults);},
  calculate(input){return calculate(input,saved);}
 };
}
globalThis.createAdminState=createAdminState;
