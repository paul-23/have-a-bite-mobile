import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { Clipboard } from '@capacitor/clipboard';
import { io } from 'socket.io-client';
import { invitationUrl, roomCodeFromUrl, parseDeepLink, appInvitationUrl, sharePayload, shouldCommitSwipe, connectionLabel } from './mobile-utils.js';

let host=null;
try{if(window.parent&&window.parent!==window)host=window.parent.habIOSHost||null;}catch{}
const native=!!host||Capacitor.isNativePlatform();
const platform=host?.platform||Capacitor.getPlatform();
const ios=native&&platform==='ios';
const android=native&&platform==='android';
const persistent=native&&(platform==='ios'||platform==='android');
const frameFallbackKey=platform==='ios'?'hab-ios-no-frame':'hab-android-no-frame';
const nativeAPI=host?.api||{Share,Clipboard,Browser};
const game=location.pathname.match(/\/(hdp|virus|dobble|mind|stop)\/(?:index\.html)?$/)?.[1];
const games=window.GAME_URLS||{},base=games[game],inviteOrigin=window.HAB_INVITE_ORIGIN;
let statusScreen=game, statusStyle=null;
const syncStatusBar=screenName=>{
 if(!android||host)return;
 statusScreen=screenName;
 const probe=document.createElement('div');probe.className='hab-safe-probe';document.body.append(probe);
 const top=parseFloat(getComputedStyle(probe).getPropertyValue('padding-top'))||0;probe.remove();
 const style=screenName==='stop'&&top>0?SystemBarsStyle.Light:SystemBarsStyle.Dark;
 if(statusStyle===style)return;
 statusStyle=style;
 try{void SystemBars.setStyle({bar:SystemBarType.StatusBar,style}).catch(()=>{if(statusStyle===style)statusStyle=null;});}catch{statusStyle=null;}
};
if(android&&!host){window.addEventListener('resize',()=>syncStatusBar(statusScreen),{passive:true});window.addEventListener('orientationchange',()=>syncStatusBar(statusScreen),{passive:true});}
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
const keys={hdp:'hdp-session',virus:'virus-session',dobble:'dobble-session',mind:'mind-session',stop:'altoSession'};
const options={transports:['websocket'],autoConnect:false,reconnection:true,reconnectionDelay:500,reconnectionDelayMax:5000,timeout:15000};
const titles={hdp:'HDP',virus:'Virus!',dobble:'Dobble',mind:'The Mind',stop:'Alto el Lápiz'};
const wordmark=()=>{const el=document.createElement('div');el.className='hab-wordmark';el.setAttribute('aria-label','Have a Bite');el.innerHTML='<span class="hab-mark" aria-hidden="true">△</span><span class="hab-name">have a bite</span><span class="hab-dot" aria-hidden="true">.</span>';return el;};
let shell=null,screen=document.body,edge=null,underlay=null,navigating=false,leaving=false,sharing=false,dialogPromise=null,offset=0,animation=null,gesture=null,frame=0,queuedX=0;
const readSession=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const writePosition=x=>{offset=x;if(shell?.current)shell.positionActive(x);else if(host)host.position(window,x);else screen.style.transform=x?`translate3d(${x}px,0,0)`:'';};
function stopFrame(){if(frame)cancelAnimationFrame(frame);frame=0;}
function showUnderlay(show){if(underlay)underlay.hidden=!show;}
function clearMotion(){stopFrame();if(animation){animation.cancel();animation=null;}writePosition(0);screen.classList.remove('hab-moving');showUnderlay(false);}
function queuePosition(x){queuedX=x;if(!frame)frame=requestAnimationFrame(()=>{frame=0;writePosition(queuedX);});}
async function animateTo(x,duration){
 stopFrame();if(animation){animation.cancel();animation=null;}
 if(shell?.current){await shell.animateActive(x,motion()?duration:0);offset=x;return;}
 if(host){await host.animate(window,x,motion()?duration:0);offset=x;return;}
 if(!native||!motion()||!screen.animate||offset===x){writePosition(x);return;}
 screen.classList.add('hab-moving');
 const active=screen.animate([{transform:`translate3d(${offset}px,0,0)`},{transform:`translate3d(${x}px,0,0)`}],{duration,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
 animation=active;try{await active.finished;}catch{return;}if(animation!==active)return;
 writePosition(x);animation=null;active.cancel();
}
async function settle(){await animateTo(0,170);if(!navigating)clearMotion();}
function navigate(url,back=false){
 if(navigating)return;navigating=true;stopFrame();
 if(native)sessionStorage.setItem('hab-started','1');
 const target=new URL(url,location.href);const finish=()=>location.replace(target.href);
 if(host&&back)return host.close(window);
 if(shell&&shell.accepts(target)){shell.open(target);navigating=false;return;}
 if(persistent){finish();return;}
 if(!native||!motion()||!screen.animate){finish();return;}
 showUnderlay(true);const width=screen.clientWidth||innerWidth;
 const distance=back?width:Math.min(42,width*.1);const targetX=back?width:-distance;
 const duration=back?Math.max(100,Math.min(240,Math.round((1-offset/width)*240))):120;
 animateTo(targetX,duration).then(finish,finish);
}
window.addEventListener('pageshow',e=>{if(e.persisted){navigating=false;leaving=false;clearMotion();}});
if(native){
 document.documentElement.classList.add('hab-native');
 if(ios)document.documentElement.classList.add('hab-ios');
 if(android)document.documentElement.classList.add('hab-android');
 syncStatusBar(game);
 const layer=document.createElement('div');layer.className='hab-screen';
 for(const el of [...document.body.children])if(!['SCRIPT','STYLE','LINK'].includes(el.tagName))layer.append(el);
 document.body.prepend(layer);screen=layer;
 if(!host){underlay=document.createElement('div');underlay.className='hab-underlay';underlay.hidden=true;underlay.setAttribute('aria-hidden','true');document.body.prepend(underlay);}
 if(!host&&(game||persistent)){edge=document.createElement('div');edge.className='hab-edge';edge.setAttribute('aria-hidden','true');if(!game){edge.hidden=true;edge.classList.add('hab-host-edge');}document.body.append(edge);}
}
if(persistent&&!host&&!game&&!sessionStorage.getItem(frameFallbackKey)){
 const probe=document.createElement('div');probe.className='hab-safe-probe';document.body.append(probe);
 let active=null,opening=null,queuedInvite=null,returnFocus=null;
 const insetNames=['top','right','bottom','left'];
 const copyInsets=child=>{try{const style=getComputedStyle(probe);for(const side of insetNames)child.document.documentElement.style.setProperty('--hab-safe-'+side,style.getPropertyValue('padding-'+side));}catch{}};
 const validTarget=u=>u.protocol===location.protocol&&u.host===location.host&&!u.username&&!u.password&&/^\/(hdp|virus|dobble|mind|stop)\/(?:index\.html)?$/.test(u.pathname);
 const dispose=f=>{if(!f)return;f.motion?.cancel();clearTimeout(f.timer);f.remove();};
 const move=(f,x)=>{if(!f)return;f.x=x;f.style.transform=x?`translate3d(${x}px,0,0)`:'';};
 const freeze=(f,on)=>{if(!f)return;try{const layer=f.contentWindow.document.querySelector('.hab-screen');if(layer)layer.classList[on?'add':'remove']('hab-moving');}catch{}};
 const tween=async(f,x,duration)=>{
  if(!f)return;if(f.motion){f.motion.cancel();f.motion=null;}
  if(!duration||!motion()||!f.animate||f.x===x){move(f,x);freeze(f,false);return;}
  freeze(f,true);
  const a=f.animate([{transform:`translate3d(${f.x||0}px,0,0)`},{transform:`translate3d(${x}px,0,0)`}],{duration,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});f.motion=a;
  try{await a.finished;}catch{return;}if(f.motion!==a)return;move(f,x);f.motion=null;a.cancel();freeze(f,false);
 };
 const apiFor=child=>active?.contentWindow===child?active:opening?.contentWindow===child?opening:null;
 const enableLobby=()=>{syncStatusBar(null);screen.inert=false;screen.classList.remove('hab-covered');if(edge)edge.hidden=true;offset=0;if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null;};
 const disableLobby=()=>{screen.inert=true;screen.classList.add('hab-covered');if(edge)edge.hidden=false;};
 const flushInvite=()=>{if(!queuedInvite||shell.pending)return;const value=queuedInvite;queuedInvite=null;void routeInvitation(value);};
 const ready=child=>{
  const f=opening;if(!f||f.contentWindow!==child)return;
  try{if(!child.mobile?.embedded||!child.mobile.initialized)return;}catch{return;}
  clearTimeout(f.timer);copyInsets(child);const old=active;active=f;opening=null;disableLobby();syncStatusBar(new URL(f.src,location.href).pathname.split('/')[1]);
  move(f,old||!motion()?0:innerWidth);f.style.visibility='visible';if(old)dispose(old);
  void tween(f,0,220).then(flushInvite);
 };
 shell={
  api:nativeAPI,platform,accepts:validTarget,
  open(target){
   if(!validTarget(target)||opening)return;
   if(!active)returnFocus=document.activeElement;
   const f=document.createElement('iframe');f.className='hab-game-frame';f.title=titles[target.pathname.split('/')[1]]||'Juego';f.x=0;f.style.visibility='hidden';f.src=target.href;opening=f;
   f.addEventListener('load',()=>{if(opening===f)ready(f.contentWindow);});
   f.timer=setTimeout(()=>{if(opening!==f)return;opening=null;dispose(f);sessionStorage.setItem(frameFallbackKey,'1');if(!active)enableLobby();location.replace(target.href);},4500);
   document.body.append(f);
  },
  ready,
  deferInvite(value){queuedInvite=value;},
  position(child,x){move(apiFor(child),x);},
  positionActive(x){move(active,x);},
  freezeActive(on){freeze(active,on);},
  animateActive(x,duration){return tween(active,x,duration).then(flushInvite);},
  animate(child,x,duration){return tween(apiFor(child),x,duration);},
  async close(child){const f=apiFor(child);if(!f||f!==active||f.closing)return;f.closing=true;const x=f.x||0;await tween(f,innerWidth,Math.max(100,Math.min(220,220*(1-x/innerWidth))));if(active!==f)return;active=null;dispose(f);enableLobby();flushInvite();},
  insets:copyInsets,
  resume(){try{active?.contentWindow.dispatchEvent(new active.contentWindow.Event('hab-resume'));}catch{}},
  get current(){try{return active?.contentWindow.mobile||null;}catch{return null;}},
  get pending(){return !!opening||!!active?.motion||!!active?.closing;}
 };
 window.habIOSHost=shell;
 document.querySelector('header .logo')?.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();document.querySelector('.hab-screen>main')?.scrollTo({top:0,behavior:motion()?'smooth':'auto'});});
 const syncInsets=()=>{if(active)copyInsets(active.contentWindow);if(opening)copyInsets(opening.contentWindow);};
 window.addEventListener('resize',syncInsets,{passive:true});window.addEventListener('orientationchange',syncInsets,{passive:true});
}
if(host)host.insets(window);
function ask({title,message,accept='Salir del juego',cancel='Seguir jugando',danger=false}){
 if(dialogPromise)return Promise.resolve(false);
 const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='hab-dialog';dialog.setAttribute('aria-labelledby','hab-dialog-title');dialog.setAttribute('aria-describedby','hab-dialog-message');
 const icon=document.createElement('div');icon.className='hab-dialog-icon';icon.textContent=danger?'↗':'↪';icon.setAttribute('aria-hidden','true');
 const h=document.createElement('h2');h.id='hab-dialog-title';h.textContent=title;
 const p=document.createElement('p');p.id='hab-dialog-message';p.textContent=message;
 const actions=document.createElement('div');actions.className='hab-dialog-actions';
 const no=document.createElement('button');no.type='button';no.className='hab-dialog-cancel';no.textContent=cancel;
 const yes=document.createElement('button');yes.type='button';yes.className='hab-dialog-accept';yes.textContent=accept;
 actions.append(no,yes);dialog.append(icon,h,p,actions);document.body.append(dialog);
 dialogPromise=new Promise(resolve=>{
  let done=false,legacy=false;const finish=()=>{if(done)return;done=true;const accepted=dialog.returnValue==='accept';if(legacy&&screen!==document.body)screen.inert=false;dialog.remove();dialogPromise=null;if(previous?.isConnected&&!accepted)previous.focus({preventScroll:true});resolve(accepted);};
  no.onclick=()=>dialog.close('cancel');yes.onclick=()=>dialog.close('accept');dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close('cancel');});dialog.addEventListener('close',finish,{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close('cancel');}});
  try{dialog.showModal();}catch{legacy=true;if(screen!==document.body)screen.inert=true;dialog.setAttribute('open','');dialog.classList.add('hab-dialog-legacy');dialog.setAttribute('aria-modal','true');dialog.close=value=>{dialog.returnValue=value;finish();};}no.focus({preventScroll:true});
 });return dialogPromise;
}
const confirmExit=(toLobby=true)=>ask({title:toLobby?'¿Salir del juego?':'¿Salir de la sala?',message:toLobby?'Abandonarás la sala actual y volverás a Have a Bite. Si la partida está en curso, podrías perder tu progreso.':'Abandonarás la sala actual. Podrás crear otra o unirte a una nueva.',accept:toLobby?'Salir del juego':'Salir de la sala',cancel:'Seguir jugando',danger:true});
function setStatus(status){const el=document.querySelector('[data-hab-connection]');if(!el)return;el.dataset.status=status;el.textContent=connectionLabel(status);}
function monitor(socket,valid=true){
 let connectedOnce=false;
 const update=state=>setStatus(!valid?'offline':!navigator.onLine?'offline':state);
 update('connecting');
 socket.on('connect',()=>{connectedOnce=true;update('online');});
 socket.on('disconnect',()=>update('reconnecting'));
 socket.on('connect_error',()=>update('reconnecting'));
 socket.io.on('reconnect_attempt',()=>update('reconnecting'));
 socket.io.on('reconnect_failed',()=>update('offline'));
 window.addEventListener('offline',()=>update('offline'));
 window.addEventListener('online',()=>{update(socket.connected?'online':connectedOnce?'reconnecting':'connecting');if(valid&&!socket.connected&&!navigating&&!leaving)socket.connect();});
}
function validBase(){try{const u=new URL(base);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
window.io=io;
window.mobile={
 invitation:code=>window.HAB_NATIVE_INVITES?appInvitationUrl(inviteOrigin,game,code,games):invitationUrl(base,code),
 embedded:!!host,routeInvitation,handleBack,hasSession:()=>!!readSession(keys[game]),gestureBlocked:()=>navigating||leaving||!!dialogPromise||!!document.querySelector('dialog[open]')||!!document.activeElement?.matches('input,textarea,[contenteditable=true]'),navigate,lobby:()=>navigate('../index.html',true),confirmExit,ask,
 parseInvite:value=>{const parsed=parseDeepLink(value,inviteOrigin,games);return parsed?.game===game?parsed.code:roomCodeFromUrl(value,base);},
 connect(){const url=validBase(),socket=io(url||location.origin,options);return socket;},
 async copy(text){if(native){await nativeAPI.Clipboard.write({string:text});return true;}if(!navigator.clipboard)return false;await navigator.clipboard.writeText(text);return true;},
 async shareRoom(code){
  if(!code||sharing)return;sharing=true;let url;
  try{url=window.mobile.invitation(code);const data=sharePayload(game,code,url);if(native){await nativeAPI.Share.share(data);return;}if(navigator.share){await navigator.share({title:data.title,text:data.text,url:data.url});return;}throw Error('Compartir no disponible');}
  catch(e){if(e?.name==='AbortError'||/cancel/i.test(e?.message||''))return;
   if(!url){await ask({title:'Invitación no disponible',message:'Comprueba la URL pública del juego.',accept:'Entendido',cancel:'Cerrar'});return;}
   if(await ask({title:'No se pudo abrir Compartir',message:'Puedes volver a intentarlo o copiar el enlace manualmente.',accept:'Copiar enlace',cancel:'Cerrar'})){
    try{if(await window.mobile.copy(url)){await ask({title:'Enlace copiado',message:'Pega la invitación en el chat que prefieras.',accept:'Listo',cancel:'Cerrar'});return;}}catch{}
    await ask({title:'Enlace de invitación',message:url,accept:'Listo',cancel:'Cerrar'});
   }
  }finally{sharing=false;}
 },
 async open(url){if(native)await nativeAPI.Browser.open({url});else location.assign(url);},
 bindGame(socket,back){
  document.querySelectorAll('[data-portal-back]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();back();}));
  const valid=!!validBase();monitor(socket,valid);
  window.addEventListener('hab-resume',()=>{if(valid&&!socket.connected&&!navigating&&!leaving)socket.connect();});
  if(valid)socket.connect();else ask({title:'Servidor no configurado',message:'Configura la URL HTTPS de '+titles[game]+' en src/config.js.',accept:'Entendido',cancel:'Cerrar'});
  window.mobile.initialized=true;
 },
 async leaveToLobby(socket,session,event,clear){
  if(leaving||navigating)return;leaving=true;
  try{
   if(session&&!await confirmExit(true)){if(offset)await settle();return;}
   if(session&&socket.connected){const ok=await new Promise(resolve=>socket.timeout(4000).emit(event,{},(err,res)=>resolve(!err&&!!res?.ok)));if(!ok&&!await ask({title:'Salida sin confirmar',message:'No hemos recibido respuesta del servidor. Puedes esperar o volver al inicio; la sala procesará tu desconexión.',accept:'Volver al inicio',cancel:'Esperar',danger:true}))return;}
   clear();socket.disconnect();await navigate('../index.html',true);
  }finally{leaving=false;}
 }
};
function handleBack(){
 if(shell?.pending)return;if(shell?.current)return shell.current.handleBack();
 const dialog=document.querySelector('dialog[open]');if(dialog){dialog.close('cancel');return;}
 if(navigating||leaving)return;
 const focused=document.activeElement;if(focused?.matches('input,textarea,[contenteditable=true]')){focused.blur();return;}
 if(game){return window.returnToLobby?.();}
 if(Capacitor.getPlatform()==='android')App.exitApp();
}
if(native&&!host){
 App.addListener('backButton',()=>{if(gesture){gesture=null;settle();}handleBack();}).catch(()=>{});
 App.addListener('appStateChange',({isActive})=>{if(isActive&&shell)shell.resume();else if(isActive&&game)window.dispatchEvent(new Event('hab-resume'));else if(!isActive&&gesture){gesture=null;settle();}}).catch(()=>{});
}
if(edge){
 const cancel=()=>{if(!gesture)return;gesture=null;stopFrame();settle();};
 edge.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||navigating||leaving||animation||(shell&&!shell.current)||shell?.pending||shell?.current?.gestureBlocked()||dialogPromise||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,[contenteditable=true]'))return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),width:screen.clientWidth||innerWidth,drag:false,lastX:e.clientX,lastT:performance.now(),velocity:0};
  try{edge.setPointerCapture(e.pointerId);}catch{gesture=null;}
 },{passive:true});
 edge.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;const x=e.clientX-g.x,y=Math.abs(e.clientY-g.y),now=performance.now();
  if(!g.drag){if(x< -8||y>12&&y>Math.max(0,x)*.8){cancel();return;}if(x<7)return;g.drag=true;screen.classList.add('hab-moving');if(shell?.current)shell.freezeActive(true);if(!shell?.current&&(!ios||host))showUnderlay(true);}
  const dt=now-g.lastT;if(dt>0)g.velocity=(e.clientX-g.lastX)/dt;g.lastX=e.clientX;g.lastT=now;
  if(motion()&&(!ios||host||shell?.current))queuePosition(Math.max(0,Math.min(g.width,x)));
 },{passive:true});
 edge.addEventListener('pointercancel',cancel,{passive:true});edge.addEventListener('lostpointercapture',cancel,{passive:true});
 edge.addEventListener('pointerup',async e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;stopFrame();
  if(!g.drag){clearMotion();return;}
  const end={x:e.clientX,y:e.clientY,time:performance.now(),velocity:performance.now()-g.lastT>100?0:g.velocity};
  const accepted=shouldCommitSwipe(g,end,g.width);
  if(motion()&&(!ios||host||shell?.current))writePosition(Math.max(0,Math.min(g.width,e.clientX-g.x)));
  if(!accepted){await settle();return;}
  if(shell?.current?.hasSession()||readSession(keys[game])){await settle();await handleBack();}else{await handleBack();if(!navigating)await settle();}
 },{passive:true});
}
if(native){
 for(const name of ['gesturestart','gesturechange','gestureend'])document.addEventListener(name,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
}
async function routeInvitation(value){
 if(shell?.pending){if(parseDeepLink(value,inviteOrigin,games))shell.deferInvite(value);return false;}if(shell?.current)return shell.current.routeInvitation(value);
 const dest=parseDeepLink(value,inviteOrigin,games);if(!dest||navigating||leaving||dialogPromise)return false;
 const currentCode=new URL(location.href).searchParams.get('room'),saved=readSession(keys[dest.game]);
 if(game===dest.game&&(currentCode===dest.code||saved?.code===dest.code))return false;
 const current=game?readSession(keys[game]):null;
 if((current||saved&&saved.code!==dest.code)&&!await ask({title:'¿Abrir otra partida?',message:'La conexión con la sala anterior puede perderse.',accept:'Abrir invitación',cancel:'Seguir jugando'}))return false;
 if(saved&&saved.code!==dest.code)localStorage.removeItem(keys[dest.game]);
 const target=new URL(`${game?'../':'./'}${dest.game}/index.html?room=${dest.code}`,location.href);
 if(host){host.open(target);return true;}navigate(target.href);return true;
}
if(host){
 for(const a of document.querySelectorAll('a[target="_blank"]'))a.addEventListener('click',e=>{let url;try{url=new URL(a.href,location.href);}catch{return;}if(url.protocol!=='https:')return;e.preventDefault();void window.mobile.open(url.href).catch(()=>ask({title:'No se pudo abrir el enlace',message:url.href,accept:'Cerrar',cancel:'Volver'}));});
 const ready=()=>host.ready(window);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else requestAnimationFrame(ready);}
if(native&&!host){
 let lastUrl='',lastAt=0;
 const onUrl=url=>{if(!url||url===lastUrl&&Date.now()-lastAt<1500)return;lastUrl=url;lastAt=Date.now();sessionStorage.setItem('hab-launch-url',url);void routeInvitation(url);};
 App.addListener('appUrlOpen',({url})=>onUrl(url)).catch(()=>{});
 App.getLaunchUrl().then(result=>{if(result?.url&&sessionStorage.getItem('hab-launch-url')!==result.url)onUrl(result.url);}).catch(()=>{});
 const startSplash=()=>{
  const first=!navigating&&!sessionStorage.getItem('hab-started');sessionStorage.setItem('hab-started','1');
  if(!first){SplashScreen.hide().catch(()=>{});return;}
  const splash=document.createElement('div');splash.className='hab-splash';splash.setAttribute('aria-hidden','true');splash.append(wordmark());document.body.append(splash);
  const finish=()=>{splash.classList.add('hab-splash-out');setTimeout(()=>splash.remove(),250);};
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
   try{await Promise.race([SplashScreen.hide({fadeOutDuration:120}),new Promise(resolve=>setTimeout(resolve,300))]);}catch{}
   splash.classList.add('hab-splash-ready');setTimeout(finish,motion()?1050:120);
  }));
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startSplash,{once:true});else startSplash();
}
