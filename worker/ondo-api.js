import { searchProducts } from "./shopping.js";
import { accountApi, accountFor } from "./accounts.js";

const dayFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"});
const productId=/^(?:[otbsh]\d+|(?:night|motion|detail|carry)-\d{2}|select-[1-4]-\d{2})$/;
const dataImage=/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const error=(message,status)=>json({error:message},status);
const b64url=value=>btoa(String.fromCharCode(...value)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");

async function readJson(request,max){
  if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json")throw Error();
  const reader=request.body?.getReader();
  if(!reader)throw Error();
  const decoder=new TextDecoder();
  let size=0,text="";
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>max){await reader.cancel();throw Error();}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  }finally{reader.releaseLock();}
}

async function outfits(request,db,owner){
  if(!owner)return error("로그인한 뒤 코디를 이용해 주세요.",401);
  if(request.method==="POST"){
    let data;
    try{data=await readJson(request,8192);}catch{return error("코디 정보를 확인해 주세요.",400);}
    const {key,entry}=data ?? {};
    if(typeof key!=="string" || !/^[a-zA-Z0-9|,-]{1,600}$/.test(key))return error("코디 정보를 확인해 주세요.",400);
    if(entry===null){
      await db.prepare("DELETE FROM outfits WHERE owner=? AND outfit_key=?").bind(owner,key).run();
    }else{
      const name=typeof entry?.name==="string"?entry.name.trim():"";
      if(!name || name.length>60 || !["default","mira","noah","ian"].includes(entry.modelId) ||
         !Array.isArray(entry.ids) || !entry.ids.length || entry.ids.length>9 ||
         entry.ids.some(id=>typeof id!=="string" || !productId.test(id)) || new Set(entry.ids).size!==entry.ids.length)
        return error("코디 이름과 상품 정보를 확인해 주세요.",400);
      await db.prepare(`INSERT INTO outfits (owner,outfit_key,name,model_id,product_ids,updated_at)
        VALUES (?,?,?,?,?,?) ON CONFLICT(owner,outfit_key) DO UPDATE SET
        name=excluded.name, model_id=excluded.model_id, product_ids=excluded.product_ids, updated_at=excluded.updated_at`)
        .bind(owner,key,name,entry.modelId,JSON.stringify(entry.ids),Date.now()).run();
    }
  }else if(request.method!=="GET")return error("지원하지 않는 요청이에요.",405);
  const {results}=await db.prepare("SELECT outfit_key, name, model_id, product_ids FROM outfits WHERE owner=? ORDER BY updated_at DESC, outfit_key").bind(owner).all();
  return json({username:owner,outfits:results.map(row=>({key:row.outfit_key,name:row.name,modelId:row.model_id,ids:JSON.parse(row.product_ids)}))});
}

async function rankings(request,db,owner,changing){
  if(request.method!==(changing?"POST":"GET"))return error("지원하지 않는 요청이에요.",405);
  let change;
  if(changing){
    if(!owner)return error("다시 로그인해 주세요.",401);
    try{change=await readJson(request,1024);}catch{return error("상품 정보를 확인해 주세요.",400);}
    if(typeof change?.id!=="string" || !productId.test(change.id) || typeof change.active!=="boolean")return error("상품 정보를 확인해 주세요.",400);
  }
  const day=dayFormat.format(new Date());
  let snapshot=await db.prepare("SELECT votes FROM rankings WHERE day=?").bind(day).first();
  if(!snapshot){
    await db.prepare(`INSERT OR IGNORE INTO rankings (day,votes)
      SELECT ?, COALESCE(json_group_object(product_id,votes),'{}')
      FROM (SELECT product_id,COUNT(*) AS votes FROM favorites GROUP BY product_id)`).bind(day).run();
    snapshot=await db.prepare("SELECT votes FROM rankings WHERE day=?").bind(day).first();
  }
  if(change){
    const sql=change.active?"INSERT OR IGNORE INTO favorites (owner,product_id) VALUES (?,?)":"DELETE FROM favorites WHERE owner=? AND product_id=?";
    await db.prepare(sql).bind(owner,change.id).run();
  }
  const favorites=owner?(await db.prepare("SELECT product_id FROM favorites WHERE owner=?").bind(owner).all()).results.map(row=>row.product_id):[];
  return json({day,votes:JSON.parse(snapshot.votes),username:owner,favorites});
}

function vertexConfig(env){
  const project=env.GOOGLE_CLOUD_PROJECT;
  const location=env.GOOGLE_CLOUD_IMAGE_LOCATION || "global";
  return project && /^[a-z0-9-]+$/.test(project) && /^[a-z0-9-]+$/.test(location) && env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON
    ? {project,location,credential:env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON}
    : null;
}

async function googleToken(rawCredential){
  const {client_email,private_key}=JSON.parse(rawCredential);
  const keyBytes=Uint8Array.from(atob(private_key.replace(/-----[^-]+-----|\s+/g,"")),character=>character.charCodeAt(0));
  const signingKey=await crypto.subtle.importKey("pkcs8",keyBytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const encoder=new TextEncoder();
  const now=Math.floor(Date.now()/1000);
  const tokenEndpoint="https://oauth2.googleapis.com/token";
  const header=b64url(encoder.encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
  const claims=b64url(encoder.encode(JSON.stringify({iss:client_email,scope:"https://www.googleapis.com/auth/cloud-platform",aud:tokenEndpoint,iat:now,exp:now+3600})));
  const message=header+"."+claims;
  const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",signingKey,encoder.encode(message)));
  const response=await fetch(tokenEndpoint,{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:message+"."+b64url(signature)}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error("Token request failed");
  return (await response.json()).access_token;
}

async function tryOn(request,env,owner){
  const config=vertexConfig(env);
  if(!config)return error("Google Cloud 프로젝트와 인증을 설정해 주세요.",503);
  if(!owner)return error("로그인한 뒤 AI 착장을 생성해 주세요.",401);
  let data;
  try{data=await readJson(request,10*1024*1024);}catch{return error("사진 요청 형식을 확인해 주세요.",400);}
  const wardrobeParts={
    outer:"outerwear, worn outside the other layers",
    top:"upper-body garment, underneath outerwear if provided",
    bottom:"lower-body garment",
    shoes:"footwear on both feet",
    hat:"hat or cap on the head",
    bag:"bag carried or worn as designed",
    watch:"watch on one wrist",
    jewelry:"jewelry worn at its intended body position",
    glasses:"eyewear on the face",
  };
  const person=typeof data?.person==="string" && data.person.match(dataImage)?.[1];
  const products=data?.products;
  if(!person || !Array.isArray(products) || products.length<1 || products.length>9 ||
     products.some(item=>!item || !Object.hasOwn(wardrobeParts,item.category) ||
       typeof item.image!=="string" || !dataImage.test(item.image)) ||
     new Set(products.map(item=>item.category)).size!==products.length)
    return error("모델 사진과 상품 사진을 확인해 주세요.",400);
  const inlineImage=source=>{
    const mimeType=source.slice(5,source.indexOf(";"));
    return {inlineData:{mimeType,data:source.match(dataImage)[1]}};
  };
  const parts=[
    {text:"Create one photorealistic full-body fashion photograph by editing the first reference image. Keep the same adult model, face, identity, body proportions, background and lighting. Dress them in every following product reference at the indicated position. Preserve each item's color, material, silhouette and distinctive details. Match garment folds, lighting, scale and occlusion naturally. Keep the full head and feet inside the frame, with room around the entire outfit. Keep existing clothes where no replacement is specified. Never paste flat cutouts, duplicate the model, add unrequested accessories, or include captions."},
    inlineImage(data.person),
  ];
  for(const item of products)parts.push({text:"Apply this product as "+wardrobeParts[item.category]+"."},inlineImage(item.image));
  const token=await googleToken(config.credential);
  const {project,location}=config;
  const host=location==="global"?"aiplatform.googleapis.com":location+"-aiplatform.googleapis.com";
  const url="https://"+host+"/v1/projects/"+project+"/locations/"+location+"/publishers/google/models/gemini-3.1-flash-image:generateContent";
  const response=await fetch(url,{
    method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{responseModalities:["TEXT","IMAGE"],imageConfig:{aspectRatio:"3:4",imageSize:"1K"}}}),
    signal:AbortSignal.timeout(85000),
  });
  if(!response.ok)return error("Google Cloud에서 착장을 생성하지 못했어요.",502);
  const result=await response.json();
  const image=result.candidates?.flatMap(candidate=>candidate.content?.parts || [])
    .find(part=>!part.thought && part.inlineData?.data && ["image/png","image/jpeg","image/webp"].includes(part.inlineData.mimeType))?.inlineData;
  if(!image)return error("착장 이미지를 받지 못했어요. 다른 상품 조합을 시도해 주세요.",422);
  return json({image:"data:"+image.mimeType+";base64,"+image.data});
}

async function shoppingImage(search){
  try{
    const source=search.get("src") || "";
    if(source.length>900)return new Response(null,{status:400});
    const url=new URL(source);
    const allowed=(url.hostname==="contents.lotteon.com" && url.pathname.startsWith("/itemimage/")) ||
      (url.hostname==="shopping-phinf.pstatic.net" && url.pathname.startsWith("/main_"));
    if(!allowed || url.protocol!=="https:" || url.username || url.password || url.port)return new Response(null,{status:400});
    const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(4500)});
    const type=response.headers.get("content-type")?.split(";")[0];
    const max=1024*1024;
    if(!response.ok || !["image/jpeg","image/png","image/webp"].includes(type) ||
       Number(response.headers.get("content-length"))>max || !response.body){
      await response.body?.cancel();
      return new Response(null,{status:502});
    }
    const reader=response.body.getReader(),parts=[];
    let size=0;
    for(;;){
      const chunk=await reader.read();
      if(chunk.done)break;
      size+=chunk.value.byteLength;
      if(size>max){await reader.cancel();return new Response(null,{status:502});}
      parts.push(chunk.value);
    }
    return new Response(new Blob(parts),{headers:{"Content-Type":type,"Cache-Control":"public, max-age=900"}});
  }catch{return new Response(null,{status:502});}
}

export async function ondoApi(request,env){
  const url=new URL(request.url);
  const route=url.pathname;
  if(request.method==="POST" && request.headers.get("origin")!==url.origin)return error("온도 페이지에서 요청해 주세요.",403);
  try{
    if(route.startsWith("/api/auth/"))return await accountApi(request,env.DB,route,readJson,json,error);
    if(route==="/api/status" && request.method==="GET")return json({configured:Boolean(vertexConfig(env))});
    if(["/api/try-on","/api/outfits","/api/ranking","/api/ranking/favorite"].includes(route)){
      const account=await accountFor(request,env.DB);
      const owner=account?"account:"+account.username:null;
      if(route==="/api/try-on" && request.method==="POST")return await tryOn(request,env,owner);
      if(route==="/api/outfits")return await outfits(request,env.DB,owner);
      if(route.startsWith("/api/ranking"))return await rankings(request,env.DB,owner,route.endsWith("/favorite"));
    }
    if(route==="/api/shopping-image" && request.method==="GET")return await shoppingImage(url.searchParams);
    if(route==="/api/shopping" && request.method==="GET"){
      const query=(url.searchParams.get("q") || "").trim();
      if(!query || query.length>80)return error("검색어를 확인해 주세요.",400);
      try{return json({items:await searchProducts(query,env)});}
      catch{return error("쇼핑몰 결과를 불러오지 못했어요. 쇼핑몰에서 직접 검색할 수 있습니다.",502);}
    }
    return error("페이지를 찾을 수 없어요.",404);
  }catch{
    return error("요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.",502);
  }
}
