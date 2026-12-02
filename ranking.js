const path=require('node:path');
const {readFile,writeFile,rename}=require('node:fs/promises');
const {authenticatedUser}=require('./auth.js');
const file=process.env.ONDO_RANKING_FILE || path.join(__dirname,'.ondo-ranking.json');
const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const catalogId=/^(?:[otbsh]\d+|(?:night|motion|detail|carry)-\d{2}|select-[1-4]-\d{2})$/;
const favoriteId=/^(?:[otbsh]\d+|(?:night|motion|detail|carry)-\d{2}|select-[1-4]-\d{2}|item-[a-z0-9-]{1,60})$/;
let work=Promise.resolve();
function serialized(operation){
  const next=work.then(operation);
  work=next.catch(()=>{});
  return next;
}
async function readState(){
  try{return JSON.parse(await readFile(file,'utf8'));}
  catch(error){if(error.code==='ENOENT')return {favorites:{},snapshot:null};throw error;}
}
async function saveState(state){
  await writeFile(file+'.tmp',JSON.stringify(state),{mode:0o600});
  await rename(file+'.tmp',file);
}
function updateDailySnapshot(state){
  const day=dayFormat.format(new Date());
  if(state.snapshot?.day===day)return false;
  const votes={};
  for(const account of Object.values(state.favorites)){
    for(const id of new Set(account)){
      if(catalogId.test(id))votes[id]=(votes[id]||0)+1;
    }
  }
  state.snapshot={day,votes};
  return true;
}
async function handleRanking(req,res,route,json){
  const username=authenticatedUser(req);
  const reading=route==='/api/ranking' && req.method==='GET';
  const changing=route==='/api/ranking/favorite' && req.method==='POST';
  if(!reading && !changing)return json(res,404,{error:'페이지를 찾을 수 없어요.'});
  let change;
  if(changing){
    if(!username)return json(res,401,{error:'다시 로그인해 주세요.'});
    if(req.headers.origin!=='http://'+req.headers.host)return json(res,403,{error:'온도 페이지에서 요청해 주세요.'});
    try{
      let body='';
      for await(const chunk of req){
        body+=chunk;
        if(body.length>1024)return json(res,400,{error:'상품 정보를 확인해 주세요.'});
      }
      change=JSON.parse(body);
    }catch{return json(res,400,{error:'상품 정보를 확인해 주세요.'});}
    if(typeof change?.id!=='string' || !favoriteId.test(change.id) || typeof change.active!=='boolean')
      return json(res,400,{error:'상품 정보를 확인해 주세요.'});
  }
  try{
    const result=await serialized(async()=>{
      const state=await readState();
      let dirty=updateDailySnapshot(state);
      const favorites=username && Object.hasOwn(state.favorites,username)?new Set(state.favorites[username]):new Set();
      if(changing && favorites.has(change.id)!==change.active){
        if(change.active && favorites.size>=1000)return null;
        if(change.active)favorites.add(change.id);else favorites.delete(change.id);
        Object.defineProperty(state.favorites,username,{value:[...favorites],enumerable:true,configurable:true});
        dirty=true;
      }
      if(dirty)await saveState(state);
      return {...state.snapshot,username,favorites:[...favorites]};
    });
    return result?json(res,200,result):json(res,400,{error:'즐겨찾기 저장 한도에 도달했어요.'});
  }catch{return json(res,500,{error:'랭킹을 불러오지 못했어요.'});}
}
module.exports={handleRanking};
