// Approved work entry -> one numbered Smartsheet Task row. Repeated sync updates the same row.
function taskBaseName(name){return String(name||'').replace(/\s*\(\d+\)\s*$/,'').trim();}
function taskDisplay(label){const parts=String(label||'').split(' | ');if(parts.length>1){const prefix=parts.shift();return prefix+' | '+taskBaseName(parts.join(' | '));}return taskBaseName(label);}
function taskFamily(label){const parts=String(label||'').split(' | ');return taskBaseName(parts.length>1?parts.slice(1).join(' | '):label);}
// Same project + exact base name: last row in the category sheet wins (not fuzzy matching).
function workTaskOptions(categories){const last=new Map();categories.forEach((r,i)=>last.set(JSON.stringify([r[1],taskFamily(r[2])]),{row:r,index:i}));return [...last.values()].sort((a,b)=>a.index-b.index).map(x=>x.row);}
function latestTaskCategory(categories,project,label){return workTaskOptions(categories).find(r=>r[1]===project&&taskFamily(r[2])===taskFamily(label));}
function taskCategoryMatches(cat,label){return cat[2]===label||taskDisplay(cat[2])===label;}
function taskCategory(categories,project,label){const exact=categories.filter(r=>r[1]===project&&r[2]===label);if(exact.length===1)return exact[0];const matches=categories.filter(r=>r[1]===project&&taskDisplay(r[2])===label);if(matches.length===1)return matches[0];if(!matches.length){const id=PropertiesService.getScriptProperties().getProperty('TASK_ALIAS_'+hash([project,label])),cat=categories.find(r=>r[1]===project&&String(r[4])===id);if(cat)return cat;}throw Error('Task 원본 매핑이 없거나 중복입니다. WBS 포함 Task를 선택하세요: '+label);}
function taskPlacement(source,remote){
 if(!source)throw Error('선택 Task 원본 행이 없습니다. 분류를 다시 가져오세요.');
 const tc=remote.columns.find(c=>c.title==='Task'),wc=remote.columns.find(c=>c.title==='WBS'),cell=wc&&source.cells.find(c=>c.columnId===wc.id),wbs=String(cell?.displayValue||cell?.value||'').trim(),base=taskBaseName(source.cells.find(c=>c.columnId===tc?.id)?.value);
 if(!base)throw Error('Task명 없음');
 const child=/^IX(?:\.\d+){2}$/i.test(wbs);let anchor=source,anchorWbs=wbs;
 if(child){const keyColumn=remote.columns.find(c=>c.title==='WRA_EntryKey'),managed=keyColumn&&source.cells.some(c=>c.columnId===keyColumn.id&&/^WRAG?:/.test(String(c.value||'')));
  if(managed){const candidates=remote.rows.filter(r=>String(r.parentId||'')===String(source.parentId||'')&&String(r.cells.find(c=>c.columnId===tc.id)?.value||'').trim()===base&&!r.cells.some(c=>c.columnId===keyColumn.id&&c.value)&&/^IX(?:\.\d+){2}$/i.test(String(r.cells.find(c=>c.columnId===wc.id)?.displayValue||r.cells.find(c=>c.columnId===wc.id)?.value||'').trim()));
   if(candidates.length!==1)throw Error('기전송 실적 행을 상위 Task로 변경하지 않았습니다. 동일 계열의 원본 2Level Task를 확인하세요.');anchor=candidates[0];const cell=anchor.cells.find(c=>c.columnId===wc.id);anchorWbs=String(cell.displayValue||cell.value).trim();
  }
 }
 const parentId=child?anchor.id:source.parentId;
 return {child,parentId,base,wbs:anchorWbs,anchor,appendToParent:child||(/^IX(?:\.\d+){3}$/i.test(wbs)&&!!parentId),family:JSON.stringify([String(parentId||''),base])};
}
function nextTaskName(source,remote,taskColumn){const place=taskPlacement(source,remote),base=place.base;let max=0;remote.rows.filter(r=>String(r.parentId||'')===String(place.parentId||'')).forEach(r=>{const name=String(r.cells.find(x=>x.columnId===taskColumn)?.value||'');if(taskBaseName(name)===base){const m=name.match(/\((\d+)\)\s*$/);if(m)max=Math.max(max,Number(m[1]));}});return base+'('+(max+1)+')';}
function taskManualWbsCell(source,remote,place){
 const col=remote.columns.find(c=>c.title==='WBS');if(!col||!place.appendToParent)return null;
 const siblings=remote.rows.filter(r=>String(r.parentId||'')===String(place.parentId||'')),sourceCell=(place.anchor||source).cells.find(c=>c.columnId===col.id);
 if(col.formula||col.autoNumberFormat||sourceCell?.formula||siblings.some(r=>r.cells.some(c=>c.columnId===col.id&&c.formula)))return null;
 const prefix=place.child?place.wbs:place.wbs.split('.').slice(0,-1).join('.');let max=0;
 siblings.forEach(r=>{const cell=r.cells.find(c=>c.columnId===col.id),value=String(cell?.displayValue||cell?.value||'');if(value.startsWith(prefix+'.')&&/^\d+$/.test(value.slice(prefix.length+1)))max=Math.max(max,Number(value.slice(prefix.length+1)));});
 return taskWriteCell(remote,'WBS',prefix+'.'+(max+1));
}
function taskEntryKey(bookId,id){return 'WRA:'+bookId+':'+id;}
function snapshotTaskId(project,label){if(!project||!label)return '';const cats=rows('분류').filter(r=>r[1]===project&&taskCategoryMatches(r,label));return cats.length===1?String(cats[0][4]):'';}
function taskEntryCategory(entry,categories){return entry[11]?[String(entry[11]),entry[6],entry[7],'',String(entry[11])]:taskCategory(categories,entry[6],entry[7]);}
function refreshWorkTaskDisplay(){const s=tab('업무');if(s.getLastRow()<2)return;const range=s.getRange(2,8,s.getLastRow()-1,1),values=range.getValues();range.setValues(values.map(r=>[literal(taskDisplay(r[0]))]));}
function taskColumn(remote,name){const col=remote.columns.find(x=>x.title===name);if(!col)throw Error('Smartsheet 컬럼 없음: '+name);return col.id;}
function taskWriteCell(remote,name,value){
 const col=remote.columns.find(x=>x.title===name);if(!col)throw Error('Smartsheet 컬럼 없음: '+name);
 // MULTI_PICKLIST accepts objectValue; scalar value fails strict type validation.
 if(col.type==='MULTI_PICKLIST')return {columnId:col.id,objectValue:{objectType:'MULTI_PICKLIST',values:(Array.isArray(value)?value:[value]).map(String)},strict:true};
 if(col.type==='MULTI_CONTACT_LIST')return {columnId:col.id,objectValue:{objectType:'MULTI_CONTACT',values:(Array.isArray(value)?value:[value]).map(email=>({objectType:'CONTACT',email:String(email)}))},strict:true};
 return {columnId:col.id,value,strict:true};
}
function taskSyncError(error,remote){const message=String(error),match=message.match(/column\s+["']?(\d+)/i),col=match&&remote.columns.find(c=>String(c.id)===match[1]);return col?Error('Smartsheet 컬럼 '+col.title+' ['+(col.type||'알 수 없는 유형')+', ID '+col.id+'] 전송 오류: '+message):error;}
function numberedTaskPayload(entry,source,remote,c,key){
  const hours=Number(entry[9]);if(entry[9]===''||!Number.isFinite(hours)||hours<0||hours>24||entry[10]!=='검토완료')throw Error('시간/검토완료 확인 필요');
  date(entry[1]);const cells=[taskWriteCell(remote,'Task',nextTaskName(source,remote,taskColumn(remote,'Task'))),taskWriteCell(remote,'A_Start',entry[1]),taskWriteCell(remote,'A_End',entry[1]),taskWriteCell(remote,c.SS_HOURS,hours),taskWriteCell(remote,'WRA_EntryKey',key)];
  const div=remote.columns.find(x=>x.title==='Div.');if(div)cells.push(taskWriteCell(remote,'Div.','Act'));
  const place=taskPlacement(source,remote),wbs=taskManualWbsCell(source,remote,place);if(wbs)cells.push(wbs);
  return place.appendToParent?{parentId:place.parentId,toBottom:true,cells}:{siblingId:source.id,above:false,cells};
}
function registerApprovedTasks(entriesOverride){if(typeof registerGroupedTasks!=='function')throw Error('필수 파일 GroupedTaskSync.gs를 같은 Apps Script 프로젝트에 추가·저장하세요.');return registerGroupedTasks(entriesOverride);}
// Previous per-entry adapter retained only for legacy compatibility tests.
function registerLegacyApprovedTasks(entriesOverride){return locked(()=>{
  const c=cfg(),sheet=c.SMARTSHEET_SOURCE_ID,categories=rows('분류');let entries=entriesOverride===undefined?approvedEntries():entriesOverride;if(!entries.length)return;
  // Validate all source mappings and data before creating any remote column/row.
  let remote=loadSS(sheet);['Task','A_Start','A_End',c.SS_HOURS].forEach(n=>taskColumn(remote,n));
  const oldSync=rows('동기화');entries=entries.filter(e=>{
    const key=taskEntryKey(book().getId(),e[0]),marker=remote.columns.find(x=>x.title==='WRA_EntryKey');
    if(marker&&remote.rows.some(r=>r.cells.some(x=>x.columnId===marker.id&&x.value===key)))return true;
    const cat=taskEntryCategory(e,categories);
    if(oldSync.some(r=>r[0]==='WBS:'+cat[4]+':'+e[1]&&r[3]==='완료')){log('번호 Task 이전전송 제외',e[0]);return false;}return true;
  });if(!entries.length)return;
  entries.forEach(e=>{const key=taskEntryKey(book().getId(),e[0]),marker=remote.columns.find(x=>x.title==='WRA_EntryKey'),known=marker&&remote.rows.some(r=>r.cells.some(x=>x.columnId===marker.id&&x.value===key));if(!known){const cat=taskEntryCategory(e,categories);if(!remote.rows.some(r=>String(r.id)===String(cat[4])))throw Error('선택 Task 원본 행 없음: '+cat[4]);}if(e[9]===''||!Number.isFinite(Number(e[9]))||Number(e[9])<0||Number(e[9])>24||e[10]!=='검토완료')throw Error('승인 시간/검토 상태 오류');date(e[1]);});
  if(!remote.columns.some(x=>x.title==='WRA_EntryKey')){ssApi('/sheets/'+sheet+'/columns','post',[{title:'WRA_EntryKey',type:'TEXT_NUMBER',index:remote.columns.length}]);remote=loadSS(sheet);}
  const keyColumn=taskColumn(remote,'WRA_EntryKey');
  for(const e of entries){
    const key=taskEntryKey(book().getId(),e[0]),matches=remote.rows.filter(r=>r.cells.some(x=>x.columnId===keyColumn&&x.value===key));if(matches.length>1)throw Error('Smartsheet 연동키 중복: '+key);
    const syncKey='TASK:'+e[0];
    try{
      let row=matches[0];
      if(row){
        // Existing generated row: preserve numbered name and only update approved date/hours.
        const item={id:row.id,cells:[taskWriteCell(remote,'A_Start',e[1]),taskWriteCell(remote,'A_End',e[1]),taskWriteCell(remote,c.SS_HOURS,Number(e[9]))]};
        const previous=rows('동기화').find(r=>r[0]===syncKey);if(!previous||previous[2]!==hash(item)||previous[3]!=='완료')ssApi('/sheets/'+sheet+'/rows','put',[item]);
        syncLog(syncKey,String(row.id),hash(item),'완료','');
      }else{
        const cat=taskEntryCategory(e,categories),source=remote.rows.find(r=>String(r.id)===String(cat[4]));
        const payload=numberedTaskPayload(e,source,remote,c,key),result=ssApi('/sheets/'+sheet+'/rows','post',[payload]);
        row=Array.isArray(result.result)?result.result[0]:result.result;if(!row||!row.id)throw Error('Smartsheet 생성 결과 확인 필요');
        // Refresh after each addition so the next suffix uses the latest sibling names.
        remote=loadSS(sheet);syncLog(syncKey,String(row.id),'','완료','');
      }
    }catch(error){const detail=taskSyncError(error,remote);syncLog(syncKey,'','','오류',String(detail));throw detail;}
  }
  // Includes auto-generated WBS/formula values and updated Task names from the remote source.
  updateWbsCategorySheet(remote,c);
  log('번호 Task 등록',entries.length+'개 승인 업무 확인');
});}
