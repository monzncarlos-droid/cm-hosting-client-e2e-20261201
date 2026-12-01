import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHmac,timingSafeEqual,randomUUID,createHash} from 'node:crypto';
const directory=process.env.DATA_DIR||'/data',file=directory+'/records.json';
for(const name of ['DEMO_EMAIL','DEMO_PASSWORD','SESSION_SECRET'])if(!process.env[name])throw Error('Missing fixture configuration: '+name);
if(process.env.SESSION_SECRET.length<32)throw Error('Short session secret');
const mac=value=>createHmac('sha256',process.env.SESSION_SECRET).update(value).digest('hex');
const same=(a,b)=>{const x=createHash('sha256').update(a).digest(),y=createHash('sha256').update(b).digest();return timingSafeEqual(x,y);};
async function state(){try{const data=JSON.parse(await readFile(file,'utf8'));if(!Array.isArray(data.items))throw Error('Invalid imported data');return data;}catch(error){if(error.code==='ENOENT')return {items:[]};throw error;}}
async function save(value){await mkdir(directory,{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';await writeFile(temp,JSON.stringify(value),{mode:0o600});await rename(temp,file);}
const html=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Inventario · Cliente de ensayo</title><style>body{font:18px system-ui;max-width:760px;margin:6vh auto;padding:24px;background:#f6f7fa;color:#17221e}input,button{font:inherit;padding:12px;margin:6px;border:1px solid #9fa8a3}button{background:#173e30;color:white;cursor:pointer}article{padding:18px;border-bottom:1px solid #bdc9c1}small{display:block;color:#546359}#error{color:#972626}</style><small>APP SINTÉTICA · SIN DATOS REALES DE CLIENTES</small><h1>Inventario del cliente</h1><p id="status">Comprobando acceso…</p><p id="error" role="alert"></p><form id="login" hidden><label>Email<input id="email" type="email" required></label><label>Contraseña<input id="password" type="password" required></label><button>Entrar</button></form><section id="workspace" hidden><div id="items"></div><form id="add"><input id="name" placeholder="Producto" required><input id="cost" aria-label="Coste" type="number" min="0" step="0.01" required><button>Guardar producto</button></form><a href="/api/export">Exportar datos</a><button id="refresh">Recargar datos</button></section><script>
const by=id=>document.getElementById(id);async function load(){const r=await fetch('/api/items');if(r.status===401){by('login').hidden=false;by('workspace').hidden=true;by('status').textContent='Inicia sesión con la cuenta del cliente de ensayo.';return;}if(!r.ok)throw Error('No se pudieron leer los datos');const d=await r.json();by('login').hidden=true;by('workspace').hidden=false;by('status').textContent='Sesión conectada · '+d.items.length+' productos';by('items').replaceChildren();for(const item of d.items){const a=document.createElement('article');a.textContent=item.name+' · '+item.cost+' EUR';a.dataset.recordId=item.id;by('items').append(a);}}async function send(path,body){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error((await r.json()).error||'No se pudo completar');return r;}
by('login').onsubmit=async e=>{e.preventDefault();try{await send('/api/login',{email:by('email').value,password:by('password').value});by('password').value='';by('error').textContent='';await load();}catch(e){by('error').textContent=e.message;}};by('add').onsubmit=async e=>{e.preventDefault();try{await send('/api/items',{name:by('name').value,cost:Number(by('cost').value)});by('add').reset();await load();}catch(e){by('error').textContent=e.message;}};by('refresh').onclick=()=>load().catch(e=>by('error').textContent=e.message);load().catch(e=>by('error').textContent=e.message);
</script></html>`;
function authenticated(req){try{const value=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('client_demo='))?.slice(12);const [payload,signature]=value.split('.');const parsed=JSON.parse(Buffer.from(payload,'base64url'));return same(signature,mac(payload))&&parsed.expires>Date.now()&&parsed.email===process.env.DEMO_EMAIL;}catch{return false;}}
const attempts=new Map();
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
 const send=(status,value)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
 try{
  const path=new URL(req.url,'http://fixture').pathname;
  if(req.method==='GET'&&path==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;}
  if(req.method==='GET'&&path==='/health'){send(200,{ok:true});return;}
  let body={};
  if(req.method==='POST'){
   const origin=req.headers.origin,host=req.headers['x-forwarded-host']||req.headers.host;
   if(origin!=='https://'+host&&origin!=='http://'+host){send(403,{error:'Origen inválido'});return;}
   let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>4096){send(413,{error:'Solicitud demasiado grande'});return;}}body=JSON.parse(raw);
  }
  if(req.method==='POST'&&path==='/api/login'){
   const key=String(req.headers['x-forwarded-for']||req.socket.remoteAddress),now=Date.now();const previous=attempts.get(key)||{at:now,count:0};if(now-previous.at>60000){previous.at=now;previous.count=0;}previous.count++;if(attempts.size>1000)attempts.clear();attempts.set(key,previous);if(previous.count>10){send(429,{error:'Intenta de nuevo en un minuto'});return;}
   if(!same(String(body.email||''),process.env.DEMO_EMAIL)||!same(String(body.password||''),process.env.DEMO_PASSWORD)){send(401,{error:'Credenciales incorrectas'});return;}
   const payload=Buffer.from(JSON.stringify({email:process.env.DEMO_EMAIL,expires:Date.now()+3600000})).toString('base64url');res.setHeader('Set-Cookie','client_demo='+payload+'.'+mac(payload)+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600');send(200,{ok:true});return;
  }
  if(!authenticated(req)){send(401,{error:'Inicia sesión'});return;}
  if(req.method==='GET'&&['/api/items','/api/export'].includes(path)){send(200,await state());return;}
  if(req.method==='POST'&&path==='/api/items'){
   if(typeof body.name!=='string'||body.name.length<1||body.name.length>100||!Number.isFinite(body.cost)||body.cost<0||body.cost>100000){send(400,{error:'Producto inválido'});return;}
   const data=await state();data.items.push({id:randomUUID(),name:body.name,cost:body.cost});await save(data);send(201,{saved:true});return;
  }
  send(404,{error:'No encontrado'});
 }catch{send(500,{error:'No se pudo completar la operación'});}
}).listen(Number(process.env.PORT||3000),'0.0.0.0');
