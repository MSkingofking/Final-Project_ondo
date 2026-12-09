const http = require('node:http');
const {createReadStream} = require('node:fs');
const {stat} = require('node:fs/promises');
const path = require('node:path');
const {GoogleAuth} = require('google-auth-library');
const {searchProducts}=require('./shopping.js');
const {handleAuth}=require('./auth.js');
const {handleRanking}=require('./ranking.js');
const {handleOutfits}=require('./outfits.js');

const project = process.env.GOOGLE_CLOUD_PROJECT;
const region = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
const configured = Boolean(project && /^[a-z0-9-]+$/.test(project) && /^[a-z0-9-]+$/.test(region));
const auth = new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']});
const port = Number(process.env.PORT || 4789);
const staticFiles = new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/app.js','app.js'],['/fitting.js','fitting.js'],['/catalog.js','catalog.js'],['/shopping-ui.js','shopping-ui.js'],['/auth-ui.js','auth-ui.js'],['/three.min.js','three.min.js']]);
const contentTypes = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const imagePattern = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const maxBody = 10 * 1024 * 1024;
let active = false;

function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
async function generate(req,res) {
  const origin = req.headers.origin;
  if (origin !== 'http://'+req.headers.host) return json(res,403,{error:'로컬 시안에서 착장을 요청해 주세요.'});
  if (!configured) return json(res,503,{error:'Google Cloud 프로젝트와 인증을 설정하면 실제 착장을 생성할 수 있어요.'});
  if (active) return json(res,429,{error:'다른 착장을 생성 중이에요. 잠시 후 다시 시도해 주세요.'});
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return json(res,415,{error:'이미지 요청 형식을 확인해 주세요.'});
  if (Number(req.headers['content-length']) > maxBody) return json(res,413,{error:'이미지 용량이 너무 큽니다.'});
  active = true;
  try {
    const parts = [];
    let length = 0;
    for await (const part of req) {
      length += part.length;
      if (length > maxBody) return json(res,413,{error:'이미지 용량이 너무 큽니다.'});
      parts.push(part);
    }
    let input;
    try {input = JSON.parse(Buffer.concat(parts).toString('utf8'));}
    catch {return json(res,400,{error:'이미지 요청 형식을 확인해 주세요.'});}
    const person = typeof input?.person === 'string' && input.person.match(imagePattern)?.[1];
    const product = typeof input?.product === 'string' && input.product.match(imagePattern)?.[1];
    if (!person || !product) return json(res,400,{error:'인물과 상품 사진을 각각 선택해 주세요.'});
    const client = await auth.getClient();
    const host = region === 'global' ? 'aiplatform.googleapis.com' : region+'-aiplatform.googleapis.com';
    const url = 'https://'+host+'/v1/projects/'+project+'/locations/'+region+'/publishers/google/models/virtual-try-on-001:predict';
    const response = await client.request({url,method:'POST',timeout:90000,retry:false,data:{
      instances:[{personImage:{image:{bytesBase64Encoded:person}},productImages:[{image:{bytesBase64Encoded:product}}]}],
      parameters:{sampleCount:1}
    }});
    const image = response.data.predictions?.[0];
    if (!image?.bytesBase64Encoded) return json(res,422,{error:'착장 이미지를 생성하지 못했어요. 다른 사진으로 시도해 주세요.'});
    const mime = image.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    return json(res,200,{image:'data:'+mime+';base64,'+image.bytesBase64Encoded});
  } catch (error) {
    const status = error.response?.status;
    console.error('Virtual Try-On request failed',status || error.code || error.name);
    return json(res,502,{error:status===400 ? 'Google Cloud에서 사진을 처리하지 못했어요. 다른 사진을 선택해 주세요.' : 'Google Cloud 인증, 리전, API 활성화 및 프로젝트 권한을 확인해 주세요.'});
  } finally {active = false;}
}
const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url,'http://localhost');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(url.pathname==='/api/ranking' || url.pathname.startsWith('/api/ranking/'))return handleRanking(req,res,url.pathname,json);
  if(url.pathname==='/api/outfits')return handleOutfits(req,res,json);
  if(url.pathname.startsWith('/api/auth/'))return handleAuth(req,res,url.pathname,json);
  if(req.method==='GET' && url.pathname==='/api/shopping-image'){
    try{
      const value=url.searchParams.get('src') || '';
      if(value.length>900)return res.writeHead(400).end();
      const image=new URL(value);
      const lotte=image.hostname==='contents.lotteon.com' && image.pathname.startsWith('/itemimage/');
      const naver=image.hostname==='shopping-phinf.pstatic.net' && image.pathname.startsWith('/main_');
      if(image.protocol!=='https:' || image.username || image.password || image.port || (!lotte && !naver))return res.writeHead(400).end();
      const upstream=await fetch(image,{redirect:'error',signal:AbortSignal.timeout(4500)});
      const mime=upstream.headers.get('content-type')?.split(';')[0];
      const max=1024*1024;
      if(!upstream.ok || !['image/jpeg','image/png','image/webp'].includes(mime) || Number(upstream.headers.get('content-length'))>max){
        await upstream.body?.cancel();return res.writeHead(502).end();
      }
      const chunks=[];let length=0;
      for await(const chunk of upstream.body){
        length+=chunk.length;
        if(length>max)return res.writeHead(502).end();
        chunks.push(chunk);
      }
      res.writeHead(200,{'Content-Type':mime,'Cache-Control':'public, max-age=900'});
      return res.end(Buffer.concat(chunks,length));
    }catch{return res.writeHead(502).end();}
  }
  if(req.method==='GET' && url.pathname==='/api/shopping'){
    const query=(url.searchParams.get('q') || '').trim();
    if(!query || query.length>80)return json(res,400,{error:'검색어를 확인해 주세요.'});
    try{return json(res,200,{items:await searchProducts(query)});}
    catch{return json(res,502,{error:'쇼핑몰 결과를 불러오지 못했어요. 쇼핑몰에서 직접 검색할 수 있습니다.'});}
  }
  if (req.method === 'GET' && url.pathname === '/api/status') return json(res,200,{configured});
  if (req.method === 'POST' && url.pathname === '/api/try-on') return generate(req,res);
  const studioAsset = /^\/assets\/studio-(?:3d\.js|gltf\.js|model\.glb|wardrobe\.js)$/.test(url.pathname)
    ? 'sites/ondo-wardrobe/public'+url.pathname : '';
  const route = staticFiles.get(url.pathname) || studioAsset || (/^\/assets\/[a-z0-9-]+\.(?:jpg|png|webp)$/.test(url.pathname) ? url.pathname.slice(1) : '');
  if (!route || !['GET','HEAD'].includes(req.method)) return json(res,404,{error:'페이지를 찾을 수 없습니다.'});
  try {
    const file = path.join(__dirname,route);
    const {size} = await stat(file);
    res.writeHead(200,{'Content-Type':contentTypes[path.extname(file)],'Content-Length':size});
    if(req.method === 'HEAD') return res.end();
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  } catch {json(res,404,{error:'파일을 찾을 수 없습니다.'});}
});
server.listen(port,'127.0.0.1',()=>console.log('ONDO http://127.0.0.1:'+port+'/'));
