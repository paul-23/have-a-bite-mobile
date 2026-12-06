import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { Clipboard } from '@capacitor/clipboard';
import { io } from 'socket.io-client';
import { invitationUrl, roomCodeFromUrl, isBackSwipe, parseDeepLink, appInvitationUrl } from './mobile-utils.js';
const native=Capacitor.isNativePlatform();
const game=location.pathname.match(/\/(hdp|virus|dobble|mind|stop)\/(?:index\.html)?$/)?.[1];
const base=window.GAME_URLS?.[game];
const games=window.GAME_URLS||{};
const inviteOrigin=window.HAB_INVITE_ORIGIN;
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
const keys={hdp:'hdp-session',virus:'virus-session',dobble:'dobble-session',mind:'mind-session',stop:'altoSession'};
let navigating=false;
function navigate(url,back=false){
 if(navigating)return; navigating=true;
 const finish=()=>location.replace(url);
 if(!native||!motion()||!document.body.animate){finish();return;}
 const a=document.body.animate([{transform:'translateX(0)'},{transform:back?'translateX(100vw)':'translateX(-12vw)',opacity:back?1:.6}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
 a.finished.then(finish,finish);
}
window.addEventListener('pageshow',()=>{navigating=false;});
const titles={hdp:'HDP',virus:'Virus!',dobble:'Dobble',mind:'The Mind',stop:'Alto el Lápiz'};
const options={transports:['websocket'],autoConnect:false,reconnection:true,reconnectionDelay:500,reconnectionDelayMax:5000,timeout:15000};
window.io=io;
window.mobile={
 invitation:code=>window.HAB_NATIVE_INVITES?appInvitationUrl(inviteOrigin,game,code,games):invitationUrl(base,code),
 navigate,
 lobby:()=>navigate('../index.html',true),
 parseInvite:value=>{const parsed=parseDeepLink(value,inviteOrigin,games);return parsed?.game===game?parsed.code:roomCodeFromUrl(value,base);},
 connect(){let url;try{url=new URL(base);if(url.protocol!=='https:')throw Error();}catch{url=null;}const socket=io(url?.href||location.origin,options);if(!url)document.addEventListener('DOMContentLoaded',()=>alert('Configura la URL HTTPS de '+titles[game]+' en src/config.js.'));return socket;},
 async copy(text){if(native){await Clipboard.write({string:text});return true;}if(!navigator.clipboard)return false;await navigator.clipboard.writeText(text);return true;},
 async share(url){const data={title:titles[game]+' · Have a Bite',text:'Únete a mi partida',url};if(native){await Share.share(data);return true;}if(!navigator.share)return false;await navigator.share(data);return true;},
 async shareRoom(code){if(!code)return;let url;try{url=window.mobile.invitation(code);if(await window.mobile.share(url))return;}catch(e){if(e.name==='AbortError'||/cancel/i.test(e.message||''))return;}if(!url){alert('Configura la URL pública del juego.');return;}try{if(await window.mobile.copy(url)){alert('Enlace copiado');return;}}catch{}prompt('Copia la invitación:',url);},
 async open(url){if(native)await Browser.open({url});else location.assign(url);},
 bindGame(socket,back){document.querySelectorAll('[data-portal-back]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();back();}));window.addEventListener('hab-resume',()=>{if(/^https:\/\//.test(base||'')&&!socket.connected)socket.connect();});if(base&&/^https:\/\//.test(base))socket.connect();},
 leaveToLobby(socket,session,event,clear){const go=()=>{clear();socket.disconnect();navigate('../index.html',true);};if(!session){go();return;}if(!confirm('¿Salir de la sala y volver a Have a Bite?'))return;if(!socket.connected){go();return;}socket.timeout(5000).emit(event,{},(err,res)=>{if(err||!res?.ok){if(!confirm('No se pudo confirmar la salida. ¿Volver al lobby igualmente?'))return;}go();});}
};
function handleBack(){
 const dialog=document.querySelector('dialog[open]');
 if(dialog){dialog.close();return;}
 const focused=document.activeElement;
 if(focused?.matches('input,textarea,[contenteditable=true]')){focused.blur();return;}
 if(game){window.returnToLobby?.();return;}
 if(Capacitor.getPlatform()==='android')App.exitApp();
}
if(native){
 App.addListener('backButton',handleBack);
 App.addListener('appStateChange',({isActive})=>{if(isActive&&game)window.dispatchEvent(new Event('hab-resume'));});
}
if(native&&game){
 let start=null, dragging=false, frame=0, dx=0;
 const reset=()=>{cancelAnimationFrame(frame);frame=0;start=null;dragging=false;document.body.style.transform='';document.body.classList.remove('hab-dragging');};
 document.addEventListener('touchstart',e=>{
  if(dragging)reset();start=null;
  if(navigating||e.touches.length!==1||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,[contenteditable=true]')||e.target.closest('input,textarea,select,button,a,[contenteditable],dialog'))return;
  const t=e.touches[0];if(t.clientX>24)return;
  for(let n=e.target;n&&n!==document.body;n=n.parentElement){if(n.scrollWidth>n.clientWidth+4&&/auto|scroll/.test(getComputedStyle(n).overflowX))return;}
  start={x:t.clientX,y:t.clientY,time:performance.now(),id:t.identifier};
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!start)return;if(e.touches.length!==1){reset();return;}
  const t=e.touches[0],x=t.clientX-start.x,y=Math.abs(t.clientY-start.y);
  if(!dragging&&y>12&&y>x*.65){reset();return;}
  if(!dragging&&x<8)return;
  dragging=true;dx=Math.max(0,Math.min(innerWidth,x));
  if(e.cancelable)e.preventDefault();
  if(!motion())return;
  document.body.classList.add('hab-dragging');
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;document.body.style.transform=`translate3d(${dx}px,0,0)`;});
 },{passive:false});
 document.addEventListener('touchcancel',reset,{passive:true});
 document.addEventListener('touchend',e=>{
  const first=start;if(!first)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===first.id);
  const accepted=t&&isBackSwipe(first,{x:t.clientX,y:t.clientY,time:performance.now()},innerWidth);
  const from=dx;const wasDragging=dragging;reset();
  if(wasDragging&&motion()&&document.body.animate){const a=document.body.animate([{transform:`translateX(${from}px)`},{transform:'translateX(0)'}],{duration:160,easing:'ease-out'});if(accepted)a.finished.then(handleBack,handleBack);}
  else if(accepted)handleBack();
 },{passive:true});
}
if(native){
 for(const name of ['gesturestart','gesturechange','gestureend'])document.addEventListener(name,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
 document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();},{passive:false});
}

function routeInvitation(value){
 const dest=parseDeepLink(value,inviteOrigin,games);if(!dest||navigating)return false;
 const currentCode=new URL(location.href).searchParams.get('room');
 let saved=null;try{saved=JSON.parse(localStorage.getItem(keys[dest.game]));}catch{}
 if(game===dest.game&&(currentCode===dest.code||saved?.code===dest.code))return false;
 let current=null;try{if(game)current=JSON.parse(localStorage.getItem(keys[game]));}catch{}
 if((current||saved&&saved.code!==dest.code)&&!confirm('¿Abrir esta invitación? La partida anterior puede desconectarse.'))return false;
 if(saved&&saved.code!==dest.code)localStorage.removeItem(keys[dest.game]);
 navigate(new URL(`${game?'../':'./'}${dest.game}/index.html?room=${dest.code}`,location.href).href);return true;
}
if(native){
 App.addListener('appUrlOpen',({url})=>{sessionStorage.setItem('hab-launch-url',url);routeInvitation(url);}).catch(()=>{});
 App.getLaunchUrl().then(result=>{if(result?.url&&sessionStorage.getItem('hab-launch-url')!==result.url){sessionStorage.setItem('hab-launch-url',result.url);routeInvitation(result.url);}}).catch(()=>{});
 const startSplash=()=>{
  const first=!sessionStorage.getItem('hab-started');sessionStorage.setItem('hab-started','1');
  if(!first){SplashScreen.hide().catch(()=>{});return;}
  const splash=document.createElement('div');splash.className='hab-splash';splash.setAttribute('aria-hidden','true');
  const logo=document.createElement('img');logo.src=new URL(game?'../brand.png':'./brand.png',location.href).href;logo.alt='';
  const text=document.createElement('strong');text.textContent='have a bite.';splash.append(logo,text);document.body.append(splash);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{SplashScreen.hide({fadeOutDuration:180}).catch(()=>{});setTimeout(()=>{splash.classList.add('hab-splash-out');setTimeout(()=>splash.remove(),260);},motion()?850:100);}));
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startSplash,{once:true});else startSplash();
}
