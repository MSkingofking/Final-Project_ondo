const {DatabaseSync}=require('node:sqlite');
const path=require('node:path');
const {authenticatedUser}=require('./auth.js');

let database;
function outfits(){
  if(!database){
    database=new DatabaseSync(process.env.ONDO_OUTFITS_FILE || path.join(__dirname,'.ondo-outfits.sqlite'));
    database.exec(`
      CREATE TABLE IF NOT EXISTS outfits (
        username TEXT NOT NULL,
        outfit_key TEXT NOT NULL,
        name TEXT NOT NULL,
        model_id TEXT NOT NULL,
        product_ids TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (username, outfit_key)
      )
    `);
  }
  return database;
}

async function readChange(req){
  if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Error('Invalid content type');
  const parts=[];
  let size=0;
  for await(const part of req){
    size+=part.length;
    if(size>8192)throw Error('Invalid body size');
    parts.push(part);
  }
  const {key, entry}=JSON.parse(Buffer.concat(parts).toString('utf8'));
  if(typeof key!=='string' || !/^[a-zA-Z0-9|,-]{1,600}$/.test(key))throw Error('Invalid outfit key');
  if(entry===null)return {key,entry};
  const name=typeof entry?.name==='string'?entry.name.trim():'';
  if(!name || name.length>60 || !['default','mira','noah','ian','custom'].includes(entry.modelId) ||
     !Array.isArray(entry.ids) || !entry.ids.length || entry.ids.length>9 ||
     entry.ids.some(id=>typeof id!=='string' || !/^[a-z0-9-]{1,70}$/.test(id)) ||
     new Set(entry.ids).size!==entry.ids.length)throw Error('Invalid outfit');
  return {key,entry:{name,modelId:entry.modelId,ids:entry.ids}};
}

async function handleOutfits(req,res,json){
  const username=authenticatedUser(req);
  if(!username)return json(res,401,{error:'로그인한 뒤 코디를 이용해 주세요.'});
  let change;
  if(req.method==='POST'){
    if(req.headers.origin!=='http://'+req.headers.host)return json(res,403,{error:'온도 페이지에서 요청해 주세요.'});
    try{change=await readChange(req);}
    catch{return json(res,400,{error:'코디 이름과 상품 정보를 확인해 주세요.'});}
    if(authenticatedUser(req)!==username)return json(res,401,{error:'다시 로그인해 주세요.'});
  }else if(req.method!=='GET'){
    return json(res,405,{error:'지원하지 않는 요청이에요.'});
  }
  try{
    const db=outfits();
    if(change?.entry){
      const {name,modelId,ids}=change.entry;
      db.prepare(`
        INSERT INTO outfits VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(username, outfit_key) DO UPDATE SET
          name=excluded.name, model_id=excluded.model_id,
          product_ids=excluded.product_ids, updated_at=excluded.updated_at
      `).run(username,change.key,name,modelId,JSON.stringify(ids),Date.now());
    }else if(change){
      db.prepare('DELETE FROM outfits WHERE username=? AND outfit_key=?').run(username,change.key);
    }
    const rows=db.prepare('SELECT outfit_key, name, model_id, product_ids FROM outfits WHERE username=? ORDER BY updated_at DESC, outfit_key').all(username);
    return json(res,200,{username,outfits:rows.map(row=>({key:row.outfit_key,name:row.name,modelId:row.model_id,ids:JSON.parse(row.product_ids)}))});
  }catch{
    return json(res,500,{error:'코디를 저장하거나 불러오지 못했어요.'});
  }
}
module.exports={handleOutfits};
