import { Buffer } from "node:buffer";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const sessionSeconds=8*60*60;
const digest=value=>createHash("sha256").update(value).digest("hex");
const derive=(password,salt)=>new Promise((resolve,reject)=>{
  scrypt(password,salt,64,(failure,hash)=>failure?reject(failure):resolve(hash));
});
const cookie=value=>"ondo_site_session="+value;
const tokenFrom=request=>request.headers.get("cookie")?.match(/(?:^|;\s*)ondo_site_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const attachCookie=(response,token,age)=>{
  response.headers.set("Set-Cookie",cookie(token)+"; Path=/; Max-Age="+age+"; Secure; HttpOnly; SameSite=Lax");
  return response;
};
const userInfo=account=>account
  ? {username:"account:"+account.username,displayName:account.nickname}
  : {username:null,displayName:null};

export async function accountFor(request,db){
  const token=tokenFrom(request);
  if(!token)return null;
  return await db.prepare(`SELECT a.username,a.nickname FROM sessions s JOIN accounts a
    ON a.username=s.username WHERE s.token_hash=? AND s.expires_at>?`).bind(digest(token),Date.now()).first();
}

export async function accountApi(request,db,route,readJson,json,error){
  if(route==="/api/auth/session" && request.method==="GET")return json(userInfo(await accountFor(request,db)));
  if(request.method!=="POST" || !["/api/auth/register","/api/auth/login","/api/auth/logout"].includes(route))return error("페이지를 찾을 수 없어요.",404);
  const previousToken=tokenFrom(request);
  if(route.endsWith("/logout")){
    if(previousToken)await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(digest(previousToken)).run();
    return attachCookie(json(userInfo(null)),"",0);
  }
  let input;
  try{input=await readJson(request,4096);}catch{return error("입력 내용을 확인해 주세요.",400);}
  const username=typeof input?.username==="string"?input.username.trim().toLowerCase():"";
  const password=input?.password;
  const nickname=typeof input?.nickname==="string"?input.nickname.trim():"";
  const register=route.endsWith("/register");
  if(!/^[a-z0-9_]{3,24}$/.test(username) || typeof password!=="string" || password.length<8 || password.length>128)
    return error("아이디는 영문·숫자·밑줄 3~24자, 비밀번호는 8자 이상으로 입력해 주세요.",400);
  if(register && (!nickname || nickname.length>24 || /[\u0000-\u001f\u007f]/.test(nickname)))return error("닉네임을 1~24자로 입력해 주세요.",400);
  const now=Date.now();
  const client=digest(request.headers.get("CF-Connecting-IP") || "local");
  const limit=await db.prepare(`
    INSERT INTO login_attempts (client,expires_at,attempts) VALUES (?,?,1)
    ON CONFLICT(client) DO UPDATE SET
      attempts=CASE WHEN expires_at<=? THEN 1 ELSE MIN(attempts+1,11) END,
      expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END
    RETURNING attempts`).bind(client,now+60000,now,now).first();
  if(limit.attempts>10)return error("로그인 요청이 많아요. 잠시 후 다시 시도해 주세요.",429);
  let account;
  if(register){
    const salt=randomBytes(16).toString("hex");
    const hash=(await derive(password,salt)).toString("hex");
    account=await db.prepare("INSERT OR IGNORE INTO accounts (username,nickname,salt,password_hash) VALUES (?,?,?,?) RETURNING username,nickname")
      .bind(username,nickname,salt,hash).first();
    if(!account)return error("이미 사용 중인 아이디예요.",409);
  }else{
    account=await db.prepare("SELECT username,nickname,salt,password_hash FROM accounts WHERE username=?").bind(username).first();
    const hash=await derive(password,account?.salt || "ondo-missing-account");
    if(!account || !timingSafeEqual(hash,Buffer.from(account.password_hash,"hex")))return error("아이디 또는 비밀번호가 맞지 않아요.",401);
  }
  const token=randomBytes(32).toString("hex");
  const changes=[
    db.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now),
    db.prepare("INSERT INTO sessions (token_hash,username,expires_at) VALUES (?,?,?)").bind(digest(token),username,now+sessionSeconds*1000),
  ];
  if(previousToken)changes.push(db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(digest(previousToken)));
  await db.batch(changes);
  return attachCookie(json(userInfo(account)),token,sessionSeconds);
}
