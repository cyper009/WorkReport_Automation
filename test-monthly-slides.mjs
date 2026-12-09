import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const settings={MONTHLY_TEMPLATE_ID:'slides',MONTHLY_DOC_TEMPLATE_ID:'ignored-doc',REPORT_FOLDER_ID:'folder'};
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync('apps-script/WorkflowDocs.gs','utf8'),ctx);
ctx.cfg=()=>settings;ctx.day=()=> '2026-11-20';ctx.workflowName=()=> 'Pilot';
const blocks=['설치일정 관리\n• 설치 일정 협의','서비스 개발\n• 기능 검토 진행'];
ctx.workflowReportSummary=items=>items.length?blocks.join('\n\n'):'Task와 작업시간 등록이 완료된 업무가 없습니다.';
let deck,trashed,closed,copies=0,mime='application/vnd.google-apps.presentation',copyName;
function shape(value){const text={value,styles:[],asString(){return this.value;},getRange(start,end){assert(start>=0&&end<=text.value.length);return {getTextStyle:()=>({setBold:bold=>text.styles.push({start,end,bold})})};}};return {getPageElementType:()=> 'SHAPE',asShape:()=>({getText:()=>text}),text};}
function slide(values){const s={elements:values.map(shape),getPageElements(){return this.elements;},replaceAllText(k,v){let count=0;this.elements.forEach(e=>{count+=e.text.value.split(k).length-1;e.text.value=e.text.value.split(k).join(v);});return count;},duplicate(){const copy=slide(this.elements.map(e=>e.text.value));deck.splice(deck.indexOf(this)+1,0,copy);return copy;},move(index){deck.splice(deck.indexOf(this),1);deck.splice(index,0,this);}};return s;}
function reset(body='{{BODY}}'){trashed=false;closed=false;deck=[slide(['{{TITLE}} / {{START}} ~ {{END}}']),slide([body]),slide(['차월 계획: {{NEXT}}'])];}
ctx.DriveApp={getFolderById:id=>{assert.equal(id,'folder');return {};},getFileById:id=>{assert.equal(id,'slides');return {getMimeType:()=>mime,getBlob(){throw Error('Monthly must not read a source blob');},makeCopy(title){copies++;copyName=title;return {getId:()=> 'copy',getUrl:()=> 'https://example.com/presentation/copy',setTrashed:()=>trashed=true};}};}};
ctx.SlidesApp={openById:id=>{assert.equal(id,'copy');return {getSlides:()=>deck.slice(),replaceAllText(k,v){deck.forEach(s=>s.replaceAllText(k,v));},saveAndClose(){closed=true;}};}};
const period={start:'2026-11-01',end:'2026-11-30'},now=new Date();reset();
assert.match(ctx.createWorkflowDocument('MONTHLY',period,[{},{}],now),/presentation/);
assert.equal(closed,true);assert.equal(trashed,false);assert.equal(deck.length,4);assert.match(copyName,/2026-11-01_2026-11-20/);
assert.equal(deck[1].elements[0].text.value,blocks[0]);assert.equal(deck[2].elements[0].text.value,blocks[1]);assert.match(deck[3].elements[0].text.value,/관리자 작성/);
for(let i=1;i<=2;i++){const t=deck[i].elements[0].text;assert.equal(t.styles[0].bold,false);const b=t.styles[1];assert.equal(b.bold,true);assert.equal(t.value.slice(b.start,b.end),blocks[i-1].split('\n')[0]);}
reset();ctx.createWorkflowDocument('MONTHLY',period,[],now);assert.equal(deck.length,3);assert.equal(deck[1].elements[0].text.styles.length,1);
for(const body of ['old sample','Header {{BODY}}','{{BODY}} {{BODY}}']){reset(body);assert.throws(()=>ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/본문 텍스트/);assert.equal(trashed,true);}
reset();deck.push(slide(['{{BODY}}']));assert.throws(()=>ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/본문 텍스트/);assert.equal(trashed,true);
mime='application/vnd.google-apps.document';const before=copies;assert.throws(()=>ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/Google Slides/);assert.equal(copies,before);mime='application/vnd.google-apps.presentation';
reset();mime='application/vnd.openxmlformats-officedocument.presentationml.presentation';ctx.Drive={Files:{create(){throw Error('Monthly conversion is forbidden');}}};const beforePptx=copies;assert.throws(()=>ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/변환이 완료된 Google Slides/);assert.equal(copies,beforePptx);mime='application/vnd.google-apps.presentation';reset();assert.match(ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/presentation/);assert.equal(closed,true);delete settings.MONTHLY_TEMPLATE_ID;assert.throws(()=>ctx.createWorkflowDocument('MONTHLY',period,[{}],now),/MONTHLY_TEMPLATE_ID/);
console.log('PASS: monthly Slides routing, native template copy, per-Task template slide duplication, period tokens, bold titles, empty report, invalid/missing slot cleanup and no Docs fallback');
