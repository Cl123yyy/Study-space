const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json; charset=utf-8','access-control-allow-origin':'*','cache-control':'no-store'}});
const uid=()=>crypto.randomUUID();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const bytes=s=>new TextEncoder().encode(s);
async function hash(s){return hex(await crypto.subtle.digest('SHA-256',bytes(s)));}
async function passHash(password,salt){const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},key,256));}
function code(){return crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();}
async function body(req){try{return await req.json()}catch{return {}}}
async function auth(req,env){const t=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(!t)return null;const row=await env.DB.prepare('SELECT users.id,users.email,memberships.space_id FROM sessions JOIN users ON users.id=sessions.user_id LEFT JOIN memberships ON memberships.user_id=users.id WHERE sessions.token_hash=? AND sessions.expires_at>?').bind(await hash(t),Date.now()).first();return row||null;}
async function route(req,env){
 const u=new URL(req.url),p=u.pathname;
 if(req.method==='OPTIONS')return new Response(null,{headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,authorization'}});
 if(p==='/api/register'||p==='/api/login'){
  const b=await body(req),email=String(b.email||'').trim().toLowerCase(),password=String(b.password||'');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8)return json({error:'请使用有效 Email，密码至少 8 个字符'},400);
  let user=await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  if(p.endsWith('register')){
   if(user)return json({error:'这个 Email 已注册，请直接登入'},409);
   const id=uid(),salt=uid(),ph=await passHash(password,salt);
   await env.DB.prepare('INSERT INTO users(id,email,password_salt,password_hash,created_at) VALUES(?,?,?,?,?)').bind(id,email,salt,ph,new Date().toISOString()).run();
   user={id,email,password_salt:salt,password_hash:ph};
  }else{
   if(!user||await passHash(password,user.password_salt)!==user.password_hash)return json({error:'Email 或密码不正确'},401);
  }
  const token=uid()+uid();await env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await hash(token),user.id,Date.now()+30*86400000).run();
  return json({token,email});
 }
 const who=await auth(req,env);if(!who)return json({error:'请先登入'},401);
 if(p==='/api/me')return json({email:who.email,spaceId:who.space_id||null});
 if(p==='/api/space/create'){
  if(who.space_id)return json({error:'你已经加入一个共享空间'},400);
  const id=uid();await env.DB.prepare('INSERT INTO spaces(id,name,created_by,updated_at) VALUES(?,?,?,?)').bind(id,'Study Space',who.id,new Date().toISOString()).run();
  await env.DB.prepare('INSERT INTO memberships(user_id,space_id) VALUES(?,?)').bind(who.id,id).run();return json({spaceId:id});
 }
 if(p==='/api/space/join'){
  const b=await body(req),c=String(b.code||'').toUpperCase();
  if(who.space_id)return json({error:'此账号已经加入一个共享空间'},400);
  const inv=await env.DB.prepare('SELECT * FROM invites WHERE code=? AND expires_at>? AND uses_left>0').bind(c,Date.now()).first();
  if(!inv)return json({error:'邀请码无效或已过期'},404);
  await env.DB.prepare('INSERT INTO memberships(user_id,space_id) VALUES(?,?)').bind(who.id,inv.space_id).run();
  await env.DB.prepare('UPDATE invites SET uses_left=uses_left-1 WHERE code=?').bind(c).run();return json({spaceId:inv.space_id});
 }
 if(p==='/api/invite/create'){
  if(!who.space_id)return json({error:'请先建立或加入共享空间'},400);
  const c=code();await env.DB.prepare('INSERT INTO invites(code,space_id,expires_at,uses_left) VALUES(?,?,?,?)').bind(c,who.space_id,Date.now()+7*86400000,20).run();return json({code:c});
 }
 if(p==='/api/data'){
  if(!who.space_id)return json({error:'请先建立或加入共享空间'},400);
  if(req.method==='GET'){
   const r=await env.DB.prepare('SELECT data_json,updated_at FROM spaces WHERE id=?').bind(who.space_id).first();
   return json({data:JSON.parse(r.data_json),updatedAt:r.updated_at});
  }
  const b=await body(req),d=b.data||{};
  const safe={events:Array.isArray(d.events)?d.events:[],tasks:Array.isArray(d.tasks)?d.tasks:[],counts:Array.isArray(d.counts)?d.counts:[]};
  const stamp=new Date().toISOString();
  await env.DB.prepare('UPDATE spaces SET data_json=?,updated_at=? WHERE id=?').bind(JSON.stringify(safe),stamp,who.space_id).run();
  return json({ok:true,updatedAt:stamp});
 }
 if(p==='/api/logout'){
  const t=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(t)).run();return json({ok:true});
 }
 return json({error:'Not found'},404);
}
export default {async fetch(req,env){const u=new URL(req.url);if(u.pathname.startsWith('/api/'))return route(req,env);return env.ASSETS.fetch(req);}};
