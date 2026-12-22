import http from 'node:http';
import { pathToFileURL } from 'node:url';
import worker from './index.js';
import { dbOptions, mysqlBucket } from './mysql-store.mjs';

const MAX_BODY=16000;
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const respond=async(res,response,head=false)=>{
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(head?undefined:Buffer.from(await response.arrayBuffer()));
};
async function readBody(req){
  if(Number(req.headers['content-length']||0)>MAX_BODY) { req.resume(); return null; }
  let length=0;
  const chunks=[];
  for await(const part of req.iterator({destroyOnReturn:false})){
    length+=part.length;
    if(length>MAX_BODY) { req.resume(); return null; }
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

export function createServer({bucket, adminToken, fetchHandler=worker.fetch.bind(worker)}={}){
  return http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      if (url.pathname==='/healthz'){
        if (!bucket) return await respond(res,json({ok:false,database:'not_configured'},503));
        try { await bucket.ready(); return await respond(res,json({ok:true,database:'connected'})); }
        catch { return await respond(res,json({ok:false,database:'unavailable'},503)); }
      }
      let body;
      const method=req.method||'GET';
      if(method!=='GET'&&method!=='HEAD'){
        body=await readBody(req);
        if(body===null) return await respond(res,json({ok:false},413));
      }
      if(url.pathname==='/api/apply'&&method==='POST'&&!bucket) return await respond(res,json({ok:false},503));
      if(url.pathname==='/admin/leads'&&method==='GET'&&adminToken&&req.headers.authorization==='Bearer '+adminToken&&!bucket)
        return await respond(res,json({error:'Database unavailable'},503));
      const request=new Request(url,{method:method==='HEAD'?'GET':method,headers:req.headers,...(body?{body}:{})});
      const response=await fetchHandler(request,{BUCKET:bucket,LEAD_ADMIN_TOKEN:adminToken});
      return await respond(res,response,method==='HEAD');
    } catch {
      if(!res.headersSent) await respond(res,json({ok:false},500));
      else res.end();
    }
  });
}
async function main(){
  const options=dbOptions();
  let pool;
  let bucket;
  if(options){
    const {createPool}=await import('mysql2/promise');
    pool=createPool(options);
    bucket=mysqlBucket(pool);
  }
  const port=Number(process.env.PORT||3000);
  if(!Number.isInteger(port)||port<1||port>65535) throw new Error('Invalid PORT');
  const server=createServer({bucket,adminToken:process.env.LEAD_ADMIN_TOKEN});
  server.listen(port,'0.0.0.0',()=>console.log('Truckside listening on port '+port+(bucket?' (MySQL configured)':' (database not configured; lead submissions disabled)')));
  const shutdown=()=>server.close(()=>{Promise.resolve(pool?.end()).finally(()=>process.exit(0))});
  process.on('SIGTERM',shutdown);
  process.on('SIGINT',shutdown);
}
// Hostinger imports the entry module instead of running it as the CLI script.
// Start in either mode; keep createServer importable by the Node test runner.
const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if(invokedDirectly || !process.env.NODE_TEST_CONTEXT){
  main().catch(()=>{console.error('Truckside could not start. Check configuration and dependencies.');process.exitCode=1});
}
