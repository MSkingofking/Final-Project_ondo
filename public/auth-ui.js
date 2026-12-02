let signedInUser=null;
const signIn=$('loginSubmit');
$('loginForm').replaceChildren(signIn);
signIn.textContent='ChatGPT로 로그인';
$('loginSwitch').hidden=true;
$('loginForm').onsubmit=event=>{
  event.preventDefault();
  location.assign('/signin-with-chatgpt?return_to='+encodeURIComponent('/'+location.hash));
};
$('logout').onclick=()=>location.assign('/signout-with-chatgpt?return_to='+encodeURIComponent('/'));
$('loginOpen').onclick=()=>$('loginDialog').showModal();

fetch('/api/auth/session').then(async response=>{
  if(!response.ok)throw Error();
  const identity=await response.json();
  signedInUser=identity.username || null;
  $('loginOpen').textContent=identity.displayName?identity.displayName+' 님':'로그인';
  $('loginTitle').textContent=signedInUser?'내 계정':'로그인';
  $('loginForm').hidden=Boolean(signedInUser);
  $('accountPanel').hidden=!signedInUser;
  $('accountName').textContent=signedInUser?'로그인했어요.':'';
  window.dispatchEvent(new Event('ondo-auth-change'));
}).catch(()=>{
  $('loginStatus').textContent='계정 서버에 연결하지 못했어요.';
});
