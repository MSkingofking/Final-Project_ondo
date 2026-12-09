import { searchProducts } from "./shopping.js";
import { accountApi, accountFor } from "./accounts.js";

const dayFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"});
const productId=/^(?:[otbsh]\d+|(?:night|motion|detail|carry)-\d{2}|select-[1-4]-\d{2})$/;
const dataImage=/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const error=(message,status)=>json({error:message},status);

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

const outfitKey=/^[a-zA-Z0-9|,-]{1,600}$/;
const maxOutfitImage=1_000_000;

async function outfitImage(request,db,owner,key){
  if(request.method!=="GET")return error("지원하지 않는 요청이에요.",405);
  if(!owner)return error("로그인한 뒤 코디를 이용해 주세요.",401);
  if(!key || !outfitKey.test(key))return error("코디 정보를 확인해 주세요.",400);
  const record=await db.prepare("SELECT image FROM outfits WHERE owner=? AND outfit_key=?").bind(owner,key).first();
  const image=record?.image?.match(dataImage);
  if(!image)return error("저장한 착장 이미지를 찾을 수 없어요.",404);
  const mime=image[0].slice(5,image[0].indexOf(";"));
  const body=Uint8Array.from(atob(image[1]),character=>character.charCodeAt(0));
  return new Response(body,{headers:{"Content-Type":mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}

async function outfits(request,db,owner){
  if(!owner)return error("로그인한 뒤 코디를 이용해 주세요.",401);
  if(request.method==="POST"){
    let data;
    try{data=await readJson(request,maxOutfitImage+8192);}catch{return error("코디 정보를 확인해 주세요.",400);}
    const {key,entry}=data ?? {};
    if(typeof key!=="string" || !outfitKey.test(key))return error("코디 정보를 확인해 주세요.",400);
    if(entry===null){
      await db.prepare("DELETE FROM outfits WHERE owner=? AND outfit_key=?").bind(owner,key).run();
    }else{
      const name=typeof entry?.name==="string"?entry.name.trim():"";
      if(!name || name.length>60 || !["default","mira","noah","ian","custom"].includes(entry.modelId) ||
         !Array.isArray(entry.ids) || !entry.ids.length || entry.ids.length>9 ||
         entry.ids.some(id=>typeof id!=="string" || !productId.test(id)) || new Set(entry.ids).size!==entry.ids.length)
        return error("코디 이름과 상품 정보를 확인해 주세요.",400);
      const image=entry.image ?? null;
      if(image!==null && (typeof image!=="string" || image.length>maxOutfitImage || !dataImage.test(image)))
        return error("착장 이미지 형식이나 크기를 확인해 주세요.",400);
      await db.prepare(`INSERT INTO outfits (owner,outfit_key,name,model_id,product_ids,updated_at,image)
        VALUES (?,?,?,?,?,?,?) ON CONFLICT(owner,outfit_key) DO UPDATE SET
        name=excluded.name, model_id=excluded.model_id, product_ids=excluded.product_ids, updated_at=excluded.updated_at,
        image=COALESCE(excluded.image,outfits.image)`)
        .bind(owner,key,name,entry.modelId,JSON.stringify(entry.ids),Date.now(),image).run();
    }
  }else if(request.method!=="GET")return error("지원하지 않는 요청이에요.",405);
  const {results}=await db.prepare("SELECT outfit_key, name, model_id, product_ids, image IS NOT NULL AS has_image FROM outfits WHERE owner=? ORDER BY updated_at DESC, outfit_key").bind(owner).all();
  return json({username:owner,outfits:results.map(row=>({
    key:row.outfit_key,name:row.name,modelId:row.model_id,ids:JSON.parse(row.product_ids),
    ...(row.has_image?{image:"/api/outfits/image?key="+encodeURIComponent(row.outfit_key)}:{}),
  }))});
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

function workersAiConfig(env){
  const account=env.CLOUDFLARE_FREE_ACCOUNT_ID;
  const token=env.CLOUDFLARE_WORKERS_AI_TOKEN;
  return /^[a-f0-9]{32}$/i.test(account || "") && token ? {account,token} : null;
}

async function tryOn(request,env,owner){
  const config=workersAiConfig(env);
  if(!config)return error("무료 AI 착장 서비스가 아직 연결되지 않았어요.",503);
  if(!owner)return error("로그인한 뒤 AI 착장을 생성해 주세요.",401);
  let data;
  try{data=await readJson(request,2*1024*1024);}catch{return error("사진 요청 형식을 확인해 주세요.",400);}
  const wardrobeParts={
    outer:"outerwear, worn outside the other layers",
    top:"upper-body garment, underneath outerwear if provided",
    bottom:"lower-body garment",
    shoes:"footwear on both feet",
    hat:"hat or cap on the head",
    bag:"exact bag from the reference visibly worn on the model with its strap resting naturally on the shoulder. Use the appropriate fit: crossbody strap diagonally across the chest, shoulder bag at the near hip, backpack with both shoulder straps and its body visible in a slight three-quarter pose. For a short-handled tote, loop the handles over the forearm. Keep the bag attached to the body, clearly distinguishable from any bags already in the room, and preserve its design, color, and proportion",
    watch:"watch on one wrist",
    jewelry:"jewelry worn at its intended body position",
    glasses:"eyewear on the face",
  };
  const person=typeof data?.person==="string" && data.person.match(dataImage);
  const references=data?.references;
  if(!person || !Array.isArray(references) || references.length<1 || references.length>3 ||
    references.some(reference=>!Array.isArray(reference?.categories) ||
      reference.categories.length<1 || reference.categories.length>4 ||
      reference.categories.some(category=>!Object.hasOwn(wardrobeParts,category)) ||
      typeof reference.image!=="string" || !dataImage.test(reference.image)))
    return error("모델 사진과 상품 사진을 확인해 주세요.",400);
  const categories=references.flatMap(reference=>reference.categories);
  if(new Set(categories).size!==categories.length)return error("같은 종류의 상품은 한 번만 선택해 주세요.",400);

  const prompt=[
    "Edit image 0 into one photorealistic, full-body fashion photograph of the same person. Keep the selected location and wide framing from image 0. Match its direction and softness of light, perspective, color temperature, and cast a subtle contact shadow under the model's shoes on the floor. Blend edge pixels with the scene and eliminate any bright outline. Show every referenced item clearly. Apply only the listed clothes and accessories from the reference images. Preserve their colors and shapes and blend their fabrics, shadows and folds naturally. The model wears outerwear outside their shirt. Preserve unspecified clothing. Keep the complete head and feet in frame. Output the edited photo only, without a collage, labels or added accessories.",
  ];
  const positions=["top-left","top-right","bottom-left","bottom-right"];
  const form=new FormData();
  const attach=(match,index)=>{
    const bytes=Uint8Array.from(atob(match[1]),character=>character.charCodeAt(0));
    const type=match[0].slice(5,match[0].indexOf(";"));
    form.append("input_image_"+index,new Blob([bytes],{type}),"reference-"+index);
  };
  attach(person,0);
  for(const [index,reference] of references.entries()){
    attach(reference.image.match(dataImage),index+1);
    if(reference.categories.length===1)prompt.push("Image "+(index+1)+" is "+wardrobeParts[reference.categories[0]]+".");
    else{
      const positionsInImage=reference.categories.map((category,slot)=>positions[slot]+": "+wardrobeParts[category]).join("; ");
      prompt.push("Image "+(index+1)+" is a product reference board ("+positionsInImage+"). Ignore the white space and any empty cell.");
    }
  }
  form.set("prompt",prompt.join(" "));
  form.set("width","768");
  form.set("height","576");
  const url="https://api.cloudflare.com/client/v4/accounts/"+config.account+"/ai/run/@cf/black-forest-labs/flux-2-klein-4b";
  const response=await fetch(url,{
    method:"POST",headers:{Authorization:"Bearer "+config.token},body:form,signal:AbortSignal.timeout(85000),
  });
  if(response.status===429 || response.status===402)return error("무료 AI 사용 한도에 도달했거나 요청이 많아요. 나중에 다시 시도해 주세요.",429);
  if(response.status===401 || response.status===403)return error("무료 AI 연결 인증을 확인해 주세요.",503);
  if(!response.ok)return error("무료 AI에서 착장 이미지를 생성하지 못했어요.",502);
  const dataImageBase64=(await response.json()).result?.image;
  const type=typeof dataImageBase64==="string" && (dataImageBase64.startsWith("/9j/")?"image/jpeg"
    :dataImageBase64.startsWith("iVBOR")?"image/png":dataImageBase64.startsWith("UklGR")?"image/webp":null);
  if(!type)return error("착장 이미지를 받지 못했어요. 다른 상품 조합을 시도해 주세요.",422);
  return json({image:"data:"+type+";base64,"+dataImageBase64});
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
    if(route==="/api/status" && request.method==="GET")return json({configured:Boolean(workersAiConfig(env))});
    if(["/api/try-on","/api/outfits","/api/outfits/image","/api/ranking","/api/ranking/favorite"].includes(route)){
      const account=await accountFor(request,env.DB);
      const owner=account?"account:"+account.username:null;
      if(route==="/api/try-on" && request.method==="POST")return await tryOn(request,env,owner);
      if(route==="/api/outfits")return await outfits(request,env.DB,owner);
      if(route==="/api/outfits/image")return await outfitImage(request,env.DB,owner,url.searchParams.get("key"));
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
