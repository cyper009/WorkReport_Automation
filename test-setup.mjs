import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const required={'설정':3,'업무':13,'분류':5,'동기화':6,'휴일':2,'로그':3};let writes=0;
const range={getValue(){return "Project";},setBackground(){return this;},setFontColor(){return this;},setFontWeight(){return this;},setDataValidation(){return this;},clearDataValidations(){return this;},setNote(){return this;}};
function sheet(cols){return {max:1000,getLastColumn:()=>cols,getLastRow:()=>cols?1:0,setFrozenRows(){},getMaxRows(){return this.max;},insertRowsAfter(n,k){this.max+=k;},getRange(...a){if(a.length===4&&typeof a[0]==='number')assert(a[3]>0,'zero-column range');return range;}};}
const tabs=Object.fromEntries(Object.entries(required).map(([n,c])=>[n,sheet(c)]));tabs['빈 시트']=sheet(0);
const ss={getId:()=> 'pilot',getSheetByName:n=>tabs[n],getSheets:()=>Object.values(tabs),setSpreadsheetTimeZone(){}};
const validation={requireNumberBetween(){return this;},requireValueInList(){return this;},setAllowInvalid(){return this;},build(){return {};}};
const ctx=vm.createContext({console,SpreadsheetApp:{getActive:()=>ss,newDataValidation:()=>validation},PropertiesService:{getScriptProperties:()=>({setProperty(){writes++;}})}});
vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),ctx);ctx.tab=n=>tabs[n];ctx.protect=()=>{};ctx.onOpen=()=>{throw Error('getUi unavailable in editor setup');};ctx.migrateWorkSheetSchema=()=>{};
ctx.setup();assert.equal(tabs['업무'].max,10000);assert.equal(tabs['승인'],undefined);assert.equal(tabs['빈 시트'].max,1000);ctx.setup();assert.equal(tabs['업무'].max,10000);
const old=tabs['설정'];delete tabs['설정'];const before=writes;assert.throws(()=>ctx.setup(),/필수 탭/);assert.equal(writes,before);tabs['설정']=sheet(0);assert.throws(()=>ctx.setup(),/헤더/);tabs['설정']=old;ctx.SpreadsheetApp.getActive=()=>null;assert.throws(()=>ctx.setup(),/Google Sheet/);
console.log('PASS: empty extra sheet, required headers, no active sheet, 10000-row capacity, rerun without growth');
