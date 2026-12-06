// Read-only Drive activity input. Uses the executing user's identity, never ADMIN_EMAIL impersonation.
function setupDriveInput(){return locked(()=>{const c=cfg();[
 ['DRIVE_ENABLED','FALSE','TRUE: 내 드라이브/공유 드라이브의 본인 문서 작업 수집'],
 ['DRIVE_MAX_ACTIVITIES','5000','전체 조회 활동 상한(1~20000). 초과하면 기간을 나누세요']
].filter(r=>!Object.prototype.hasOwnProperty.call(c,r[0])).forEach(r=>append('설정',r));log('Drive 설정','누락된 키만 추가 / API 활성화·재승인 후 DRIVE_ENABLED=TRUE');});}
function driveInputCall(method,url,payload,started){
 for(let attempt=0;attempt<4;attempt++){
  if(Date.now()-started>240000)throw Error('Drive 수집 시간 초과. 기간을 나누어 실행하세요.');
  const options={method,headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true};
  if(payload){options.contentType='application/json';options.payload=JSON.stringify(payload);}
  const response=UrlFetchApp.fetch(url,options),status=response.getResponseCode();
  if(status>=200&&status<300)return JSON.parse(response.getContentText()||'{}');
  if(attempt<3&&[429,500,502,503,504].includes(status)){Utilities.sleep((attempt+1)*1000);continue;}
  throw Error('Drive 입력 API HTTP '+status+': '+response.getContentText().slice(0,1000)+' / Drive API·Drive Activity API 활성화 및 drive.activity.readonly 재승인을 확인하세요.');
 }
}
function driveInputRoots(started){
 const root=driveInputCall('get','https://www.googleapis.com/drive/v3/files/root?fields=id',null,started),out=[root.id];let token;
 do{const page=driveInputCall('get','https://www.googleapis.com/drive/v3/drives?pageSize=100&fields=nextPageToken,drives(id)'+(token?'&pageToken='+encodeURIComponent(token):''),null,started);(page.drives||[]).forEach(d=>out.push(d.id));token=page.nextPageToken;}while(token);
 return [...new Set(out.filter(Boolean))];
}
function driveInputFile(id,cache,started){
 if(!cache.has(id))cache.set(id,driveInputCall('get','https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?supportsAllDrives=true&fields=id,name,mimeType,parents,trashed,webViewLink,driveId',null,started));
 return cache.get(id);
}
function driveInputDocument(mime){return /^application\/vnd\.google-apps\.(document|spreadsheet|presentation|drawing|form)$/.test(mime)||mime==='application/pdf'||/^text\//.test(mime)||/^application\/(?:msword|vnd\.ms-(?:excel|powerpoint)|vnd\.openxmlformats-officedocument\.|vnd\.oasis\.opendocument\.)/.test(mime);}
function driveInputContext(file,c,cache,started,rootIds){
 const excluded=new Set([book().getId(),c.IMAGE_FOLDER_ID,c.REPORT_FOLDER_ID,c.WEEKLY_TEMPLATE_ID,c.MONTHLY_TEMPLATE_ID,c.MONTHLY_DOC_TEMPLATE_ID].filter(Boolean)),names=[];
 let pending=[file.id],seen=new Set();
 while(pending.length){const id=pending.pop();if(seen.has(id))continue;seen.add(id);if(excluded.has(id))return null;
  const f=driveInputFile(id,cache,started);names.push(f.name||'');if(!rootIds.has(id))pending.push(...(f.parents||[]));
  if(seen.size>100)throw Error('Drive 상위 폴더 조회 한도 초과: '+file.name);
 }
 return names.join('\n');
}
function driveInputActions(activity,window){
 const result=[];
 // Action-level actors and targets prevent attributing a collaborator's edit to the current user.
 (activity.actions||[]).forEach(a=>{
  const actors=a.actor?[a.actor]:(activity.actors||[]);if(!actors.length||!actors.every(x=>x.user&&x.user.knownUser&&x.user.knownUser.isCurrentUser===true))return;
  const detail=a.detail||{},kind=['create','edit','comment','rename','move'].find(k=>Object.prototype.hasOwnProperty.call(detail,k));if(!kind)return;
  const point=a.timestamp||(!a.timeRange&&activity.timestamp),range=a.timeRange||(!point&&activity.timeRange);
  let when;if(point)when=new Date(point);else if(range){const start=new Date(range.startTime),end=new Date(range.endTime);if(!(start<window.end&&end>window.start))return;when=new Date(Math.min(end.getTime(),window.end.getTime())-1);}else return;
  if(!Number.isFinite(when.getTime())||when<window.start||when>=window.end)return;
  const targets=a.target?[a.target]:(activity.targets||[]);
  targets.forEach(t=>{const name=t.driveItem&&t.driveItem.name;if(/^items\/[^/]+$/.test(name||''))result.push({id:name.slice(6),when,kind});});
 });return result;
}
function collectDrive(a,b,timeWindow){
 const c=cfg(),window=collectionBounds(a,b,timeWindow),started=Date.now(),limit=Number(c.DRIVE_MAX_ACTIVITIES||5000);
 if(!Number.isInteger(limit)||limit<1||limit>20000)throw Error('DRIVE_MAX_ACTIVITIES는 1~20000 정수');
 const rules=projectInputRules(),cache=new Map(),groups=new Map(),seen=new Set(rows('업무').map(r=>r[0]));let scanned=0,added=0;
 try{
  const roots=driveInputRoots(started),rootIds=new Set(roots);
  for(const root of roots){let token;do{
   const request={ancestorName:'items/'+root,pageSize:100,consolidationStrategy:{none:{}},filter:'time >= "'+window.start.toISOString()+'" AND time < "'+window.end.toISOString()+'" AND detail.action_detail_case:(CREATE EDIT COMMENT RENAME MOVE)'};if(token)request.pageToken=token;
   const page=driveInputCall('post','https://driveactivity.googleapis.com/v2/activity:query',request,started);
   for(const activity of page.activities||[]){if(++scanned>limit)throw Error('Drive 활동 조회 상한 초과. 기간을 나누거나 DRIVE_MAX_ACTIVITIES를 조정하세요.');
    for(const action of driveInputActions(activity,window)){
     const file=driveInputFile(action.id,cache,started);if(file.trashed||!driveInputDocument(file.mimeType||''))continue;
     const context=driveInputContext(file,c,cache,started,rootIds);if(context===null)continue;
     const projects=inputProjects(rules,context,'','Drive',false);
     for(const project of projects){const d=day(action.when),id=inputProjectId('drive:'+file.id+':'+d,project);if(seen.has(id))continue;
      const g=groups.get(id)||{id,d,file,project,kinds:new Set()};g.kinds.add(action.kind);groups.set(id,g);
     }
    }
   }token=page.nextPageToken;
  }while(token);}
  const labels={create:'생성',edit:'편집',comment:'댓글',rename:'이름 변경',move:'이동'};
  // Stage before writing: an API error/limit cannot be reported as a complete collection.
  [...groups.values()].sort((a,b)=>a.d.localeCompare(b.d)||a.file.id.localeCompare(b.file.id)).forEach(g=>{
   const actions=[...g.kinds].map(k=>labels[k]).join('·'),body='문서 '+actions+': '+g.file.name+'\nDrive 활동 기록에서 실행 계정의 작업을 확인했습니다. 세부 변경내용은 원본 문서에서 확인하세요.';
   addWork(g.id,g.d,'Google Drive',actions,Session.getEffectiveUser().getEmail(),g.file.name,body,0,g.file.webViewLink||'https://drive.google.com/file/d/'+g.file.id+'/view',g.project);seen.add(g.id);added++;
  });
  log('Drive 수집',window.start.toISOString()+' ~ '+window.end.toISOString()+' / 조회 '+scanned+'개 활동 / 신규 '+added+'건');return added;
 }catch(e){log('Drive 수집 오류','신규 '+added+'건 / '+String(e));throw e;}
}
function collectDrivePrompt(){const u=SpreadsheetApp.getUi(),p=u.prompt('Drive 문서 작업 수집','YYYY-MM-DD,YYYY-MM-DD (각 날짜 00:00~24:00)',u.ButtonSet.OK_CANCEL);if(p.getSelectedButton()!==u.Button.OK)return;const [a,b]=p.getResponseText().split(',').map(s=>s.trim());const n=locked(()=>{const n=collectDrive(a,b);flushAiSummaries();return n;});u.alert('Drive 문서 작업 '+n+'건 등록');}
