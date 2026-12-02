const {readFile,writeFile,rename}=require('node:fs/promises');
const {randomBytes,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const path=require('node:path');
const derive=promisify(scrypt);
const database=process.env.ONDO_ACCOUNTS_FILE || path.join(__dirname,'.ondo-accounts.json');
const sessions=new Map();
const limits=new Map();
const lifetime=8*60*60*1000;
let writes=Promise.resolve();

async function users(){
  try{return JSON.parse(await readFile(database,'utf8'));}
  catch(error){if(error.code==='ENOENT')return {};throw error;}
}
function serialize(work){
  const next=writes.then(work);
  writes=next.catch(()=>{});
  return next;
}
async function readInput(req){
  const chunks=[];let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>4096)throw Error('Invalid request');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function sessionKey(req){return (req.headers.cookie || '').match(/(?:^|;\s*)ondo_session=([a-f0-9]{64})(?=;|$)/)?.[1];}
function authenticatedUser(req){const entry=sessions.get(sessionKey(req));return entry && entry.expires>Date.now()?entry.username:null;}
function cookie(res,value,maxAge){res.setHeader('Set-Cookie','ondo_session='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge);}
function attachSession(req,res,username){
  const now=Date.now();
  for(const [key,entry] of sessions)if(entry.expires<=now)sessions.delete(key);
  sessions.delete(sessionKey(req));
  const token=randomBytes(32).toString('hex');
  sessions.set(token,{username,expires:now+lifetime});
  cookie(res,token,lifetime/1000);
}
async function handleAuth(req,res,route,json){
  if(req.method==='GET' && route==='/api/auth/session'){
    const token=sessionKey(req),entry=sessions.get(token);
    if(entry && entry.expires>Date.now())return json(res,200,{username:entry.username});
    sessions.delete(token);return json(res,200,{username:null});
  }
  if(req.method!=='POST' || !['/api/auth/login','/api/auth/register','/api/auth/logout'].includes(route))return json(res,404,{error:'페이지를 찾을 수 없어요.'});
  if(req.headers.origin!=='http://'+req.headers.host)return json(res,403,{error:'온도 페이지에서 요청해 주세요.'});
  if(route==='/api/auth/logout'){
    sessions.delete(sessionKey(req));cookie(res,'',0);
    return json(res,200,{username:null});
  }
  let credentials;
  try{credentials=await readInput(req);}catch{return json(res,400,{error:'아이디와 비밀번호를 확인해 주세요.'});}
  const username=typeof credentials?.username==='string'?credentials.username.trim().toLowerCase():'';
  const password=credentials?.password;
  if(!/^[a-z0-9_]{3,24}$/.test(username) || typeof password!=='string' || password.length<8 || password.length>128)
    return json(res,400,{error:'아이디는 영문·숫자·밑줄 3~24자, 비밀번호는 8자 이상으로 입력해 주세요.'});
  const client=req.socket.remoteAddress,now=Date.now();
  const rate=limits.get(client);
  const activity=rate && rate.until>now?rate:{count:0,until:now+60000};
  if(++activity.count>10)return json(res,429,{error:'요청이 많아요. 잠시 후 다시 시도해 주세요.'});
  limits.set(client,activity);
  try{
    if(route==='/api/auth/register'){
      const salt=randomBytes(16).toString('hex');
      const hash=(await derive(password,salt,64)).toString('hex');
      const created=await serialize(async()=>{
        const accounts=await users();
        if(Object.hasOwn(accounts,username))return false;
        Object.defineProperty(accounts,username,{value:{salt,hash},enumerable:true});
        await writeFile(database+'.tmp',JSON.stringify(accounts),{mode:0o600});
        await rename(database+'.tmp',database);
        return true;
      });
      if(!created)return json(res,409,{error:'이미 사용 중인 아이디예요.'});
    }else{
      const accounts=await users();
      const record=Object.hasOwn(accounts,username)?accounts[username]:null;
      const hash=await derive(password,record?.salt || 'ondo-local-fallback',64);
      if(!record || !timingSafeEqual(hash,Buffer.from(record.hash,'hex')))return json(res,401,{error:'아이디 또는 비밀번호가 맞지 않아요.'});
    }
    attachSession(req,res,username);
    return json(res,200,{username});
  }catch{
    return json(res,500,{error:'계정 정보를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'});
  }
}
module.exports={handleAuth,authenticatedUser};
