import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const fixtures={'휴일':[['2026-11-30','회사휴무']], '분류':[['1','A','설계','설계|design','1'],['2','B','검토','검토','2']], '업무':[]};
const ctx=vm.createContext({console,Utilities:{formatDate(d,tz,fmt){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);if(fmt==='yyyy-MM-dd')return parts;const wd=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'}).format(d);return String({Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7}[wd]);}}});
vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8'),ctx);vm.runInContext(fs.readFileSync('apps-script/TaskRegistration.gs','utf8'),ctx);ctx.rows=n=>fixtures[n]||[];ctx.snapshotTaskId=()=> '';
assert.equal(ctx.shift('2026-12-31',1),'2027-01-01');assert.throws(()=>ctx.date('2026-02-30'));assert.equal(ctx.lastWorking('2026-11-27'),true);assert.equal(ctx.lastWorking('2026-11-30'),false);assert.equal(ctx.working('2026-11-28'),false);
assert.equal(ctx.matchCategory('설계 진행','')[1],'A');assert.equal(ctx.matchCategory('설계 검토',''),null);assert.equal(ctx.matchCategory('회의',''),null);assert.equal(ctx.literal('=IMPORTDATA("x")'),'\'=IMPORTDATA("x")');
fixtures['업무']=[['x','2026-11-17','Gmail','수신','a','제목','','A','설계','수정',2,0,'','검토완료']];
assert.equal(ctx.snapshot('2026-11-17','2026-11-17')[0][9],2);assert.equal(ctx.snapshot('2026-11-18','2026-11-19').length,0);
console.log('PASS: dates, month-end holidays, category ambiguity, formula escaping, approval snapshot scope');
