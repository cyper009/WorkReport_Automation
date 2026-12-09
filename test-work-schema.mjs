import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),ctx);
const headers=Array.from(ctx.workHeaders()),stamp='2026-11-18T09:00:00Z';
const row=['id','2026-11-18','Manual','','','제목','P','Task','요약',0,0,'source-link',stamp];
for(const [task,hours,want] of [['Task',2,'검토완료'],['Task',0,'검토완료'],['Task',24,'검토완료'],['Task','','미검토'],['Task','2','미검토'],['',2,'미검토'],['Task',-1,'미검토'],['Task',25,'미검토']])assert.equal(ctx.workReviewState(task,hours),want);
const logical=ctx.workRecord(row);assert.equal(logical.length,15);assert.equal(logical[13],'검토완료');assert.equal(logical[14],stamp);assert.equal(logical[12],'source-link');assert.equal(logical[10],0);
const oldRow=row.slice();oldRow.splice(12,0,'미검토');assert.deepEqual(Array.from(ctx.workRecord(oldRow)),Array.from(logical));
function workbook(layout='REVIEW',failBackup=false){
 const legacyHeaders=headers.slice(),legacyRow=row.slice();if(layout!=='CURRENT'){legacyHeaders.splice(12,0,'検討');legacyHeaders[12]='검토';legacyRow.splice(12,0,'미검토');}if(layout==='RAW_REVIEW'){legacyHeaders.splice(6,0,'원문');legacyRow.splice(6,0,'raw text');}if(layout==='UNKNOWN')legacyHeaders[8]='custom header';
 const tabs={},events=[];const make=(name,values)=>({name,values,hidden:false,getLastRow:()=>values.length,getRange(r,c,n=1,m=1){return {getValues:()=>values.slice(r-1,r-1+n).map(v=>Array.from({length:m},(_,i)=>v[c-1+i]??'')),getValue:()=>values[r-1]?.[c-1]??''};},setName(next){delete tabs[this.name];this.name=next;tabs[next]=this;},copyTo(){events.push('backup');if(failBackup)throw Error('copy blocked');const copy=make('Copy',values.map(r=>r.slice()));tabs.Copy=copy;return copy;},showSheet(){this.hidden=false;},hideSheet(){this.hidden=true;},deleteColumn(c){events.push('delete:'+c);values.forEach(r=>r.splice(c-1,1));}});
 const work=make('업무',[legacyHeaders,legacyRow]);tabs.업무=work;return {tabs,events,work,getSheetByName:n=>tabs[n],setActiveSheet(){}};
}
for(const layout of ['REVIEW','RAW_REVIEW']){const ss=workbook(layout),before=ss.work.values.map(r=>r.slice());const name=ctx.migrateWorkSheetSchema(ss);assert.equal(name,'보관_업무_검토제거');assert.equal(ss.tabs[name].hidden,true);assert.deepEqual(ss.tabs[name].values,before);assert.deepEqual(ss.work.values,[headers,row]);assert.equal(ctx.workSheetLayout(ss.work),'CURRENT');assert.equal(ctx.migrateWorkSheetSchema(ss),'');assert.equal(ss.events.filter(x=>x==='backup').length,1);}
const current=workbook('CURRENT');assert.equal(ctx.migrateWorkSheetSchema(current),'');assert.equal(current.events.length,0);
const collision=workbook();collision.tabs.보관_업무_검토제거={prior:true};assert.equal(ctx.migrateWorkSheetSchema(collision),'보관_업무_검토제거_1');assert.equal(collision.tabs.보관_업무_검토제거.prior,true);
const unknown=workbook('UNKNOWN');assert.throws(()=>ctx.migrateWorkSheetSchema(unknown),/헤더/);assert.equal(unknown.events.length,0);
const blocked=workbook('REVIEW',true);assert.throws(()=>ctx.migrateWorkSheetSchema(blocked),/copy blocked/);assert.equal(blocked.work.values[0][12],'검토');assert.ok(!blocked.events.some(x=>x.startsWith('delete')));
const target=workbook('CURRENT');let written;target.work.appendRow=r=>{written=r;};ctx.tab=()=>target.work;ctx.append('업무',row);assert.equal(written.length,13);assert.equal(written[12],stamp);assert.throws(()=>ctx.append('업무',oldRow),/13열/);
ctx.tab=()=>workbook().work;assert.throws(()=>ctx.append('업무',row),/13열/);
console.log('PASS: 13-column schema, derived status only, timestamp/source/ID preserved, 14/15-column migration with backup, idempotency, collision, unknown schema and failed-copy safety, write validation');
