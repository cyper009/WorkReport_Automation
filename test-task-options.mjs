import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';const c=vm.createContext({});vm.runInContext(fs.readFileSync('apps-script/TaskRegistration.gs','utf8'),c);
const rows=[];for(let n=2;n<=7;n++)rows.push([String(n),'P','IX.1.4.'+n+' | 납품 및 설치일정 관리('+n+')','',''+n]);rows.push(['8','P','IX.1.4.8 | Network Infra 구축','','8'],['9','Other','IX.1 | 납품 및 설치일정 관리(1)','','9']);
const options=c.workTaskOptions(rows);assert.equal(options.length,3);assert.equal(options[0][0],'7');assert.equal(c.taskDisplay(options[0][2]),'IX.1.4.7 | 납품 및 설치일정 관리');assert.equal(c.latestTaskCategory(rows,'P',rows[0][2])[0],'7');assert.equal(c.latestTaskCategory(rows,'Other',rows[0][2])[0],'9');assert.equal(rows.length,8);
assert.equal(c.workTaskOptions([['a','P','IX.1 | 설계(1)'],['b','P','IX.2 | 설계 검토(1)']]).length,2);
console.log('PASS: duplicate base tasks show last WBS only, projects independent, different names preserved, original categories unchanged');
