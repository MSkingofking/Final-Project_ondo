const catalogSeries = [
  ['outer','night','navy bomber jacket|moss technical shell|ivory fleece jacket|chocolate leather jacket|silver gray puffer|black utility vest|sand trenchcoat|burgundy coach jacket|denim trucker jacket|forest anorak|orange running windbreaker|taupe chore coat'],
  ['top','night','cream cable knit|black zip hoodie|moss polo shirt|gray cotton tee|navy striped sweater|blue oxford shirt|oatmeal henley|burgundy crewneck|black turtleneck|gray rugby shirt|navy hoodie|white thermal long sleeve|lilac pullover'],
  ['bottom','motion','black nylon cargo pants|olive parachute pants|ecru wide jeans|blue straight jeans|brown corduroy pants|gray joggers|tan pleated trousers|faded blue baggy jeans|charcoal shorts|olive climbing shorts'],
  ['shoes','motion','blue mesh trainers|white leather tennis sneaker|burgundy suede sneaker|black trail runner|tan hiking boots|white navy retro sneaker|black basketball sneaker|light gray suede sneakers|brown derby shoe|black chelsea boot|dark brown loafer|silver runner|beige trail sneaker|cream clog|orange running sneaker'],
  ['hat','detail','olive baseball cap|black trucker cap|cream bucket hat|navy beanie|wine baseball cap|black technical cap|sand bucket hat|olive knit beanie'],
  ['glasses','detail','black rectangular sunglasses|amber acetate sunglasses|silver thin frame glasses|black wrap sport sunglasses'],
  ['jewelry','detail','silver chain necklace|gold pendant necklace|silver ring|gold signet ring|braided bracelet|silver cuff|pearl necklace|silver hoop earrings'],
  ['watch','detail','chrome watch with navy dial|gold watch with champagne dial|black digital watch|green diving watch|field watch with canvas strap'],
  ['bag','carry','black crescent shoulder bag|moss nylon crossbody|cream canvas tote|black rolltop backpack|burgundy mini pouch|brown suede shoulder bag|navy gym duffel|gray tech sling|tan messenger bag|olive daypack|compact cream camera bag|woven beige tote|red mini crossbody|black waist pack|sand bucket bag'],
  ['watch','carry','silver analog dress watch|black racing chronograph|blue diver watch|rose gold watch|white resin digital watch'],
  ['jewelry','carry','silver geometric pendant|gold rope chain|oxidized silver ring'],
  ['glasses','carry','tortoiseshell eyeglasses'],
  ['hat','carry','sky blue baseball cap']
];
const palette=[['rose gold','#b88c77'],['burgundy','#733942'],['wine','#773d47'],['sky blue','#749aba'],['navy','#303b55'],['blue','#4a6a8a'],['silver','#afb1b4'],['chrome','#b4b5bb'],['black','#25262a'],['charcoal','#43444a'],['gray','#82848a'],['white','#ececed'],['ivory','#e6e0d0'],['cream','#ded3bc'],['ecru','#ddd1b3'],['oatmeal','#c7b49a'],['forest','#37483b'],['olive','#677058'],['green','#436749'],['moss','#617050'],['gold','#b1975d'],['orange','#c16736'],['red','#a63a40'],['lilac','#9484b0'],['chocolate','#51392f'],['brown','#6f5241'],['sand','#b39a77'],['beige','#c2ad92'],['tan','#a3866a'],['taupe','#89796c'],['amber','#976a4e']];
const extraTones = [
  ['champagne','#d4b785'],['camel','#aa8061'],['sage','#839071'],
  ['plum','#4d384b'],['lavender','#a9a1bf'],['cobalt','#3a58a1'],
  ['midnight','#25293b'],['gunmetal','#45474c'],['steel','#9ea2a6'],
  ['tortoiseshell','#664937'],
];
const colorWords = new RegExp('\\b(' + [...palette,...extraTones].map(([word])=>word).join('|') + ')\\b','i');
const colorValues = new Map([...palette,...extraTones]);
function catalogColor(name) {
  const match = name.match(colorWords);
  return match ? colorValues.get(match[1].toLowerCase()) : '#66676b';
}
const retailExpansion = [[["outer","Black cropped puffer|Olive padded parka|Heather gray varsity jacket|Midnight nylon track jacket|Sand shearling coat"],["top","Black waffle henley|Ivory rugby knit|Sage brushed cardigan"],["bottom","Black straight denim|Charcoal tapered cargo|Light blue carpenter jeans|Warm ivory tailored trousers|Forest nylon trousers|Brown plaid slacks"],["shoes","Olive suede trail shoe|Cream and cobalt retro runner"]],[["hat","Charcoal corduroy cap|Orange knit beanie|Camel wool cap|White nylon cap|Burgundy bucket hat|Black fisherman beanie|Ivory fleece trapper hat|Brown workwear cap|Gray earflap cap"],["bag","Charcoal canvas tote|Black leather briefcase|Dusty blue sling|Plum canvas duffel|Tan leather satchel"],["watch","Steel watch with cream face|Black chronograph with orange details"]],[["watch","Silver mesh watch and burgundy dial|Green digital sports watch|Cobalt chronograph|Tortoise brown analog watch|Cream face on tan leather strap|Charcoal square digital watch|Steel rectangular dress watch|Gunmetal military watch"],["jewelry","Gold twisted hoop earrings|Silver heart pendant|Pearl drop earrings|Black beaded bracelet|Silver signet ring|Gold interlinked bracelet|Silver rope chain|White pearl bracelet"]],[["jewelry","Double silver band ring"],["glasses","Matte olive aviator sunglasses|Translucent lavender round glasses|Gold wire rim round glasses|Sky blue acetate sunglasses|Dark plum cat-eye sunglasses|Silver pilot eyeglasses|Opaque white sport sunglasses|Chocolate square sunglasses|Gray rimless eyeglasses|Midnight navy browline glasses|Honey amber round glasses|Clear blue rectangular glasses|Olive transparent reading glasses|Chrome octagonal glasses|Ivory oversized sunglasses"]]];
for(const [index,groups] of retailExpansion.entries()) {
  for(const [category,names] of groups) catalogSeries.push([category,'select-'+(index+1),names]);
}
const catalogOffsets = {};
const extraProducts = catalogSeries.flatMap(([category,series,names]) => names.split('|').map(name=>{
  const index=(catalogOffsets[series] || 0)+1;
  catalogOffsets[series]=index;
  const id=series+'-'+String(index).padStart(2,'0');
  assetPhotos[id]='assets/'+id+'.jpg';
  return {id,name:name.replace(/^./,letter=>letter.toUpperCase()),category,color:catalogColor(name),warm:category==='outer'?3:2,style:/tailored|oxford|dress|derby|loafer/.test(name)?'formal':/knit|plain|tee/.test(name)?'minimal':'street',photos:[],catalogOnly:true};
}));
const byCategory=Object.keys(categories).map(category=>[...samples,...extraProducts].filter(item=>item.category===category));
const catalogItems=[];
for(let index=0;index<Math.max(...byCategory.map(group=>group.length));index++){
  for(const group of byCategory) if(group[index]) catalogItems.push(group[index]);
}
const searchNames={jacket:'재킷 자켓',shell:'셸 바람막이',puffer:'패딩',coat:'코트',hoodie:'후드',knit:'니트',tee:'티셔츠',jeans:'데님 청바지',pants:'팬츠 바지',trousers:'슬랙스',sneaker:'스니커즈 운동화',runner:'러닝화 운동화',loafer:'로퍼',cap:'캡 모자',watch:'시계 워치',necklace:'목걸이',ring:'반지',bracelet:'팔찌',sunglasses:'선글라스',bag:'가방 백',tote:'토트백'};
function searchText(item) {
  const name=item.name.toLowerCase();
  const keywords=Object.entries(searchNames).filter(([word])=>name.includes(word)).map(([,label])=>label);
  return [name,categories[item.category],...keywords].join(' ');
}
items.push(...extraProducts);
let closetIds=new Set(read('catalog-closet',[]));
let favoritesAccount=null,rankingSnapshot={day:null,votes:{}},rankingRequest=0,favoriteBusy=false;
const countFormat=new Intl.NumberFormat('ko-KR');
function initialRecommendationCount(id) {
  // Derive a stable sample count from the product ID, independent of display order.
  let hash=2166136261;
  for(const character of id)hash=Math.imul(hash ^ character.charCodeAt(0),16777619);
  return 80+(hash>>>0)%3400;
}
const initialCounts=new Map(catalogItems.map(item=>[item.id,initialRecommendationCount(item.id)]));
function rankCount(id){
  return (initialCounts.get(id) ?? 0)+(rankingSnapshot.votes[id] ?? 0);
}
function renderRecommendationCount(label){
  label.textContent='추천 '+countFormat.format(rankCount(label.dataset.recommendationId));
}
function recommendationCount(item){
  const label=document.createElement('small');
  label.className='recommendation-count';
  label.dataset.recommendationId=item.id;
  label.title='초기 추천수와 로그인 즐겨찾기 집계의 합계';
  renderRecommendationCount(label);
  return label;
}
function applyRanking(payload){
  rankingSnapshot={day:payload.day,votes:payload.votes};
  if(payload.username===favoritesAccount && favoritesAccount)closetIds=new Set(payload.favorites);
  renderWardrobe();
  for(const button of document.querySelectorAll('[data-favorite-id]')){
    const item=items.find(entry=>entry.id===button.dataset.favoriteId);
    if(item)renderFavorite(button,item);
  }
  if(page==='home' && homeEdit==='ranking')renderCatalog();
  for(const label of document.querySelectorAll('[data-recommendation-id]'))renderRecommendationCount(label);
}
async function refreshRanking(){
  const revision=++rankingRequest;
  try{
    const response=await fetch('/api/ranking');
    if(response.ok){
      const payload=await response.json();
      if(revision===rankingRequest)applyRanking(payload);
    }
  }catch{/* Keep the last published totals. */}
}
window.addEventListener('ondo-auth-change',()=>{
  favoritesAccount=signedInUser;
  closetIds=favoritesAccount?new Set():new Set(read('catalog-closet',[]));
  renderWardrobe();refreshRanking();
});
setInterval(()=>{if(page==='home' && homeEdit==='ranking' && !document.hidden && !favoriteBusy)refreshRanking();},60000);
window.ondoClosetIncludes=item=>closetIds.has(item.id);
const models = [
  {id:'default',name:'윤',image:'assets/default-model.jpg'},
  {id:'mira',name:'미라',image:'assets/model-mira.jpg',height:167,fit:.87,skin:'#ba8167'},
  {id:'noah',name:'노아',image:'assets/model-noah.jpg',height:188,fit:1.07,skin:'#744b39'},
  {id:'ian',name:'이안',image:'assets/model-ian.jpg',height:179,fit:.95,skin:'#b88065'}
];
window.ondoModels=models;
function createdModelEntry(profile){return {...profile,id:'custom',image:profile.gender==='female'?roomPhotoForModel(profile):modelDraftImage(profile)};}
if(model.created)models.push(createdModelEntry(model));
let studioModel=model.created?'custom':'default';
if(model.created)window.ondoStageModel=models.at(-1);
window.ondoUseCreatedModel=profile=>{
  const entry=createdModelEntry(profile);
  const index=models.findIndex(item=>item.id==='custom');
  if(index===-1)models.push(entry);else models[index]=entry;
  studioModel='custom';window.ondoStageModel=entry;
  renderModels();setStudioView(false);drawLook();updateSave();
};
let catalogFilter='all', subtype=null, shopSeason='all', page='home';
let homeEdit='all', drawerCategory='outer', rankingCategory='all';
const pages=['home','browse','studio','closet'];
const categoryLabels={all:'전체',...categories};
const thumbnailSets={
  outer:[['바람막이',/shell|windbreaker|셸/],['트랙 재킷',/track jacket/],['아노락',/anorak/],['볼륨 패딩',/puffer/],['파카',/parka/],['플리스',/fleece/],['봄버',/bomber/],['바시티',/varsity/],['데님 재킷',/denim trucker/],['레더 재킷',/leather jacket/],['워크 재킷',/work|chore|워크/],['유틸리티 베스트',/utility vest/],['트렌치코트',/trench/],['울 코트',/테일러드 코트/],['시어링 코트',/shearling/]],
  top:[['반소매 티셔츠',/tee|티셔츠|박시 티/],['롱 슬리브',/thermal long sleeve/],['니트',/knit|sweater|pullover|모크넥/],['카디건',/cardigan/],['후드',/hoodie/],['셔츠',/oxford|rugby shirt/],['스웨트셔츠',/crewneck|크루넥/],['헨리넥',/henley/]],
  bottom:[['데님',/jeans|denim|데님/],['카고·조거',/cargo|parachute|jogger/],['슬랙스',/slacks|trouser|슬랙스/],['쇼츠',/shorts/]],
  shoes:[['스니커즈',/sneaker|retro|tennis/],['러닝·트레일',/runner|running|trail|러너/],['부츠',/boot/],['로퍼·더비',/loafer|derby|로퍼/]],
  hat:[['볼캡',/cap|캡/],['비니',/beanie|비니/],['버킷햇',/bucket/]],
  bag:[['숄더백',/shoulder|crescent/],['크로스백',/crossbody|sling|messenger|satchel/],['토트백',/tote/],['백팩',/backpack|daypack/]],
  watch:[['드레스 워치',/dress|analog|cream face/],['크로노그래프',/chronograph/],['디지털',/digital/],['다이버·필드',/diver|diving|field|military/]],
  jewelry:[['목걸이',/chain|pendant|necklace/],['반지',/\bring\b/],['팔찌',/bracelet|cuff/],['귀걸이',/earring/]],
  glasses:[['선글라스',/sunglasses/],['안경테',/glasses/],['메탈 프레임',/silver|chrome|wire|rimless/]]
};
const edits={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'};
const seasonProducts={
  spring:new Set([
    'night-07','night-02','night-09','select-1-03',
    'select-1-08','night-18','night-25','night-22',
    'motion-03','motion-04','select-1-11','b4',
    'motion-12','motion-16','motion-18','s2',
    'detail-01','carry-25','detail-07','detail-02',
    'carry-03','select-2-12','carry-11','carry-15',
    'select-2-15','carry-19','carry-16','detail-21',
    'select-3-10','select-3-11','detail-20','detail-14',
    'select-4-03','select-4-04','select-4-12','select-4-14'
  ]),
  summer:new Set([
    'night-11','o1','select-1-04',
    't2','t3','night-15','night-16',
    'motion-09','motion-10','motion-02','select-1-13',
    's1','motion-11','motion-24','motion-25','select-1-16',
    'h1','detail-03','detail-06','select-2-04',
    'carry-12','carry-02','carry-08','carry-14',
    'detail-24','carry-18','carry-20','select-3-02',
    'detail-13','detail-18','detail-19','select-3-16',
    'detail-09','detail-12','select-4-05','select-4-08','select-4-16'
  ]),
  autumn:new Set([
    'night-01','night-04','night-08','night-12','o3',
    'night-17','night-19','night-20','select-1-06',
    'b1','b2','motion-05','motion-07','select-1-14',
    'motion-13','motion-19','motion-21','select-1-15',
    'detail-05','select-2-01','select-2-05','select-2-08',
    'carry-05','carry-06','carry-09','select-2-13','select-2-14',
    'detail-22','detail-25','select-3-01','select-3-04','select-3-05',
    'detail-16','detail-17','carry-22','select-3-09','select-3-14',
    'detail-10','carry-24','select-4-02','select-4-06','select-4-09'
  ]),
  winter:new Set([
    'o2','night-03','night-05','select-1-01','select-1-02','select-1-05',
    't1','t4','night-13','night-21','night-24',
    'b3','motion-06','select-1-09','select-1-10','select-1-12',
    'motion-14','motion-15','motion-17','motion-20','s3',
    'h2','detail-04','detail-08','select-2-03','select-2-07','select-2-09',
    'carry-01','carry-04','select-2-10','select-2-11',
    'detail-23','carry-17','select-3-06','select-3-07','select-3-08',
    'detail-15','carry-23','select-3-12','select-3-13','select-3-15',
    'detail-11','select-4-07','select-4-10','select-4-11','select-4-15'
  ])
};
const editKeys=Object.keys(edits);
window.ondoSeasonMatch=(item,label)=>seasonProducts[editKeys.find(key=>edits[key]===label)]?.has(item.id) ?? false;
const homeSlides={
  all:['recommended','ONDO STYLE STUDIO','나만의 일상 스타일','매일 손이 가는 옷과 액세서리'],
  spring:['spring','SPRING LOOKBOOK','가볍게 시작하는 봄','카디건과 밝은 데님을 함께'],
  summer:['summer','SUMMER LOOKBOOK','한여름의 가벼운 차림','셔츠, 쇼츠, 선글라스'],
  autumn:['autumn','AUTUMN LOOKBOOK','깊어지는 가을의 색','스웨이드와 부드러운 레이어링'],
  winter:['winter','WINTER LOOKBOOK','따뜻하게 겹쳐 입는 겨울','볼륨 패딩과 겨울 액세서리']
};
const recommendationSlides=[
  ['recommend-warm','ONDO SELECT','오늘 기온에 맞는\n따뜻한 코디','패딩부터 머플러까지','warm'],
  ['recommend-layering','ONDO SELECT','찬 바람 부는 날\n따뜻한 레이어링','기온에 맞춰 고른 아이템','cool'],
  ['recommend-daily','ONDO SELECT','매일 손이 가는\n데일리 아이템','니트·목도리·신발','light'],
  homeSlides.all,
];
const campaignDuration=5000;
const campaign=$('campaign');
const campaignFrame=$('campaignFrame');
const campaignControls=['campaignPrev','campaignNext','campaignPosition'].map($);
const campaignMotion=matchMedia('(prefers-reduced-motion: reduce)');
let recommendationIndex=0,campaignTimer;
const campaignPhoto=$('campaignImage');
const campaignBand=$('campaignBand');
function updateCampaignEdge() {
  if(!campaignPhoto.complete || !campaignPhoto.naturalWidth)return;
  const {naturalWidth:width,naturalHeight:height}=campaignPhoto;
  const edge=document.createElement('canvas');
  edge.width=1;
  edge.height=height;
  const context=edge.getContext('2d');
  if(!context)return;
  context.drawImage(campaignPhoto,width-1,0,1,height,0,0,1,height);
  campaignBand.style.setProperty('--campaign-edge','url("'+edge.toDataURL()+'")');
  campaignBand.style.setProperty('--campaign-photo-ratio',width/height);
}
campaignPhoto.addEventListener('load',updateCampaignEdge);
updateCampaignEdge();

function campaignIsRotating() {
  return page==='home' && homeEdit==='all';
}
function scheduleCampaign() {
  clearTimeout(campaignTimer);
  if(campaignIsRotating() && !document.hidden && !campaignMotion.matches) {
    campaignTimer=setTimeout(()=>moveCampaign(1),campaignDuration);
  }
}
function renderCampaignSlide() {
  const [image,tag,title,description,artwork]=campaignIsRotating()
    ? recommendationSlides[recommendationIndex] : homeSlides[homeEdit];
  if(artwork)campaignFrame.dataset.artwork=artwork;
  else delete campaignFrame.dataset.artwork;
  const photoSource='assets/home-'+image+'.jpg';
  if(campaignPhoto.getAttribute('src')!==photoSource){
    campaignBand.style.removeProperty('--campaign-edge');
    campaignPhoto.src=photoSource;
  }
  $('campaignTag').textContent=tag;
  $('campaignTitle').textContent=title;
  $('campaignDescription').textContent=description;
  if(campaignIsRotating()){
    const position=(recommendationIndex+1)+'/'+recommendationSlides.length;
    $('campaignPosition').firstChild.nodeValue=position+' ';
    $('campaignPosition').setAttribute('aria-label',position+', 다음 배너');
  }
}
function clearCampaignTransition() {
  campaign.querySelector('[data-outgoing]')?.remove();
  for(const animation of campaignFrame.getAnimations())animation.cancel();
}
function renderCampaign() {
  clearCampaignTransition();
  const visible=page==='home' && homeEdit!=='ranking';
  campaignBand.hidden=!visible;
  const marquee=$('weatherMarquee');
  marquee.hidden=!visible;
  marquee.dataset.edit=homeEdit;
  for(const control of campaignControls)control.hidden=!campaignIsRotating();
  if(!campaignIsRotating())recommendationIndex=0;
  if(visible){
    updateHomeWeather();
    campaignBand.dataset.edit=homeEdit;
    renderCampaignSlide();
  }
  scheduleCampaign();
}
document.addEventListener('visibilitychange',scheduleCampaign);
campaignMotion.addEventListener('change',scheduleCampaign);
for(const [image] of recommendationSlides.slice(1))new Image().src='assets/home-'+image+'.jpg';
let effectTimer;
function playSeasonEffect(edit) {
  const layer=$('seasonEffect');
  clearTimeout(effectTimer);
  layer.replaceChildren();
  if(edit==='all' || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(edit==='summer'){
    const sun=document.createElement('span');sun.className='season-sun';layer.append(sun);
  }else{
    const count=edit==='winter'?29:21;
    for(let index=0;index<count;index++){
      const particle=document.createElement('i');
      particle.className='season-particle '+edit;
      particle.style.setProperty('--x',((index*37+11)%100)+'%');
      particle.style.setProperty('--y',(-7-(index*19)%42)+'%');
      particle.style.setProperty('--dx',(index%2===0?-1:1)*(14+index%7*6)+'vw');
      particle.style.setProperty('--duration',(950+index%7*82)+'ms');
      particle.style.setProperty('--delay',(index%6*42)+'ms');
      particle.style.setProperty('--size',(edit==='winter'?3+index%6:8+index%8)+'px');
      particle.style.setProperty('--twist',(index*49%360-180)+'deg');
      layer.append(particle);
    }
  }
  effectTimer=setTimeout(()=>layer.replaceChildren(),1850);
}
function updatePageTone() {
  if(page==='home' && Object.hasOwn(edits,homeEdit))document.body.dataset.seasonTone=homeEdit;
  else delete document.body.dataset.seasonTone;
}
function showHomeEdit(edit) {
  const changed=edit!==homeEdit;
  homeEdit=edit;$('catalogSearch').value='';
  if(edit==='ranking')rankingCategory='all';
  $('catalogSort').value='default';
  renderCampaign();renderQuickCategories();renderCatalog();
  updatePageTone();
  if(changed)playSeasonEffect(edit==='ranking'?'all':edit);
  if(edit==='ranking')refreshRanking();
}
function moveCampaign(direction) {
  if(!campaignIsRotating())return;
  clearCampaignTransition();
  const outgoing=campaignMotion.matches ? null : campaignFrame.cloneNode(true);
  if(outgoing){
    outgoing.removeAttribute('id');
    for(const node of outgoing.querySelectorAll('[id]'))node.removeAttribute('id');
    outgoing.inert=true;
    outgoing.setAttribute('aria-hidden','true');
    outgoing.dataset.outgoing='';
    campaignFrame.before(outgoing);
  }
  const count=recommendationSlides.length;
  recommendationIndex=(recommendationIndex+direction+count)%count;
  renderCampaignSlide();
  if(outgoing){
    const motion={duration:430,easing:'cubic-bezier(.25,.68,.35,1)'};
    outgoing.animate({transform:['translateX(0)','translateX('+(-direction*100)+'%)']},motion).onfinish=()=>outgoing.remove();
    campaignFrame.animate({transform:['translateX('+(direction*100)+'%)','translateX(0)']},motion);
  }
  scheduleCampaign();
}
$('campaignPrev').onclick=()=>moveCampaign(-1);
$('campaignNext').onclick=$('campaignPosition').onclick=()=>moveCampaign(1);
$('campaign').addEventListener('click',event=>{
  if(!event.target.closest('a,button'))moveCampaign(1);
});
$('campaign').addEventListener('keydown',event=>{
  if(campaignIsRotating() && ['ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();
    moveCampaign(event.key==='ArrowRight'?1:-1);
  }
});
$('campaignAction').onclick=event=>{
  if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  setPage('studio');
};
function setPage(next) {
  const valid=pages.includes(next)?next:'home';
  if(location.hash.slice(1)!==valid) {location.hash=valid;return;}
  page=valid;
  updatePageTone();
  if(page!=='home')playSeasonEffect('all');
  $('catalogView').hidden=!['home','browse'].includes(page);
  renderCampaign();
  for(const id of ['homeSections']) $(id).hidden=page!=='home';
  for(const id of ['shopHeader','shopFilters']) $(id).hidden=page!=='browse';
  $('studioView').hidden=page!=='studio';
  $('wardrobe').hidden=page!=='closet';
  for(const button of document.querySelectorAll('.nav[data-page]')) {
    const current=button.dataset.page===page;
    button.classList.toggle('active',current);
    if(current)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
  if(page==='studio') {
    renderModels();
    if(renderer)fitCamera();
  }
  if(page==='closet')renderWardrobe();
  if(page==='home' || page==='browse'){renderQuickCategories();renderCatalog();}
  if(page==='home' && homeEdit==='ranking')refreshRanking();
  window.scrollTo(0,0);
}
document.addEventListener('click',event=>{
  const nav=event.target.closest('button[data-page]');
  if(nav?.dataset.page==='browse'){
    shopSeason='all';catalogFilter='all';subtype=null;
    $('catalogSearch').value='';$('catalogStyle').value='';
  }
  if(nav)setPage(nav.dataset.page);
});
window.addEventListener('hashchange',()=>setPage(location.hash.slice(1)));
function warmth(item) {
  const name=item.name.toLowerCase();
  if(/puffer|parka|shearling|fleece|thermal|wool|울 |패딩|비니|beanie|trapper|earflap|turtleneck|부츠|boot|헤비/.test(name))return 3;
  if(/shorts|\btee\b|티셔츠|박시 티|polo|windbreaker|running|runner|러너|clog|mesh|나일론 캡/.test(name))return 1;
  if(item.category==='outer' || ['top','bottom','shoes','hat'].includes(item.category))return 2;
  return null;
}
function temperatureScore(item,target,currentSeason) {
  const layer=warmth(item);
  return (window.ondoSeasonMatch(item,currentSeason)?2:0)+(layer==null?2:4-2.5*Math.abs(layer-target));
}
window.addEventListener('ondo-current-weather',()=>{
  if(page==='home' && homeEdit==='all')renderCatalog();
});
function renderCatalog() {
  const home=page==='home';
  const byTemperature=home && homeEdit==='all';
  const ranking=home && homeEdit==='ranking';
  const ranked=ranking ? catalogItems
    .filter(item=>rankingCategory==='all' || item.category===rankingCategory)
    .sort((a,b)=>rankCount(b.id)-rankCount(a.id) || a.id.localeCompare(b.id))
    .slice(0,100) : null;
  const positions=ranking?new Map(ranked.map((item,index)=>[item.id,index+1])):null;
  $('catalogSort').parentElement.hidden=ranking;
  $('resetRankingCategory').hidden=!ranking || rankingCategory==='all';
  $('catalogTemperature').hidden=!byTemperature;
  const temp=conditions(today).temp,target=temp<=8?3:temp<=20?2:1;
  const currentSeason=season(today);
  const seasonal=seasonProducts[home ? homeEdit : shopSeason];
  const term=$('catalogSearch').value.trim().toLowerCase();
  const style=home?'':$('catalogStyle').value;
  const matching=(ranked || catalogItems).filter(item=>
    (home || catalogFilter==='all' || catalogFilter===item.category) &&
    (!seasonal || seasonal.has(item.id)) &&
    (!byTemperature || warmth(item)==null || Math.abs(warmth(item)-target)<2) &&
    (home || !subtype || subtype[1].test(item.name.toLowerCase())) &&
    (!style || item.style===style) &&
    (!term || searchText(item).includes(term))
  );
  const order=$('catalogSort').value;
  if(order==='default' && byTemperature)matching.sort((a,b)=>temperatureScore(b,target,currentSeason)-temperatureScore(a,target,currentSeason));
  if(!ranking && order==='name') matching.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  if(!ranking && order==='new') matching.sort((a,b)=>Number(b.id.startsWith('select-'))-Number(a.id.startsWith('select-')));
  $('catalogTitle').textContent=home ? homeEdit==='all'?'Today':ranking?(rankingCategory==='all'?'즐겨찾기 랭킹':categories[rankingCategory]+' 즐겨찾기 랭킹'):edits[homeEdit]+' 추천 상품' : subtype?.[0] || (catalogFilter==='all'?'전체 상품':categories[catalogFilter]);
  if(!home && seasonal) $('catalogTitle').textContent=edits[shopSeason]+' · '+$('catalogTitle').textContent;
  $('catalogEyebrow').hidden=!home;
  $('catalogCount').textContent=ranking?'상위 '+matching.length+'개 · 초기 추천수 + 로그인 즐겨찾기 집계'+(rankingSnapshot.day?' · '+rankingSnapshot.day+' 기준':''):'전체 '+matching.length+'개';
  $('catalogGrid').replaceChildren(...matching.map(item=>{
    const card=favoriteCard(item,'catalog-card');
    card.querySelector('img').loading='lazy';
    if(ranking){
      const rank=document.createElement('span');rank.className='rank-badge';rank.textContent=positions.get(item.id);
      card.prepend(rank);
    }
    return card;
  }));
  if(!matching.length){
    const empty=document.createElement('p');empty.className='empty-catalog';empty.textContent='검색 조건에 맞는 상품이 없어요.';
    $('catalogGrid').append(empty);
  }
  for(const entry of $('catalogCategories').children)entry.setAttribute('aria-pressed',entry.dataset.category===catalogFilter);
  for(const entry of $('quickCategories').children) {
    if(ranking)entry.setAttribute('aria-pressed',entry.dataset.category===rankingCategory);
    else entry.removeAttribute('aria-pressed');
  }
  for(const entry of $('homeSections').children){
    const active=entry.dataset.edit===homeEdit;
    entry.classList.toggle('active',active);entry.setAttribute('aria-pressed',active);
  }
}
function selectShopCategory(category,selectedSubtype=null) {
  if(page==='home') shopSeason=Object.hasOwn(edits,homeEdit)?homeEdit:'all';
  catalogFilter=category;subtype=selectedSubtype;
  $('catalogSearch').value='';$('catalogStyle').value='';
  if($('categoryDrawer').open)$('categoryDrawer').close();
  setPage('browse');
}
for(const [key,label] of Object.entries(categoryLabels)){
  const button=document.createElement('button');button.dataset.category=key;
  button.textContent=label;
  button.onclick=()=>selectShopCategory(key);
  $('catalogCategories').append(button);
}
function imageTile(image,label,action) {
  const button=document.createElement('button');
  const picture=new Image();picture.src=image;picture.alt='';
  const text=document.createElement('span');text.textContent=label;
  button.append(picture,text);button.onclick=action;
  return button;
}
const quickCovers={
  all:['select-1-01','night-13','motion-01','motion-12','detail-04','carry-04','detail-21','detail-15','detail-09'],
  spring:['night-07','select-1-08','select-1-11','motion-12','carry-25','carry-03','select-2-15','select-3-11','select-4-03'],
  summer:['night-11','t3','motion-09','motion-24','select-2-04','carry-12','carry-20','detail-18','select-4-08'],
  autumn:['night-04','night-20','motion-05','motion-19','select-2-01','carry-06','select-3-05','detail-16','carry-24'],
  winter:['select-1-01','night-13','b3','motion-20','detail-04','carry-04','select-3-08','carry-23','detail-11']
};
const productsById=new Map(catalogItems.map(item=>[item.id,item]));
for(const [index,[key,label]] of Object.entries(categories).entries()){
  const button=imageTile(thumbnail(productsById.get(quickCovers.all[index])),label,()=>{
    if(page==='home' && homeEdit==='ranking')selectRankingCategory(key);
    else selectShopCategory(key);
  });
  button.dataset.category=key;
  $('quickCategories').append(button);
}
function selectRankingCategory(category) {
  rankingCategory=category;
  $('catalogSearch').value='';
  renderCatalog();
}
$('resetRankingCategory').onclick=()=>selectRankingCategory('all');
function renderQuickCategories() {
  const edit=page==='home'?homeEdit:shopSeason;
  for(const [index,button] of [...$('quickCategories').children].entries()){
    const source=thumbnail(productsById.get((quickCovers[edit] || quickCovers.all)[index]));
    const image=button.querySelector('img');
    if(image.getAttribute('src')!==source)image.src=source;
  }
}
for(const entry of $('homeSections').children) entry.onclick=()=>showHomeEdit(entry.dataset.edit);
function renderDrawer() {
  for(const button of $('drawerNav').children)button.setAttribute('aria-pressed',button.dataset.category===drawerCategory);
  const title=document.createElement('h3');title.textContent=categories[drawerCategory];
  const all=document.createElement('button');all.textContent='전체보기';all.className='drawer-all';
  all.onclick=()=>selectShopCategory(drawerCategory);
  const head=document.createElement('div');head.className='drawer-section-head';head.append(title,all);
  const grid=document.createElement('div');grid.className='drawer-grid';
  const categoryItems=catalogItems.filter(item=>item.category===drawerCategory);
  for(const group of thumbnailSets[drawerCategory]){
    const candidate=categoryItems.find(item=>group[1].test(item.name.toLowerCase()));
    if(candidate)grid.append(imageTile(thumbnail(candidate),group[0],()=>selectShopCategory(drawerCategory,group)));
  }
  $('drawerContent').replaceChildren(head,grid);
}
for(const [key,label] of Object.entries(categories)){
  const button=document.createElement('button');button.textContent=label;button.dataset.category=key;
  button.onclick=()=>{drawerCategory=key;renderDrawer();};
  $('drawerNav').append(button);
}
function openDrawer() {
  drawerCategory=categories[catalogFilter]?catalogFilter:'outer';
  renderDrawer();$('categoryDrawer').showModal();
}
$('drawerOpen').onclick=openDrawer;
$('filterCategories').onclick=openDrawer;
$('categoryDrawer').addEventListener('click',event=>{
  if(event.target!==$('categoryDrawer'))return;
  const box=$('categoryDrawer').getBoundingClientRect();
  if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom)$('categoryDrawer').close();
});
$('filterReset').onclick=()=>{$('catalogSort').value='default';shopSeason='all';selectShopCategory('all');};
$('catalogSearch').oninput=()=>{renderCatalog();};
$('catalogSort').onchange=()=>{renderCatalog();};
$('catalogStyle').onchange=()=>{renderCatalog();};
renderCampaign();
function wearInStudio(item) {
  clearAppliedLook();
  const added=pinned.get(item.category)?.id===item.id;
  if(added)pinned.delete(item.category);
  else pinned.set(item.category,item);
  refresh(true);renderPins();
  toast(added?'3D 코디 담기를 취소했어요.':item.name+' · 3D 코디에 담았어요.');
}
function renderPins() {
  let panel=$('lookPins');
  if(!panel){
    panel=document.createElement('div');panel.id='lookPins';panel.className='chips';
    $('lookItems').before(panel);
  }
  panel.replaceChildren(...[...pinned.values()].map(item=>{
    const button=document.createElement('button');button.textContent=categories[item.category]+' 고정 ×';button.setAttribute('aria-label',item.name+' 고정 해제');
    button.onclick=()=>{clearAppliedLook();pinned.delete(item.category);refresh(true);renderPins();};
    return button;
  }));
  panel.hidden=!pinned.size;
}
function renderFavorite(button,item){
  const active=closetIds.has(item.id);
  const visibleLabel=active?'즐겨찾기 해제':'즐겨찾기 추가';
  button.setAttribute('aria-pressed',active);
  button.setAttribute('aria-label',item.name+' '+visibleLabel);
  button.title=visibleLabel;
  const text=button.querySelector('.favorite-caption');
  if(text)text.textContent=active?'즐겨찾기 해제':'즐겨찾기';
}
function favoriteButton(item,detail=false){
  const button=document.createElement('button');button.type='button';
  button.className=detail?'outline favorite-detail':'favorite-toggle';
  button.dataset.favoriteId=item.id;
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v16l-6-3.7L6 19.5z"/></svg>'+(detail?'<span class="favorite-caption"></span>':'');
  renderFavorite(button,item);
  button.onclick=async()=>{
    if(favoriteBusy)return;
    const active=closetIds.has(item.id);
    const focusLost=$('wardrobeItems').contains(document.activeElement);
    if(favoritesAccount){
      favoriteBusy=true;button.disabled=true;
      const revision=++rankingRequest;
      try{
        const response=await fetch('/api/ranking/favorite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,active:!active})});
        const payload=await response.json();
        if(!response.ok)throw Error(payload.error);
        if(revision!==rankingRequest)return;
        applyRanking(payload);
      }catch(error){toast(error.message);return;}
      finally{favoriteBusy=false;button.disabled=false;}
    }else{
      const next=active?[...closetIds].filter(id=>id!==item.id):[...closetIds,item.id];
      if(!storeValue('catalog-closet',next))return;
      closetIds=new Set(next);
      for(const entry of document.querySelectorAll('[data-favorite-id]'))if(entry.dataset.favoriteId===item.id)renderFavorite(entry,item);
      renderWardrobe();
    }
    if(focusLost)($('wardrobeItems').querySelector('.favorite-toggle') || $('wardrobeHeading')).focus();
    toast(active?'즐겨찾기를 해제했어요.':'내 옷장에 저장했어요.');
  };
  return button;
}
function favoriteCard(item,kind){
  const tile=document.createElement('div');tile.className='product-tile';
  const button=itemButton(item,kind);
  if(initialCounts.has(item.id))button.querySelector('span').append(recommendationCount(item));
  tile.append(button,favoriteButton(item));
  return tile;
}
window.ondoFavoriteCard=favoriteCard;
function catalogDetailActions(item){
  if(initialCounts.has(item.id))$('detailBody').querySelector('.detail-meta').append(' · ',recommendationCount(item));
  const styleAround=document.createElement('button');
  styleAround.type='button';styleAround.className='outline';styleAround.textContent='이 상품 중심으로 코디';
  styleAround.onclick=()=>{
    clearAppliedLook();
    pinned.set(item.category,item);
    cycle=0;
    $('detailDialog').close();
    updateLook();
    setPage('studio');
    $('lookNote').textContent=item.name+' 중심 · '+$('lookNote').textContent;
  };
  $('detailBody').append(styleAround,favoriteButton(item,true));
}
function renderModels() {
  syncTryOn();
  renderTryOnPhoto();
}
window.ondoSelectedModel=()=>studioModel;
window.ondoSelectStudioModel=id=>{
  const entry=models.find(model=>model.id===id);
  if(!entry || studioModel===id)return;
  studioModel=id;
  window.ondoStageModel=id==='default'?null:entry;
  renderModels();drawLook();updateSave();
};
renderCatalog();renderWardrobe();refresh();
setPage(location.hash.slice(1) || 'home');

$('homeLogo').addEventListener('click',event=>{
  if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  history.replaceState(history.state,'',event.currentTarget.href);
  window.scrollTo(0,0);
  location.reload();
});
$('headerWeather').addEventListener('click',()=>setPage('home'));
