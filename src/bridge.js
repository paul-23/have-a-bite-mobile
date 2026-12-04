import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';
import { io } from 'socket.io-client';
import { invitationUrl, roomCodeFromUrl, isBackSwipe } from './mobile-utils.js';
const native=Capacitor.isNativePlatform();
const game=location.pathname.match(/\/(hdp|virus|dobble|mind|stop)\/(?:index\.html)?$/)?.[1];
const base=window.GAME_URLS?.[game];
const titles={hdp:'HDP',virus:'Virus!',dobble:'Dobble',mind:'The Mind',stop:'Alto el Lápiz'};
const options={transports:['websocket'],autoConnect:false,reconnection:true,reconnectionDelay:500,reconnectionDelayMax:5000,timeout:15000};
window.io=io;
window.mobile={
 invitation:code=>invitationUrl(base,code),
 parseInvite:value=>roomCodeFromUrl(value,base),
 connect(){let url;try{url=new URL(base);if(url.protocol!=='https:')throw Error();}catch{url=null;}const socket=io(url?.href||location.origin,options);if(!url)document.addEventListener('DOMContentLoaded',()=>alert('Configura la URL HTTPS de '+titles[game]+' en src/config.js.'));return socket;},
 async copy(text){if(native){await Clipboard.write({string:text});return true;}if(!navigator.clipboard)return false;await navigator.clipboard.writeText(text);return true;},
 async share(url){const data={title:titles[game]+' · Have a Bite',text:'Únete a mi partida',url};if(native){await Share.share(data);return true;}if(!navigator.share)return false;await navigator.share(data);return true;},
 async shareRoom(code){if(!code)return;let url;try{url=window.mobile.invitation(code);if(await window.mobile.share(url))return;}catch(e){if(e.name==='AbortError'||/cancel/i.test(e.message||''))return;}if(!url){alert('Configura la URL pública del juego.');return;}try{if(await window.mobile.copy(url)){alert('Enlace copiado');return;}}catch{}prompt('Copia la invitación:',url);},
 async open(url){if(native)await Browser.open({url});else location.assign(url);},
 bindGame(socket,back){document.querySelectorAll('[data-portal-back]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();back();}));window.addEventListener('hab-resume',()=>{if(/^https:\/\//.test(base||'')&&!socket.connected)socket.connect();});if(base&&/^https:\/\//.test(base))socket.connect();},
 leaveToLobby(socket,session,event,clear){const go=()=>{clear();socket.disconnect();location.replace('../index.html');};if(!session){go();return;}if(!confirm('¿Salir de la sala y volver a Have a Bite?'))return;if(!socket.connected){go();return;}socket.timeout(5000).emit(event,{},(err,res)=>{if(err||!res?.ok){if(!confirm('No se pudo confirmar la salida. ¿Volver al lobby igualmente?'))return;}go();});}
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
if(native&&Capacitor.getPlatform()==='ios'&&game){
 let start=null;
 document.addEventListener('touchstart',e=>{
  start=null;
  if(e.touches.length!==1||e.target.closest('input,textarea,select,button,a,[contenteditable],dialog'))return;
  const t=e.touches[0];
  if(t.clientX>24)return;
  for(let n=e.target;n&&n!==document.body;n=n.parentElement){if(n.scrollWidth>n.clientWidth+4&&/auto|scroll/.test(getComputedStyle(n).overflowX))return;}
  start={x:t.clientX,y:t.clientY,time:performance.now(),id:t.identifier};
 },{passive:true});
 document.addEventListener('touchmove',e=>{if(e.touches.length!==1)start=null;},{passive:true});
 document.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 document.addEventListener('touchend',e=>{
  const first=start;start=null;if(!first)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===first.id);
  if(t&&isBackSwipe(first,{x:t.clientX,y:t.clientY,time:performance.now()},innerWidth))handleBack();
 },{passive:true});
}
if(native){
 for(const name of ['gesturestart','gesturechange','gestureend'])document.addEventListener(name,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
 document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();},{passive:false});
}
