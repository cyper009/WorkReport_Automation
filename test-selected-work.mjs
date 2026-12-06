import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({});for(const f of ['Code.gs','Workflow.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
let configured='book',activeName='업무',activeId=1,header='수집시각',rangeSpecs=[[2,2],[4,4],[2,2]],selected=true,last=4;
const raw=id=>[id,'2026-11-18','Manual','','','제목','P','Task','요약',1,0,'link','stamp'];const records=[raw('one'),raw('two'),raw('three')];
const work={getSheetId:()=>1,getName:()=>'업무',getLastRow:()=>last,getRange:r=>r===1?{getValue:()=>header}:{getValues:()=>records}};
const selection={getActiveSheet:()=>activeId===1?work:{getSheetId:()=>activeId,getName:()=>activeName},getActiveRangeList:()=>selected?{getRanges:()=>rangeSpecs.map(([a,b])=>({getRow:()=>a,getLastRow:()=>b}))}:null};
const ss={getId:()=>'book',getSheetByName:()=>work,getSelection:()=>selection};
let activeBook=ss;ctx.SpreadsheetApp={getActiveSpreadsheet:()=>activeBook,getUi:()=>({alert(){}})};ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=>configured})};
// Reopening a workbook may have a different active tab: it must never supply UI selection.
ctx.book=()=>{throw Error('openById must not be used to read selection');};ctx.rows=()=>{throw Error('selected work must read the invoking sheet');};
assert.deepEqual(Array.from(ctx.selectedWorkItems(),r=>r[0]),['one','three']);assert.equal(ctx.selectedWorkItems()[0][14],'stamp');
let sent;ctx.applyWorkflowItems=items=>{sent=items;return items.length;};ctx.applySelectedWork();assert.equal(sent.length,2);
rangeSpecs=[[2,1000000]];assert.equal(ctx.selectedWorkItems().length,3);rangeSpecs=[[1,1]];assert.throws(()=>ctx.selectedWorkItems(),/업무 데이터/);
rangeSpecs=[[2,2]];activeId=9;activeName='보관_업무_검토제거';assert.throws(()=>ctx.selectedWorkItems(),/실제 선택 탭: 보관_업무/);activeId=1;
configured='other-book';assert.throws(()=>ctx.selectedWorkItems(),/BOOK_ID/);configured='book';
selected=false;assert.throws(()=>ctx.selectedWorkItems(),/선택 범위/);selected=true;header='검토';assert.throws(()=>ctx.selectedWorkItems(),/13열/);header='수집시각';
last=1;assert.throws(()=>ctx.selectedWorkItems(),/업무 데이터/);last=4;activeBook=null;assert.throws(()=>ctx.selectedWorkItems(),/메뉴로 실행/);
console.log('PASS: actual menu-window selection, discontiguous/dedup rows, no openById selection, bounded whole-column range, workbook mismatch, wrong/backup tab, missing selection, schema and header safeguards');
