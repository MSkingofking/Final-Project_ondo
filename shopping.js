const cache=new Map();

function lotteSearchUrl(query) {
  const url=new URL('https://www.lotteon.com/search/search/search.ecn');
  url.search=new URLSearchParams({render:'search',platform:'pc',q:query}).toString();
  return url;
}
function extractLotteProducts(html) {
  const marker=/\binitialData\s*:\s*\[/.exec(html);
  if(!marker)return [];
  const start=marker.index+marker[0].length-1;
  let depth=0, inString=false, escaped=false;
  for(let index=start;index<html.length;index++){
    const character=html[index];
    if(inString){
      if(escaped)escaped=false;
      else if(character==='\\')escaped=true;
      else if(character==='"')inString=false;
      continue;
    }
    if(character==='"')inString=true;
    else if(character==='[')depth++;
    else if(character===']' && --depth===0)return JSON.parse(html.slice(start,index+1));
  }
  return [];
}
async function fetchLotte(query) {
  const response=await fetch(lotteSearchUrl(query),{signal:AbortSignal.timeout(8500),headers:{accept:'text/html','accept-language':'ko-KR'}});
  if(!response.ok)throw Error('LOTTE ON '+response.status);
  const products=extractLotteProducts(await response.text());
  return products.filter(item=>item.soldOutYn!=='Y' && /^\/product\//.test(item.pdLink || '')).map(item=>({
    id:item.pdId,title:item.pdName,price:Number(item.priceInfo?.finalPrice),
    image:item.pdImage?.startsWith('/itemimage/')?'https://contents.lotteon.com'+item.pdImage:'',
    link:'https://www.lotteon.com/p'+item.pdLink,store:'롯데ON'
  }));
}
async function fetchNaver(query) {
  const id=process.env.NAVER_SHOP_CLIENT_ID, secret=process.env.NAVER_SHOP_CLIENT_SECRET;
  if(!id || !secret)return [];
  const url=new URL('https://openapi.naver.com/v1/search/shop.json');
  url.search=new URLSearchParams({query,display:'40',sort:'sim'}).toString();
  const response=await fetch(url,{signal:AbortSignal.timeout(8500),headers:{'X-Naver-Client-Id':id,'X-Naver-Client-Secret':secret}});
  if(!response.ok)throw Error('Naver Shopping '+response.status);
  const result=await response.json();
  return (result.items || []).map(item=>({
    id:item.productId,title:item.title?.replace(/<[^>]*>/g,''),price:Number(item.lprice),
    image:item.image,link:item.link,store:item.mallName||'네이버 쇼핑'
  }));
}
async function searchProducts(query) {
  const existing=cache.get(query);
  if(existing?.expires>Date.now())return existing.result;
  const result=(async()=>{
    const providers=await Promise.allSettled([fetchLotte(query),fetchNaver(query)]);
    if(providers[0].status==='rejected' && !providers[1].value?.length)throw providers[0].reason;
    const sorted=providers.flatMap(source=>source.status==='fulfilled'?source.value:[])
      .filter(product=>typeof product.title==='string' && /^https:\/\//.test(product.link) && Number.isFinite(product.price) && product.price>0)
      ;
    const seen=new Set();
    return sorted.filter(product=>{
      const key=product.store+'|'+(product.id||product.link);
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
  })();
  if(cache.size>=48)cache.delete(cache.keys().next().value);
  const entry={expires:Date.now()+180000,result};
  cache.set(query,entry);
  try{return await result;}
  catch(error){if(cache.get(query)===entry)cache.delete(query);throw error;}
}
module.exports={searchProducts};
