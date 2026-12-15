// Product creation and rule assignment are one validated draft transaction.
// A product's categories are derived from rules, not a second conflicting field.
globalThis.EquipmentEditor=(()=>{
 const categories=[
  {id:'tank.premium',label:'Ёмкости → Premium',kind:'equipment'},
  {id:'tank.standard',label:'Ёмкости → Standard',kind:'equipment'},
  {id:'tank.economy',label:'Ёмкости → Economy',kind:'equipment'},
  {id:'pump.premium',label:'Насосы → Premium',kind:'equipment'},
  {id:'pump.standard',label:'Насосы → Standard',kind:'equipment'},
  {id:'controllers.classic',label:'Пульты → Классические',kind:'controller'},
  {id:'controllers.wifi',label:'Пульты → Wi-Fi',kind:'controller'},
  {id:'controllers.wireless',label:'Пульты → Беспроводные',kind:'controller'},
  {id:'catalog',label:'Другая позиция — только каталог',kind:'catalog'}
 ];
 const matches=(settings,id)=>categories.filter(c=>c.id!=='catalog'&&c.id.split('.').reduce((o,k)=>o?.[k],settings.equipmentRules)?.some(row=>row.productId===id));
 function prepare(source,spec){
  const category=categories.find(c=>c.id===spec.category);if(!category)throw new Error('Выберите категорию оборудования.');
  if(typeof spec.name!=='string'||!spec.name.trim())throw new Error('Введите название.');
  if(typeof spec.price!=='number'||!Number.isFinite(spec.price)||spec.price<0)throw new Error('Укажите цену не меньше нуля.');
  if(!['RUB','USD','EUR'].includes(spec.currency))throw new Error('Выберите валюту.');
  const next=structuredClone(source);
  let product=spec.existingId?next.products.find(p=>p.id===spec.existingId):null;
  if(spec.existingId&&!product)throw new Error('Товар не найден.');
  if(!product){if(!spec.id||next.products.some(p=>p.id===spec.id))throw new Error('Некорректный ID нового товара.');product={id:spec.id,active:true,sourceStatus:'custom'};next.products.push(product);}
  Object.assign(product,{name:spec.name.trim(),basePrice:spec.price,currency:spec.currency});
  let replaced=false;
  if(category.kind==='equipment'){
   if(!Number.isInteger(spec.from)||!Number.isInteger(spec.to)||spec.from<0||spec.to<spec.from||spec.to>next.thresholds.area.max)throw new Error('Проверьте диапазон площади: от 0 до '+next.thresholds.area.max+' соток.');
   if(!Number.isInteger(spec.quantity)||spec.quantity<1)throw new Error('Укажите целое количество от 1.');
   const [type,tier]=category.id.split('.'),rows=next.equipmentRules[type][tier];
   replaced=rows.some(r=>r.from<=spec.to&&r.to>=spec.from);
   if(replaced&&!spec.replace)throw new Error('В этом диапазоне уже есть оборудование. Подтвердите его замену.');
   const retained=[];
   for(const row of rows){
    if(row.to<spec.from||row.from>spec.to){retained.push(row);continue;}
    if(row.from<spec.from)retained.push({...row,to:spec.from-1});
    if(row.to>spec.to)retained.push({...row,from:spec.to+1});
   }
   retained.push({from:spec.from,to:spec.to,productId:product.id,quantity:spec.quantity});
   next.equipmentRules[type][tier]=retained.sort((a,b)=>a.from-b.from);
  }else if(category.kind==='controller'){
   if(!Number.isInteger(spec.capacity)||spec.capacity<1)throw new Error('Укажите целое количество зон от 1.');
   const type=category.id.split('.')[1],rows=next.equipmentRules.controllers[type];
   const index=rows.findIndex(r=>r.capacity===spec.capacity);replaced=index>=0;
   if(replaced&&!spec.replace)throw new Error('Пульт с такой вместимостью уже есть. Подтвердите замену.');
   const row={capacity:spec.capacity,productId:product.id};if(index>=0)rows[index]=row;else rows.push(row);
   rows.sort((a,b)=>a.capacity-b.capacity);
  }
  return {settings:next,id:product.id,replaced,category};
 }
 return {categories,matches,prepare};
})();

function openProductEditor(existingId){
 const existing=existingId?state.draft.products.find(p=>p.id===existingId):null;
 const old=document.getElementById('product-dialog');if(old)old.remove();
 const dialog=document.createElement('dialog');dialog.id='product-dialog';dialog.setAttribute('aria-labelledby','product-dialog-title');
 const categories=EquipmentEditor.categories,assigned=existing?EquipmentEditor.matches(state.draft,existing.id):[];
 const category=assigned[0]?.id??(existing?'catalog':'');
 dialog.innerHTML=`<form id="product-form" novalidate><div class="product-dialog-head"><h2 id="product-dialog-title">${existing?'Назначить оборудование':'Добавить оборудование'}</h2><button class="btn" type="button" id="product-cancel" aria-label="Закрыть">Закрыть</button></div><p>Добавьте позицию в каталог и укажите, когда калькулятор должен её выбирать. Изменения попадут в черновик; для применения нажмите «Сохранить».</p><div class="product-form-grid"><label class="field">Название<input id="product-name" value="${esc(existing?.name??'')}" autocomplete="off" required></label><label class="field">Цена<input id="product-price" type="number" min="0" step="any" value="${existing?.basePrice??''}" required></label><label class="field">Валюта<select id="product-currency">${['RUB','USD','EUR'].map(c=>`<option ${existing?.currency===c?'selected':''}>${c}</option>`).join('')}</select></label><label class="field product-form-wide">Категория<select id="product-category" required><option value="">Выберите категорию</option>${categories.map(c=>`<option value="${c.id}" ${category===c.id?'selected':''}>${c.label}</option>`).join('')}</select></label></div><div id="product-rule-fields"></div><p id="product-form-error" class="product-error" role="alert"></p><div class="actions"><button class="btn primary" type="submit">${existing?'Добавить назначение в черновик':'Добавить в черновик'}</button></div></form>`;
 document.body.append(dialog);
 const field=id=>dialog.querySelector('#'+id);
 function showRuleFields(){
  const c=categories.find(c=>c.id===field('product-category').value);
  const rows=c&&c.id!=='catalog'?c.id.split('.').reduce((o,k)=>o?.[k],state.draft.equipmentRules):[];
  const row=existing?rows?.find(r=>r.productId===existing.id):null;
  field('product-rule-fields').innerHTML=c?.kind==='equipment'?`<div class="product-form-grid"><label class="field">Площадь от, соток<input id="product-from" type="number" min="0" max="${state.draft.thresholds.area.max}" step="1" value="${row?.from??state.draft.thresholds.area.min}"></label><label class="field">Площадь до, соток<input id="product-to" type="number" min="0" max="${state.draft.thresholds.area.max}" step="1" value="${row?.to??state.draft.thresholds.area.max}"></label><label class="field">Количество, шт.<input id="product-quantity" type="number" min="1" step="1" value="${row?.quantity??1}"></label></div><p>Границы включительно. 0 соток — вариант без газона. В указанном диапазоне будет выбираться эта модель; правила за его пределами сохранятся.</p><label class="product-replace"><input id="product-replace" type="checkbox"> Заменить существующий подбор в указанном диапазоне, если он пересекается.</label>`:c?.kind==='controller'?`<label class="field">Вместимость пульта, зон<input id="product-capacity" type="number" min="1" step="1" value="${row?.capacity??4}"></label><p>Калькулятор выбирает подходящий пульт по количеству линий. Изменение категории не удаляет другие назначения этого товара.</p><label class="product-replace"><input id="product-replace" type="checkbox"> Заменить существующий пульт с такой вместимостью.</label>`:c?.kind==='catalog'?'<p class="notice">Позиция появится только в каталоге. Для включения в смету её нужно назначить в разделе «Подбор оборудования» — в правило, комплектующие или назначение материала.</p>':'';
  field('product-form-error').textContent='';
 }
 field('product-category').onchange=showRuleFields;showRuleFields();
 field('product-cancel').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
 field('product-form').onsubmit=event=>{
  event.preventDefault();
  try{
   const number=id=>{const el=field(id);return !el||el.value.trim()===''?NaN:Number(el.value);};
   const result=EquipmentEditor.prepare(state.draft,{existingId:existing?.id,id:existing?.id??'custom-'+crypto.randomUUID(),name:field('product-name').value,price:number('product-price'),currency:field('product-currency').value,category:field('product-category').value,from:number('product-from'),to:number('product-to'),quantity:number('product-quantity'),capacity:number('product-capacity'),replace:field('product-replace')?.checked??false});
   state.importJSON(JSON.stringify(result.settings));
   dialog.close();dialog.remove();select('products');status();
   $('status').textContent=`${existing?'Назначение добавлено':'Оборудование добавлено'} в черновик: ${result.category.label}. Нажмите «Сохранить», чтобы применить к расчёту.`;
   const row=[...document.querySelectorAll('[data-product-row]')].find(el=>el.dataset.productRow===result.id);
   if(row){row.classList.add('product-highlight');row.scrollIntoView({block:'center',behavior:'instant'});row.querySelector('input')?.focus({preventScroll:true});}
  }catch(error){field('product-form-error').textContent=error.message;}
 };
 dialog.showModal();field('product-name').focus();
}
