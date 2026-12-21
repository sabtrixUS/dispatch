import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../dist/server/hostinger.mjs';
import {dbOptions,mysqlBucket} from '../dist/server/mysql-store.mjs';

const applicant={first:'Test',last:'Driver',company:'Example Carrier',email:'example@example.com',
  phone:'4045550100',equipment:'dryvan',fleet:'1',kind:'consultation',consent:'yes',language:'en'};
function fakePool(){
  const records=new Map();
  let fail=false;let schema=0;let inserts=0;
  return {
    records,get schema(){return schema},get inserts(){return inserts},
    set failing(v){fail=v},
    async execute(sql,args=[]){
      if(fail) throw new Error('Simulated database unavailable');
      if(sql.startsWith('CREATE TABLE')){schema++;return [[]]}
      if(sql==='SELECT 1')return [[{1:1}]];
      if(sql.startsWith('INSERT INTO')){records.set(args[0],args.at(-1));inserts++;return [{affectedRows:1}]}
      if(sql.startsWith('SELECT object_key')){return [[...records.keys()].filter(k=>k.startsWith(args[0].slice(0,-1))&&k>args[1]).sort().slice(0,args[2]).map(object_key=>({object_key}))]}
      if(sql.startsWith('SELECT payload'))return [[...(records.has(args[0])?[{payload:JSON.parse(records.get(args[0]))}]:[])]];
      throw new Error('Unexpected SQL');
    }
  };
}
async function withServer(t,options,fn){
  const s=createServer(options);await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{s.close(resolve);s.closeAllConnections()}));
  return fn('http://127.0.0.1:'+s.address().port);
}
const post=(url,body=applicant)=>fetch(url+'/api/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('database config supports Hostinger variables and DATABASE_URL',()=>{
  assert.equal(dbOptions({}),null);
  assert.equal(dbOptions({DB_HOST:'localhost',DB_NAME:'db',DB_USER:'user',DB_PASSWORD:'pass'}).port,3306);
  assert.equal(dbOptions({DATABASE_URL:'mysql://user:pa%40ss@localhost:3306/db'}).password,'pa@ss');
  assert.throws(()=>dbOptions({DATABASE_URL:'https://example.com/db'}));
});
test('bilingual page, six maps and health without database; form fails safely',async t=>{
  await withServer(t,{},async url=>{
    for(const [lang,title] of [['en','Free for 7 days'],['es','7 días gratis']]){
      const res=await fetch(url+'/?lang='+lang);assert.equal(res.status,200);assert((await res.text()).includes(title));
    }
    for(let i=0;i<6;i++){
      const res=await fetch(url+'/route'+(i?'-'+i:'')+'.png');assert.equal(res.status,200);
      assert.equal(res.headers.get('content-type'),'image/png');
      assert.equal(Buffer.from(await res.arrayBuffer()).subarray(1,4).toString(),'PNG');
    }
    assert.equal((await fetch(url+'/healthz')).status,503);
    const result=await post(url);assert.equal(result.status,503);assert.equal((await result.json()).ok,false);
    assert.equal((await fetch(url+'/admin/leads')).status,401);
  });
});
test('form persists before success, rejects invalid input, secures admin and reports outage',async t=>{
  const pool=fakePool(),bucket=mysqlBucket(pool),adminToken='test-admin-token';
  await withServer(t,{bucket,adminToken},async url=>{
    assert.equal((await fetch(url+'/healthz')).status,200);
    assert.equal((await post(url,{...applicant,email:'invalid'})).status,400);
    assert.equal(pool.inserts,0);
    const result=await post(url);assert.equal(result.status,200);
    const {id,ok}=await result.json();assert.equal(ok,true);assert(id);assert.equal(pool.inserts,1);
    assert.equal(pool.schema,1);
    const stored=JSON.parse([...pool.records.values()][0]);assert.equal(stored.id,id);assert.equal(stored.email,applicant.email);
    assert.equal((await fetch(url+'/admin/leads')).status,401);
    const admin=await fetch(url+'/admin/leads',{headers:{Authorization:'Bearer '+adminToken}});
    assert.equal(admin.status,200);assert.equal((await admin.json()).leads[0].id,id);
    const oversized=await post(url,{...applicant,notes:'a'.repeat(17000)}); assert.equal(oversized.status,413);
    pool.failing=true;const failed=await post(url);assert.equal(failed.status,500);
    assert.equal((await failed.json()).ok,false);assert.equal(pool.inserts,1);
    assert.equal((await fetch(url+'/healthz')).status,503);
  });
});
