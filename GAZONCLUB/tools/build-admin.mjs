import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const workspace=process.argv[2]??process.cwd();
const read=p=>fs.readFileSync(path.join(workspace,p),'utf8');
const settings=JSON.parse(read('config/calculator-defaults.json'));
// All sources are first-party project modules. Reject unknown imports instead
// of silently omitting a newly added dependency from the browser bundle.
const files=['settings-validation','component-formulas','area-formulas','cost-formulas','calculate-estimate'];
let engine='globalThis.CalculatorEngine=(()=>{\nconst defaultSettings='+JSON.stringify(settings)+';\n';
for(const file of files){let source=read('model/'+file+'.mjs');source=source.replace(/^import .* from ['"]([^'"]+)['"].*;\s*$/gm,(line,target)=>{if(target==='../config/calculator-defaults.json'||files.some(f=>target==='./'+f+'.mjs'))return '';throw new Error('Unbundled import '+target);});source=source.replace(/^export function /gm,'function ');if(/^import |^export /m.test(source))throw new Error('Unsupported module declaration: '+file);engine+=source+'\n';}
engine+='return {defaults:defaultSettings,calculateEstimate,validateSettings,upgradeSettings};\n})();';
const state=read('admin/state.js'),app=read('admin/product-editor.js')+'\n'+read('admin/extended.js')+'\n'+read('admin/app.js');
new vm.Script(engine);new vm.Script(state);new vm.Script(app);
const script=code=>'<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
const template=read('admin/template.html');
if(!template.includes('<!--CALCULATOR_SCRIPTS-->'))throw new Error('Missing template marker');
const output=template.replace('<!--CALCULATOR_SCRIPTS-->',[engine,state,app].map(script).join('\n'));
fs.writeFileSync(path.join(workspace,'admin/index.html'),output);
console.log(JSON.stringify({bytes:Buffer.byteLength(output),products:settings.products.length,modules:files.length,standalone:true}));
