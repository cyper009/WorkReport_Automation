// Daily task totals, per-entry ledger, executing contact and numbered-family progress.
function taskLedgerHeaders(){return ['업무ID','업무일','Project','Task계열','원본TaskID','시간','그룹키','원격RowID','갱신시각','상태'];}
function ensureTaskLedger(){const ss=book();let s=ss.getSheetByName('전송원장');const h=taskLedgerHeaders();if(s&&s.getLastRow()){const actual=s.getRange(1,1,1,h.length).getValues()[0];if(h.some((v,i)=>actual[i]!==v))throw Error('전송원장 헤더가 다릅니다. 기존 원장을 유지하고 확인하세요.');}if(!s){s=ss.insertSheet('전송원장');s.appendRow(h);s.setFrozenRows(1);protect(s,[]);}else if(!s.getLastRow())s.appendRow(h);return s;}
function saveTaskLedger(ledger){const s=ensureTaskLedger(),values=[...ledger.values()],required=values.length+1;if(s.getMaxRows()<required)s.insertRowsAfter(s.getMaxRows(),required-s.getMaxRows());if(values.length)s.getRange(2,1,values.length,10).setValues(values.map(r=>r.map(literal)));SpreadsheetApp.flush();}
function taskFamilyInfo(row,remote){const cell=row.cells.find(c=>c.columnId===taskColumn(remote,'Task')),name=String(cell?.value||cell?.displayValue||'');return {family:JSON.stringify([String(row.parentId||''),taskBaseName(name)]),name,number:Number(name.match(/\((\d+)\)\s*$/)?.[1]||0)};}
function priorTaskLevelFamily(source,remote){const physical=taskFamilyInfo(source,remote),wc=remote.columns.find(c=>c.title==='WBS'),cell=wc&&source.cells.find(c=>c.columnId===wc.id),wbs=String(cell?.displayValue||cell?.value||'').trim();if(!/^IX(?:\.\d+){3}$/i.test(wbs))return physical.family;const parent=remote.rows.find(r=>String(r.id)===String(source.parentId)),pc=parent&&parent.cells.find(c=>c.columnId===wc.id);if(parent&&/^IX(?:\.\d+){2}$/i.test(String(pc?.displayValue||pc?.value||'').trim())){const info=taskFamilyInfo(parent,remote);if(taskBaseName(info.name)===taskBaseName(physical.name))return info.family;}return physical.family;}
function taskGroupKey(sheet,project,day,family){return 'WRAG:'+book().getId()+':'+hash([String(sheet),project,day,family]);}
function groupColumn(remote,title){const key=title.replace(/\s/g,'').toLowerCase(),col=remote.columns.find(c=>c.title.replace(/\s/g,'').toLowerCase()===key);if(!col)throw Error('Smartsheet 컬럼 없음: '+title);return col;}
function taskRemoteValue(row,remote,title){const col=groupColumn(remote,title);return row.cells.find(c=>c.columnId===col.id)?.value;}
function taskExecutor(){const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('I/F 실행자 이메일을 확인할 수 없습니다. Google Sheet 메뉴에서 실행하세요.');return email;}
function groupedProgressUpdates(remote,families){
 const col=groupColumn(remote,'% Complete'),parents=new Set(remote.rows.map(r=>String(r.parentId||''))),updates=[];
 for(const family of families){const members=remote.rows.filter(r=>!parents.has(String(r.id))&&taskFamilyInfo(r,remote).family===family);if(!members.length)continue;
  const highest=Math.max(...members.map(r=>taskFamilyInfo(r,remote).number)),winner=members.filter(r=>taskFamilyInfo(r,remote).number===highest).slice(-1)[0];
  members.forEach(r=>{const value=r===winner?0.5:1,old=r.cells.find(c=>c.columnId===col.id);if(old?.formula)throw Error('% Complete에 수식이 있어 변경할 수 없습니다. Row '+r.id);if(old?.value!==value)updates.push({id:r.id,cells:[taskWriteCell(remote,col.title,value)]});});
 }
 return updates;
}
function registerGroupedTasks(entriesOverride){return locked(()=>{
 requireAdmin();const actor=taskExecutor(),c=cfg(),sheet=c.SMARTSHEET_SOURCE_ID,categories=rows('분류'),entries=entriesOverride===undefined?approvedEntries():entriesOverride;if(!entries.length)return {entries:0,groups:0};
 let remote=loadSS(sheet);['Task','A_Start','A_End',c.SS_HOURS].forEach(n=>taskColumn(remote,n));const assigned=groupColumn(remote,'Assigned To');groupColumn(remote,'% Complete');
 if(assigned.type&&!['CONTACT_LIST','MULTI_CONTACT_LIST','TEXT_NUMBER'].includes(assigned.type))throw Error('Assigned To는 연락처 또는 텍스트 컬럼이어야 합니다.');
 const existingLedger=tab('전송원장')?rows('전송원장'):[],ledger=new Map();existingLedger.forEach(r=>{if(ledger.has(String(r[0])))throw Error('전송원장 업무ID 중복: '+r[0]);const v=r.slice(0,10);v[1]=textDate(v[1]);if(!v[0]||typeof v[5]!=='number'||!Number.isFinite(v[5])||v[5]<0||v[5]>24||!v[6])throw Error('전송원장 값 확인 필요: '+v[0]);ledger.set(String(v[0]),v);});
 const marker=remote.columns.find(col=>col.title==='WRA_EntryKey'),prefix='WRA:'+book().getId()+':',legacyRows=new Map();
 // Import only rows previously created by this workbook, preserving already sent contributions.
 if(marker)remote.rows.forEach(r=>{const key=String(r.cells.find(x=>x.columnId===marker.id)?.value||'');if(!key.startsWith(prefix))return;const id=key.slice(prefix.length);if(legacyRows.has(id))throw Error('기존 전송키 중복: '+id);legacyRows.set(id,r);if(ledger.has(id))return;
  const day=String(taskRemoteValue(r,remote,'A_Start')||''),hours=taskRemoteValue(r,remote,c.SS_HOURS),info=taskFamilyInfo(r,remote);date(day);if(typeof hours!=='number'||!Number.isFinite(hours)||hours<0||hours>24)throw Error('기존 전송행 시간 확인 필요: '+r.id);
  const project=String(remote.name||entries[0][6]).trim(),group=taskGroupKey(sheet,project,day,info.family);ledger.set(id,[id,day,project,info.family,String(r.id),hours,group,String(r.id),new Date(),'이전전송']);
 });
 const affected=new Set(),seen=new Set();
 for(const e of entries){if(seen.has(String(e[0])))throw Error('선택 업무ID 중복: '+e[0]);seen.add(String(e[0]));date(e[1]);if(!e[0]||!e[6]||e[9]===''||typeof e[9]!=='number'||!Number.isFinite(e[9])||e[9]<0||e[9]>24)throw Error('업무ID/Project/숫자 시간(0~24h) 확인 필요');
  const cat=taskEntryCategory(e,categories),source=remote.rows.find(r=>String(r.id)===String(cat[4]));if(!source)throw Error('선택 Task 원본 행 없음: '+cat[4]);const info=taskPlacement(source,remote),priorFamily=priorTaskLevelFamily(source,remote),old=ledger.get(String(e[0]));
  // Existing groups keep their position/key; only new groups adopt the new child level.
  const sameDay=r=>r[1]===e[1]&&r[2]===e[6];if(priorFamily!==info.family&&((old&&sameDay(old)&&old[3]===priorFamily)||(![...ledger.values()].some(r=>sameDay(r)&&r[3]===info.family)&&[...ledger.values()].some(r=>sameDay(r)&&r[3]===priorFamily))))info.family=priorFamily;
  const group=taskGroupKey(sheet,e[6],e[1],info.family);
  if(old&&old[6]!==group)throw Error('이미 전송한 업무의 업무일/Task 계열 변경은 자동 이전하지 않습니다: '+e[0]+'. 기존 전송 내역을 먼저 확인하세요.');
  ledger.set(String(e[0]),[String(e[0]),e[1],e[6],info.family,String(source.id),e[9],group,old?.[7]||'',new Date(),'대기']);affected.add(group);
 }
 const plans=[...affected].map(key=>{const members=[...ledger.values()].filter(r=>r[6]===key),sample=members[0],hours=members.reduce((n,r)=>n+Number(r[5]),0);if(!Number.isFinite(hours)||hours>24)throw Error('동일 일자·Task 합계 24시간 초과');return {key,members,sample,hours};});
 const daily=new Map();[...ledger.values()].forEach(r=>{const key=JSON.stringify([r[2],r[1]]);daily.set(key,(daily.get(key)||0)+Number(r[5]));});plans.forEach(p=>{if(daily.get(JSON.stringify([p.sample[2],p.sample[1]]))>24)throw Error('전송 원장 업무일 시간 합계 24시간 초과');});
 // Fail before remote writes if a previous aggregate exists but its contribution ledger is lost.
 plans.forEach(p=>{const aggregate=marker&&remote.rows.find(r=>r.cells.some(x=>x.columnId===marker.id&&x.value===p.key)),saved=existingLedger.filter(r=>r[6]===p.key);if(aggregate&&!saved.length)throw Error('기존 합산행의 전송원장이 없습니다. 원장 복원 후 다시 실행하세요.');if(aggregate&&saved.every(r=>r[9]==='완료')){const previous=saved.reduce((n,r)=>n+Number(r[5]),0),actual=taskRemoteValue(aggregate,remote,c.SS_HOURS);if(typeof actual!=='number'||Math.abs(previous-actual)>1e-8)throw Error('전송원장과 Smartsheet 합계가 다릅니다. 원장 누락 또는 원격 시간 변경을 확인하세요.');}});
 plans.forEach(p=>{const source=remote.rows.find(r=>String(r.id)===String(p.sample[4]));if(!source)return;const placement=taskPlacement(source,remote);if(placement.family===p.sample[3])return;const target=marker&&remote.rows.some(r=>r.cells.some(x=>x.columnId===marker.id&&x.value===p.key)||p.members.some(m=>String(m[7])===String(r.id)));if(!target)throw Error('이전 계층의 전송행이 삭제되었습니다. 기존 그룹을 새 계층으로 임의 재생성하지 않았습니다. 원장·원격 행을 먼저 확인하세요.');});
 groupedProgressUpdates(remote,new Set(plans.map(p=>p.sample[3])));ensureTaskLedger();saveTaskLedger(ledger);
 if(!marker){ssApi('/sheets/'+sheet+'/columns','post',[{title:'WRA_EntryKey',type:'TEXT_NUMBER',index:remote.columns.length}]);remote=loadSS(sheet);}
 const keyColumn=taskColumn(remote,'WRA_EntryKey');
 for(const plan of plans){try{
  let matches=remote.rows.filter(r=>r.cells.some(x=>x.columnId===keyColumn&&x.value===plan.key));if(matches.length>1)throw Error('합산 전송키 중복: '+plan.key);
  const oldRows=remote.rows.filter(r=>r.cells.some(x=>x.columnId===keyColumn&&String(x.value||'').startsWith(prefix))&&plan.members.some(m=>String(m[7])===String(r.id)));
  let row=matches[0]||oldRows.reduce((best,r)=>!best||taskFamilyInfo(r,remote).number>=taskFamilyInfo(best,remote).number?r:best,null);
  const day=plan.sample[1],cells=[taskWriteCell(remote,'A_Start',day),taskWriteCell(remote,'A_End',day),taskWriteCell(remote,c.SS_HOURS,plan.hours),taskWriteCell(remote,'WRA_EntryKey',plan.key),taskWriteCell(remote,assigned.title,actor)];
  if(row){ssApi('/sheets/'+sheet+'/rows','put',[{id:row.id,cells}]);}
  else {const source=remote.rows.find(r=>String(r.id)===String(plan.sample[4]));const e=['group',day,'','','','',plan.sample[2],'','',plan.hours,'검토완료'];const payload=numberedTaskPayload(e,source,remote,c,plan.key);payload.cells.push(taskWriteCell(remote,assigned.title,actor),taskWriteCell(remote,groupColumn(remote,'% Complete').title,0.5));const result=ssApi('/sheets/'+sheet+'/rows','post',[payload]);row=Array.isArray(result.result)?result.result[0]:result.result;if(!row?.id)throw Error('Smartsheet 합산행 생성 결과 확인 필요');}
  // Preserve historical rows/dependencies; only the representative keeps the time total.
  const redundant=oldRows.filter(r=>String(r.id)!==String(row.id));for(const r of redundant){ssApi('/sheets/'+sheet+'/rows','put',[{id:r.id,cells:[taskWriteCell(remote,c.SS_HOURS,0)]}]);}
  remote=loadSS(sheet);const progress=groupedProgressUpdates(remote,new Set([plan.sample[3]]));for(let i=0;i<progress.length;i+=100)ssApi('/sheets/'+sheet+'/rows','put',progress.slice(i,i+100));
  plan.members.forEach(m=>{m[7]=String(row.id);m[8]=new Date();m[9]='완료';syncLog('TASK:'+m[0],String(row.id),hash([plan.key,m[5],actor]),'완료','');});saveTaskLedger(ledger);syncLog('TASKGROUP:'+plan.key,String(row.id),hash([plan.hours,actor]),'완료','');remote=loadSS(sheet);
 }catch(error){const detail=taskSyncError(error,remote);plan.members.forEach(m=>{m[9]='오류';syncLog('TASK:'+m[0],m[7]||'','','오류',String(detail));});saveTaskLedger(ledger);syncLog('TASKGROUP:'+plan.key,'','','오류',String(detail));throw detail;}}
 updateWbsCategorySheet(remote,c);log('일별 Task 합산 전송',entries.length+'개 업무 / '+plans.length+'개 Task / 실행자 '+actor);return {entries:entries.length,groups:plans.length};
});}
