import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
// AI summary/report path with mocked Claude/OpenAI HTTP. No network, no real Google services.
const fetches=[],events=[];let replies=[];
const settings={AI_PROVIDER:'ANTHROPIC',AI_MODEL:'claude-opus-5-5',AI_INTERNAL_DOMAINS:'corp.example',GMAIL_QUERY:'',CALENDAR_IDS:''};
const props={ANTHROPIC_API_KEY:'test-key-not-real'};
const ctx=vm.createContext({console,Date,JSON,
  Utilities:{formatDate(d){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);},sleep(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>{props[k]=v;},deleteProperty:k=>{delete props[k];},getProperties:()=>({...props})})},
  UrlFetchApp:{fetch(url,params){fetches.push({url,params,body:params.payload?JSON.parse(params.payload):null});const r=replies.shift();return {getResponseCode:()=>r.code||200,getContentText:()=>JSON.stringify(r.json)};}}});
for(const f of ['Code.gs','Wbs.gs','TaskRegistration.gs','ProjectInput.gs','WorkflowDocs.gs','AiReport.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
// Work rows as rows('업무') returns them (workRecord shape): id,date,source,dir,person,title,'',project,task,summary,hours,cal,url,review,collected
const work=[
  ['g1','2026-12-04','Gmail','수신','Kim <kim@vendor.example>','설비 사양 회신','','PJT','설계','설비 사양 회신',2,0,'','검토완료',''],
  ['g2','2026-12-04','Gmail','발신','lee@corp.example','일정 협의','','PJT','검토','일정 협의',1.5,0,'','검토완료',''],
];
const tables={'설정':()=>Object.entries(settings),'업무':()=>work,'승인':()=>[],'휴일':()=>[],'분류':()=>[]};
ctx.rows=n=>(tables[n]||(()=>[]))();ctx.log=(...x)=>events.push(x);
const reset=()=>{vm.runInContext('AI_SETTINGS=null;AI_STARTED=0;AI_QUEUE=[];',ctx);fetches.length=0;events.length=0;};
const msg=data=>({json:{stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(data)}],usage:{input_tokens:10,output_tokens:5}}});

// 1) OFF keeps the existing rule-based body and makes no call.
settings.AI_PROVIDER='OFF';reset();
assert.equal(ctx.reportBody('DAILY','2026-12-04','2026-12-04'),ctx.summary('2026-12-04','2026-12-04'));assert.equal(fetches.length,0);

// 2) Anthropic request shape, masking, grounded ids, code-computed hours.
settings.AI_PROVIDER='ANTHROPIC';reset();
replies=[msg({headline:'설비 사양 확정 단계 진입',projects:[{project:'PJT',points:[{text:'협력사 설비 사양 회신 검토',ids:['g1']},{text:'근거 없는 문장',ids:['zzz']}]}],issues:[],followUps:[{text:'일정 재협의 필요',ids:['g2']}]})];
const daily=ctx.reportBody('DAILY','2026-12-04','2026-12-04');
const req=fetches[0];
assert.equal(req.url,'https://api.anthropic.com/v1/messages');
assert.equal(req.params.headers['anthropic-version'],'2026-10-21');assert.equal(req.params.headers['x-api-key'],'test-key-not-real');
assert.equal(req.body.model,'claude-opus-5-5');assert.equal(req.body.fallbacks,'default');assert.equal(req.body.output_config.format.type,'json_schema');assert.equal(req.body.output_config.effort,'medium');
assert(!('temperature' in req.body));
const sent=req.body.messages[0].content;assert(!sent.includes('kim@vendor.example')&&sent.includes('[외부:vendor.example]')&&sent.includes('[내부]'));
assert(daily.includes('■ 핵심: 설비 사양 확정 단계 진입')&&daily.includes('협력사 설비 사양 회신 검토')&&!daily.includes('근거 없는 문장'));
assert(daily.includes('- PJT / 설계 : 2h')&&daily.includes('합계 : 3.5h'));

// 3) Refusal, HTTP error and ungrounded output fall back to the rule body with a visible note.
for(const bad of [{json:{stop_reason:'refusal',stop_details:{category:'cyber'},content:[]}},{code:400,json:{error:{message:'bad'}}},msg({headline:'x',projects:[{project:'PJT',points:[{text:'t',ids:['nope']}]}],issues:[],followUps:[]})]){
  reset();replies=[bad];const body=ctx.reportBody('DAILY','2026-12-04','2026-12-04');
  assert(body.startsWith('※ AI 초안 생성 실패'),body);assert(body.includes(ctx.summary('2026-12-04','2026-12-04')));assert.equal(events.at(-1)[0],'AI 보고 초안 실패');}
reset();replies=[{code:529,json:{}},msg({headline:'h',projects:[{project:'PJT',points:[{text:'t',ids:['g1']}]}],issues:[],followUps:[]})];
assert(ctx.reportBody('DAILY','2026-12-04','2026-12-04').includes('■ 핵심: h'));assert.equal(fetches.length,2); // one retry on overload

// 4) Weekly AI draft keeps the template format but cannot be exported until the marker lines are removed.
reset();replies=[msg({overview:'금주 설계 검토 진행',actual:[{project:'PJT',points:[{text:'설비 사양 검토',ids:['g1']}]}],plan:[{text:'사양 확정 회의',ids:['g1']}],issues:[{stage:'설계',content:'사양|변경',response:'협의',owner:'',status:'진행',ids:['g2']}]})];
const weekly=ctx.reportBody('WEEKLY','2026-11-30','2026-12-06');
assert.throws(()=>ctx.parseWeekly(weekly),/AI 초안/);
const edited=weekly.split('\n').filter(l=>!l.includes('⟦AI초안⟧')).join('\n');const parsed=ctx.parseWeekly(edited);
assert(parsed.actual.includes('설비 사양 검토'));assert.equal(parsed.plan,'- 사양 확정 회의');assert.equal(parsed.issues,'1|설계|사양/변경|협의|확인 필요|진행');
reset();replies=[{code:500,json:{}},{code:500,json:{}}];assert.equal(ctx.reportBody('WEEKLY','2026-11-30','2026-12-06'),ctx.weeklyBody('2026-11-30','2026-12-06')); // no prefix: format must stay parseable

// 5) Monthly sections map to Slides placeholders.
reset();replies=[msg({executiveSummary:'월간 요약',achievements:[{project:'PJT',points:[{text:'사양 검토 완료',ids:['g1']}]}],risks:[],nextMonth:[{text:'발주 준비',ids:['g2']}]})];
const sec=ctx.monthlySections(ctx.reportBody('MONTHLY','2026-12-01','2026-12-31'));
assert.equal(sec['요약'],'월간 요약');assert(sec['주요 성과'].includes('사양 검토 완료'));assert.equal(sec['이슈·리스크'],'- 없음');assert(sec['공수'].includes('합계 : 3.5h'));

// 6) OpenAI GPT: Chat Completions strict JSON schema, Bearer key, refusal/length handling, model guard.
const gpt=data=>({json:{choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(data),refusal:null}}],usage:{prompt_tokens:12,completion_tokens:6}}});
settings.AI_PROVIDER='OPENAI';reset();assert.throws(()=>ctx.aiSettings(),/GPT 모델 ID/); // Claude ID left in sheet is rejected
settings.AI_MODEL='gpt-test-model';reset();props.OPENAI_API_KEY='openai-test-key';
replies=[gpt({headline:'GPT 핵심',projects:[{project:'PJT',points:[{text:'사양 회신 검토',ids:['g1']}]}],issues:[],followUps:[]})];
const gd=ctx.reportBody('DAILY','2026-12-04','2026-12-04'),g=fetches[0];
assert.equal(g.url,'https://api.openai.com/v1/chat/completions');assert.equal(g.params.headers.Authorization,'Bearer openai-test-key');assert(!('x-api-key' in g.params.headers));
assert.equal(g.body.model,'gpt-test-model');assert.equal(g.body.messages[0].role,'system');assert.equal(g.body.max_completion_tokens,16000);
assert.deepEqual([g.body.response_format.type,g.body.response_format.json_schema.strict,g.body.response_format.json_schema.name],['json_schema',true,'work_report_daily']);
assert.equal(g.body.response_format.json_schema.schema.additionalProperties,false);assert(!('reasoning_effort' in g.body)&&!('temperature' in g.body)&&!('fallbacks' in g.body));
assert(gd.includes('■ 핵심: GPT 핵심')&&gd.includes('합계 : 3.5h'));assert(events.some(e=>e[0]==='AI DAILY'&&e[1].includes('in=12 out=6')));
for(const bad of [{json:{choices:[{finish_reason:'stop',message:{content:null,refusal:'cannot help'}}]}},{json:{choices:[{finish_reason:'length',message:{content:'{"head'}}]}},{code:401,json:{error:{message:'Incorrect API key'}}}]){
  reset();replies=[bad];assert(ctx.reportBody('DAILY','2026-12-04','2026-12-04').startsWith('※ AI 초안 생성 실패'));}
settings.AI_OPENAI_REASONING='TRUE';reset();assert.equal(JSON.parse(ctx.aiHttpRequest(ctx.aiSettings(),'s','u',{},'high','WEEKLY').params.payload).reasoning_effort,'high');
delete props.OPENAI_API_KEY;reset();assert.throws(()=>ctx.aiHttpRequest(ctx.aiSettings(),'s','u',{},'low','ITEM'),/OPENAI_API_KEY/);
settings.AI_PROVIDER='ANTHROPIC';reset();assert.throws(()=>ctx.aiSettings(),/claude 모델 ID/);
settings.AI_PROVIDER='VERTEX';reset();assert.throws(()=>ctx.aiSettings(),/AI_PROVIDER/);
delete settings.AI_OPENAI_REASONING;settings.AI_MODEL='claude-opus-5-5';

// 7) AI_SEND_BODY=FALSE sends no body excerpt or body-derived summary, and skips item calls.
settings.AI_PROVIDER='ANTHROPIC';settings.AI_SEND_BODY='FALSE';reset();
replies=[msg({headline:'h',projects:[{project:'PJT',points:[{text:'t',ids:['g1']}]}],issues:[],followUps:[]})];
ctx.reportBody('DAILY','2026-12-04','2026-12-04');const minimal=JSON.parse(fetches[0].body.messages[0].content);
assert(minimal.items.every(x=>x.summary==='')&&minimal.items[0].title==='설비 사양 회신');
ctx.aiQueueWork('g1','t','secret body');assert.equal(ctx.flushAiSummaries(),0);assert.equal(fetches.length,1);
delete settings.AI_SEND_BODY;

// 8) Item summaries: only unreviewed rows whose summary was not edited by a person.
reset();
work.push(['n1','2026-12-05','Gmail','수신','a@vendor.example','견적 요청','','PJT','','견적 요청',0,0,'','미검토',''],['n2','2026-12-05','Gmail','수신','a@vendor.example','회의록','','PJT','','사람이 고친 요약',0,0,'','미검토','']);
const cells={};ctx.tab=()=>({getRange:(row,col)=>({getValue:()=>cells[row]??work[row-2][9],setValue:x=>{cells[row]=x;}})});
cells[5]='사람이 다시 고친 요약'; // sheet rows: g1=2, g2=3, n1=4, n2=5
ctx.aiQueueWork('n1','견적 요청','안녕하세요\n1차 견적을 12월 10일까지 요청드립니다. 010-1234-5678\n-----Original Message-----\n과거 메일 본문');
ctx.aiQueueWork('n2','회의록','본문');
replies=[msg({items:[{id:'n1',summary:'협력사 1차 견적 요청 접수(12/10 기한)'},{id:'n2',summary:'덮어쓰면 안 됨'},{id:'g1',summary:'배치 밖 id'}]})];
assert.equal(ctx.flushAiSummaries(),1);assert.equal(cells[4],'협력사 1차 견적 요청 접수(12/10 기한)');assert.equal(cells[5],'사람이 다시 고친 요약');assert.equal(cells[2],undefined);
const itemReq=fetches[0].body;assert.equal(itemReq.output_config.effort,'low');const itemText=itemReq.messages[0].content;
assert(itemText.includes('[전화]')&&!itemText.includes('010-1234')&&!itemText.includes('과거 메일 본문'));
reset();replies=[{code:401,json:{error:{message:'invalid x-api-key'}}}];ctx.aiQueueWork('n1','견적 요청','본문');assert.equal(ctx.flushAiSummaries(),0);assert.equal(events.at(-1)[0],'AI 항목요약 실패');
settings.AI_PROVIDER='OFF';reset();ctx.aiQueueWork('n1','t','b');assert.equal(ctx.flushAiSummaries(),0);assert.equal(fetches.length,0);
// 9) Property admin: key registration via prompt (format guard), free connection test, summary hides secrets.
let answers=[],alerts=[];const OK='OK';
ctx.SpreadsheetApp={getUi:()=>({ButtonSet:{OK_CANCEL:1},Button:{OK},prompt:()=>{const a=answers.shift();return {getSelectedButton:()=>OK,getResponseText:()=>a};},alert:m=>alerts.push(m)})};
ctx.Utilities.newBlob=s=>({getBytes:()=>Buffer.from(s,'utf8')});ctx.requireAdmin=()=> 'admin';
const realKey='sk-ant-api03-'+'x'.repeat(40)+'BwAA';
answers=['anthropic','apikey_01ExampleKeyIdNotSecret00'];assert.throws(()=>ctx.setAiApiKey(),/sk-ant-/);assert.equal(props.ANTHROPIC_API_KEY,'test-key-not-real');
answers=['anthropic','sk-ant-api03-Ab1...XyZ9'];assert.throws(()=>ctx.setAiApiKey(),/가려진/);
answers=['anthropic',' '+realKey+' '];ctx.setAiApiKey();assert.equal(props.ANTHROPIC_API_KEY,realKey);assert(alerts.at(-1).includes('BwAA')&&!alerts.at(-1).includes(realKey));
assert(!events.some(e=>String(e[1]).includes(realKey)));
answers=['gemini'];assert.throws(()=>ctx.setAiApiKey(),/ANTHROPIC 또는 OPENAI/);
answers=['openai',''];props.OPENAI_API_KEY='sk-old';ctx.setAiApiKey();assert(!('OPENAI_API_KEY' in props));
settings.AI_PROVIDER='ANTHROPIC';reset();replies=[{code:200,json:{id:'claude-opus-5-5'}}];assert.equal(ctx.testAiConnection(),true);
assert.equal(fetches.length,1);assert.equal(fetches[0].url,'https://api.anthropic.com/v1/models/claude-opus-5-5');assert.equal(fetches[0].params.method,'get');assert.equal(fetches[0].params.headers['x-api-key'],realKey);
reset();replies=[{code:401,json:{error:{message:'invalid x-api-key'}}}];assert.equal(ctx.testAiConnection(),false);assert(alerts.at(-1).includes('HTTP 401')&&alerts.at(-1).includes('키 오류'));
settings.AI_PROVIDER='OFF';reset();assert.throws(()=>ctx.testAiConnection(),/AI_PROVIDER/);
for(let i=0;i<60;i++)props['TASK_ALIAS_'+i]='12345';props.SNAP_a='file';props.BOOK_ID='book';props.SMARTSHEET_TOKEN='ss-secret-token';
const summary=ctx.showScriptPropertySummary();
assert(summary.includes('TASK_ALIAS_* : 60개')&&summary.includes('SNAP_* : 1개')&&summary.includes('ANTHROPIC_API_KEY : 설정됨(값 숨김)')&&summary.includes('SMARTSHEET_TOKEN : 설정됨(값 숨김)'));
assert(!summary.includes(realKey)&&!summary.includes('ss-secret-token'));
// 10) Task별 AI 요약(aiTaskSummary): rule format, per-Task grounding, rule fallback. 보고서 생성(reportSummaryText)은 AI를 호출하지 않는다.
const items=[
  ['w1','2026-12-01','Gmail','수신','Park <park@vendor.example>','사양 회신','','PJT','설계','협력사 설비 사양 확정, 단가 협의 요청 (park@vendor.example)',3,0,'','검토완료',''],
  ['w2','2026-12-02','Gmail','발신','lee@corp.example','견적 송부','','PJT','구매','최종 견적 송부 및 금액 확인 요청',1,0,'','검토완료','']];
settings.AI_PROVIDER='OFF';settings.AI_SEND_BODY='TRUE';reset();
assert.equal(ctx.aiTaskSummary(items,'WEEKLY'),null);assert.equal(ctx.reportSummaryText(items,'WEEKLY'),ctx.workflowReportSummary(items));
// Rule summary: removed addresses/links leave no empty brackets ("요청 ()").
const ruleText=ctx.workflowReportSummary(items);assert(!/\(\s*\)|\[\s*\]/.test(ruleText)&&ruleText.includes('단가 협의 요청'));
assert.equal(ctx.reportCleanLine('도면 재송부 요청 (qa@vendor.example)'),'도면 재송부 요청');assert.equal(ctx.reportCleanLine('자료 공유 [https://example.com/a] 및 확인 ( , )'),'자료 공유 및 확인');assert.equal(ctx.reportCleanLine('금액 (2건) 확인'),'금액 (2건) 확인');assert.equal(fetches.length,0);
settings.AI_PROVIDER='ANTHROPIC';reset();
replies=[msg({groups:[{index:0,bullets:[{text:'협력사 설비 사양 확정\n및 단가 협의 진행',ids:['g0-0']},{text:'근거 없는 문장',ids:['w1']}]},{index:1,bullets:[{text:'다른 Task id 인용',ids:['g0-0']}]},{index:7,bullets:[{text:'없는 그룹',ids:['g0-0']}]}]})];
const weeklyText=ctx.aiTaskSummary(items,'WEEKLY'),blocks=weeklyText.split('\n\n');
assert.equal(blocks[0],'설계\n• 협력사 설비 사양 확정 및 단가 협의 진행');
assert.equal(blocks[1],ctx.workflowReportSummary([items[1]]));assert(events.some(e=>e[0]==='AI 보고 요약'&&String(e[1]).includes('1개')));
const taskReq=fetches[0].body,taskSent=JSON.parse(taskReq.messages[0].content);
assert.equal(taskReq.output_config.effort,'medium');assert.equal(taskSent.type,'WEEKLY');assert.deepEqual(taskSent.groups.map(g=>g.task),['설계','구매']);
assert(!taskReq.messages[0].content.includes('park@vendor.example')&&!taskReq.messages[0].content.includes('w1')&&taskReq.messages[0].content.includes('[외부:vendor.example]'));
reset();replies=[{code:401,json:{error:{message:'invalid x-api-key'}}}];
assert.throws(()=>ctx.aiTaskSummary(items,'MONTHLY'),/HTTP 401/);
reset();replies=[msg({groups:[{index:0,bullets:[{text:'근거 없음',ids:['zz']}]}]})];
assert.throws(()=>ctx.aiTaskSummary(items,'MONTHLY'),/검증 실패/);
settings.AI_SEND_BODY='FALSE';reset();replies=[msg({groups:[{index:0,bullets:[{text:'사양 회신',ids:['g0-0']}]},{index:1,bullets:[{text:'견적 송부',ids:['g1-0']}]}]})];
ctx.aiTaskSummary(items,'WEEKLY');assert(JSON.parse(fetches[0].body.messages[0].content).groups.every(g=>g.items.every(x=>x.summary==='')));
settings.AI_SEND_BODY='TRUE';settings.AI_MAX_ITEMS='1';reset();replies=[msg({groups:[{index:0,bullets:[{text:'사양 확정',ids:['g0-0']}]}]})];
const capped=ctx.aiTaskSummary(items,'WEEKLY');assert.equal(JSON.parse(fetches[0].body.messages[0].content).groups.length,1);assert(capped.endsWith(ctx.workflowReportSummary([items[1]])));delete settings.AI_MAX_ITEMS;

// 11) AI요약 탭: AI 호출은 저장 단계에서만, 보고서는 저장 요약(관리자 수정 포함)을 쓰고 없으면 규칙 요약, 생성 후 해당 유형·기간만 삭제.
const sheetRows=[];let aiTab=null;
const makeTab=()=>({getLastRow:()=>sheetRows.length,setFrozenRows(){},deleteRow(n){sheetRows.splice(n-1,1);},
  getRange:(r,c,nr,nc)=>({setNumberFormat(f){assert.deepEqual([c,nc,f],[2,2,'@']);return this;},setValues(v){v.forEach((row,i)=>{sheetRows[r-1+i]=row.slice();});},getValues:()=>sheetRows.slice(r-1,r-1+nr).map(x=>x.slice(0,nc))})});
ctx.book=()=>({getSheetByName:n=>n==='AI요약'?aiTab:null,insertSheet:n=>{assert.equal(n,'AI요약');aiTab=makeTab();return aiTab;}});
const wk={start:'2026-11-30',end:'2026-12-04'},mo={start:'2026-12-01',end:'2026-12-31'};
settings.AI_PROVIDER='ANTHROPIC';reset();
assert.equal(ctx.reportSummaryText(items,'WEEKLY',wk),ctx.workflowReportSummary(items));assert.equal(fetches.length,0);assert.equal(aiTab,null);
replies=[msg({groups:[{index:0,bullets:[{text:'설비 사양 확정',ids:['g0-0']}]},{index:1,bullets:[{text:'근거 없음',ids:['zz']}]}]})];
assert.equal(ctx.storeAiSummaries('WEEKLY',wk,items),1);assert.equal(fetches.length,1);
assert.deepEqual([...sheetRows[0]],['유형','시작','종료','Project','Task','요약','업무건수','생성시각']);
assert.deepEqual([...sheetRows[1].slice(0,7)],['WEEKLY','2026-11-30','2026-12-04','PJT','설계','• 설비 사양 확정',1]);assert.equal(sheetRows.length,2);
reset();let text=ctx.reportSummaryText(items,'WEEKLY',wk);assert.equal(fetches.length,0);
assert.equal(text.split('\n\n')[0],'설계\n• 설비 사양 확정');assert.equal(text.split('\n\n')[1],ctx.workflowReportSummary([items[1]]));
sheetRows[1][5]='• 관리자 수정 문장\n- 두 번째 줄';text=ctx.reportSummaryText(items,'WEEKLY',wk);assert.equal(text.split('\n\n')[0],'설계\n• 관리자 수정 문장\n• 두 번째 줄');
assert.equal(ctx.reportSummaryText(items,'WEEKLY',{start:'2026-12-07',end:'2026-12-11'}),ctx.workflowReportSummary(items));assert.equal(ctx.reportSummaryText(items,'MONTHLY',wk),ctx.workflowReportSummary(items));
sheetRows[1][5]='  ';assert.equal(ctx.reportSummaryText(items,'WEEKLY',wk),ctx.workflowReportSummary(items));sheetRows[1][5]='• 설비 사양 확정';
assert.equal(ctx.reportSummaryText(items,'WEEKLY',wk,[{project:'PJT',label:'구매',text:'메모리 요약'}]).split('\n\n')[1],'구매\n• 메모리 요약');
reset();replies=[msg({groups:[{index:0,bullets:[{text:'월간 사양',ids:['g0-0']}]},{index:1,bullets:[{text:'월간 견적',ids:['g1-0']}]}]})];assert.equal(ctx.storeAiSummaries('MONTHLY',mo,items),2);assert.equal(sheetRows.length,4);
reset();replies=[{code:401,json:{error:{message:'invalid x-api-key'}}}];assert.throws(()=>ctx.storeAiSummaries('WEEKLY',wk,items),/HTTP 401/);assert.equal(sheetRows.length,4,'실패 시 기존 요약 유지');
reset();replies=[msg({groups:[{index:0,bullets:[{text:'재생성 사양',ids:['g0-0']}]}]})];ctx.storeAiSummaries('WEEKLY',wk,items);assert.equal(sheetRows.filter(r=>r[0]==='WEEKLY').length,1);assert.equal(sheetRows.find(r=>r[0]==='WEEKLY')[5],'• 재생성 사양');
assert.equal(ctx.deleteStoredAiSummaries('WEEKLY',wk),1);assert.deepEqual(sheetRows.slice(1).map(r=>r[0]),['MONTHLY','MONTHLY']);assert.equal(ctx.deleteStoredAiSummaries('WEEKLY',wk),0);
settings.AI_PROVIDER='OFF';reset();assert.throws(()=>ctx.storeAiSummaries('MONTHLY',mo,items),/AI_PROVIDER/);assert.equal(sheetRows.length,3);assert.throws(()=>ctx.storeAiSummaries('MONTHLY',mo,[]),/업무가 없습니다/);
console.log('PASS: OFF fallback, Claude request shape, masking, grounded ids, code hours, refusal/HTTP/ungrounded fallback, retry, weekly marker gate, monthly sections, OpenAI GPT shape/refusal/length/model guard, body-free mode, item summary overwrite guard, key registration format guard, free connection test, property summary hides secrets, workflow Task summary grounding/format/fallback/body-free/cap, AI요약 tab store/replace/report use/admin edit/delete, no AI call at report time');
