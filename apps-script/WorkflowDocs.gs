function workflowTemplate(type){const c=cfg();return type==='MONTHLY'?c.MONTHLY_TEMPLATE_ID:c.WEEKLY_TEMPLATE_ID;}
// Rule-based report summarization (no external transfer). reportSummaryText uses AiReport.gs first only when AI_PROVIDER is set.
function reportCleanLine(value){
 let s=String(value||'').normalize('NFKC').replace(/\[cid:[^\]]*\]/gi,'').replace(/\[?https?:\/\/[^\s\]]+\]?/gi,'').replace(/<?[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}>?/gi,'').trim();
 if(!s||/^(?:From|Sent|To|Cc|Bcc|Subject|보낸 사람|받는 사람|참조|제목)\s*[:：]/i.test(s)||/^>/.test(s)||/님이\s*작성\s*[:：]?/.test(s)||/^(?:On\s.+wrote:|[-_]{3,}|Original Message)/i.test(s))return '';
 if(/^(?:\[.*\bCI\]|[A-Z][A-Z0-9&. -]{1,50}\s+(?:Corp\.?|Inc\.?|Co\.?,?\s*Ltd\.?|LLC)|Manufacturing\s+.*Team)\s*$/i.test(s)||/^(?:Tel|Fax|Mobile|전화|팩스)\s*[:：+\d(]|^www\./i.test(s))return '';
 if(/^[\w가-힣 .()\-]+\.(?:hwp|hwpx|docx?|xlsx?|pptx?|pdf|png|jpe?g)\s*$/i.test(s))return '';
 s=s.replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/gi,'').replace(/^\[(?:공유|검토|안내|요청|회의)\]\s*/,'').replace(/^\s*(?:[-•·]|\d+[.)])\s*/,'');
 s=s.replace(/^(?:안녕하세요|안녕하십니까|수고\s*많으십니다)[.!。]?\s*/,'').replace(/^[^.!。]{1,40}(?:책임|대리|연구원|입니다|드립니다)\s*입니다[.!。]?\s*/,'');
 if(!s||/^[^.!。]{1,45}(?:책임|대리|연구원|팀장|담당|입니다)\s*(?:입니다)?[.!。]?$/.test(s)&&!/(?:요청|확인|완료|계획|변경|준비|진행|검토)/.test(s))return '';
 s=s.replace(/^(?:내용\s*확인\s*)?감사(?:합니다|드립니다)[.!。]?\s*/,'').replace(/^아래\s*내용\s*참고\s*부탁드립니다[.!。]?\s*/,'');if(!s||/^즐거운\s.{0,30}(?:보내십시오|보내세요)[.!。]?$|^좋은\s.{0,20}(?:보내세요|되세요)[.!。]?$|^업무에\s*참조하시기\s*바랍니다[.!。]?$/.test(s))return '';
 // URL·메일 주소를 지운 뒤 남는 빈 괄호("요청 ()")와 그 앞 공백을 지운다.
 s=s.replace(/\[.*\bCI\]/gi,'').replace(/\s*(?:\(\s*[,;:/]*\s*\)|\[\s*[,;:/]*\s*\]|\{\s*\}|<\s*>)/g,'').replace(/\s*\(\d+(?:\.\d+)?h\)\s*$/,'').replace(/\\(?=\d)/g,'₩').replace(/\s+/g,' ').trim();
 return s;
}
function reportCompactSentence(value){
 return value.replace(/^\(([^)]*)\)\s*/,(m,inside)=>/(?:위함|참고)/.test(inside)&&!/(?:조건|승인|심의|후|예정)/.test(inside)?'':m).replace(/^유선상\s*연락드린\s*내용으로\s*/,'').replace(/^[가-힣]{1,5}(?:책임님|대리님|팀장님)[,\s]*/,'').replace(/^혹시\s*/,'').replace(/^(.+?)이?\s*확정되었나요\?$/,'$1 확정 여부 확인 요청').replace(/^금번\s*진행\s*예정인\s*/,'').replace(/\s*관련하여\s*/,' ').replace(/첨부파일(?:과\s*같이|로)?\s*/g,'').replace(/송부드리오니\s*/,'송부, ').replace(/금액\s*확인\s*부탁드리며,\s*/,'금액 확인 요청; ')
 .replace(/투자금액을?\s*(₩?[\d,]+)\s*보고하였는데,\s*(.{2,25}?)으로\s*(₩?[\d,]+)으로\s*약\s*(₩?[\d,]+)\s*감소(?:하게\s*되었습니다)?\.?$/,'투자금액 $1 → $3 ($2, $4 감소)')
 .replace(/(?:확인|참고)하시기\s*바랍니다\.?$/,'확인 요청').replace(/확인\s*부탁드리(?:겠습니|ㅂ니)다\.?$/,'확인 요청').replace(/부탁드리(?:겠습니|ㅂ니)다\.?$/,'요청').replace(/요청드립니다\.?$/,'요청').replace(/부탁드립니다\.?$/,'요청')
 .replace(/전달해\s*드리도록\s*하겠습니다\.?$/,'전달 예정').replace(/준비하도록\s*하겠습니다\.?$/,'준비 예정').replace(/진행하도록\s*하겠습니다\.?$/,'진행 예정').replace(/송부드(?:립니다|리겠습니다)\.?$/,m=>m.includes('겠')?'송부 예정':'송부').replace(/공유드립니다\.?$/,'공유')
 .replace(/정리하여\s*보내오니(?:\s*업무에\s*참조하시기\s*바랍니다)?\.?$/,'정리·송부').replace(/감소하게\s*되었습니다\.?$/,'감소').replace(/진행하였습니다\.?$/,'진행').replace(/진행함\.?$/,'진행').replace(/안내드립니다\.?$/,'안내').replace(/진행\s*예정(?:인\s*사항)?입니다\.?$/,'진행 예정').replace(/필요하네요\.?$/,'필요')
 .replace(/사용하고자\s*합니다\.?$/,'사용 계획').replace(/진행하는\s*것이\s*좋을\s*듯(?:\s*하오니\s*참고하세요)?\.?$/,'진행 권고').replace(/하오니\s*참고하세요\.?$/,'의견').replace(/\s*\((?:업무에?\s*)?참조\)\s*$/,'').replace(/(?:업무에\s*)?참조하시기\s*바랍니다\.?$/,'').replace(/(?:의\s*건|관련의\s*건)\s*$/,'').replace(/\s+/g,' ').trim();
}
function reportEvidenceSentences(row){
 const title=reportCompactSentence(reportCleanLine(row[5])),lines=String(row[9]||'').split(/\r?\n/),parts=[];let buffer='';
 const flush=()=>{if(buffer.trim())parts.push(buffer.trim());buffer='';};
 for(const raw of lines){if(/^(?:[-_]{3,}\s*(?:Original|Forwarded)|On\s.+wrote:)|님이\s*작성\s*[:：]?/.test(raw)){flush();break;}const line=reportCleanLine(raw);if(!line){flush();continue;}if(reportCompactSentence(line)===title){flush();continue;}
  if(/^\s*(?:\d+[.)]|[-•])\s*/.test(raw))flush();buffer+=(buffer?' ':'')+line;
  if(/[.!?。]$/.test(line)||/(?:완료|진행|협의|요청|필요|예정|확인|사항|드립니다|습니다|하겠습니다|부합하지는?\s*않음|좋을듯|진행함)$/.test(line))flush();
 }flush();
 const sentences=parts.flatMap(p=>p.split(/(?<=[.!?。])\s+(?=[가-힣A-Za-z0-9(])/)).map(reportCompactSentence).filter(s=>s.length>=7&&/[가-힣A-Za-z]/.test(s)&&!(s.length<26&&/(?:관련\s*서류|신청서|필요\s*서류\s*목록)$/.test(s)));
 const facts=sentences.filter(s=>/(?:요청|확인|완료|확정|보류|지연|반려|불가|협의|진행|검토|변경|계획|예정|준비|전달|제출|송부|공유|설치|개발|분석|감소|절감|명확화|심의|여부|필요|적용|안내|회신|승인|처리|오류|장애|실패|중단|않음|부합하지|부족|이슈)/i.test(s));
 return facts.length?facts:(title?[title+(/(?:완료|진행|협의|요청|송부|제출|검토|예정)/.test(title)?'':' / 세부 결과 확인 필요')]:[]);
}
function reportEvidenceKey(text){return text.toLowerCase().replace(/(?:드립니다|합니다|입니다|되었습니다|요청|부탁|의\s*건)/g,'').replace(/[^a-z0-9가-힣]/g,'');}
function reportEvidenceState(text){return [/(?:요청|문의|예정|계획|하겠습니다|여부|심의|후\s*진행|확인\s*후)/.test(text),/(?:불가|반려|보류|미완료|미확정|지연|않|아니라|못)/.test(text)].join(':');}
function reportSimilarEvidence(a,b){
 if(reportEvidenceState(a)!==reportEvidenceState(b))return false;
 const numbers=s=>(s.match(/\d[\d,.]*(?:만원|원|h|시|일|월)?/g)||[]).join('|');if(numbers(a)!==numbers(b))return false;
 const ka=reportEvidenceKey(a),kb=reportEvidenceKey(b);if(ka===kb)return true;if(Math.min(ka.length,kb.length)<12)return false;
 const grams=s=>new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3))),ga=grams(ka),gb=grams(kb);let shared=0;ga.forEach(g=>{if(gb.has(g))shared++;});return 2*shared/(ga.size+gb.size)>0.72;
}
function reportFactScore(text){return (/(?:[₩￦]|\d[\d,]*\s*(?:만원|원)|금액|예산|견적)/.test(text)?4:0)+2*Math.min(3,(text.match(/[₩￦]\d[\d,]*|\d[\d,]*\s*만원/g)||[]).length)+(/(?:감소|절감)/.test(text)?2:0)+(/(?:심의|불가|반려|보류|지연|미확정|여부|지급일정|날인|인감|조건|않음)/.test(text)?3:0)+(/(?:NC코드|않음)/.test(text)?2:0)+(/(?:정리·송부|송부|제출|완료|명확화|사전협의|사전 협의)/.test(text)?2:0)+(/(?:CAM|DT|NC|AI|CNC|협동로봇|사업계획|협약변경|협약 변경)/i.test(text)?2:0)+(/(?:금요일|기한|까지|\d+월\s*\d+일)/.test(text)?1:0)-(text.length>180?2:0)-(text.length<20&&!/(?:요청|확인|완료|진행|송부|제출|예정|필요)/.test(text)?4:0);}
function reportShortenFact(text,limit){if(text.length<=limit)return text;const clauses=text.split(/,\s+|[;；]/),critical=/(?:않|불가|반려|보류|미확정|여부|심의|확인.*후|승인.*후|계획|예정|요청|금액|[₩￦]|\d.*원)/;if(clauses.length>1){const keep=clauses.filter((s,i)=>i===0||critical.test(s));if(keep.join(', ').length<=limit&&keep.length)return keep.join(', ');}return text;}
function reportSelectionScore(f,facts){const text=f.text,reduction=/(?:감소|절감)/.test(text);return f.score-(facts.some(p=>p.index===f.index)?2:0)-(reduction&&facts.some(p=>/(?:감소|절감)/.test(p.text))?8:0)+(/(?:별개|별도)/.test(text)?2:0)+(/(?:금요일|기한|까지)/.test(text)?3:0)-(/서류\s*목록\s*안내/.test(text)?2:0);}
function reportBusinessSentence(value,row){
 let s=reportCompactSentence(String(value||'')),context=String(row[5]||'')+' '+String(row[9]||'');
 s=s.replace(/Meeting/gi,'회의').replace(/관련\s*부서\s*회의건/g,'관련 부서 회의')
 .replace(/^요청하신\s*명일\s*\(([^)]+)\)\s*회의건에\s*대한\s*일정등록\s*건이오니\s*참고\s*바랍니다\.?$/,(_,d)=>d+' '+(/관련\s*부서/.test(context)?'관련 부서 ':'')+'회의 일정 등록')
 .replace(/([가-힣A-Za-z ]+?)건에 대한 일정등록/g,'$1 일정 등록').replace(/\s*건이오니\s*참고\s*바랍니다\.?$/,'').replace(/^금일\s*회의\s*후\s*말씀드린[,\s]*/,'')
 .replace(/현장에서\s*사용된\s*(.+?)(?:이지만|지만)\s*전달\s*받지\s*못한\s*(.+?)에\s*대한\s*번호입니다\.?$/,'현장 사용 $1 중 미전달 $2의 번호 공유')
 .replace(/투자금액\s*(₩?[\d,]+)\s*→\s*(₩?[\d,]+)\s*\((.+?),\s*(₩?[\d,]+)\s*감소\)/,'투자금액을 $1에서 $2으로 조정($3, $4 감소)')
 .replace(/^해당\s*내용\s*반영하여\s*/,'변경사항을 반영한 ').replace(/\bH\/W\b/g,'HW').replace(/NC프로그램/g,'NC 프로그램')
 .replace(/공유드리(?:오니|며)\s*/g,'공유, ').replace(/자료를?\s*공유드립니다\.?$/,'자료 공유').replace(/(검토|확인)\s*부탁\s*드립니다\.?$/,'$1 요청')
 .replace(/준비하도록\s*하겠습니다\.?$/,'준비 예정').replace(/진행하는\s*것이\s*좋을듯\.?$/,'추진 권고').replace(/필요한\s*상황입니다\.?$/,'필요')
 .replace(/^(.+)(?:이|가)\s+(.+?)에서\s*이루어지는게\s*아니라,\s*(.+?)\s*전에\s*이루어지는\s*점\s*공유(?:\([^)]*\))?\.?$/,'$1 적용 시점을 $3 전 단계로 명확화($2 단계가 아님)')
 .replace(/^.*?과제담당\s*위원의\s*입장은,\s*(.+?)\s*상황은\s*성격에\s*부합하지는?\s*않음\.?$/,'과제 담당 의견: $1 방식은 과제 목적에 부합하지 않음')
 .replace(/하게되는/g,'하는').replace(/^\(결론\)\s*/,'').replace(/기업에서\s*진행하고자하는\s*방향으로\(([^)]+)\)/,'$1에 대한 ')
 .replace(/협약변경신청을\s*해서\s*심의를\s*거치고\s*/,'협약변경 신청·심의 후 ').replace(/여부를\s*확인받은\s*후\s*진행\s*권고/,'여부 확인 후 추진 권고')
 .replace(/^요청하신\s*/,'').replace(/관련\s*서류를\s*정리·송부/,'관련 서류 정리·송부')
 .replace(/^아래\s*([\d, ]+)번을\s*/,(m,n)=>{const topic=/투자\s*항목\s*변경/.test(context)?'투자 항목 변경 관련 ':'';return topic+n.trim()+'번 항목을 ';})
 .replace(/금주\s*금요일/g,'해당 주 금요일').replace(/고객사\s*Review/gi,'고객 검토').replace(/CAM\s*Simulation/gi,'CAM 시뮬레이션')
 .replace(/감리\s*시\s*보류로\s*판정된/g,'감리 보류 항목인').replace(/의\s*기능에\s*대해\s*(\d+차)\s*고객\s*검토를\s*위한/,'의 $1 고객 검토를 위한')
 .replace(/사전협의를?\s*진행/g,'사전 협의 진행').replace(/NC코드/g,'NC 코드').replace(/가공현장/g,'가공 현장')
 .replace(/^설치\s*업체\s*견적서를\s*송부,\s*금액\s*확인\s*요청;\s*최종\s*금액은\s*(.+?)으로\s*진행\s*예정$/,'최종 설치 견적 $1 송부 및 금액 확인 요청(진행 예정)')
 .replace(/하기\s*위함(?:입니다)?\.?$/,'목적').replace(/^상기\s+/,'').replace(/\s+/g,' ').trim();
 return s;
}
function reportBusinessRole(text){if(/심의|승인.*후|확인.*후|불가|반려|보류|미확정|미완료|지연|않|못|여부|필요|요청|예정|계획|권고/.test(text))return 2;if(/변경으로|사양 변경|예산|투자금액|절감|감소|목적|배경/.test(text))return 0;return 1;}
function reportBusinessScore(text){return reportFactScore(text)-(/일정\s*등록|참고.*바랍|일정.*안내/.test(text)?6:0);}
function reportTaskHeading(label){const value=String(label||'').trim(),match=value.match(/^[A-Za-z0-9]+(?:\.\d+)+\s*\|\s*(.+)$/);return match?match[1].trim():value;}
function workflowReportSummary(items){
 if(!items.length)return 'Task와 작업시간 등록이 완료된 업무가 없습니다.';const groups=new Map();
 items.forEach((r,index)=>{const label=reportTaskHeading(taskDisplay(r[8])),key=JSON.stringify([r[7],label]),g=groups.get(key)||{label,hours:0,count:0,facts:[]};g.hours+=r[10];g.count++;reportEvidenceSentences(r).map(text=>reportBusinessSentence(text,r)).filter(Boolean).forEach(text=>{const old=g.facts.find(f=>reportSimilarEvidence(f.text,text));if(old){if(String(textDate(r[1]))>old.date){old.text=text;old.date=String(textDate(r[1]));old.score=reportBusinessScore(text);}return;}g.facts.push({text,date:String(textDate(r[1])),index,score:reportBusinessScore(text)});});groups.set(key,g);});
 return [...groups.values()].map(g=>{const facts=[],remaining=g.facts.slice();while(facts.length<3&&remaining.length){remaining.sort((a,b)=>reportSelectionScore(b,facts)-reportSelectionScore(a,facts)||b.date.localeCompare(a.date)||a.index-b.index);facts.push(remaining.shift());}facts.sort((a,b)=>reportBusinessRole(a.text)-reportBusinessRole(b.text)||a.date.localeCompare(b.date)||a.index-b.index);return g.label+'\n'+(facts.length?facts.map(f=>'• '+reportShortenFact(f.text,160)).join('\n'):'• 세부 업무요약 확인 필요');}).join('\n\n');
}
// 보고서 실적란은 Apps Script가 만든다(AI 호출 없음). AI요약 탭에 같은 유형·기간·Project·Task의 저장 요약이 있으면 그 문장을, 없으면 규칙 요약을 쓴다. 형식은 동일하다.
// stored(검증 전용)를 넘기면 탭 대신 그 목록 [{project,label,text}]을 쓴다.
function reportStoredLines(text){return String(text||'').split(/\r?\n/).map(l=>l.replace(/^\s*[•·\-*]\s*/,'').replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,5).map(l=>l.slice(0,300));}
function reportSummaryText(items,type,period,stored){
 let list=stored||[];
 if(!stored&&period&&typeof storedAiSummaries==='function'){try{list=storedAiSummaries(type,period);}catch(e){log('AI 요약 읽기 실패',type+': '+String(e&&e.message||e).slice(0,300));list=[];}}
 if(!list.length||!items.length)return workflowReportSummary(items);
 const groups=new Map();items.forEach(r=>{const label=reportTaskHeading(taskDisplay(r[8])),key=JSON.stringify([r[7],label]),g=groups.get(key)||{project:String(r[7]||'').trim(),label,rows:[]};g.rows.push(r);groups.set(key,g);});
 return [...groups.values()].map(g=>{const hit=list.find(x=>String(x.project||'').trim()===g.project&&String(x.label||'').trim()===g.label),lines=hit?reportStoredLines(hit.text):[];return lines.length?g.label+'\n'+lines.map(t=>'• '+t).join('\n'):workflowReportSummary(g.rows);}).join('\n\n');
}
function formatReportTaskHeadings(text,start,summary){
 const value=String(summary);if(!value.length)return;text.setBold(start,start+value.length-1,false);if(!value.includes('\n• '))return;
 let offset=0,heading=true;value.split('\n').forEach(line=>{if(!line.trim())heading=true;else if(heading){text.setBold(start+offset,start+offset+line.length-1,true);heading=false;}offset+=line.length+1;});
}
function replaceWorkflowToken(body,token,value,onInserted){
 const pattern=token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),matches=[];let found=body.findText(pattern);
 // Snapshot then edit backwards: literal $, backslashes and token-like work text stay untouched.
 while(found){matches.push(found);found=body.findText(pattern,found);}
 matches.reverse().forEach(match=>{const text=match.getElement().asText(),start=match.getStartOffset(),end=match.getEndOffsetInclusive();text.deleteText(start,end);text.insertText(start,String(value));if(typeof onInserted==='function')onInserted(text,start,String(value));});
 return matches.length;
}
function weeklyReportHeaderParagraphs(body){
 const result=[];for(let i=0;i<body.getNumChildren();i++){const child=body.getChild(i),kind=String(child.getType());if(kind==='TABLE')break;const p=kind==='PARAGRAPH'?child.asParagraph():kind==='LIST_ITEM'?child.asListItem():null;if(!p)continue;const text=p.getText().trim();if(/^\s*(?:\d+[.)]\s*)?(?:주간|월간)\s*(?:업무|실적|진행사항)\s*$/.test(text)||text.includes('{{BODY}}'))break;result.push(p);}return result;
}
function insertWeeklyHeaderParagraph(body,text,after,before,prototype){
 let index=before?body.getChildIndex(before):after?body.getChildIndex(after)+1:0;
 const p=body.insertParagraph(index,text);if(prototype&&typeof prototype.getAttributes==='function')p.setAttributes(prototype.getAttributes());return p;
}
function applyWeeklyReportHeader(body,c){
 const fields=[['REPORT_BUSINESS_NAME','{{BUSINESS_NAME}}',/^\s*사\s*업\s*명\s*[:：]/,'사업명 : '],['REPORT_PROJECT_PERIOD','{{PROJECT_PERIOD}}',/^\s*기\s*간\s*[:：]/,'기 간 : ']],yearKey='REPORT_YEAR_PERIODS';
 if(![...fields.map(f=>f[0]),yearKey].some(k=>Object.prototype.hasOwnProperty.call(c,k)))return;
 const rawYear=String(c[yearKey]||'').trim(),years=rawYear&&rawYear!=='-'?rawYear.split(/\r?\n/).map(s=>s.trim().replace(/^[-•·]\s*/,'' )).filter(Boolean):[];
 if(years.some(s=>!/^\d+\s*(?:년차|연차)\s*[:：]\s*.+/.test(s)))throw Error('REPORT_YEAR_PERIODS는 한 줄에 1년차: 기간 형식으로 입력하세요. 줄바꿈은 Alt+Enter입니다.');
 const tokens=[...fields.map(([key,token,pattern])=>[key,token,String(c[key]||'').trim().replace(pattern,'').trim()]),[yearKey,'{{YEAR_PERIODS}}',rawYear==='-'?'-':years.map(s=>'- '+s).join('\n')]],handled=new Set();
 tokens.forEach(([key,token,value])=>{const pattern=token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');if(!body.findText(pattern))return;if(!value)throw Error('주간 양식의 '+token+'에 사용할 설정 '+key+'를 입력하세요. 제거할 경우 -를 입력하세요.');replaceWorkflowToken(body,token,value==='-'?'':value);handled.add(key);});
 const yearPattern=/^\s*[-•·]?\s*\d+\s*(?:년차|연차)\s*[:：]/;
 for(const [key,,pattern,prefix] of fields){const value=String(c[key]||'').trim().replace(pattern,'').trim();if(!value||handled.has(key))continue;const ps=weeklyReportHeaderParagraphs(body),existing=ps.find(p=>pattern.test(p.getText()));if(value==='-'){if(existing)existing.removeFromParent();continue;}if(existing){existing.setText(prefix+value);continue;}
  const before=key==='REPORT_BUSINESS_NAME'?ps.find(p=>/^\s*기\s*간\s*[:：]/.test(p.getText())||yearPattern.test(p.getText())):ps.find(p=>yearPattern.test(p.getText()));insertWeeklyHeaderParagraph(body,prefix+value,before?null:ps.slice(-1)[0],before,ps.slice(-1)[0]);
 }
 if(!rawYear||handled.has(yearKey))return;const ps=weeklyReportHeaderParagraphs(body),existing=ps.filter(p=>yearPattern.test(p.getText())),prototype=existing[0]||ps.find(p=>/^\s*기\s*간\s*[:：]/.test(p.getText()))||ps.slice(-1)[0];
 const attributes=prototype&&typeof prototype.getAttributes==='function'?prototype.getAttributes():null;let previous=null;
 years.forEach((line,i)=>{if(existing[i]){const p=existing[i];p.setText((String(p.getType())==='LIST_ITEM'?'':'- ')+line);previous=p;}else{const anchor=previous||ps.find(p=>/^\s*기\s*간\s*[:：]/.test(p.getText()))||ps.slice(-1)[0];const p=insertWeeklyHeaderParagraph(body,'- '+line,anchor,null,null);if(attributes)p.setAttributes(attributes);previous=p;}});
 for(let i=existing.length-1;i>=years.length;i--)existing[i].removeFromParent();
}
// opts(검증 전용): folderId는 저장 위치, titlePrefix는 제목 앞 표시. 운영 호출은 opts 없이 REPORT_FOLDER_ID를 쓴다.
function createWorkflowDocument(type,period,items,now,opts){
 if(type==='MONTHLY')return createWorkflowMonthlySlides(period,items,now,opts);
 const c=cfg(),template=workflowTemplate(type),folderId=opts&&opts.folderId||c.REPORT_FOLDER_ID;if(!template||!folderId)throw Error('보고서 Docs/DOCX 양식과 REPORT_FOLDER_ID 필요');
 const kind=type==='WEEKLY'?'주간보고':'월간보고',title=(opts&&opts.titlePrefix||'')+workflowName()+' '+kind+'_'+period.start+'_'+period.end;
 const folder=DriveApp.getFolderById(folderId),source=DriveApp.getFileById(template);let f;
 if(source.getMimeType()==='application/vnd.google-apps.document')f=source.makeCopy(title,folder);
 else if(source.getMimeType()==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'){
  const result=Drive.Files.create({name:title,mimeType:'application/vnd.google-apps.document',parents:[folderId]},source.getBlob(),{fields:'id',supportsAllDrives:true});f=DriveApp.getFileById(result.id);
 }else throw Error('주간/월간 양식은 Google Docs 또는 DOCX여야 합니다. Slides 양식은 MONTHLY_DOC_TEMPLATE_ID에 사용할 수 없습니다.');
 try{
  const d=DocumentApp.openById(f.getId()),body=d.getBody(),actual=reportSummaryText(items,type,period,opts&&opts.summaries);
  if(type==='WEEKLY')applyWeeklyReportHeader(body,c);
  const end=period.end<day(now)?period.end:day(now);
  const tokenBody=body.findText('\\{\\{BODY\\}\\}');
  if(tokenBody){const values={'{{TITLE}}':title,'{{START}}':period.start,'{{END}}':end,'{{NEXT}}':'관리자 작성','{{ISSUES}}':'관리자 검토 필요','{{BODY}}':actual};Object.entries(values).forEach(([k,v])=>replaceWorkflowToken(body,k,v,k==='{{BODY}}'?formatReportTaskHeadings:null));}
  else {
   const tables=body.getTables();if(tables.length<2||tables[0].getNumRows()<2||tables[0].getRow(0).getNumCells()!==2||tables[1].getRow(0).getNumCells()!==6)throw Error('양식에 {{BODY}} 자리표시자 또는 2열 업무표/6열 이슈표가 필요합니다.');
   const label=type==='WEEKLY'?'주간보고서 ('+period.start+' ~ '+end+')':Number(period.start.slice(5,7))+'월 월간보고서';
   const paras=body.getParagraphs(),heading=paras.find(p=>/주간보고서|월간보고서/.test(p.getText()));if(heading)heading.setText(label);
   paras.filter(p=>/^작성일자\s*[:：]/.test(p.getText())).forEach(p=>p.setText('작성일자 : '+day(now)));
   const table=tables[0],next=type==='WEEKLY'?weekPeriod(shift(weekPeriod(period.end).start,7)):monthPeriod(shift(period.end,1));
   table.getCell(0,0).setText((type==='WEEKLY'?'금주':'금월')+' 실적 ('+period.start+' ~ '+end+')');
   table.getCell(0,1).setText((type==='WEEKLY'?'차주':'차월')+' 계획 ('+next.start+' ~ '+next.end+')');
   const actualCell=table.getCell(1,0);actualCell.setText(actual);formatReportTaskHeadings(actualCell.editAsText(),0,actual);table.getCell(1,1).setText('관리자 작성');
   const issues=tables[1];while(issues.getNumRows()>1)issues.removeRow(1);const row=issues.appendTableRow();['','','수집 항목만으로 이슈 여부를 확정하지 않았습니다.','관리자 검토 필요','',''].forEach(x=>row.appendTableCell(x));
  }
  d.saveAndClose();return f.getUrl();
 }catch(e){try{f.setTrashed(true);}catch(cleanup){console.warn(String(cleanup));}throw e;}
}

// Monthly: duplicate the native template; one summarized Task per content slide.
function monthlyOptionalText(object){
 try{const text=object.getText();if(!text)return null;text.asString();return text;}
 catch(e){if(/has no text|does not have text|텍스트가 없|텍스트.*없습니다/i.test(String(e)))return null;throw e;}
}
function monthlyRequiredText(object){const text=monthlyOptionalText(object);if(!text)throw Error('월간 양식의 입력 위치에 텍스트를 쓸 수 없습니다. 병합 셀의 시작 칸 또는 텍스트 상자를 사용하세요.');return text;}
function monthlySlideTexts(elements){
 const out=[];elements.forEach(e=>{const type=String(e.getPageElementType());
  if(type==='SHAPE'){const text=monthlyOptionalText(e.asShape());if(text)out.push(text);}
  else if(type==='GROUP')out.push(...monthlySlideTexts(e.asGroup().getChildren()));
  else if(type==='TABLE'){const t=e.asTable();for(let r=0;r<t.getNumRows();r++)for(let c=0;c<t.getNumColumns();c++){const text=monthlyOptionalText(t.getCell(r,c));if(text)out.push(text);}}
 });return out;
}
function monthlyBodySlots(slide){return monthlySlideTexts(slide.getPageElements()).filter(t=>t.asString().includes('{{BODY}}'));}
function createWorkflowMonthlySlides(period,items,now,opts){
 const c=cfg(),folderId=opts&&opts.folderId||c.REPORT_FOLDER_ID;if(!c.MONTHLY_TEMPLATE_ID||!folderId)throw Error('월간 Slides: MONTHLY_TEMPLATE_ID와 REPORT_FOLDER_ID 필요');
 const source=DriveApp.getFileById(c.MONTHLY_TEMPLATE_ID),mime=source.getMimeType();if(mime!=='application/vnd.google-apps.presentation')throw Error('MONTHLY_TEMPLATE_ID에는 변환이 완료된 Google Slides 양식 ID를 입력하세요.');
 const end=period.end<day(now)?period.end:day(now),title=(opts&&opts.titlePrefix||'')+workflowName()+' 월간보고_'+period.start+'_'+end;
 const f=source.makeCopy(title,DriveApp.getFolderById(folderId));let stage='Slides 열기';
 try{
  const p=SlidesApp.openById(f.getId());stage='MT 표 채우기';
  if(typeof fillMonthlyLayout==='function'&&fillMonthlyLayout(p,period,items,now,opts&&opts.summaries)){p.saveAndClose();return f.getUrl();}
  stage='본문 자리표시자 검색';const slides=p.getSlides(),matches=[];
  slides.forEach((slide,index)=>monthlyBodySlots(slide).forEach(text=>matches.push({slide,index,text})));
  if(matches.length!==1||matches[0].text.asString().trim()!=='{{BODY}}')throw Error('월간 Slides 양식의 본문 텍스트 상자(또는 표 셀) 한 곳에 {{BODY}}만 입력하세요. 기존 샘플 실적은 제거하세요.');
  const actual=reportSummaryText(items,'MONTHLY',period,opts&&opts.summaries),blocks=actual.split(/\n\n/).filter(Boolean),anchor=matches[0],pages=[anchor.slide];
  // Duplicate before replacing any tokens so every content page inherits the template.
  for(let i=1;i<blocks.length;i++){const slide=anchor.slide.duplicate();slide.move(anchor.index+i);pages.push(slide);}
  const values={'{{TITLE}}':title,'{{START}}':period.start,'{{END}}':end,'{{MONTH}}':Number(period.start.slice(5,7))+'월','{{DATE}}':day(now),'{{PROJECT_NAME}}':workflowName(),'{{NEXT}}':'관리자 작성','{{ISSUES}}':'관리자 검토 필요'};
  stage='자리표시자 치환';Object.entries(values).forEach(([key,value])=>p.replaceAllText(key,value));
  pages.forEach((slide,i)=>{const text=monthlyBodySlots(slide)[0],block=blocks[i];slide.replaceAllText('{{BODY}}',block);const value=text.asString(),start=value.indexOf(block);if(start<0)throw Error('월간 실적 본문 치환 확인 실패');text.getRange(start,start+block.length).getTextStyle().setBold(false);if(items.length){const length=block.split('\n')[0].length;text.getRange(start,start+length).getTextStyle().setBold(true);}});
  p.saveAndClose();return f.getUrl();
 }catch(e){console.error('[월간 Slides 2026-11-20b / '+stage+'] '+String(e.stack||e));try{f.setTrashed(true);}catch(cleanup){console.warn(String(cleanup));}throw Error('[월간 Slides 2026-11-20b / '+stage+'] '+String(e));}
}
