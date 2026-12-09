const shoppingKinds={
  outer:[[/puffer|패딩|parka/,'패딩','패딩 파카 다운'],[/shell|windbreaker|셸|바람막이|anorak/,'바람막이','바람막이 윈드브레이커 아노락 셸 경량 재킷 자켓'],[/coat|코트/,'코트','코트 트렌치'],[/fleece|플리스/,'플리스','플리스 후리스 재킷 자켓'],[/.*/,'재킷','재킷 자켓 점퍼 블루종 봄버 아우터']],
  top:[[/hoodie|후드/,'후드티','후드티 후디 후드'],[/crewneck|크루넥|sweatshirt/,'맨투맨','맨투맨 크루넥 스웨트셔츠 풀오버'],[/oxford|(?<!tee)\bshirt\b|(?<!티)셔츠/,'셔츠','셔츠 남방'],[/\btee\b|박시 티|티셔츠/,'티셔츠','티셔츠 반팔 긴팔'],[/knit|모크넥|sweater|cardigan|turtleneck|pullover/,'니트','니트 스웨터 카디건 가디건 터틀넥'],[/.*/,'상의','상의 티셔츠 니트 맨투맨 셔츠']],
  bottom:[[/jeans|denim|데님/,'데님 팬츠','데님 청바지 진'],[/shorts|쇼츠/,'반바지','반바지 쇼츠 숏츠'],[/slacks|pleated|슬랙스/,'슬랙스','슬랙스 트라우저 정장 바지'],[/cargo|카고/,'카고 팬츠','카고 팬츠 바지'],[/.*/,'팬츠','팬츠 바지 청바지 데님']],
  shoes:[[/loafer|로퍼/,'로퍼','로퍼 구두'],[/boot|부츠/,'부츠','부츠 워커'],[/runner|running|러너|mesh|trainer/,'러닝화','러닝화 런닝화 러너 운동화 트레이닝화'],[/.*/,'스니커즈','스니커즈 운동화 신발']],
  hat:[[/beanie|비니/,'비니','비니 니트모자 털모자'],[/bucket/,'버킷햇','버킷햇 벙거지'],[/.*/,'볼캡','볼캡 야구모자 캡 모자']],
  bag:[[/backpack|daypack/,'백팩','백팩 배낭'],[/tote/,'토트백','토트백 에코백 가방'],[/shoulder/,'숄더백','숄더백 가방'],[/.*/,'크로스백','크로스백 슬링백 가방']],
  watch:[[/digital/,'디지털 손목시계','손목시계 워치 디지털'],[/.*/,'손목시계','시계 워치']],
  jewelry:[[/earring/,'귀걸이','귀걸이 이어링'],[/\bring\b/,'반지','반지 링'],[/bracelet|cuff/,'팔찌','팔찌 브레이슬릿 뱅글'],[/.*/,'목걸이','목걸이 체인 펜던트']],
  glasses:[[/sunglasses/,'선글라스','선글라스 썬글라스'],[/.*/,'안경테','안경테 안경']]
};
const shoppingColors={
  '#202127':'블랙','#4a4b53':'차콜','#8d8d91':'그레이','#eae7df':'아이보리',
  '#b49c80':'베이지','#544034':'브라운','#414d6b':'네이비','#6486ad':'블루',
  '#646c4b':'올리브','#824353':'버건디','#b5b4b8':'실버','#bb9a59':'골드','#c36b43':'오렌지'
};
function shoppingKind(item) {
  return shoppingKinds[item.category].find(([test])=>test.test(item.name.toLowerCase()));
}
function colorName(rgb) {
  const distance=(hex)=>[1,3,5].reduce((sum,offset,index)=>sum+(parseInt(hex.slice(offset,offset+2),16)-rgb[index])**2,0);
  return Object.entries(shoppingColors).sort(([a],[b])=>distance(a)-distance(b))[0][1];
}
function readProductFeatures(image) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=40;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const scale=40/Math.max(image.width,image.height);
  const imageWidth=Math.max(1,Math.round(image.width*scale)),imageHeight=Math.max(1,Math.round(image.height*scale));
  const imageX=Math.floor((40-imageWidth)/2),imageY=Math.floor((40-imageHeight)/2);
  ctx.drawImage(image,imageX,imageY,imageWidth,imageHeight);
  const {data}=ctx.getImageData(0,0,40,40);
  const rgb=[0,0,0], points=[];
  let left=40,top=40,right=-1,bottom=-1;
  const cornerX=[imageX,imageX+imageWidth-1],cornerY=[imageY,imageY+imageHeight-1];
  const corners=cornerY.flatMap(y=>cornerX.map(x=>[...data.slice((y*40+x)*4,(y*40+x)*4+3)]));
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const offset=(y*40+x)*4;
    if(data[offset+3]<100)continue;
    const sample=[data[offset],data[offset+1],data[offset+2]];
    if(corners.some(corner=>sample.reduce((diff,channel,index)=>diff+Math.abs(channel-corner[index]),0)<37))continue;
    points.push([x,y]);sample.forEach((channel,index)=>rgb[index]+=channel);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(points.length<32)return null;
  const width=right-left+1,height=bottom-top+1,density=Array(9).fill(0);
  for(const [x,y] of points){
    const col=Math.floor(3*(x-left)/width),row=Math.floor(3*(y-top)/height);
    density[row*3+col]+=1/(width*height);
  }
  return {rgb:rgb.map(channel=>channel/points.length),aspect:width/height,density};
}
async function productFeatures(source,signal) {
  let objectURL;
  try{
    if(!source || signal?.aborted)return null;
    if(signal){
      const response=await fetch('/api/shopping-image?src='+encodeURIComponent(source),{signal});
      if(!response.ok)return null;
      objectURL=URL.createObjectURL(await response.blob());
    }
    const image=new Image();image.src=objectURL||source;await image.decode();
    return readProductFeatures(image);
  }catch{return null;}
  finally{if(objectURL)URL.revokeObjectURL(objectURL);}
}
function similarity(reference,candidate) {
  const color=reference.rgb.reduce((sum,value,index)=>sum+Math.abs(value-candidate.rgb[index]),0)/765;
  const form=reference.density.reduce((sum,value,index)=>sum+Math.abs(value-candidate.density[index]),0);
  return color*2.7 + form*.65 + Math.min(1,Math.abs(Math.log(reference.aspect/candidate.aspect)))*.35;
}
const prices=new Intl.NumberFormat('ko-KR');
let comparisonItems=[], draft=0, shoppingRequest, referenceFeatures;
function shoppingLink(url,label,style='outline'){
  const parsed=new URL(url);
  if(parsed.protocol!=='https:')return null;
  const link=document.createElement('a');link.href=parsed.href;link.target='_blank';
  link.rel='noopener noreferrer';link.className=style;link.textContent=label;
  return link;
}
function renderShoppingLinks(query){
  $('shoppingLinks').replaceChildren(
    shoppingLink('https://search.shopping.naver.com/ns/search?query='+encodeURIComponent(query),'네이버 쇼핑에서 검색','outline naver-link'),
    shoppingLink('https://www.lotteon.com/search/search/search.ecn?render=search&platform=pc&q='+encodeURIComponent(query),'롯데ON에서 검색','outline lotte-link'),
    shoppingLink('https://www.musinsa.com/search/goods?gf=A&keyword='+encodeURIComponent(query),'무신사에서 검색','outline')
  );
}
function productRow(product) {
  const row=shoppingLink(product.link,'','shopping-result');
  const image=new Image();image.alt='';image.loading='lazy';
  if(/^https:\/\//.test(product.image || ''))image.src=product.image;
  const description=document.createElement('span');
  const title=document.createElement('b');title.textContent=product.title;
  const store=document.createElement('small');store.textContent=product.store;
  const price=document.createElement('strong');price.textContent=prices.format(product.price)+'원';
  description.append(title,store);row.append(image,description,price);
  return row;
}
async function compareProducts() {
  const item=comparisonItems.find(entry=>entry.id===$('shoppingItem').value);
  const query=$('shoppingQuery').value.trim();
  if(!item || !query)return;
  shoppingRequest?.abort();
  const request=new AbortController();shoppingRequest=request;
  $('shoppingResults').replaceChildren();
  $('shoppingStatus').textContent='쇼핑몰에서 유사 상품을 찾고 있어요.';
  renderShoppingLinks(query);
  try{
    const response=await fetch('/api/shopping?q='+encodeURIComponent(query),{signal:AbortSignal.any([request.signal,AbortSignal.timeout(11000)])});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    if(shoppingRequest!==request)return;
    const terms=shoppingKind(item)[2].split(' ');
    const similar=data.items.filter(product=>terms.some(term=>product.title.includes(term))).slice(0,18);
    if(referenceFeatures && similar.length>1){
      $('shoppingStatus').textContent='상품 사진의 색감과 실루엣을 비교하고 있어요.';
      const signal=AbortSignal.any([request.signal,AbortSignal.timeout(4300)]);
      const compared=await Promise.all(similar.map(async (product,index)=>{
        const features=await productFeatures(product.image,signal);
        return {product,index,score:features?similarity(referenceFeatures,features):Infinity};
      }));
      if(shoppingRequest!==request || request.signal.aborted)return;
      compared.sort((a,b)=>a.score-b.score || a.index-b.index);
      similar.splice(0,similar.length,...compared.map(entry=>entry.product));
      $('shoppingStatus').textContent=Number.isFinite(compared[0].score)?'같은 상품 분류 · 이미지 유사순':'같은 상품 분류 · 쇼핑몰 관련도순';
    }else{
      $('shoppingStatus').textContent=similar.length?'같은 상품 분류 · 쇼핑몰 관련도순':'해당 분류의 상품을 찾지 못했어요. 검색어를 바꿔 보세요.';
    }
    $('shoppingResults').replaceChildren(...similar.slice(0,16).map(productRow));
  }catch(error){
    if(shoppingRequest!==request || request.signal.aborted)return;
    $('shoppingStatus').textContent='상품을 불러오지 못했어요. 아래 링크에서 직접 검색할 수 있어요.';
  }
}
async function selectShoppingItem(){
  const selection=++draft;
  const item=comparisonItems.find(entry=>entry.id===$('shoppingItem').value);
  if(!item)return;
  shoppingRequest?.abort();
  $('shoppingReference').src=thumbnail(item);
  $('shoppingQuery').value='';
  referenceFeatures=null;
  const features=await productFeatures(thumbnail(item));
  if(selection!==draft)return;
  referenceFeatures=features;
  const color=colorName(features?.rgb || [1,3,5].map(offset=>parseInt(item.color.slice(offset,offset+2),16)));
  $('shoppingQuery').value=color+' '+shoppingKind(item)[1];
  compareProducts();
}
function openShopping(selection){
  comparisonItems=selection;
  $('shoppingItem').replaceChildren(...selection.map(item=>new Option(item.name,item.id)));
  $('shoppingQuery').value='';$('shoppingResults').replaceChildren();$('shoppingLinks').replaceChildren();
  $('shoppingStatus').textContent='상품 특징을 확인하고 있어요.';
  $('shoppingDialog').showModal();
  $('shoppingDialog').querySelector('.commerce-scroll').scrollTop=0;
  selectShoppingItem();
}
$('shopLook').onclick=()=>openShopping([...pinned.values(),...look.filter(item=>!pinned.has(item.category))]);
$('shoppingItem').onchange=selectShoppingItem;
$('shoppingForm').onsubmit=event=>{event.preventDefault();compareProducts();};
$('shoppingDialog').addEventListener('close',()=>{draft++;shoppingRequest?.abort();});
