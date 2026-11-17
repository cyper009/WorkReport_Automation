import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const lists=[execFileSync('git',['ls-files','-z'],{encoding:'utf8'}),execFileSync('git',['ls-files','--others','--exclude-standard','-z'],{encoding:'utf8'})];
const files=[...new Set(lists.flatMap(s=>s.split('\0')).filter(Boolean))];
const forbidden=/(?:^|\/)(?:output|node_modules|\.git)(?:\/|$)|(?:^|\/)(?:\.env|\.clasp\.json|\.clasprc\.json)|\.(?:zip|xlsx|png|jpe?g)$/i;
const privateData=/interxlab\.com|@gmail\.com|docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/[\w-]+|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{20,}/;
const violations=[];
for(const f of files){if(forbidden.test(f))violations.push(f+': forbidden publish path');if(privateData.test(fs.readFileSync(f,'utf8')))violations.push(f+': review potential operational data/credential');}
if(violations.length){console.error(violations.join('\n'));process.exitCode=1;}else console.log(`${files.length} Git candidate files checked; no flagged operational IDs, personal mail domains, credentials or excluded artifacts. This is a bounded check, not a general secret scanner.`);
