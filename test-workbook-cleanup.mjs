import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({console});for(const f of ['Code.gs','WorkbookSetup.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
const tabs={},data=[['ID','상태'],['old-request','승인']];let active='승인';
function sheet(name,values=[]){return {name,values,hidden:false,setName(next){delete tabs[this.name];this.name=next;tabs[next]=this;},hideSheet(){assert.notEqual(active,this.name);this.hidden=true;},showSheet(){this.hidden=false;}};}
tabs.업무=sheet('업무');tabs.승인=sheet('승인',data);tabs.동기화=sheet('동기화',[['key','remote']]);tabs.로그=sheet('로그',[['time','task']]);tabs.보관_승인=sheet('보관_승인',[['previous backup']]);
const sync=tabs.동기화,log=tabs.로그,oldArchive=tabs.보관_승인;
const ss={getSheetByName:n=>tabs[n],setActiveSheet:s=>{active=s.name;}};
assert.equal(ctx.archiveUnusedApproval(ss),'보관_승인_1');assert.equal(tabs.승인,undefined);assert.equal(tabs.보관_승인_1.hidden,true);assert.equal(tabs.보관_승인_1.values,data);assert.equal(tabs.보관_승인,oldArchive);assert.equal(tabs.동기화,sync);assert.equal(tabs.로그,log);assert.equal(ctx.archiveUnusedApproval(ss),'');assert.equal(active,'업무');
// First-time initialization does not recreate a retired approval tab.
const fresh={};ctx.SpreadsheetApp={getActive:()=>({getId:()=>'new-book',getSheetByName:n=>fresh[n],insertSheet:name=>{const values=[];return fresh[name]={getLastRow:()=>values.length,getRange:()=>({setValues:rows=>values.push(...rows)}),setFrozenRows(){},appendRow:r=>values.push(r)};}})};
ctx.Session={getEffectiveUser:()=>({getEmail:()=>'admin@example.com'})};ctx.PropertiesService={getScriptProperties:()=>({setProperty(){}})};
ctx.initializeWorkbook();assert.equal(fresh.승인,undefined);assert.ok(fresh.업무);assert.ok(fresh.동기화);assert.ok(fresh.로그);
console.log('PASS: legacy approval archived/hidden without data loss, name collision, idempotency, sync/log retained, approval not in bootstrap schema');
