let signedInUser=null, displayName=null, registering=false, authBusy=false, authRevision=0;
function renderAccount(){
  $('loginOpen').textContent=signedInUser?(displayName || '회원')+' 님':'로그인';
  $('loginTitle').textContent=signedInUser?'내 계정':registering?'회원가입':'로그인';
  $('loginForm').hidden=!!signedInUser;
  $('accountPanel').hidden=!signedInUser;
  $('accountName').textContent=signedInUser?(displayName || '회원')+' 님으로 로그인했어요.':'';
  $('loginSubmit').textContent=registering?'가입하고 로그인':'로그인';
  $('loginSwitch').textContent=registering?'로그인으로 돌아가기':'회원가입';
  $('nicknameField').hidden=!registering;
  $('loginForm').elements.nickname.disabled=!registering;
  $('loginForm').elements.nickname.required=registering;
  $('loginForm').elements.password.autocomplete=registering?'new-password':'current-password';
}
async function sendAuth(action,credentials){
  if(authBusy)return;
  authBusy=true;authRevision++;
  $('loginSubmit').disabled=true;$('logout').disabled=true;
  $('loginStatus').textContent='';
  try{
    const response=await fetch('/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(credentials || {})});
    const result=await response.json();
    if(!response.ok)throw Error(result.error);
    signedInUser=result.username;displayName=result.displayName;window.dispatchEvent(new Event('ondo-auth-change'));
    $('loginForm').reset();registering=false;renderAccount();$('loginDialog').close();
    toast(signedInUser?(displayName || '회원')+' 님, 반가워요.':'로그아웃했어요.');
  }catch(error){
    $('loginStatus').textContent=error instanceof SyntaxError?'계정 서버에 연결하지 못했어요.':error.message;
  }finally{
    authBusy=false;$('loginSubmit').disabled=false;$('logout').disabled=false;
  }
}
$('loginOpen').onclick=()=>{
  registering=false;$('loginStatus').textContent='';$('loginForm').reset();
  renderAccount();$('loginDialog').showModal();
};
$('loginSwitch').onclick=()=>{
  if(authBusy)return;
  registering=!registering;$('loginStatus').textContent='';
  $('loginForm').elements.password.value='';renderAccount();
};
$('loginForm').onsubmit=event=>{
  event.preventDefault();
  const fields=new FormData(event.target);
  sendAuth(registering?'register':'login',Object.fromEntries(fields));
};
$('logout').onclick=()=>sendAuth('logout');
fetch('/api/auth/session').then(response=>response.json()).then(data=>{
  if(authRevision)return;
  signedInUser=data.username || null;displayName=data.displayName || null;
  renderAccount();window.dispatchEvent(new Event('ondo-auth-change'));
}).catch(()=>{});
