// Monthly MT native-table adapter. The template is copied; source files are never changed.
function monthlyTables(elements){const out=[];elements.forEach(e=>{const type=String(e.getPageElementType());if(type==='TABLE')out.push(e.asTable());else if(type==='GROUP')out.push(...monthlyTables(e.asGroup().getChildren()));});return out;}
function monthlyTitleTexts(elements){const out=[];elements.forEach(e=>{const type=String(e.getPageElementType());if(type==='SHAPE'){const text=monthlyOptionalText(e.asShape());if(text)out.push(text);}else if(type==='GROUP')out.push(...monthlyTitleTexts(e.asGroup().getChildren()));});return out;}
function monthlyTitleShapes(elements){const out=[];elements.forEach(e=>{const type=String(e.getPageElementType());if(type==='SHAPE'){const shape=e.asShape();if(monthlyOptionalText(shape))out.push(shape);}else if(type==='GROUP')out.push(...monthlyTitleShapes(e.asGroup().getChildren()));});return out;}
function monthlyLabel(value){return String(value||'').replace(/\s+/g,'').toLowerCase();}
function monthlyLayout(slide){
 const tables=monthlyTables(slide.getPageElements()),has=(t,label)=>{for(let r=0;r<t.getNumRows();r++)for(let c=0;c<t.getNumColumns();c++)if(monthlyLabel(monthlyOptionalText(t.getCell(r,c))?.asString()||'')===monthlyLabel(label))return true;return false;};
 const info=tables.find(t=>has(t,'Company OKR')&&has(t,'프로젝트명')&&has(t,'진척도'));
 const weeks=tables.find(t=>has(t,'W1')&&has(t,'W4')&&t.getNumRows()>=2&&t.getNumColumns()===6);
 const body=tables.find(t=>t!==info&&t!==weeks&&t.getNumRows()===2&&t.getNumColumns()===2);
 return info&&weeks&&body?{info,weeks,body}:null;
}
function monthlyInfoCell(table,label){
 for(let r=0;r<table.getNumRows();r++)for(let c=0;c<table.getNumColumns();c++){
  const cell=table.getCell(r,c),text=monthlyOptionalText(cell);if(!text||monthlyLabel(text.asString())!==monthlyLabel(label))continue;
  const column=c+(typeof cell.getColumnSpan==='function'?cell.getColumnSpan():1);
  if(column>=table.getNumColumns())break;const value=table.getCell(r,column);monthlyRequiredText(value);return value;
 }
 throw Error('월간 상단 표 항목 또는 오른쪽 입력 셀 없음: '+label);
}
function monthlyCellLocation(cell){
 const parts=[];if(typeof cell.getParentTable==='function')parts.push('표 '+cell.getParentTable().getObjectId());
 if(typeof cell.getRowIndex==='function')parts.push('행 '+(cell.getRowIndex()+1));if(typeof cell.getColumnIndex==='function')parts.push('열 '+(cell.getColumnIndex()+1));return parts.join(' / ')||'셀';
}
function monthlyClearInheritedList(text){
 if(typeof text.getListStyle!=='function'||!text.asString().length)return;
 try{text.getListStyle().removeFromList();}catch(e){if(!/has no text|does not have text/i.test(String(e)))throw e;}
}
function monthlySetCell(cell,value,color){
 let stage='텍스트 읽기';
 try{
  const text=monthlyRequiredText(cell),content=String(value??'');
  // Clear-only fields must never request character styling on an empty range.
  if(!content.trim()){stage='이전 목록 표시 제거';monthlyClearInheritedList(text);stage='빈 값 지우기';if(typeof text.clear==='function')text.clear();else text.setText('');return text;}
  stage='값 쓰기';text.setText(content);
  // Reacquire the range after mutation; do not style a stale pre-write range.
  stage='새 텍스트 범위 읽기';const written=monthlyRequiredText(cell);
  stage='이전 목록 표시 제거';monthlyClearInheritedList(written);
  stage='글자색 적용';const style=written.getTextStyle();if(!style)throw Error('입력한 텍스트의 서식 범위를 찾지 못했습니다.');style.setForegroundColor(color||'#000000');return written;
 }catch(e){throw Error('[월간 MT 2026-11-20b / '+monthlyCellLocation(cell)+' / '+stage+'] '+String(e));}
}
function monthlyRemoteSnapshot(remote,c){
 const col=name=>remote.columns.find(x=>monthlyLabel(x.title)===monthlyLabel(name)),val=(row,column)=>{const cell=column&&row.cells.find(x=>String(x.columnId)===String(column.id));return cell;};
 const wbs=col('WBS'),hours=col('A_Time'),complete=col('% Complete');if(!wbs||!hours||!complete||!remote.rows.length)throw Error('월간 보고용 Smartsheet WBS/A_Time/% Complete 컬럼과 첫 행을 확인하세요.');
 const parentIds=new Set(remote.rows.map(r=>String(r.parentId||''))),candidates=remote.rows.filter(r=>!parentIds.has(String(r.id))&&Number(val(r,hours)?.value)>0).map(r=>String(val(r,wbs)?.displayValue||val(r,wbs)?.value||'').trim()).filter(w=>/^IX(?:\.\d+)+$/i.test(w));
 candidates.sort((a,b)=>{const x=a.split('.').slice(1).map(Number),y=b.split('.').slice(1).map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(y[i]||0)-(x[i]||0);if(d)return d;}return 0;});
 const cell=val(remote.rows[0],complete),raw=cell?.value,display=String(cell?.displayValue||'');let percent=typeof raw==='number'?raw*100:(/%/.test(display)?Number(display.replace(/[% ,]/g,'')):NaN);
 if(!Number.isFinite(percent)||percent<0||percent>100)throw Error('Smartsheet 첫 행 % Complete는 0~1 숫자 또는 % 표시값이어야 합니다.');
 const assigned=col('Assigned To');let adminName=String(c.ADMIN_NAME||'').trim();
 if(!adminName&&assigned)for(const row of remote.rows){const contact=val(row,assigned),contacts=contact?.objectValue?.values||[contact?.objectValue||{}];const found=contacts.find(x=>String(x.email||'').toLowerCase()===String(c.ADMIN_EMAIL||'').toLowerCase()&&x.name);if(found){adminName=String(found.name);break;}if(String(contact?.value||'').toLowerCase()===String(c.ADMIN_EMAIL||'').toLowerCase()&&/[가-힣]/.test(String(contact?.displayValue||''))){adminName=String(contact.displayValue);break;}}
 if(!adminName||!/[가-힣]/.test(adminName))throw Error('설정 ADMIN_NAME에 ADMIN_EMAIL 계정의 한글 이름을 입력하세요.');
 return {stage:candidates.length?candidates[0].split('.').slice(0,2).join('.'):'실적 없음',percent:Math.round(percent*100)/100,adminName};
}
function monthlyProgressStyle(percent){return percent>=95?{fill:'#70AD47',font:'#000000'}:percent>=85?{fill:'#FFD966',font:'#000000'}:{fill:'#FF0000',font:'#FFFFFF'};}
function monthlyCandidates(p){return p.getSlides().map((slide,index)=>({slide,index,layout:monthlyLayout(slide)})).filter(x=>x.layout);}
function monthlyChooseSlide(matches,period,slideNumber){
 if(!matches.length)return null;
 if(String(slideNumber||'').trim()){
  const n=Number(slideNumber),chosen=matches.find(x=>x.index===n-1);
  if(!Number.isInteger(n)||n<1)throw Error('MONTHLY_TEMPLATE_SLIDE_NUMBER는 1 이상의 정수여야 합니다. 현재 값: '+String(slideNumber));
  if(!chosen)throw Error('지정한 '+n+'번 슬라이드는 월간 MT 표로 인식되지 않았습니다. 인식된 MT 슬라이드 순번: '+matches.map(x=>x.index+1).join(', ')+'. MONTHLY_TEMPLATE_SLIDE_NUMBER를 이 순번으로 변경하거나 값을 비워 자동 선택하세요. auditMonthlyTemplate 실행 로그에서 구조를 확인할 수 있습니다.');
  return chosen;
 }
 const month=Number(period.start.slice(5,7)),year=Number(period.start.slice(0,4)),dated=matches.map(x=>{const label=(monthlyOptionalText(x.layout.weeks.getCell(0,0))?.asString()||'').trim(),m=label.match(/^(?:(\d{4})\s*(?:년|[.\/-])\s*)?(\d{1,2})\s*월?$/);return {x,year:m&&m[1]?Number(m[1]):null,month:m?Number(m[2]):null,generic:/current\s*month|\{\{MONTH\}\}/i.test(label)};});
 return dated.find(v=>v.year===year&&v.month===month)?.x||dated.find(v=>v.year===null&&v.month===month)?.x||dated.find(v=>v.generic)?.x||matches[0];
}
// Read-only editor diagnostic: source deck is never edited, no Sheet UI required.
function auditMonthlyTemplate(){
 const c=cfg();if(!c.MONTHLY_TEMPLATE_ID)throw Error('MONTHLY_TEMPLATE_ID 필요');
 const p=SlidesApp.openById(c.MONTHLY_TEMPLATE_ID),slides=p.getSlides(),matches=monthlyCandidates(p),keys=rows('설정').filter(r=>String(r[0]||'').trim()==='MONTHLY_TEMPLATE_SLIDE_NUMBER');
 const result={configuredSlideNumber:String(c.MONTHLY_TEMPLATE_SLIDE_NUMBER||''),duplicateSettingRows:keys.length,totalSlides:slides.length,recognizedSlideNumbers:matches.map(x=>x.index+1),slides:slides.map((slide,index)=>({number:index+1,recognized:matches.some(x=>x.index===index),tables:monthlyTables(slide.getPageElements()).map(t=>({rows:t.getNumRows(),columns:t.getNumColumns()}))}))};
 console.log(JSON.stringify(result,null,2));return result;
}
function monthlyPreviousManual(period){
 const previous=shift(period.start,-1).slice(0,7),reports=rows('보고서').filter(r=>r[1]==='MONTHLY'&&textDate(r[2]).slice(0,7)===previous&&r[7]).slice().sort((a,b)=>String(b[4]).localeCompare(String(a[4])));
 if(!reports.length)return {};
 const id=String(reports[0][7]).match(/\/presentation\/d\/([\w-]+)/)?.[1];if(!id&&['MONTHLY_COMPANY_OKR','MONTHLY_OKR_GOAL','MONTHLY_SOLUTION'].every(key=>String(cfg()[key]||'').trim()))return {};if(!id)throw Error('전월 보고서가 Slides가 아닙니다. 월간 수동 유지값을 설정 MONTHLY_COMPANY_OKR/MONTHLY_OKR_GOAL/MONTHLY_SOLUTION에 먼저 입력하세요.');
 const p=SlidesApp.openById(id);try{const chosen=monthlyChooseSlide(monthlyCandidates(p),{start:previous+'-01'});if(chosen)return Object.fromEntries(['Company OKR','OKR 목표','적용 솔루션'].map(label=>[label,monthlyRequiredText(monthlyInfoCell(chosen.layout.info,label)).asString()]));throw Error('전월 Slides에서 월간 MT 상단 표를 찾을 수 없습니다.');}finally{p.saveAndClose();}
}
function monthlyMemberNames(c){const out=[],seen=new Set();for(const raw of [c.PROJECT_MEMBERS,c.INTERX_PROJECT_MEMBERS])for(const value of String(raw||'').split(/[,;\n]+/)){const name=value.trim(),key=name.replace(/\s+/g,'');if(name&&!seen.has(key)){seen.add(key);out.push(name);}}return out.join(', ');}
function monthlyKeywords(items){return [...new Set(items.map(r=>reportTaskHeading(taskDisplay(r[8]))))].join('\n')||'-';}
function monthlySetSummary(cell,summary){const text=monthlySetCell(cell,summary);if(!String(summary||'').trim())return;text.getTextStyle().setBold(false);let offset=0;summary.split('\n\n').forEach(block=>{const title=block.split('\n')[0];if(block.includes('\n• '))text.getRange(offset,offset+title.length).getTextStyle().setBold(true);offset+=block.length+2;});}
function fillMonthlyLayout(p,period,items,now,stored){
 const matches=monthlyCandidates(p);if(!matches.length)return false;
 const c=cfg(),anchor=monthlyChooseSlide(matches,period,c.MONTHLY_TEMPLATE_SLIDE_NUMBER),remote=loadSS(c.SMARTSHEET_SOURCE_ID),snapshot=monthlyRemoteSnapshot(remote,c),previous=monthlyPreviousManual(period),summary=reportSummaryText(items,'MONTHLY',period,stored),blocks=summary.split('\n\n'),chunks=[];let chunk='';
 // Only the generated copy is cleaned. Never modify the source template or previous reports.
 const removedBefore=matches.filter(x=>x.index<anchor.index).length;matches.filter(x=>x!==anchor).forEach(x=>x.slide.remove());anchor.index-=removedBefore;
 // Preserve all summarized facts across continuation pages; no truncation.
 blocks.forEach(block=>{if(chunk&&(chunk.length+block.length>1100||chunk.split('\n').length+block.split('\n').length>18)){chunks.push(chunk);chunk='';}chunk+=(chunk?'\n\n':'')+block;});if(chunk)chunks.push(chunk);
 const pages=[anchor.slide];for(let i=1;i<chunks.length;i++){const slide=anchor.slide.duplicate();slide.move(anchor.index+i);pages.push(slide);}
 const month=Number(period.start.slice(5,7)),next=month===12?1:month+1,manual=[['Company OKR','MONTHLY_COMPANY_OKR'],['OKR 목표','MONTHLY_OKR_GOAL'],['적용 솔루션','MONTHLY_SOLUTION']];
 pages.forEach((slide,index)=>{const {info,weeks,body}=monthlyLayout(slide);
  const fields={'프로젝트명':c.REPORT_BUSINESS_NAME||'','수행기간':String(c.REPORT_PROJECT_PERIOD||'').replace(/^기\s*간\s*[:：]\s*/,''),'PM/PMO':snapshot.adminName,'Member':monthlyMemberNames(c),'단계':snapshot.stage};
  Object.entries(fields).forEach(([key,value])=>monthlySetCell(monthlyInfoCell(info,key),value));
  manual.forEach(([label,key])=>monthlySetCell(monthlyInfoCell(info,label),previous[label]??c[key]??''));
  const progress=monthlyInfoCell(info,'진척도'),style=monthlyProgressStyle(snapshot.percent);monthlySetCell(progress,snapshot.percent+'%',style.font);progress.getFill().setSolidFill(style.fill);
  monthlySetCell(weeks.getCell(0,0),month+'월','#FFFFFF');for(let w=0;w<4;w++){const bucket=items.filter(r=>{const n=Number(textDate(r[1]).slice(8,10));return Math.min(3,Math.floor((n-1)/7))===w;});monthlySetCell(weeks.getCell(1,w+1),monthlyKeywords(bucket));}
  const link=String(c.SMARTSHEET_URL||remote.permalink||'');if(!/^https:\/\/(?:[\w-]+\.)?smartsheet\.(?:com|eu)\//i.test(link))throw Error('설정 SMARTSHEET_URL에 대상 Project의 Smartsheet 브라우저 링크를 입력하세요.');const linkText=monthlySetCell(weeks.getCell(1,5),'Smartsheet Link');linkText.getTextStyle().setLinkUrl(link);
  monthlySetCell(body.getCell(0,0),month+'월','#FFFFFF');monthlySetCell(body.getCell(0,1),next+'월','#FFFFFF');monthlySetSummary(body.getCell(1,0),chunks[index]);monthlySetCell(body.getCell(1,1),'');
  monthlyTitleShapes(slide.getPageElements()).forEach(shape=>{const value=monthlyOptionalText(shape)?.asString()||'';if(/PROJECT_NAME/.test(value))monthlySetCell(shape,c.PROJECT_NAME||'');});
 });return true;
}
