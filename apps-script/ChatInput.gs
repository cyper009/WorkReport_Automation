// User-authenticated, read-only Chat input. Missing IDs default to all joined spaces.
// CHAT_SPACE_IDS / CHAT_SCOPE: non-empty Script Property > Sheet setting > default.
// CHAT_ENABLED / CHAT_MAX_MESSAGES continue to use the Sheet settings, as Code.gs does.
function chatInputConfig() {
  const c=Object.assign({},cfg()),p=PropertiesService.getScriptProperties();
  ['CHAT_SPACE_IDS','CHAT_SCOPE'].forEach(k=>{const v=p.getProperty(k);if(v!==null&&String(v).trim())c[k]=String(v).trim();});
  c.CHAT_SCOPE=String(c.CHAT_SCOPE||'AUTO').trim().toUpperCase();
  if(!['AUTO','ALL_JOINED','SELECTED'].includes(c.CHAT_SCOPE))throw Error('CHAT_SCOPE는 AUTO, ALL_JOINED 또는 SELECTED');
  return c;
}
function setupChatInput() {
  locked(()=>{
    const c=cfg();
    [
      ['CHAT_ENABLED','FALSE','TRUE로 설정 시 Chat 수집. 공간 미지정 시 참여한 전체 공간'],
      ['CHAT_SPACE_IDS','','생략/빈칸이면 전체 공간(AUTO). 값 지정 시 해당 공간만 수집'],
      ['CHAT_SCOPE','AUTO','AUTO: ID 없으면 전체 / ALL_JOINED: 항상 전체 / SELECTED: 지정 공간 필수'],
      ['CHAT_MAX_MESSAGES','1000','1회 Chat 신규 수집 상한(1~5000). 초과 시 중지하고 기간을 나눠 재수집']
    ].forEach(r=>{if(!Object.prototype.hasOwnProperty.call(c,r[0]))append('설정',r);});
    log('Chat 설정','기존 설정 유지 / 누락된 키만 추가');
  });
}
function chatSpaceNames(c) {
  if(c.CHAT_SCOPE==='ALL_JOINED')return [];
  const names=[...new Set(String(c.CHAT_SPACE_IDS||'').split(',').map(x=>x.trim()).filter(Boolean))];
  if(!names.length&&c.CHAT_SCOPE==='SELECTED')throw Error('SELECTED 모드는 CHAT_SPACE_IDS에 spaces/... ID가 필요합니다. 전체 수집은 AUTO 또는 ALL_JOINED를 사용하세요.');
  if(names.some(x=>!/^spaces\/[A-Za-z0-9_-]+$/.test(x)))throw Error('Chat 공간 ID 형식은 spaces/AAAA... 입니다. URL 전체를 넣지 마세요.');
  return names;
}
function chatDateFilter(a,b,timeWindow) {
  const window=collectionBounds(a,b,timeWindow);
  // API supports strict > and <. Overlap includes the lower bound; client checks exact timestamps.
  return 'createTime > "'+new Date(window.start.getTime()-1).toISOString()+'" AND createTime < "'+window.end.toISOString()+'"';
}
function chatCall(fn) {
  for(let attempt=0;attempt<4;attempt++) {
    try{return fn();}catch(e){
      if(attempt===3||!/429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|rate limit/i.test(String(e)))throw e;
      Utilities.sleep((attempt+1)*1000);
    }
  }
}
function listJoinedChatSpaces(started) {
  const result=[],seen=new Set();let token;
  do {
    if(Date.now()-started>240000)throw Error('공간 목록 조회 시간 초과. 계정/공간 범위를 확인하세요.');
    const opts={pageSize:100};if(token)opts.pageToken=token;
    const page=chatCall(()=>Chat.Spaces.list(opts));
    (page.spaces||[]).forEach(s=>{if(s.name&&!seen.has(s.name)){result.push(s);seen.add(s.name);}});
    token=page.nextPageToken;
  }while(token);
  return result;
}
// No message bodies are read by this connection test.
function testGoogleChat() {
  const c=chatInputConfig(),names=chatSpaceNames(c),spaces=listJoinedChatSpaces(Date.now());
  const result=spaces.map(s=>({name:s.name,displayName:s.displayName||'(개인/그룹 대화)',spaceType:s.spaceType}));
  console.log(JSON.stringify(result,null,2));
  console.log('Chat API 연결 성공 / 참여 공간 '+result.length+'개 / 수집 대상: '+(names.length?'지정 '+names.length+'개':'참여 전체')+' / CHAT_ENABLED='+String(c.CHAT_ENABLED||'FALSE'));
  return result;
}
function collectChatPrompt() {
  const u=SpreadsheetApp.getUi(),p=u.prompt('Google Chat 수집기간','YYYY-MM-DD,YYYY-MM-DD',u.ButtonSet.OK_CANCEL);
  if(p.getSelectedButton()!==u.Button.OK)return;
  const [a,b]=p.getResponseText().split(',').map(x=>x.trim());
  locked(()=>{if(String(cfg().CHAT_ENABLED).toUpperCase()!=='TRUE')throw Error('CHAT_ENABLED를 TRUE로 설정하세요.');collectChat(a,b);flushAiSummaries();});
}
function collectChat(a,b,timeWindow) {
  const window=collectionBounds(a,b,timeWindow),c=chatInputConfig(),names=chatSpaceNames(c),filter=chatDateFilter(a,b,timeWindow),limit=Number(c.CHAT_MAX_MESSAGES||1000),rules=projectInputRules();
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Error('CHAT_MAX_MESSAGES는 1~5000 정수');
  const seen=new Set(rows('업무').map(r=>r[0]));let added=0;const started=Date.now();
  try {
    const spaces=names.length?names.map(name=>({name})):listJoinedChatSpaces(started);
    spaces.forEach(item=>{
      if(Date.now()-started>240000)throw Error('Chat 수집 시간 초과. 기간을 나눠 다시 실행하세요.');
      const name=item.name,space=names.length?chatCall(()=>Chat.Spaces.get(name)):item;let token;
      const projects=inputProjects(rules,space.displayName||'','','Chat',false);if(!projects.length)return;
      do {
        if(Date.now()-started>240000)throw Error('Chat 수집 시간 초과. 기간을 나눠 다시 실행하세요. 이미 등록된 메시지는 중복 제외됩니다.');
        const opts={pageSize:100,filter,orderBy:'createTime ASC',showDeleted:false};if(token)opts.pageToken=token;
        const page=chatCall(()=>Chat.Spaces.Messages.list(name,opts));
        (page.messages||[]).forEach(m=>{
          const base='chat:'+m.name;
          if(!m.name||!m.createTime||m.deleteTime)return;
          const when=new Date(m.createTime);if(!Number.isFinite(when.getTime()))throw Error('Chat 메시지 날짜 오류');
          const d=day(when);if(when<window.start||when>=window.end)return;
          const content=String(m.text||m.formattedText||'').trim();if(!content)return;
          const targets=projects.filter(project=>!seen.has(inputProjectId(base,project)));if(!targets.length)return;
          if(added+targets.length>limit)throw Error('Chat 신규 수집 상한 도달. CHAT_MAX_MESSAGES를 조정하거나 기간을 나눠 재실행하세요.');
          const firstLine=content.split(/\r?\n/)[0].slice(0,180);
          const title=(space.displayName?'['+space.displayName+'] ':'')+firstLine;
          const sender=m.sender?(m.sender.displayName||m.sender.name||''):'';
          const body=(content+'\n\n[Chat 원본 ID] '+m.name+(m.thread?'\n[Thread] '+m.thread.name:'')).slice(0,12000);
          // API user resource is preserved when displayName/email is unavailable. Do not guess sent/received.
          targets.forEach(project=>{const id=inputProjectId(base,project);addWork(id,d,'Google Chat','',sender,title,body,0,space.spaceUri||'',project);seen.add(id);added++;});
        });
        token=page.nextPageToken;
      }while(token);
    });
    log('Chat 수집',window.start.toISOString()+' ~ '+window.end.toISOString()+' (종료 미포함) / 신규 '+added+'건 / 공간 '+spaces.length+'개');
    return added;
  }catch(e){log('Chat 수집 오류','신규 '+added+'건까지 등록 / '+String(e));throw e;}
}
