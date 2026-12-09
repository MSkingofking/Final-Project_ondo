const $ = id => document.getElementById(id);
const categories = {outer:'아우터',top:'상의',bottom:'하의',shoes:'신발',hat:'모자',bag:'가방',watch:'시계',jewelry:'주얼리',glasses:'안경'};
const styles = {daily:'데일리',street:'스트리트',minimal:'미니멀',formal:'격식'};
const samples = [
  ['o1','그래파이트 테크 셸','outer','#3d4248',3,'daily'],['o2','블랙 테일러드 코트','outer','#353632',3,'formal'],['o3','샌드 워크 재킷','outer','#ad936c',2,'street'],
  ['t1','에스프레소 헤비 크루넥','top','#493832',3,'daily'],['t2','아이보리 박시 티','top','#eee8d9',1,'minimal'],['t3','워시드 블루 티셔츠','top','#65828a',1,'street'],['t4','차콜 모크넥','top','#555550',2,'minimal'],
  ['b1','워시드 카펜터 데님','bottom','#414143',3,'daily'],['b2','딥 인디고 데님','bottom','#344955',2,'street'],['b3','블랙 울 슬랙스','bottom','#353632',2,'formal'],['b4','샌드 코튼 팬츠','bottom','#a7987e',1,'minimal'],
  ['s1','실버 메쉬 러너','shoes','#d6d8dc',2,'daily'],['s2','블랙 페니 로퍼','shoes','#3e342e',2,'formal'],['s3','그레이 러너','shoes','#858677',1,'street'],
  ['h1','네이비 나일론 캡','hat','#333d56',1,'street'],['h2','차콜 비니','hat','#474943',3,'daily']
].map(([id,name,category,color,warm,style]) => ({id,name,category,color,warm,style,photos:[]}));
const read = (key,fallback) => { try {return JSON.parse(localStorage.getItem('ondo-'+key)) ?? fallback;} catch {return fallback;} };
function storeValue(key,value) {
  try {localStorage.setItem('ondo-'+key,JSON.stringify(value)); return true;}
  catch {toast('브라우저 저장 공간을 확인해 주세요.');return false;}
}
function openWardrobeDB() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('ondo-wardrobe',1);
    request.onupgradeneeded = () => request.result.createObjectStore('garments',{keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function wardrobeDB(item) {
  const db = await openWardrobeDB();
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('garments',item ? 'readwrite' : 'readonly');
      const table = tx.objectStore('garments');
      const request = item ? table.put(item) : table.getAll();
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {db.close();}
}
const localDate = (date = new Date()) => {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset()*60000);
  return shifted.toISOString().slice(0,10);
};
const today = localDate();
let items = [...samples], saved = read('saved',[]).map(entry => {
  if(typeof entry!=='string')return entry;
  const [date,ids]=entry.split('|');
  return {key:date+'|default|'+ids,modelId:'default',name:'저장한 코디',ids:ids.split(',').filter(Boolean)};
}), model = read('model',{name:'내 모델',height:175,fit:1,skin:'#ae7657'});
let guestOutfits=saved, outfitOwner=null, outfitVersion=0;
let outfitLoading=false, outfitBusy=false, outfitLoadError=false;
async function loadAccountOutfits(username){
  const version=++outfitVersion;
  outfitOwner=username;
  outfitLoading=Boolean(username);
  outfitLoadError=false;
  outfitBusy=false;
  saved=username?[]:guestOutfits;
  if($('saveLookDialog').open)$('saveLookDialog').close();
  clearAppliedLook();
  updateLook();
  renderWardrobe();
  if(!username)return;
  try{
    const response=await fetch('/api/outfits');
    const result=await response.json();
    if(!response.ok || result.username!==username)throw Error();
    if(version===outfitVersion)saved=result.outfits;
  }catch{
    if(version===outfitVersion)outfitLoadError=true;
  }finally{
    if(version===outfitVersion){
      outfitLoading=false;
      updateSave();
      renderWardrobe();
    }
  }
}
window.addEventListener('ondo-auth-change',()=>{
  if(signedInUser!==outfitOwner)loadAccountOutfits(signedInUser);
});

async function changeOutfit(key,entry){
  if(outfitLoading || outfitBusy)return false;
  if(!outfitOwner){
    const index=saved.findIndex(outfit=>outfit.key===key);
    const next=!entry?saved.filter(outfit=>outfit.key!==key):index<0?[entry,...saved]:saved.map(outfit=>outfit.key===key?entry:outfit);
    if(!storeValue('saved',next))return false;
    guestOutfits=saved=next;
    return true;
  }
  const owner=outfitOwner, version=outfitVersion;
  outfitBusy=true;
  try{
    const upload=entry && {...entry,image:entry.image?.startsWith('data:image/')?entry.image:undefined};
    const response=await fetch('/api/outfits',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,entry:upload})
    });
    const result=await response.json();
    if(version!==outfitVersion)return false;
    if(!response.ok || result.username!==owner)throw Error(result.error || '코디를 저장하지 못했어요.');
    saved=result.outfits;
    outfitLoadError=false;
    return true;
  }catch(error){
    if(version===outfitVersion)toast(error.message || '코디를 저장하지 못했어요.');
    return false;
  }finally{
    if(version===outfitVersion)outfitBusy=false;
  }
}
const pinned = new Map();
let mood = 'daily', filter = 'all', weatherData = null, coords = {latitude:37.5665,longitude:126.978}, weatherTarget = '서울', requestNumber = 0, weatherPending = true, cycle = 0, look = [], photos = [], uploading = false, saving = false;
let toastTimer;
function toast(message) {
  $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true,3200);
}
function season(date = today) {
  const month = Number(date.slice(5,7));
  const south = coords.latitude < 0;
  const index = Math.floor(month % 12 / 3);
  return ['겨울','봄','여름','가을'][(index + (south ? 2 : 0)) % 4];
}
function conditions(date = today) {
  const daily = weatherData?.daily;
  const index = daily?.time?.indexOf(date) ?? -1;
  const current = date === today ? weatherData?.current : null;
  if (Number.isFinite(current?.temperature_2m)) return {temp:current.temperature_2m,humid:current.relative_humidity_2m,code:current.weather_code,live:true};
  if (index >= 0 && Number.isFinite(daily.temperature_2m_max[index]) && Number.isFinite(daily.temperature_2m_min[index])) {
    return {temp:(daily.temperature_2m_max[index]+daily.temperature_2m_min[index])/2,humid:daily.relative_humidity_2m_mean?.[index],code:daily.weather_code[index],live:true};
  }
  return {temp:{겨울:3,봄:16,여름:28,가을:15}[season(date)],humid:null,code:null,live:false};
}
let previousHomeTemperature, marqueeKey;

const seasonalMarquees={
  spring:[['SPRING EDIT','SPRING IN BLOOM'],['MILD DAYS','FRESH AIR'],['SPRING PICKS','LIGHT LAYERS'],['CARDIGANS','LIGHT DENIM']],
  summer:[['SUMMER EDIT','SUNNY DAYS'],['WARM DAYS','SUMMER BREEZE'],['SUMMER PICKS','KEEP IT COOL'],['LINEN SHIRTS','SUNGLASSES']],
  autumn:[['AUTUMN EDIT','FALL COLORS'],['CRISP AIR','COOL EVENINGS'],['AUTUMN PICKS','LAYER UP'],['SUEDE JACKETS','SOFT KNITWEAR']],
  winter:[['WINTER EDIT','WINTER WARDROBE'],['COLD DAYS','FROSTY MORNINGS'],['WINTER PICKS','STAY WARM'],['PUFFER JACKETS','WOOL SCARVES']]
};

function renderWeatherMarquee(temp,label,isCurrent){
  const code=weatherData?.current?.weather_code;
  const weather=code===0?'SUNNY':code<=3?'CLOUDY':code<50?'FOG':(code>=71&&code<=77)||code===85||code===86?'SNOW':code>=95?'THUNDERSTORMS':'RAIN';
  const sky=isCurrent?(weatherTarget==='서울'?'SEOUL':'LOCAL')+(Number.isFinite(code)?' · '+weather:''):weatherPending?'CHECKING WEATHER':'SEASONAL WEATHER';
  const style=temp>=27?'LINEN · SANDALS':temp>=21?'TEES · COTTON PANTS':temp>=16?'SHIRTS · LIGHT LAYERS':temp>=10?'KNITWEAR · SHELL JACKETS':temp>=5?'WOOL COATS · KNITWEAR':'PUFFER JACKETS · SCARVES';
  const seasonLabel={겨울:'WINTER',봄:'SPRING',여름:'SUMMER',가을:'AUTUMN'}[season(today)];
  const edit=$('weatherMarquee').dataset.edit;
  const seasonalRows=seasonalMarquees[edit];
  const key=seasonalRows?edit:JSON.stringify([sky,label,style,seasonLabel]);
  if(key===marqueeKey)return;
  marqueeKey=key;

  const rows=[
    ['marqueeEditorial',['ONDO DAILY','WEATHER EDIT','STYLE FORECAST']],
    ['marqueeWeather',[sky,label==='–°'?'TEMP PENDING':label+'C',seasonLabel]],
    ['marqueePicks',['WEATHER-READY PICKS','TODAY’S OUTFIT']],
    ['marqueeStyle',style.split(' · ')]
  ];
  for(const [index,[id,defaults]] of rows.entries()){
    const words=seasonalRows?.[index] ?? defaults;
    const entry=document.createElement('div');
    entry.className='marquee-entry';
    for(const word of words){
      const field=document.createElement('span');
      field.textContent=word;
      entry.append(field);
    }
    const group=document.createElement('div');
    group.className='marquee-group';
    group.append(entry);
    for(let index=0;index<3;index++){
      const copy=entry.cloneNode(true);
      copy.setAttribute('aria-hidden','true');
      group.append(copy);
    }
    const duplicate=group.cloneNode(true);
    duplicate.setAttribute('aria-hidden','true');
    $(id).replaceChildren(group,duplicate);
  }
}
function updateHomeWeather() {
  const {temp}=conditions(today);
  const current=weatherData?.current?.temperature_2m;
  const isCurrent=Number.isFinite(current);
  const label=weatherPending && !isCurrent?'–°':Math.round(temp)+'°';
  renderWeatherMarquee(temp,label,isCurrent);
  $('headerTemperature').textContent=label;
  $('headerWeather').setAttribute('aria-label','기온 '+label+' · 홈 맨 위로 이동');
  $('catalogTemperature').textContent=label;
  $('catalogTemperature').title=isCurrent?weatherTarget+' 현재 기온':'계절 기준 기온';
  $('headerWeatherLabel').textContent=isCurrent?weatherTarget+' · 현재':weatherPending?'기온 확인 중':'계절 기준';
  const temperatureKey=JSON.stringify([temp,isCurrent,weatherPending]);
  if(temperatureKey!==previousHomeTemperature){
    previousHomeTemperature=temperatureKey;
    window.dispatchEvent(new Event('ondo-current-weather'));
  }
}
function updateWeather() {
  updateHomeWeather();
  const {temp,humid,code,live} = conditions();
  const description = code === 0 ? ['☀','맑음'] : code <= 3 ? ['☁','구름'] : code < 50 ? ['≋','안개'] : code >= 71 && code <= 77 || code === 85 || code === 86 ? ['❄','눈'] : ['☂','비'];
  $('temperature').textContent = Math.round(temp)+'°';
  $('humidity').textContent = humid == null ? '–' : Math.round(humid)+'%';
  $('season').textContent = season();
  $('location').textContent = weatherTarget;
  $('weatherIcon').textContent = live && code != null ? description[0] : '◌';
  $('weatherText').textContent = live ? ((code == null ? '날씨' : description[1]) + (Number.isFinite(weatherData?.current?.temperature_2m) ? ' · 현재' : ' · 일평균 기준')) : weatherPending ? '날씨 확인 중 · 계절 기준' : '계절 기준 예시 기온';
}
async function fetchWeather() {
  const request = ++requestNumber;
  weatherData = null; weatherPending = true; refresh(true);
  try {
    const query = new URLSearchParams({...coords,timezone:'auto',past_days:7,forecast_days:16,current:'temperature_2m,relative_humidity_2m,weather_code',daily:'temperature_2m_min,temperature_2m_max,relative_humidity_2m_mean,weather_code'});
    const response = await fetch('https://api.open-meteo.com/v1/forecast?'+query,{signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error(response.status);
    const data = await response.json();
    if (request === requestNumber) weatherData = data;
  } catch { /* 계절 기준 추천으로 전환 */ }
  if (request === requestNumber) {weatherPending = false; refresh(true);}
}
function locate(manual = false) {
  if (!navigator.geolocation) {if (manual) toast('현재 위치를 사용할 수 없어 서울 날씨를 사용합니다.'); return;}
  navigator.geolocation.getCurrentPosition(position => {
    coords = {latitude:Number(position.coords.latitude.toFixed(2)),longitude:Number(position.coords.longitude.toFixed(2))};
    weatherTarget = '현재 위치'; fetchWeather();
  },() => {if (manual) toast('위치 권한을 확인해 주세요. 서울 날씨를 사용합니다.');},{timeout:7000,maximumAge:300000});
}
const stylePlaces={
  room:{label:'내 방',bonus:['daily','minimal']},
  museum:{label:'미술관',bonus:['minimal','daily']},
  restaurant:{label:'레스토랑',bonus:['formal','minimal']},
  wedding:{label:'웨딩홀',bonus:['formal','minimal']},
  airport:{label:'공항',bonus:['daily','street']},
  cafe:{label:'카페',bonus:['daily','minimal']},
  office:{label:'오피스',bonus:['minimal','formal']},
  street:{label:'도심 거리',bonus:['street','daily']},
  park:{label:'공원',bonus:['daily','street']}
};
let offeredLooks=[];
const lookSignature=items=>JSON.stringify(items.map(item=>item.id));
function updateStylePlace(){
  const stage=$('stage');
  const select=$('occasion');
  stage.dataset.place=select.value;
  $('studioPlaceLabel').textContent=stylePlaces[select.value].label;
  if(window.ondoSelectedModel)renderTryOnPhoto();
}
function resetStyleSuggestions(){
  offeredLooks=[];
  $('studioSuggestions').hidden=true;
}
function renderStyleSuggestions(selected){
  const list=$('studioSuggestionList');
  list.replaceChildren(...offeredLooks.map((items,index)=>{
    const button=document.createElement('button');button.type='button';button.className='studio-suggestion';
    button.setAttribute('aria-pressed',index===selected);
    const identity=items.find(item=>item.category==='top') || items[0];
    const secondary=items.find(item=>item.category==='shoes') || items[1];
    const image=new Image();image.src=thumbnail(identity);image.alt='';
    const title=document.createElement('b');title.textContent='코디 '+(index+1);
    const description=document.createElement('small');description.textContent=[identity?.name,secondary?.id!==identity?.id?secondary?.name:''].filter(Boolean).join(' · ');
    button.append(image,title,description);
    button.onclick=()=>applyStyleSuggestion(index);
    return button;
  }));
  $('studioSuggestions').hidden=false;
}
function applyStyleSuggestion(index){
  const items=offeredLooks[index];
  appliedLook={name:$('occasion').selectedOptions[0].text+' 코디 '+(index+1),ids:items.map(item=>item.id)};
  delete $('studioView').dataset.savedLook;
  updateLook();
  renderStyleSuggestions(index);
}
function offerStyleSuggestions(){
  const previous=new Set([lookSignature(look),...offeredLooks.map(lookSignature)]);
  const candidates=new Map();
  for(let attempt=0;attempt<70 && candidates.size<3;attempt++){
    const items=recommend(true),key=lookSignature(items);
    if(items.length && (!previous.has(key) || attempt>=44))candidates.set(key,items);
  }
  offeredLooks=[...candidates.values()];
  if(!offeredLooks.length){toast('추천할 수 있는 상품이 없어요.');return;}
  applyStyleSuggestion(0);
  $('studioSuggestionStatus').textContent=offeredLooks.length===3?'':offeredLooks.length+'개의 조합을 찾았어요.';
}
function recommend(variety=false) {
  const {temp,humid,code} = conditions();
  const target = temp <= 8 ? 3 : temp <= 20 ? 2 : 1;
  const selectedSeason=season();
  const occasion = $('occasion').value;
  const setting=stylePlaces[occasion];
  const dressy=occasion==='wedding' || occasion==='restaurant';
  const chosen = [];
  for (const category of Object.keys(categories)) {
    if (pinned.has(category)) {chosen.push(pinned.get(category));continue;}
    if (['bag','watch','jewelry','glasses'].includes(category)) continue;
    if (category === 'outer' && temp > 21 || category === 'hat' && (['office','wedding'].includes(occasion) || mood === 'minimal')) continue;
    const ranked = items.filter(item => item.category === category).map(item => {
      let score = 6 - 2.6*Math.abs(item.warm - target) + (item.style === mood ? 4 : 0) + (setting.bonus.includes(item.style)?(dressy?3:1.6):0);
      if (occasion === 'office' && ['minimal','formal'].includes(item.style)) score += 1.5;
      if (occasion === 'formal' && item.style === 'street') score -= 3;
      if (item.photos.length) score += .85;
      if (window.ondoSeasonMatch?.(item,selectedSeason)) score += 1.8;
      if (humid >= 78 && temp >= 19 && item.warm === 1) score += 1.5;
      if (code >= 51 && code !== 80 && item.category === 'shoes' && item.style === 'street') score += .5;
      if (chosen.some(garment => garment.color === item.color)) score += .6;
      return {item,score};
    }).sort((a,b) => b.score-a.score);
    if (ranked.length) {
      const candidates=ranked.filter(entry=>ranked[0].score-entry.score<4.8).slice(0,4);
      chosen.push(candidates[variety?Math.floor(Math.random()**1.5*candidates.length):cycle%candidates.length].item);
    }
  }
  return chosen;
}
let appliedLook;
function clearAppliedLook(){
  appliedLook=null;
  delete $('studioView').dataset.savedLook;
}

function updateLook() {
  if(appliedLook){
    look=itemsForSavedLook(appliedLook);
    $('lookName').textContent=appliedLook.name;
    $('lookNote').textContent=appliedLook.key?'내 옷장에서 불러온 코디':'상품을 편집한 코디';
    renderLookItems();
    return;
  }
  look = recommend();
  const occasion = $('occasion').value;
  const {temp,humid} = conditions();
  $('lookName').textContent = occasion === 'formal' ? '모던 클래식' : occasion === 'office' ? '시티 테일러링' : mood === 'street' ? '시티 스트리트' : mood === 'minimal' ? '콰이어트 미니멀' : temp > 21 ? '라이트 데일리' : '어반 레이어링';
  $('lookNote').textContent = temp <= 8 ? '쌀쌀한 날을 위한 따뜻한 레이어드.' : temp <= 21 ? '가벼운 겉옷으로 맞추는 간절기 코디.' : humid >= 78 ? '습한 날을 위한 얇은 소재 조합.' : '가벼운 소재와 여유로운 실루엣.';
  $('lookNote').textContent=temp+'°C · '+$('occasion').selectedOptions[0].text.split(' · ')[0]+' · '+$('lookNote').textContent;
  renderLookItems();
}
function renderLookItems(){
  $('lookItems').replaceChildren(...look.map(item=>{
    const row=document.createElement('div');row.className='look-product-row';
    const change=document.createElement('button');change.type='button';change.className='outline';change.textContent='변경';
    change.setAttribute('aria-label',item.name+' 변경');
    change.onclick=()=>openLookProductPicker(item);
    const actions=document.createElement('div');actions.className='studio-item-actions';
    const keep=document.createElement('button');keep.type='button';keep.className='outline';
    const isPinned=pinned.get(item.category)?.id===item.id;
    keep.textContent=isPinned?'유지 중':'유지';
    keep.setAttribute('aria-pressed',isPinned);
    keep.setAttribute('aria-label',item.name+(isPinned?' 유지 해제':' 유지'));
    keep.onclick=()=>{
      if(isPinned)pinned.delete(item.category);
      else pinned.set(item.category,item);
      resetStyleSuggestions();renderLookItems();
      const current=[...$('lookItems').querySelectorAll('[aria-pressed]')].find(button=>button.getAttribute('aria-label').startsWith(item.name+' '));
      current?.focus();
    };
    actions.append(keep,change);
    row.append(itemButton(item,'item'),actions);
    return row;
  }));
  $('addLookProduct').disabled=Object.keys(categories).every(category=>look.some(item=>item.category===category));
  updateSave(); drawLook(); syncTryOn();
}
function refresh(reset = false) {
  if (reset) cycle = 0;
  updateWeather(); updateLook();
}
function lookKey(){
  const modelId=window.ondoSelectedModel?.() || 'default';
  if(appliedLook?.modelId===modelId && saved.some(entry=>entry.key===appliedLook.key))return appliedLook.key;
  return [today,modelId,look.map(item=>item.id).join(',')].join('|');
}

function itemsForSavedLook(entry){
  return entry.ids.map(id=>items.find(item=>item.id===id)).filter(Boolean);
}

function openSavedLook(entry){
  if(!itemsForSavedLook(entry).length){toast('이 코디의 상품을 불러올 수 없어요.');return;}
  appliedLook=entry;
  $('studioView').dataset.savedLook='true';
  window.ondoSelectStudioModel?.(entry.modelId);
  updateLook();
  tryOnRevision++;
  tryOnResult=entry.image || null;
  renderTryOnPhoto();
  if(tryOnResult){
    setStudioView(false);
    tryOnStatus.textContent='저장한 AI 착장을 불러왔어요.';
  }else tryOnStatus.textContent='';
  updateSave();
  location.hash='studio';
}
async function removeSavedLook(key){
  if(!await changeOutfit(key,null))return;
  updateSave();renderWardrobe();
  toast('코디 저장을 해제했습니다.');
}

function savedLookCard(entry){
  const card=document.createElement('article');card.className='saved-look';
  const selected=window.ondoModels?.find(candidate=>candidate.id===entry.modelId) || window.ondoModels?.[0];
  const open=document.createElement('button');open.type='button';open.className='saved-look-open';
  const frame=document.createElement('div');frame.className='saved-look-photo model-photo-frame';frame.dataset.model=selected?.id || 'default';
  const photo=new Image();photo.src=entry.image || selected?.image || 'assets/default-model.jpg';
  photo.alt=entry.image?'저장한 AI 착장':'';photo.loading='lazy';
  frame.append(photo);
  const heading=document.createElement('strong');heading.textContent=entry.name;
  const modelName=document.createElement('span');modelName.textContent=selected?.name || '기본 모델';
  open.append(frame,heading,modelName);
  open.setAttribute('aria-label',entry.name+' STYLE에서 보기');
  open.onclick=()=>openSavedLook(entry);
  const products=document.createElement('div');products.className='saved-look-products';
  for(const item of itemsForSavedLook(entry))products.append(itemButton(item,'item'));
  if(!products.childElementCount)products.textContent='상품 정보를 불러올 수 없어요.';
  const remove=document.createElement('button');remove.type='button';remove.className='outline';remove.textContent='저장 해제';
  remove.setAttribute('aria-label',entry.name+' 저장 해제');
  remove.onclick=async()=>{
    await removeSavedLook(entry.key);
    if(!remove.isConnected)($('wardrobeItems').querySelector('button') || $('filters').querySelector('[aria-pressed="true"]')).focus();
  };
  const actions=document.createElement('div');actions.className='saved-look-actions';
  const editName=document.createElement('button');editName.type='button';editName.className='outline saved-look-rename';editName.textContent='이름 변경';
  editName.setAttribute('aria-expanded','false');
  const form=document.createElement('form');form.className='saved-look-name-form';form.hidden=true;
  const input=document.createElement('input');input.required=true;input.maxLength=60;input.setAttribute('aria-label','코디 이름');
  const saveName=document.createElement('button');saveName.type='submit';saveName.className='outline';saveName.textContent='저장';
  form.append(input,saveName);
  editName.onclick=()=>{
    form.hidden=!form.hidden;
    editName.setAttribute('aria-expanded',String(!form.hidden));
    if(!form.hidden){input.value=entry.name;input.focus();input.select();}
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const name=input.value.trim();
    if(!name){input.focus();return;}
    const renamed={...entry,name};
    if(!await changeOutfit(entry.key,renamed))return;
    if(appliedLook?.key===entry.key){appliedLook=renamed;$('lookName').textContent=name;}
    const index=saved.findIndex(outfit=>outfit.key===entry.key);
    renderWardrobe();
    $('wardrobeItems').querySelectorAll('.saved-look-rename')[index]?.focus();
    toast('코디 이름을 저장했어요.');
  };
  actions.append(editName,remove);
  card.append(open,products,actions,form);
  return card;
}
function updateSave() {
  const exists = saved.some(entry=>entry.key===lookKey());
  $('saveLook').disabled=!look.length || outfitLoading;
  $('saveLook').setAttribute('aria-pressed',exists);
  const newImage=tryOnResult?.startsWith('data:image/') && tryOnResult!==saved.find(entry=>entry.key===lookKey())?.image;
  $('saveLook').textContent = exists && !newImage ? '♥  저장됨 · 이름 변경' : '♡  코디 저장';
}
const thumbnails = new Map();
function thumbnail(item) {
  if (item.photos[0]) return item.photos[0];
  const asset = window.ondoAssetPhotos?.[item.id];
  if (asset) return asset.replace('assets/','assets/product-').replace(/\.jpg$/,'.png');
  if (thumbnails.has(item.id)) return thumbnails.get(item.id);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const ctx = canvas.getContext('2d');
  const backdrop = ctx.createLinearGradient(0,0,144,144);
  backdrop.addColorStop(0,'#f3f0e5'); backdrop.addColorStop(1,'#e4e3d7');
  ctx.fillStyle = backdrop; ctx.fillRect(0,0,144,144);
  const shapes = {
    outer:'M57 24 L39 32 L24 85 41 91 50 65 48 119 96 119 94 65 103 91 120 85 105 32 87 24 72 44 Z',
    top:'M57 25 L38 32 24 66 44 76 51 62 49 117 95 117 93 62 100 76 120 66 106 32 87 25 Q72 42 57 25 Z',
    bottom:'M46 21 L98 21 107 122 79 122 72 56 65 122 37 122 Z',
    shoes:'M24 93 Q26 83 45 78 L65 65 74 43 Q87 55 105 49 L114 74 118 95 Q112 103 90 103 L36 103 Q21 100 24 93 Z',
    bag:'M30 55 L114 55 118 111 26 111 Z M50 55 Q50 26 72 26 Q94 26 94 55 Z',
    watch:'M63 20 L81 20 81 124 63 124 Z M41 72 A31 31 0 1 0 103 72 A31 31 0 1 0 41 72',
    jewelry:'M35 35 Q72 133 109 35 L113 39 Q72 146 31 39 Z',
    glasses:'M19 57 L125 57 118 84 92 87 79 72 65 72 53 87 26 84 Z',
    hat:'M35 81 L40 64 Q50 37 78 41 Q105 42 116 82 Q96 86 83 85 Q67 99 40 99 Q20 96 35 81 Z'
  };
  const body = new Path2D(shapes[item.category]);
  const tint = ctx.createLinearGradient(36,30,115,125);
  tint.addColorStop(0,item.color); tint.addColorStop(1,item.color);
  ctx.shadowColor='#2b302642'; ctx.shadowBlur=12; ctx.shadowOffsetY=6;
  ctx.fillStyle=tint; ctx.fill(body); ctx.shadowColor='transparent';
  ctx.save(); ctx.clip(body);
  const shading = ctx.createLinearGradient(33,30,110,112);
  shading.addColorStop(0,'#ffffff45'); shading.addColorStop(.5,'#ffffff00'); shading.addColorStop(1,'#14170e55');
  ctx.fillStyle=shading;ctx.fillRect(0,0,144,144);
  ctx.strokeStyle='#ffffff40';ctx.lineWidth=1.5;
  const seams = {
    outer:'M57 25 L57 52 72 63 72 117 M87 25 L87 52 72 63 M55 86 L63 86 M81 86 L90 86',
    top:'M57 29 Q72 52 87 29 M49 110 L95 110',
    bottom:'M47 32 L98 32 M72 33 L72 54 M49 36 Q56 45 49 54 M95 36 Q88 45 95 54',
    shoes:'M24 94 L118 94 M65 68 L88 73 M70 63 L94 67 M74 57 L98 62',
    bag:'M30 55 L114 55 118 111 26 111 Z M50 55 Q50 26 72 26 Q94 26 94 55 Z',
    watch:'M63 20 L81 20 81 124 63 124 Z M41 72 A31 31 0 1 0 103 72 A31 31 0 1 0 41 72',
    jewelry:'M35 35 Q72 133 109 35 L113 39 Q72 146 31 39 Z',
    glasses:'M19 57 L125 57 118 84 92 87 79 72 65 72 53 87 26 84 Z',
    hat:'M35 81 Q72 78 116 82 M76 43 Q65 54 65 79'
  };
  if (seams[item.category]) ctx.stroke(new Path2D(seams[item.category]));ctx.restore();
  const src = canvas.toDataURL(); thumbnails.set(item.id,src); return src;
}
function itemButton(item,css) {
  const button = document.createElement('button');
  button.className = css;
  const picture = new Image(); picture.className='thumb';picture.alt='';picture.src=thumbnail(item);
  const description = document.createElement('span');
  const name = document.createElement('b'); name.textContent = item.name;
  const category = document.createElement('small'); category.textContent = categories[item.category]+(item.photos.length ? ' · 사진 '+item.photos.length+'장' : '');
  description.append(name,category);button.append(picture,description);
  button.addEventListener('click',() => showDetail(item));
  return button;
}
function renderWardrobeLooks(container){
  container.replaceChildren(...saved.map(savedLookCard));
  if(!saved.length){
    const empty=document.createElement('p');empty.className='empty-catalog';
    empty.textContent=outfitLoading?'코디를 불러오는 중이에요.':outfitLoadError?'저장한 코디를 불러오지 못했어요.':'저장한 코디가 없어요.';
    if(outfitLoadError){
      const retry=document.createElement('button');retry.type='button';retry.className='outline';retry.textContent='다시 불러오기';
      retry.onclick=()=>loadAccountOutfits(outfitOwner);
      empty.append(document.createElement('br'),retry);
    }
    container.append(empty);
  }
}
function renderWardrobe() {
  const groups = {all:'전체',looks:'코디',...categories};
  $('filters').replaceChildren(...Object.entries(groups).map(([key,label]) => {
    const button = document.createElement('button'); button.textContent=label;
    button.setAttribute('aria-pressed',filter === key);
    button.onclick = () => {
      filter=key;
      renderWardrobe();
      $('filters').querySelector('[aria-pressed="true"]').focus();
    };
    return button;
  }));
  $('wardrobeItems').classList.toggle('saved-look-grid',filter==='looks');
  const overview=$('wardrobeOverviewLooks');
  overview.hidden=filter!=='all';
  if(filter==='all')renderWardrobeLooks($('wardrobeOverviewCards'));
  else $('wardrobeOverviewCards').replaceChildren();
  if(filter==='looks'){renderWardrobeLooks($('wardrobeItems'));return;}
  const favorites=items.filter(item=>window.ondoClosetIncludes?.(item));
  const shown=favorites.filter(item=>filter==='all' || item.category===filter);
  $('wardrobeItems').replaceChildren(...shown.map(item=>window.ondoFavoriteCard?.(item,'wardrobe-item') || itemButton(item,'wardrobe-item')));
  if(!shown.length){
    const empty=document.createElement('p');empty.className='empty-catalog';
    empty.textContent=favorites.length?'이 카테고리에 즐겨찾기한 상품이 없어요.':'아직 즐겨찾기한 상품이 없어요.';
    $('wardrobeItems').append(empty);
    if(!favorites.length){
      const link=document.createElement('a');link.href='#browse';link.className='outline';link.textContent='CHOICE 둘러보기';empty.append(document.createElement('br'),link);
    }
  }
}
function showDetail(item) {
  $('detailTitle').textContent=item.name;
  const image = new Image();image.id='detailPhoto';image.src=thumbnail(item);image.alt=item.name;
  const meta = document.createElement('p');meta.className='detail-meta';meta.textContent=categories[item.category]+' · '+styles[item.style]+(item.style === 'formal' ? '' : ' 스타일')+' · '+['','얇음','보통','두꺼움'][item.warm];
  const gallery = document.createElement('div');gallery.className='chips';
  if (item.photos.length > 1) item.photos.forEach((photo,index) => {
    const button = document.createElement('button');
    button.textContent = '사진 '+(index+1);button.setAttribute('aria-pressed',index === 0);
    button.onclick = () => {
      image.src=photo; image.alt=item.name+' 사진 '+(index+1);
      for (const element of gallery.children) element.setAttribute('aria-pressed',element === button);
    };
    gallery.append(button);
  });
  $('detailBody').replaceChildren(image,gallery,meta);
  if (item.source) {
    const source = document.createElement('a');source.href=item.source;source.target='_blank';source.rel='noopener';source.textContent='구입처 보기';source.className='outline';
    $('detailBody').append(source);
  }
  if(typeof openShopping==='function'){
    const tryButton=document.createElement('button');
    tryButton.className='primary shopping-cta';tryButton.textContent='상품찾기';
    tryButton.onclick=()=>{$('detailDialog').close();openShopping([item]);};
    $('detailBody').append(tryButton);
  }
  if (typeof wearInStudio==='function') {
    const wear=document.createElement('button');
    wear.className='outline studio-wear';
    const updateWear=()=>{
      const added=pinned.get(item.category)?.id===item.id;
      wear.textContent=added?'3D 코디 담기 취소':'3D 코디에 담기';
      wear.setAttribute('aria-pressed',added);
    };
    wear.onclick=()=>{wearInStudio(item);updateWear();};
    updateWear();
    const shortcut=document.createElement('button');
    shortcut.className='outline';shortcut.textContent='STYLE 바로가기';
    shortcut.onclick=()=>{$('detailDialog').close();setPage('studio');};
    $('detailBody').append(wear,shortcut);
  }
  if(typeof catalogDetailActions==='function')catalogDetailActions(item);
  $('detailDialog').showModal();
  $('detailBody').scrollTop=0;
}
function previewPhotos() {
  $('photoPreview').replaceChildren(...photos.map((photo,index) => {
    const card = document.createElement('div');const image=new Image();
    image.src=photo;image.alt='상품 사진 '+(index+1);
    const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label',image.alt+' 삭제');
    remove.onclick=() => {if (!uploading && !saving) {photos.splice(index,1);previewPhotos();}};
    card.append(image,remove);return card;
  }));
}
async function compress(file) {
  const blobURL = URL.createObjectURL(file);
  try {
    const img = new Image();img.src=blobURL;await img.decode();
    const ratio=Math.min(1,1400/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#f6f3eb';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.86);
  } finally {URL.revokeObjectURL(blobURL);}
}
$('photos').onchange = async event => {
  const files = [...event.target.files];event.target.value='';
  if (!files.length || uploading || saving) return;
  uploading=true;$('addForm').querySelector('[type=submit]').disabled=true;
  const count=8-photos.length;
  const results=await Promise.allSettled(files.slice(0,count).map(compress));
  for(const result of results) if(result.status === 'fulfilled') photos.push(result.value);
  previewPhotos();
  $('uploadStatus').textContent = results.some(result=>result.status==='rejected') ? '일부 사진을 읽을 수 없습니다.' : files.length>count ? '사진은 최대 8장까지 등록할 수 있습니다.' : '';
  uploading=false;$('addForm').querySelector('[type=submit]').disabled=false;
};
$('addForm').onsubmit = async event => {
  event.preventDefault();if (uploading || saving) return;
  const fields = new FormData(event.target);
  const name = fields.get('name').trim();if(!name) {$('uploadStatus').textContent='옷 이름을 입력해 주세요.';return;}
  const source = fields.get('source').trim();
  if (source && !/^https?:\/\//i.test(source)) {$('uploadStatus').textContent='http 또는 https 구입처 링크를 입력해 주세요.';return;}
  const item={id:'item-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name,category:fields.get('category'),color:fields.get('color'),warm:Number(fields.get('warm')),style:fields.get('style'),source,photos:[...photos]};
  saving=true;
  const submit=event.target.querySelector('[type=submit]');submit.disabled=true;
  try {
    await wardrobeDB(item);
    items.unshift(item);filter='all';renderWardrobe();refresh(true);$('addDialog').close();showDetail(item);toast('옷 사진을 등록했습니다.');
  } catch {$('uploadStatus').textContent='사진을 저장할 수 없습니다. 브라우저 저장 공간이나 권한을 확인해 주세요.';}
  finally {saving=false;submit.disabled=false;}
};
for (const [key,label] of Object.entries(categories)) $('category').add(new Option(label,key));
for (const button of document.querySelectorAll('dialog .close')) button.onclick=() => button.closest('dialog').close();
function modelDraftImage(profile,transparent=false){
  const height=.84+(profile.height-140)*.004;
  const weight=Math.max(.72,Math.min(1.4,1+(profile.weight-70)*.006));
  const shoulders=profile.fit*(.75+.25*weight);
  const skin=/^#[\da-f]{6}$/i.test(profile.skin)?profile.skin:'#bc8667';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420"><defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#f5eee8"/><stop offset="1" stop-color="#ded4ce"/></linearGradient><linearGradient id="top"><stop stop-color="#f4eee2"/><stop offset="1" stop-color="#cec8bc"/></linearGradient></defs><path fill="url(#wall)" d="M0 0h320v420H0z"/><ellipse cx="160" cy="390" rx="74" ry="9" fill="#726267" opacity=".18"/><g transform="translate(160 388) scale(1 '+height+') translate(0 -388)">'+
    '<g transform="scale('+weight+' 1)"><path d="M-37 198h74l-7 165H7l-7-110-7 110h-23z" fill="#3a4047"/><path d="M0 230v17M-23 220l-5 126m51-126 5 126" fill="none" stroke="#626773" stroke-width="2"/><path d="M-30 359h22v23h-38q-5-9 16-23m60 0H8v23h38q5-9-16-23" fill="#f5f1e9" stroke="#9d9691"/></g>'+
    '<g transform="scale('+shoulders+' 1)"><path d="M-41 127q-7 37-14 87-2 15-10 13-6-2-5-14l9-88m102 2q7 37 14 87 2 15 10 13 6-2 5-14l-9-88" fill="'+skin+'" stroke="#513b34" stroke-opacity=".22" stroke-width="2"/><path d="M-16 91q-29 2-46 23l-8 30 21 8 10-18 3 67h72l3-67 10 18 21-8-8-30Q41 93 16 91z" fill="url(#top)" stroke="#a9a7a0"/><path d="M-16 94q16 17 32 0m-51 93h70" fill="none" stroke="#a6a198"/></g>'+
    '<path d="M-10 76h20l2 17q-12 10-24 0z" fill="'+skin+'"/><path d="M-25 51q0-30 25-30t25 30v14q-4 22-25 23-21-1-25-23z" fill="'+skin+'"/><path d="M-26 55q-8-38 17-42 28-7 36 18 4 13-3 24l-4-16q-18 3-27-4-6 10-16 12z" fill="#303037"/><path d="M-13 59h4m18 0h4m-18 15q5 3 10 0" stroke="#42312d" stroke-opacity=".65" stroke-width="1.5" stroke-linecap="round" fill="none"/></g></svg>';
  const artwork=transparent?svg.replace('<path fill="url(#wall)" d="M0 0h320v420H0z"/>',''):svg;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(artwork);
}
const modelForm=$('modelForm');
const modelTones=['#f1c8ae','#ddb194','#bc8667','#986348','#744737','#492f2a'];
let modelDraft;
function modelDraftValues(){
  const fields=modelForm.elements;
  return {name:fields.name.value.trim()||'내 모델',height:Number(fields.height.value),weight:Number(fields.weight.value),fit:Number(fields.fit.value),skin:fields.skin.value};
}
function updateTonePalette(){
  for(const button of $('modelPalette').children)button.setAttribute('aria-pressed',button.dataset.tone===modelForm.elements.skin.value.toLowerCase());
}
function clearModelDraft(){
  modelDraft=null;$('useCreatedModel').disabled=true;
  $('modelCreatorStatus').textContent='변경한 값으로 미리보기를 다시 만들어 주세요.';
}
for(const [index,tone] of modelTones.entries()){
  const button=document.createElement('button');button.type='button';button.dataset.tone=tone;
  button.style.setProperty('--swatch',tone);button.setAttribute('aria-label','피부색 '+(index+1));
  button.onclick=()=>{modelForm.elements.skin.value=tone;updateTonePalette();clearModelDraft();};
  $('modelPalette').append(button);
}
function displayModelDraft(profile){
  $('draftModelPhoto').src=modelDraftImage(profile);
  $('draftModelSpecs').textContent=profile.height+'cm · '+profile.weight+'kg';
}
$('modelOpen').onclick=()=>{
  const defaults={name:'내 모델',height:175,weight:70,fit:1,skin:modelTones[2]};
  for(const name of Object.keys(defaults))modelForm.elements[name].value=model[name] ?? defaults[name];
  updateTonePalette();displayModelDraft(modelDraftValues());
  modelDraft=null;$('useCreatedModel').disabled=true;$('modelCreatorStatus').textContent='';
  $('modelDialog').showModal();
};
modelForm.oninput=()=>{updateTonePalette();clearModelDraft();};
$('previewModel').onclick=()=>{
  if(!modelForm.reportValidity())return;
  modelDraft=modelDraftValues();displayModelDraft(modelDraft);
  $('useCreatedModel').disabled=false;$('modelCreatorStatus').textContent='미리보기가 준비됐어요.';
};
modelForm.onsubmit=event=>{
  event.preventDefault();
  if(!modelDraft)return;
  const next={...modelDraft,created:true};
  if(!storeValue('model',next))return;
  model=next;window.ondoUseCreatedModel?.(next);
  $('modelDialog').close();toast('내 모델을 저장했어요.');
};
$('moods').onclick=event=>{
  const button=event.target.closest('[data-value]');if(!button)return;
  if(mood!==button.dataset.value)resetStyleSuggestions();
  mood=button.dataset.value;
  for(const entry of $('moods').children)entry.setAttribute('aria-pressed',entry===button);
  offerStyleSuggestions();
};
$('occasion').onchange=()=>{updateStylePlace();resetStyleSuggestions();};
updateStylePlace();
$('locate').onclick=() => locate(true);
const saveLookDialog=$('saveLookDialog');
const saveLookName=$('saveLookName');
let pendingLookSave;
$('saveLook').onclick=()=>{
  if(!look.length)return;
  const key=lookKey();
  const existing=saved.find(entry=>entry.key===key);
  pendingLookSave=existing || {key,modelId:window.ondoSelectedModel?.() || 'default',name:$('lookName').textContent,ids:look.map(item=>item.id)};
  if(tryOnResult?.startsWith('data:image/'))pendingLookSave={...pendingLookSave,image:tryOnResult};
  $('saveLookTitle').textContent=existing && pendingLookSave.image===existing.image?'코디 이름 변경':'코디 저장';
  saveLookName.value=pendingLookSave.name;
  saveLookDialog.showModal();
  saveLookName.select();
};
$('saveLookForm').onsubmit=async event=>{
  event.preventDefault();
  const name=saveLookName.value.trim();
  if(!name){saveLookName.focus();return;}
  const entry={...pendingLookSave,name};
  const previewAtSave=entry.image;
  if(entry.image?.startsWith('data:image/') && entry.image.length>1_000_000){
    try{entry.image=await tryOnReference([entry.image],768);}
    catch{toast('착장 이미지를 저장할 수 없어요. 다시 시도해 주세요.');return;}
  }
  if(!await changeOutfit(entry.key,entry))return;
  if(lookKey()===entry.key){
    appliedLook=saved.find(outfit=>outfit.key===entry.key);
    if(tryOnResult===previewAtSave && appliedLook?.image){
      tryOnResult=appliedLook.image;
      renderTryOnPhoto();
    }
    $('studioView').dataset.savedLook='true';
    updateLook();
  }
  renderWardrobe();saveLookDialog.close();
  toast('내 옷장 코디에 저장했습니다.');
};

const lookProductSelect=$('lookProductSelect');
let replacingLookItem, lookProductChoices=[];
function openLookProductPicker(replacing=null){
  replacingLookItem=replacing;
  const occupied=new Set(look.map(item=>item.category));
  lookProductChoices=catalogItems.filter(item=>replacing
    ? item.category===replacing.category && item.id!==replacing.id
    : !occupied.has(item.category));
  if(!lookProductChoices.length){toast('선택할 수 있는 카탈로그 상품이 없어요.');return;}
  const groups=[];
  for(const [category,name] of Object.entries(categories)){
    const products=lookProductChoices.filter(item=>item.category===category);
    if(!products.length)continue;
    const group=document.createElement('optgroup');group.label=name;
    group.append(...products.map(item=>new Option(item.name,item.id)));
    groups.push(group);
  }
  lookProductSelect.replaceChildren(...groups);
  $('lookProductTitle').textContent=replacing?'상품 변경':'상품 추가';
  $('confirmLookProduct').textContent=replacing?'변경':'추가';
  $('lookProductSearch').value='';
  const available=[...new Set(lookProductChoices.map(item=>item.category))];
  $('lookProductCategory').replaceChildren(...(replacing?[]:[new Option('전체 카테고리','')]),...available.map(key=>new Option(categories[key],key)));
  $('lookProductCategory').disabled=Boolean(replacing);
  lookProductSelect.value='';
  renderLookProductOptions();
  $('lookProductDialog').showModal();
  $('lookProductSearch').focus();
}
function renderLookProductOptions(){
  const query=$('lookProductSearch').value.trim().toLowerCase();
  const category=$('lookProductCategory').value;
  const available=lookProductChoices.filter(item=>(!category || category===item.category) && searchText(item).includes(query));
  if(!available.some(item=>item.id===lookProductSelect.value))lookProductSelect.value='';
  const selected=lookProductChoices.find(item=>item.id===lookProductSelect.value);
  $('lookProductSelected').textContent=selected?'선택한 상품 · '+selected.name:'상품을 선택해 주세요.';
  $('confirmLookProduct').disabled=!selected;
  $('lookProductCount').textContent=available.length?available.length+'개 상품':'검색 결과가 없어요.';
  $('lookProductOptions').replaceChildren(...available.map(item=>{
    const button=document.createElement('button');button.type='button';button.className='studio-picker-option';
    button.setAttribute('aria-pressed',item.id===lookProductSelect.value);
    const image=new Image();image.src=thumbnail(item);image.alt='';image.loading='lazy';
    const name=document.createElement('strong');name.textContent=item.name;
    const type=document.createElement('small');type.textContent=categories[item.category];
    button.append(image,name,type);
    button.onclick=()=>{
      lookProductSelect.value=item.id;
      $('lookProductSelected').textContent='선택한 상품 · '+item.name;
      $('confirmLookProduct').disabled=false;
      for(const option of $('lookProductOptions').children)option.setAttribute('aria-pressed',option===button);
    };
    return button;
  }));
}
$('addLookProduct').onclick=()=>openLookProductPicker();
$('lookProductSearch').oninput=renderLookProductOptions;
$('lookProductCategory').onchange=renderLookProductOptions;
$('lookProductForm').onsubmit=event=>{
  event.preventDefault();
  const item=lookProductChoices.find(choice=>choice.id===lookProductSelect.value);
  if(!item)return;
  const replacing=replacingLookItem && look.some(current=>current.id===replacingLookItem.id);
  if(replacingLookItem ? !replacing : look.some(current=>current.category===item.category)){
    $('lookProductDialog').close();
    toast('코디가 바뀌었어요. 상품을 다시 선택해 주세요.');
    return;
  }
  const edited=replacing?look.map(current=>current.id===replacingLookItem.id?item:current):[...look,item];
  appliedLook={name:$('lookName').textContent,ids:edited.map(current=>current.id)};
  $('studioView').dataset.savedLook='true';
  updateLook();
  $('lookProductDialog').close();
};
const viewport=$('viewport');
let renderer,scene,camera,body,rotation=0,autoRotate=false,frame=0,drag=null,needsRender=true;
const rad = Math.PI/180;
function shade(hex,factor) {return new THREE.Color(hex).multiplyScalar(factor);}
function fabric(color,roughness=.89) {return new THREE.MeshStandardMaterial({color,roughness});}
function finish(mesh,parent) {mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function sphere(parent,material,x,y,z,sx,sy,sz) {
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,18),material);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);return finish(mesh,parent);
}
function rings(parent,material,sections,segments=40,start=0,end=2*Math.PI) {
  const vertices=[],indices=[];
  for(const [y,x,z,rx,rz] of sections) for(let j=0;j<=segments;j++) {
    const a=start+(end-start)*j/segments;
    vertices.push(x+Math.sin(a)*rx,y,z+Math.cos(a)*rz);
  }
  for(let i=0;i<sections.length-1;i++) for(let j=0;j<segments;j++) {
    const a=i*(segments+1)+j,b=a+segments+1;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  return finish(new THREE.Mesh(geometry,material),parent);
}
function seam(parent,material,points,radius=.008) {
  const path=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
  return finish(new THREE.Mesh(new THREE.TubeGeometry(path,18,radius,7,false),material),parent);
}
function patch(parent,material,points) {
  const positions=points.flat(), geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();
  const double=material.clone();double.side=THREE.DoubleSide;
  return finish(new THREE.Mesh(geometry,double),parent);
}
function tailoredAvatar() {
  const group = new THREE.Group();
  const get = category => look.find(item=>item.category===category);
  const stageModel=window.ondoStageModel || model;
  const jacket=get('outer'), shirt=get('top'), pants=get('bottom'), shoe=get('shoes');
  const shirtColor=shirt?.color || '#ddd3bb', pantColor=pants?.color || '#464740', shoeColor=shoe?.color || '#f0e7d7';
  const skin=fabric(stageModel.skin,.79), skinShade=fabric(shade(stageModel.skin,.75)), hair=fabric('#302c23');
  const knit=fabric(shirtColor), rib=fabric(shade(shirtColor,.82)), trouser=fabric(pantColor), trouserTrim=fabric(shade(pantColor,.75));
  const leather=fabric(shoeColor,.66), sole=fabric(shoe?.style==='formal'?'#292721':'#ddd7c2');
  const jacketMat=jacket && fabric(jacket.color), edge=jacket && fabric(shade(jacket.color,.75)), lapel=jacket && fabric(shade(jacket.color,.94));
  const button=jacket && fabric(shade(jacket.color,.34),.57);
  const trouserWidth=pants?.style==='street' ? 1.14 : 1;
  for (const side of [-1,1]) {
    const foot=new THREE.Group();foot.position.set(side*.235,0,0);foot.rotation.y=side*.105;group.add(foot);
    sphere(foot,sole,0,.082,.082,.173,.063,.308);
    sphere(foot,leather,0,.148,.116,.16,.098,.274);
    sphere(foot,leather,0,.218,-.018,.152,.104,.166);
    seam(foot,sole,[[-.14,.13,.20],[0,.133,.39],[.14,.13,.20]],.012);
    const detail=fabric(shade(shoeColor,.60));
    for(let j=0;j<4;j++) {
      const z=.045+j*.045, y=.295-j*.024;
      seam(foot,detail,[[-.062,y-.017,z],[0,y,z+.01],[.062,y-.017,z]],.008);
    }
    const leg = [[1.92,side*.213,0,.226,.238],[1.66,side*.224,.003,.227*trouserWidth,.239],[1.38,side*.23,.009,.212*trouserWidth,.216],[1.05,side*.236,.02,.188*trouserWidth,.19],[.71,side*.241,.013,.171*trouserWidth,.166],[.36,side*.243,-.008,.152*trouserWidth,.15],[.267,side*.243,-.004,.152*trouserWidth,.15],[.265,side*.243,-.004,.126,.123]];
    rings(group,trouser,leg);rings(group,trouserTrim,[[.297,side*.243,-.004,.153*trouserWidth,.151],[.274,side*.243,-.004,.153*trouserWidth,.151]]);
    seam(group,trouserTrim,[[side*.41,1.82,.10],[side*.432,1.51,.085],[side*.415,1.05,.07],[side*.39,.62,.042],[side*.38,.3,.018]],.006);
  }
  rings(group,trouser,[[2.02,0,0,.42,.233],[1.91,0,0,.448,.253],[1.78,0,0,.447,.228],[1.68,0,0,.407,.154],[1.61,0,0,.072,.092]]);
  rings(group,trouserTrim,[[2.025,0,0,.424,.238],[1.976,0,0,.427,.241]]);
  rings(group,knit,[[3.026,0,0,.18,.156],[3.014,0,0,.23,.164],[2.955,0,0,.40,.188],[2.882,0,0,.522,.219],[2.76,0,0,.506,.246],[2.56,0,.002,.434,.245],[2.30,0,0,.39,.223],[2.07,0,0,.401,.222],[1.98,0,0,.409,.225]]);
  rings(group,rib,[[3.055,0,0,.174,.154],[3.03,0,0,.192,.165],[2.999,0,0,.205,.173]]);
  rings(group,rib,[[2.065,0,0,.403,.225],[1.994,0,0,.41,.23]]);
  if (shirt?.warm===3) for(let i=-7;i<=7;i++) {
    const x=i*.022;
    seam(group,rib,[[x,2.99,.175],[x,2.86,.221],[x,2.67,.251],[x,2.51,.248],[x,2.30,.228],[x,2.07,.227]],.0036);
  }
  if (jacket) {
    const hem=jacket.style==='formal' ? 1.56 : 1.91;
    const coat=[[3.043,0,-.004,.232,.167],[3.018,0,-.012,.327,.196],[2.957,0,-.009,.482,.219],[2.887,0,-.003,.556,.245],[2.758,0,0,.515,.273],[2.58,0,0,.471,.274],[2.34,0,-.002,.439,.257],[2.12,0,-.003,.444,.256],[hem,0,-.013,.457,.259],[hem-.035,0,-.012,.449,.247]];
    rings(group,jacketMat,coat,52,.24,Math.PI*2-.24);
    for (const side of [-1,1]) {
      const x=side;
      patch(group,lapel,[[x*.164,3.025,.165],[x*.299,2.972,.201],[x*.329,2.774,.254],[x*.183,2.812,.283]]);
      patch(group,lapel,[[x*.182,2.823,.286],[x*.301,2.796,.257],[x*.251,2.65,.271],[x*.104,2.498,.284]]);
      seam(group,edge,[[x*.176,3.016,.172],[x*.143,2.883,.245],[x*.182,2.817,.285],[x*.104,2.5,.285],[x*.096,2.25,.256],[x*.109,hem,.24]],.008);
      seam(group,edge,[[x*.212,2.24,.238],[x*.278,2.259,.219],[x*.364,2.26,.167]],.018);
      if(jacket.style==='street') patch(group,jacketMat,[[x*.205,2.231,.241],[x*.357,2.25,.177],[x*.346,2.071,.177],[x*.201,2.051,.233]]);
    }
    for(const y of [2.4,2.245,2.09].filter(y=>y>hem+.08)) sphere(group,button,.108,y,.269,.022,.022,.012);
    seam(group,edge,[[0,3.01,-.20],[0,2.8,-.25],[0,2.56,-.28],[0,2.22,-.263],[0,hem,-.275]],.006);
  }
  for (const side of [-1,1]) {
    const sleeve=jacketMat || knit, cuff=edge || rib;
    const long=jacket || shirt?.warm!==1 || shirt.style==='formal';
    const sleeveSections=[[2.931,side*.474,0,.107,.153],[2.89,side*.489,0,.163,.199],[2.76,side*.531,0,.172,.19],[2.59,side*.579,.003,.154,.164]];
    if(long) sleeveSections.push([2.36,side*.625,.012,.135,.145],[2.10,side*.642,.043,.124,.127],[1.9,side*.644,.079,.104,.105],[1.86,side*.643,.08,.1,.103]);
    rings(group,sleeve,sleeveSections);
    if(long) rings(group,cuff,[[1.912,side*.644,.078,.105,.108],[1.86,side*.643,.081,.102,.104]]);
    else rings(group,skin,[[2.62,side*.578,0,.118,.127],[2.39,side*.627,.014,.112,.114],[2.14,side*.642,.041,.092,.098],[1.87,side*.642,.08,.068,.074]]);
    sphere(group,skin,side*.642,1.755,.086,.079,.15,.074);
    sphere(group,skinShade,side*.581,1.794,.135,.036,.086,.034);
    if(jacket) for(const y of [1.93,1.997]) sphere(group,button,side*.721,y,.14,.014,.015,.012);
  }
  rings(group,skin,[[3.24,0,0,.126,.121],[3.075,0,0,.141,.134],[3.028,0,0,.161,.151]]);
  rings(group,skin,[[3.703,0,-.017,.015,.016],[3.67,0,-.023,.136,.146],[3.60,0,-.02,.206,.177],[3.45,0,-.009,.215,.188],[3.31,0,.006,.187,.174],[3.205,0,.031,.122,.126],[3.18,0,.035,.06,.073],[3.178,0,.035,.002,.002]]);
  for(const side of [-1,1]) {
    sphere(group,skin,side*.205,3.405,-.004,.038,.069,.039);
    const brow=fabric(shade(stageModel.skin,.64));
    seam(group,brow,[[side*.026,3.483,.178],[side*.066,3.491,.177],[side*.118,3.482,.154]],.008);
    seam(group,skinShade,[[side*.038,3.447,.178],[side*.079,3.45,.184],[side*.121,3.445,.158]],.006);
  }
  sphere(group,skin,0,3.396,.176,.040,.066,.052);
  seam(group,skinShade,[[-.056,3.298,.161],[0,3.294,.177],[.056,3.298,.161]],.006);
  rings(group,hair,[[3.724,0,-.018,.003,.003],[3.71,0,-.03,.112,.117],[3.673,0,-.043,.184,.151],[3.597,0,-.039,.216,.176],[3.535,0,-.034,.216,.179]]);
  rings(group,hair,[[3.56,0,-.035,.215,.179],[3.42,0,-.043,.209,.165],[3.328,0,-.061,.171,.147]],40,1.18,Math.PI*2-1.18);
  dressAccessories(group);
  group.scale.set(stageModel.fit,stageModel.height/175,stageModel.fit);
  return group;
}
function dressAccessories(group) {
  const get = category => look.find(item=>item.category===category);
  const hat=get('hat');
  if(hat) {
    const cap=fabric(hat.color);
    rings(group,cap,[[3.785,0,-.027,.01,.01],[3.766,0,-.027,.114,.12],[3.707,0,-.025,.192,.172],[3.636,0,-.023,.228,.201],[3.564,0,-.023,.23,.202]]);
    if (/bucket/i.test(hat.name)) rings(group,cap,[[3.604,0,-.018,.228,.202],[3.525,0,-.016,.297,.264]]);
    else if (!/beanie|비니/i.test(hat.name) && hat.warm<3) sphere(group,cap,0,3.569,.191,.21,.019,.195);
    else rings(group,fabric(shade(hat.color,.85)),[[3.642,0,-.023,.231,.205],[3.564,0,-.023,.234,.205]]);
  }
  const bag=get('bag'),watch=get('watch'),jewelry=get('jewelry'),glasses=get('glasses');
  if (bag) {
    const material=fabric(bag.color);
    sphere(group,material,.55,2.02,-.045,.245,.215,.14);
    seam(group,material,[[.54,2.04,.02],[.14,2.57,.274],[-.28,2.95,.17],[-.31,2.9,-.20],[.54,2.05,-.15]],.026);
  }
  if (watch) {
    const strap=fabric(watch.color,.48);
    rings(group,strap,[[1.9,-.642,.076,.109,.11],[1.827,-.642,.078,.109,.11]]);
    sphere(group,fabric('#d7d6d3',.3),-.643,1.866,.187,.049,.054,.021);
    sphere(group,fabric('#262831',.46),-.643,1.866,.205,.037,.043,.009);
  }
  if (jewelry) {
    const metal=fabric(jewelry.color,.28);
    metal.metalness=.55;
    if(/earring/i.test(jewelry.name)) {
      for(const side of [-1,1]) {
        const hoop=new THREE.Mesh(new THREE.TorusGeometry(.035,.007,8,20),metal);
        hoop.position.set(side*.216,3.337,.014);finish(hoop,group);
      }
    } else if(/bracelet|cuff/i.test(jewelry.name)) {
      rings(group,metal,[[1.9,.643,.076,.11,.114],[1.858,.643,.078,.112,.116]]);
    } else if(/\bring\b/i.test(jewelry.name)) {
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.021,.008,10,20),metal);
      ring.rotation.x=Math.PI/2;ring.position.set(.637,1.665,.123);finish(ring,group);
    } else {
      seam(group,metal,[[-.17,3.047,.107],[-.133,2.922,.2],[0,2.866,.23],[.133,2.922,.2],[.17,3.047,.107]],.012);
      if(/pendant/i.test(jewelry.name))sphere(group,metal,0,2.832,.239,.032,.047,.016);
    }
  }
  if (glasses) {
    const frame=fabric(glasses.color,.24);
    const lens=fabric('#292c32',.28);
    for (const side of [-1,1]) {
      sphere(group,frame,side*.09,3.448,.178,.089,.045,.023);
      sphere(group,lens,side*.09,3.448,.197,.073,.033,.012);
      seam(group,frame,[[side*.172,3.456,.169],[side*.199,3.465,.09],[side*.211,3.449,-.038]],.012);
    }
    seam(group,frame,[[-.029,3.46,.197],[0,3.47,.211],[.029,3.46,.197]],.012);
  }
}
function disposeGroup(group) {
  const materials=new Set();
  group.traverse(mesh=>{if(mesh.isMesh){mesh.geometry.dispose();materials.add(mesh.material);}});
  for(const material of materials) material.dispose();
}
let studioIn3D=false, studioAvatar, studioLoading, studioAccessories;
let stageFill, stageKey, stageRim;
const studioStatus=$('studio3DStatus');

function removeStageBody() {
  if (!body) return;
  scene.remove(body);
  if (body!==studioAvatar?.group) disposeGroup(body);
  body=null;
}

function applyStageLighting(hasAvatar) {
  scene.environment=hasAvatar ? studioAvatar.environment.texture : null;
  renderer.toneMapping=hasAvatar ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=hasAvatar ? 1.12 : 1.24;
  stageFill.color.set(hasAvatar ? '#e8ebee' : '#fff5e5');
  stageFill.groundColor.set(hasAvatar ? '#746b65' : '#767e66');
  stageFill.intensity=hasAvatar ? .31 : 2.25;
  stageKey.color.set(hasAvatar ? '#fff5e9' : '#fff2da');
  stageKey.position.set(...(hasAvatar ? [-4,5,3] : [-3.6,6,4.2]));
  stageKey.intensity=hasAvatar ? 1.29 : 2.35;
  stageKey.castShadow=!hasAvatar;
  stageRim.color.set(hasAvatar ? '#edf3ff' : '#eff2dc');
  stageRim.intensity=hasAvatar ? .27 : 1.65;
}

async function prepareStudioAvatar() {
  if (studioAvatar || !renderer) return;
  studioStatus.textContent='3D 코디를 불러오는 중…';
  if (studioLoading) return;
  studioLoading=true;
  try {
    const {loadStudioAvatar}=await import('./assets/studio-3d.js');
    studioAvatar=await loadStudioAvatar(renderer);
    if (studioIn3D) {
      studioStatus.textContent='';
      drawLook();
    }
  } catch {
    if (studioIn3D) studioStatus.textContent='기본 3D 코디를 표시합니다. 3D 코디를 다시 누르면 재시도합니다.';
  } finally {
    studioLoading=false;
  }
}

function drawLook() {
  if (!renderer || !studioIn3D) return;
  const stageModel=window.ondoStageModel || model;
  removeStageBody();
  applyStageLighting(Boolean(studioAvatar));
  if (studioAvatar) {
    body=studioAvatar.group;
    body.scale.set(stageModel.fit,stageModel.height/175,stageModel.fit);
    studioAccessories=studioAvatar.dress(look);
  } else {
    body=tailoredAvatar();
  }
  body.rotation.y=rotation;
  scene.add(body);
  fitCamera();
}
function fitCamera() {
  if (!viewport.clientWidth || !viewport.clientHeight) return;
  const aspect = viewport.clientWidth/Math.max(viewport.clientHeight,1);
  const stageModel = window.ondoStageModel || model;
  const scale=stageModel.height/175;
  const center=1.87*scale;
  const height=Math.max((aspect<1 ? 5.5 : 4.62)*scale,2.44/aspect);
  camera.left=-height*aspect/2;camera.right=height*aspect/2;
  camera.top=height/2;camera.bottom=-height/2;
  camera.position.set(0,center+.50,8);camera.lookAt(0,center,0);
  camera.updateProjectionMatrix();
  renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);needsRender=true;
}
function updateAngle() {
  if(body)body.rotation.y=rotation;
  needsRender=true;
  const angle=(Math.round(rotation/rad)%360+360)%360;
  const view=angle<25 || angle>335 ? 0 : angle>155 && angle<205 ? 180 : angle>65 && angle<115 || angle>245 && angle<295 ? 90 : null;
  $('viewAngle').textContent=view===0?'정면':view===90?'측면':view===180?'후면':angle+'°';
  for(const button of document.querySelectorAll('[data-angle]')) button.setAttribute('aria-pressed',Number(button.dataset.angle)===view);
}
function toggleRotation(active) {
  autoRotate=active;$('rotate').setAttribute('aria-pressed',active);$('rotate').setAttribute('aria-label',active?'자동 회전 정지':'자동 회전 시작');
}
function animate(timestamp) {
  const delta=frame ? Math.min(timestamp-frame,40) : 0;
  frame=timestamp;
  if(autoRotate) {rotation=(rotation+delta*.00078)%(Math.PI*2);updateAngle();}
  if(needsRender) {renderer.render(scene,camera);needsRender=false;}
  requestAnimationFrame(animate);
}
function init3D() {
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
    const pixelRatio=Math.min(window.devicePixelRatio,1.6);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.24;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    viewport.append(renderer.domElement);
    scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,2,-2,.1,30);
    stageFill=new THREE.HemisphereLight('#fff5e5','#767e66',2.25);scene.add(stageFill);
    const key=stageKey=new THREE.DirectionalLight('#fff2da',2.35);
    key.position.set(-3.6,6,4.2);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-3,right:3,top:4,bottom:-4,near:.1,far:15});
    key.shadow.normalBias=.023;scene.add(key);
    const rim=stageRim=new THREE.DirectionalLight('#eff2dc',1.65);rim.position.set(3,4,-4);scene.add(rim);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,16),new THREE.ShadowMaterial({opacity:.15}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    new ResizeObserver(fitCamera).observe(viewport);
    viewport.addEventListener('pointerdown',event => {
      if(event.button!==0)return;
      toggleRotation(false);drag={x:event.clientX,rotation};viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove',event=>{if(drag){rotation=drag.rotation+(event.clientX-drag.x)*.011;updateAngle();}});
    viewport.addEventListener('lostpointercapture',()=>drag=null);
    viewport.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();toggleRotation(false);rotation+=(event.key==='ArrowLeft'?-15:15)*rad;updateAngle();
    });
    for(const button of document.querySelectorAll('[data-angle]')) button.onclick=()=>{toggleRotation(false);rotation=Number(button.dataset.angle)*rad;updateAngle();};
    $('rotate').onclick=()=>toggleRotation(!autoRotate);
    requestAnimationFrame(animate);
  } catch {
    renderer=null;viewport.textContent='이 브라우저에서 3D 보기를 사용할 수 없습니다.';
    $('rotate').disabled=true;
    for(const button of document.querySelectorAll('[data-angle]')) button.disabled=true;
  }
}
const tryOnProducts=$('tryOnProducts');
const tryOnGenerate=$('tryOnGenerate');
const tryOnStatus=$('tryOnStatus');
let tryOnListKey, tryOnInputKey, tryOnResult, tryOnBusy=false, tryOnRevision=0;

function selectedTryOnProducts(){
  const ids=new Set([...tryOnProducts.querySelectorAll('input:checked')].map(input=>input.value));
  return look.filter(item=>ids.has(item.id));
}

function syncTryOn(){
  const products=look.filter(item=>Object.hasOwn(categories,item.category));
  const listKey=JSON.stringify(products.map(item=>item.id));
  if(tryOnListKey!==listKey){
    const excluded=new Set([...tryOnProducts.querySelectorAll('input:not(:checked)')].map(input=>input.value));
    const options=products.map(item=>{
      const label=document.createElement('label');
      const checkbox=document.createElement('input');
      checkbox.type='checkbox';checkbox.value=item.id;checkbox.checked=!excluded.has(item.id);
      label.append(checkbox,document.createTextNode(item.name));
      return label;
    });
    tryOnProducts.replaceChildren(...options);
    tryOnListKey=listKey;
  }
  const selected=selectedTryOnProducts();
  tryOnGenerate.disabled=!selected.length || tryOnBusy;
  const key=JSON.stringify([window.ondoSelectedModel?.(),selected.map(item=>item.id)]);
  if(key===tryOnInputKey)return;
  tryOnInputKey=key;
  tryOnRevision++;
  tryOnResult=null;
  tryOnStatus.textContent=selected.length?'':'AI 착장에 넣을 상품을 선택해 주세요.';
  renderTryOnPhoto();
  updateSave();
}

function roomPhotoForModel(profile){
  const tone=profile.skin || '#bc8667';
  const rgb=Number.parseInt(tone.slice(1),16);
  const lightness=(rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114;
  return 'assets/studio-room-model-'+(lightness<110?'deep':lightness<174?'medium':'light')+'.png';
}
async function cutOutTryOnModel(source){
  const image=new Image();
  image.src=source;
  await image.decode();
  const scale=Math.min(1,768/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  const width=canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  const height=canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0,width,height);
  const pixels=context.getImageData(0,0,width,height);
  const rgba=pixels.data;
  const seen=new Uint8Array(width*height);
  const queue=new Int32Array(seen.length);
  let head=0,tail=0;
  function visit(index){
    if(seen[index])return;
    seen[index]=1;
    const i=index*4;
    const low=Math.min(rgba[i],rgba[i+1],rgba[i+2]);
    const high=Math.max(rgba[i],rgba[i+1],rgba[i+2]);
    if(rgba[i+3]>0 && (low<231 || high-low>18))return;
    queue[tail++]=index;
    rgba[i+3]=0;
  }
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(head<tail){
    const index=queue[head++];
    const x=index%width;
    if(x>0)visit(index-1);
    if(x<width-1)visit(index+1);
    if(index>=width)visit(index-width);
    if(index<seen.length-width)visit(index+width);
  }
  let left=width,top=height,right=-1,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(rgba[(y*width+x)*4+3]===0)continue;
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  // Keep the original response if a usable silhouette cannot be isolated.
  if(right<=left || bottom<=top || tail<seen.length*.08)return source;
  context.putImageData(pixels,0,0);
  const cropped=document.createElement('canvas');
  cropped.width=right-left+1;
  cropped.height=bottom-top+1;
  cropped.getContext('2d').drawImage(canvas,left,top,cropped.width,cropped.height,0,0,cropped.width,cropped.height);
  return cropped.toDataURL('image/webp',.9);
}

function renderTryOnPhoto(){
  const modelId=window.ondoSelectedModel?.();
  const selected=window.ondoModels?.find(entry=>entry.id===modelId);
  if(!selected)return;
  const photo=$('studioModelPhoto');
  $('modelPreview').dataset.model=selected.id;
  const roomPortrait=$('stage').dataset.place==='room' && !tryOnResult && ['default','custom'].includes(selected.id);
  $('modelPreview').classList.toggle('room-portrait',roomPortrait);
  $('modelPreview').classList.toggle('try-on-cutout',Boolean(tryOnResult?.startsWith('data:image/webp') || tryOnResult?.startsWith('/api/outfits/image')));
  const custom=selected.id==='custom';
  const portrait=custom?roomPhotoForModel(selected):'assets/studio-room-model-light.png';
  const height=custom?Math.max(.83,Math.min(1.07,selected.height/175)):1;
  const width=custom?Math.max(.78,Math.min(1.32,selected.fit*(1+(selected.weight-70)*.0035))):1;
  photo.style.setProperty('--room-model-height',(Math.round(height*88*100)/100)+'%');
  photo.style.setProperty('--room-model-width',width);
  photo.src=tryOnResult || (roomPortrait?portrait:custom?modelDraftImage(selected,true):selected.image);
  photo.alt=selected.name+(tryOnResult?' AI 착장':' 실사 모델');
  $('studioModelCaption').textContent=selected.name+(tryOnResult?' · AI 착장':' · 모델 참고 사진');
}

async function tryOnReference(sources,size=480){
  const images=await Promise.all(sources.map(async source=>{
    const image=new Image();image.src=source;
    await image.decode();
    return image;
  }));
  const canvas=document.createElement('canvas');
  const board=images.length>1;
  if(board)canvas.width=canvas.height=size;
  else{
    const image=images[0];
    const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  }
  const context=canvas.getContext('2d',{alpha:false});
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
  for(const [index,image] of images.entries()){
    if(!board){context.drawImage(image,0,0,canvas.width,canvas.height);continue;}
    const cell=size/2;
    const scale=Math.min((cell-16)/image.naturalWidth,(cell-16)/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    context.drawImage(image,index%2*cell+(cell-width)/2,Math.floor(index/2)*cell+(cell-height)/2,width,height);
  }
  return canvas.toDataURL('image/jpeg',.9);
}

tryOnProducts.onchange=syncTryOn;
tryOnGenerate.onclick=async()=>{
  const model=window.ondoModels?.find(entry=>entry.id===window.ondoSelectedModel?.());
  const items=selectedTryOnProducts();
  if(tryOnBusy || !model || !items.length)return;
  const revision=tryOnRevision;
  tryOnBusy=true;
  tryOnGenerate.disabled=true;
  tryOnStatus.textContent='AI 착장을 생성하고 있어요.';
  try{
    const statusResponse=await fetch('/api/status');
    if(!statusResponse.ok)throw Error('착장 서버 연결을 확인해 주세요.');
    const {configured}=await statusResponse.json();
    if(!configured)throw Error('무료 AI 착장 서비스가 아직 연결되지 않았어요.');
    const groups=[];
    const perReference=Math.ceil(items.length/3);
    for(let index=0;index<items.length;index+=perReference)groups.push(items.slice(index,index+perReference));
    const [person,...references]=await Promise.all([
      tryOnReference([['default','custom'].includes(model.id)?(model.id==='custom'?roomPhotoForModel(model):'assets/studio-room-model-light.png'):model.image]),
      ...groups.map(async group=>({
        categories:group.map(item=>item.category),
        image:await tryOnReference(group.map(thumbnail))
      }))
    ]);
    if(revision!==tryOnRevision)return;
    const response=await fetch('/api/try-on',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({person,references}),
      signal:AbortSignal.timeout(100000)
    });
    const result=await response.json();
    if(!response.ok || !result.image)throw Error(result.error || '착장 이미지를 받지 못했어요.');
    if(revision!==tryOnRevision)return;
    const cutout=await cutOutTryOnModel(result.image);
    if(revision!==tryOnRevision)return;
    tryOnResult=cutout;
    renderTryOnPhoto();
    updateSave();
    setStudioView(false);
    tryOnStatus.textContent=items.length+'개 상품 · AI 착장 완료';
  }catch(error){
    if(revision===tryOnRevision)tryOnStatus.textContent=error.name==='TimeoutError'?'생성 시간이 초과됐어요. 다시 시도해 주세요.':error.message;
  }finally{
    tryOnBusy=false;
    syncTryOn();
  }
};

function setStudioView(is3D){
  studioIn3D=is3D;
  $('modelPreview').hidden=is3D;
  viewport.hidden=!is3D;
  $('stageAngleControls').hidden=!is3D;
  $('rotate').hidden=!is3D;
  $('viewPhoto').setAttribute('aria-pressed',!is3D);
  $('view3D').setAttribute('aria-pressed',is3D);
  $('stage').dataset.studioMode=is3D?'outfit':'photo';
  toggleRotation(false);
  studioStatus.textContent='';
  if (!is3D) return;

  if (!renderer && !viewport.querySelector('canvas')) init3D();
  if (!renderer) return;
  viewport.focus({preventScroll:true});
  drawLook();
  prepareStudioAvatar();
}
$('viewPhoto').onclick=()=>setStudioView(false);
$('view3D').onclick=()=>setStudioView(true);
renderWardrobe();refresh();
wardrobeDB().then(records=>{
  const known=new Set(items.map(item=>item.id));
  items=[...records.filter(item=>!known.has(item.id)).sort((a,b)=>b.id.localeCompare(a.id)),...items];
  renderWardrobe();refresh(true);
}).catch(()=>{});
fetchWeather();locate();
