import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const file of fs.readdirSync(path.join(root,'apps-script')).filter(f=>f.endsWith('.gs'))){new vm.Script(fs.readFileSync(path.join(root,'apps-script',file),'utf8'),{filename:file});}
const files=fs.readdirSync(root).filter(f=>/^test(?:-.+)?\.mjs$/.test(f)).sort();
let failed=0;
for(const file of files){console.log('\n'+file);const result=spawnSync(process.execPath,[file],{cwd:root,stdio:'inherit'});if(result.error||result.status!==0)failed++;}
console.log(`\n${files.length-failed}/${files.length} test scripts passed; Apps Script syntax checked.`);
process.exitCode=failed?1:0;
