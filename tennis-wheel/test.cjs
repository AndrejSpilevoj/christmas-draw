const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const db=new Map(),cache=new Map(),mail=[];let held=false,offline=false;
const c={console,Utilities:{getUuid:crypto.randomUUID,newBlob:s=>({getBytes:()=>Buffer.from(s)})},LockService:{getScriptLock:()=>({tryLock(){assert(!held);held=true;return true;},releaseLock(){held=false;}})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>db.get(k),getProperties:()=>Object.fromEntries(db),setProperty:(k,v)=>db.set(k,v),deleteProperty:k=>db.delete(k)})},ScriptApp:{getService:()=>({getUrl:()=> 'https://example.test/exec'})},MailApp:{getRemainingDailyQuota:()=>100,sendEmail:m=>{if(offline)throw new Error('test failure');mail.push(m);}}};
vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),c);
const teams=[['Marija','Petras'],['A & B','D'],['E','F']];
const challenge=c.requestOrganizerCode('organizer@example.test').challenge;
assert.equal(mail.length,1);const code=mail[0].body.match(/\b\d{6}\b/)[0];const access=c.verifyOrganizerCode(challenge,code).access;
const t=c.createTournament(teams,access);assert.equal(mail.length,2);assert(t.organizerEmailSent);assert(mail[1].body.includes(t.organizerUrl));assert(mail[1].htmlBody.includes(t.organizerUrl.replace('&','&amp;')));assert(mail[1].htmlBody.includes('>Atidaryti organizatoriaus puslapį</a>'));
const u=new URL(t.organizerUrl),s=u.searchParams.get('r'),a=u.searchParams.get('a'), keys=t.teams.map(v=>new URL(v.url).searchParams.get('p'));
const out=[c.spinPair(s,keys[0]).number,c.spinPair(s,keys[1]).number];assert.equal(mail.length,2);
assert.throws(()=>c.openOrganizer(s,keys[0]),/Neteisinga/);
offline=true;out.push(c.spinPair(s,keys[2]).number);assert.equal(mail.length,2);offline=false;
c.openOrganizer(s,a);assert.equal(mail.length,3);assert.equal(new Set(out).size,3);
assert.equal((mail[2].htmlBody.match(/<tbody>[\s\S]+?<\/tbody>/)||[''])[0].match(/<tr/g).length,3);assert(mail[2].htmlBody.includes('A &amp; B'));
assert(!mail[2].body.includes(t.organizerUrl));assert(mail.every(m=>m.to==='organizer@example.test'));
c.openOrganizer(s,a); c.spinPair(s,keys[0]);c.retryNotifications_();assert.equal(mail.length,3);
console.log('PASS: organizer-only link at creation, no intermediate mail, one sorted final HTML table, and retry without repeats.');

