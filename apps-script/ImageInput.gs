// Folder access preflight, account-owned folder initialization, OCR read retry, safe cleanup.
function imageEntryProject(){return dataProjectName();}
function getImageEntryOptions(){const project=imageEntryProject();return workTaskOptions(rows('분류').filter(r=>r[1]===project)).map(r=>({project,task:taskDisplay(r[2]),key:String(r[4])}));}
function getImageEntryContext(){return {project:imageEntryProject(),items:getImageEntryOptions()};}
function imageFolderId(value){const s=String(value||'').trim(),m=s.match(/\/folders\/([\w-]+)/),id=m?m[1]:s;if(!/^[\w-]{10,}$/.test(id))throw Error('설정 탭 IMAGE_FOLDER_ID에 올바른 이미지 폴더 ID가 필요합니다.');return id;}
function imageStorage(){let id;try{id=imageFolderId(cfg().IMAGE_FOLDER_ID);const meta=Drive.Files.get(id,{fields:'id,name,mimeType,trashed,capabilities(canAddChildren)',supportsAllDrives:true});if(meta.mimeType!=='application/vnd.google-apps.folder'||meta.trashed)throw Error('폴더가 아니거나 휴지통에 있습니다.');if(meta.capabilities&&meta.capabilities.canAddChildren===false)throw Error('폴더에 파일을 추가할 권한이 없습니다.');const folder=DriveApp.getFolderById(id);folder.getName();return {id,folder,name:meta.name};}catch(e){throw Error('[이미지 폴더 접근] '+String(e.message||e)+' / 실행계정: '+Session.getEffectiveUser().getEmail()+' / IMAGE_FOLDER_ID: '+(id||'미확인')+' / 접근 가능한 폴더를 지정하거나 initializeImageStorage를 실행하세요.');}}
function testImageStorageAccess(){const s=imageStorage(),result={folderId:s.id,folderName:s.name,account:Session.getEffectiveUser().getEmail()};console.log(JSON.stringify(result));return result;}
function initializeImageStorage(){return locked(()=>{
 try{return testImageStorageAccess();}catch(e){console.log('기존 이미지 폴더 사용 불가. 실행계정 소유 폴더를 준비합니다.');}
 const folder=DriveApp.createFolder('WorkReport_Automation_이미지증빙'),s=tab('설정'),list=rows('설정'),i=list.findIndex(r=>r[0]==='IMAGE_FOLDER_ID');
 if(i<0)append('설정',['IMAGE_FOLDER_ID',folder.getId(),'실행계정 소유 이미지 폴더']);else s.getRange(i+2,2).setValue(folder.getId());
 const result=testImageStorageAccess();console.log('이미지 폴더 설정 완료: https://drive.google.com/drive/folders/'+result.folderId);return result;
});}
function readImageOcrDocument(id){let last;for(let i=0;i<6;i++){try{const text=DocumentApp.openById(id).getBody().getText();if(String(text).trim())return text;last=Error('변환된 문서 텍스트가 아직 비어 있습니다.');}catch(e){last=e;}if(i<5)Utilities.sleep(500*(i+1));}throw Error('[OCR 문서 열기] 준비 지연 또는 접근 권한 오류 / 문서 ID: '+id+' / '+String(last.message||last));}
function cleanupImageOcrDocument(id){try{DriveApp.getFileById(id).setTrashed(true);}catch(e){console.warn('임시 OCR 문서 정리 실패: '+id+' / '+String(e.message||e));}}
function imageSelectedTask(project,key){if(project!==imageEntryProject())throw Error('이 Sheet의 Smartsheet WBS 파일명과 다른 Project는 등록할 수 없습니다. 화면을 다시 여세요.');const cat=workTaskOptions(rows('분류').filter(r=>r[1]===project)).find(r=>String(r[4])===String(key));if(!cat)throw Error('Project/Task 선택이 유효하지 않습니다. 화면을 다시 여세요.');return cat;}
function imageValidDate(y,m,d){const s=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');try{date(s);return s;}catch(e){return null;}}
function imageDateParts(line,year){const s=String(line).trim().replace(/^[\[【(]+/,'');let m=s.match(/^(20\d{2})\s*(?:년\s*|[.\/-]\s*)(\d{1,2})\s*(?:월\s*|[.\/-]\s*)(\d{1,2})(?:일|[.\s\])】]|$)/);if(m)return imageValidDate(+m[1],+m[2],+m[3]);m=s.match(/^(\d{1,2})\s*(?:월\s*|[.\/-]\s*)(\d{1,2})(?:일|[.\s\])】]|$)/);return m&&year?imageValidDate(year,+m[1],+m[2]):null;}
function imageExtractSections(text){
 const years=[...new Set((String(text).match(/\b20\d{2}\b/g)||[]).map(Number))],year=years.length===1?years[0]:null,sections=[];let current={date:'',lines:[]};
 for(const line of String(text).split(/\r?\n/)){const found=imageDateParts(line,year);if(found){if(current.lines.some(x=>x.trim()))sections.push(current);current={date:found,lines:[]};}else current.lines.push(line);}
 if(current.lines.some(x=>x.trim()))sections.push(current);
 const merged=new Map();sections.forEach(s=>{const old=merged.get(s.date)||{date:s.date,lines:[]};old.lines.push(...s.lines);merged.set(s.date,old);});
 return [...merged.values()].map(s=>({date:s.date,text:s.lines.join('\n').trim()}));
}
function imageSummary(text){const lines=String(text).split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>2&&!/^(?:오전|오후)?\s*\d{1,2}:\d{2}$/.test(x)),important=lines.filter(x=>/협의|요청|확인|완료|진행|검토|결정|납품|설치|일정|공유|수정|개발|분석|회의/.test(x));return [...new Set(important.length?important:lines)].slice(0,8).join('\n').slice(0,1800);}
function imageAutoTitle(text,task){return (taskFamily(task)+' · '+(imageSummary(text).split('\n')[0]||'이미지 업무')).slice(0,160);}
function analyzeWorkImage(p){
 const cat=imageSelectedTask(p.project,p.taskKey);
 if(!/^image\/(png|jpeg|gif|bmp)$/.test(p.mime)||typeof p.base64!=='string'||p.base64.length>2800000)throw Error('PNG/JPEG/GIF/BMP 이미지 2MB 이하만 지원');
 const bytes=Utilities.base64Decode(p.base64);if(!bytes.length||bytes.length>2*1024*1024)throw Error('이미지 2MB 이하만 지원');
 const storage=imageStorage(),digest=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes));let f,converted,text;
 try{f=storage.folder.createFile(Utilities.newBlob(bytes,p.mime,String(p.name||'image').slice(0,150)));}catch(e){throw Error('[이미지 업로드] 폴더 쓰기 권한 확인 필요 / '+String(e.message||e));}
 try{
   try{converted=Drive.Files.create({name:'OCR_'+f.getId(),mimeType:'application/vnd.google-apps.document',parents:[storage.id]},f.getBlob(),{ocrLanguage:'ko',fields:'id',supportsAllDrives:true});}catch(e){throw Error('[OCR 변환] Drive API v3/폴더 권한 확인 필요 / '+String(e.message||e));}
   if(!converted||!converted.id)throw Error('[OCR 변환] 생성된 문서 ID가 없습니다.');text=readImageOcrDocument(converted.id);
 }finally{if(converted&&converted.id)cleanupImageOcrDocument(converted.id);}
 if(!String(text).trim())throw Error('OCR에서 텍스트를 찾지 못했습니다: '+p.name);
 const sections=imageExtractSections(text).map(s=>({date:s.date,title:imageAutoTitle(s.text,cat[2]),summary:imageSummary(s.text)}));if(!sections.length)throw Error('등록할 OCR 내용이 없습니다.');
 const token=Utilities.getUuid(),draft={project:p.project,taskKey:String(p.taskKey),digest,url:f.getUrl(),sections},json=JSON.stringify(draft);
 if(Utilities.newBlob(json).getBytes().length>95000)throw Error('OCR 결과가 너무 큽니다. 날짜 구간별로 이미지를 나눠 다시 올리세요.');
 CacheService.getUserCache().put('IMAGE_DRAFT_'+token,json,3600);
 return {token,name:p.name,url:f.getUrl(),sections,warning:sections.some(s=>!s.date)?'날짜 또는 연도를 확정하지 못한 구간이 있습니다. 날짜를 확인하거나 해당 구간을 제외하세요.':''};
}
function saveWorkImages(payload){return locked(()=>{
 if(!payload||!Array.isArray(payload.images)||payload.images.length<1||payload.images.length>10)throw Error('이미지는 1~10개');
 const planned=[],cache=CacheService.getUserCache();payload.images.forEach(item=>{
   const raw=cache.get('IMAGE_DRAFT_'+item.token);if(!raw)throw Error('OCR 확인 시간이 만료되었습니다. 이미지를 다시 분석하세요.');const draft=JSON.parse(raw),cat=imageSelectedTask(draft.project,draft.taskKey);
   if(!Array.isArray(item.sections)||item.sections.length!==draft.sections.length)throw Error('OCR 구간 정보 불일치');
   const merged=new Map();item.sections.filter(s=>s.include!==false).forEach(s=>{date(s.date);if(!String(s.title||'').trim()||!String(s.summary||'').trim())throw Error('제목/업무요약 확인 필요');if(s.title.length>200||s.summary.length>4000)throw Error('제목 200자, 요약 4000자 이하');const old=merged.get(s.date);if(old)old.summary=(old.summary+'\n'+s.summary).slice(0,4000);else merged.set(s.date,{date:s.date,title:s.title,summary:s.summary});});
   merged.forEach(s=>planned.push({id:'ocr:'+draft.digest+':'+s.date+':'+hash([draft.project,draft.taskKey]),project:draft.project,task:taskDisplay(cat[2]),url:draft.url,...s}));
 });
 if(!planned.length)throw Error('등록할 날짜 구간을 선택하세요.');const seen=new Set(rows('업무').map(r=>r[0]));let added=0,skipped=0;
 planned.forEach(s=>{if(seen.has(s.id)){skipped++;return;}append('업무',[s.id,s.date,'Image OCR','',Session.getActiveUser().getEmail(),s.title,s.project,s.task,s.summary,'',0,s.url,new Date()]);seen.add(s.id);added++;});
 log('이미지 업무 등록','신규 '+added+'건 / 중복 '+skipped+'건');return '등록 '+added+'건 / 기존 중복 '+skipped+'건. 업무 탭에서 시간을 입력하면 전송·보고서 대상에 포함됩니다.';
});}
