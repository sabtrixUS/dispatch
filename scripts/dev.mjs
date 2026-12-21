import http from 'node:http';
import worker from '../dist/server/index.js';
const portFlag=process.argv.indexOf('--port');
const port=portFlag>=0?Number(process.argv[portFlag+1]):Number(process.env.PORT||4173);
const bucket={put:async()=>{}};
http.createServer(async(req,res)=>{
 try{let body; if(req.method!=='GET'&&req.method!=='HEAD'){const chunks=[];for await(const chunk of req)chunks.push(chunk);body=Buffer.concat(chunks)}
 const response=await worker.fetch(new Request('http://localhost:'+port+req.url,{method:req.method,headers:req.headers,...(body?{body}:{})}),{BUCKET:bucket});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}
 catch(e){res.writeHead(500);res.end(String(e))}
}).listen(port,'0.0.0.0',()=>console.log('Local preview ready on '+port));
