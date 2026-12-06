import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=new URL('../src/',import.meta.url);
const source=readFileSync(new URL('mobile-utils.js',src),'utf8').replace(/export function/g,'function')+'\n'+readFileSync(new URL('bridge.js',src),'utf8').replace(/^import .*?;\n/gm,'');
const games={hdp:'https://hdp-online.onrender.com/',virus:'https://virus-online-3hni.onrender.com/',dobble:'https://dobble-online-wb3s.onrender.com/',mind:'https://the-mind-9y2n.onrender.com/',stop:'https://alto-el-lapiz.onrender.com/'};
function emitter(){const handlers=new Map();return {on(name,fn){if(!handlers.has(name))handlers.set(name,[]);handlers.get(name).push(fn);},fire(name,...args){for(const fn of handlers.get(name)||[])fn(...args);}};}
function element(tag='div'){
 const events=emitter(),classes=new Set(),el={tagName:tag.toUpperCase(),children:[],dataset:{},style:{},clientWidth:390,isConnected:true,hidden:false,textContent:'',open:false,className:'',classList:{add(x){classes.add(x)},remove(x){classes.delete(x)},contains(x){return classes.has(x)}},append(...nodes){for(const n of nodes){n.parentElement=el;el.children.push(n);}},prepend(n){n.parentElement=el;el.children.unshift(n)},setAttribute(key,value){if(key==='open')el.open=true;el[key]=value},addEventListener:events.on,focus(){},matches(){return false},remove(){el.isConnected=false;if(el.parentElement)el.parentElement.children=el.parentElement.children.filter(x=>x!==el)},showModal(){el.open=true},close(value){el.returnValue=value;el.open=false;events.fire('close')},fire:events.fire};return el;
}
function setup(game,{rejectShare=false,ack=true,started=false}={}){
 const body=element('body'),html=element('html'),status=element('span'),docEvents=emitter(),winEvents=emitter(),storage=new Map(),session=new Map(),shares=[],emits=[],paths=[],appEvents={};
 if(started)session.set('hab-started','1');
 const active=()=>body.children.find(e=>e.tagName==='DIALOG'&&e.open);
 const document={body,documentElement:html,readyState:'loading',activeElement:body,createElement:element,querySelector(q){return q==='[data-hab-connection]'?status:q==='dialog[open]'?active():null},querySelectorAll(){return []},addEventListener:docEvents.on};
 const pathname=game?`/${game}/index.html`:'/index.html';
 const location={pathname,href:`https://localhost${pathname}`,origin:'https://localhost',replace(url){paths.push(url)}};
 const navigator={onLine:true};
 const window={GAME_URLS:games,HAB_INVITE_ORIGIN:'https://have-a-bite.onrender.com',HAB_NATIVE_INVITES:true,addEventListener:winEvents.on,dispatchEvent:e=>winEvents.fire(e.type)};
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};const sessionStorage={getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v)};
 const socketEvents=emitter(),manager=emitter();const socket={connected:false,io:manager,on:socketEvents.on,connect(){socket.connected=true;socketEvents.fire('connect');return socket},disconnect(){socket.connected=false;socketEvents.fire('disconnect');return socket},timeout(){return socket},emit(name,data,done){emits.push(name);done(null,{ok:ack});return socket}};
 const context={window,document,location,navigator,localStorage,sessionStorage,URL,Event,innerWidth:390,matchMedia:()=>({matches:true}),performance,setTimeout,clearTimeout,requestAnimationFrame:fn=>setTimeout(fn,0),cancelAnimationFrame:clearTimeout,Capacitor:{isNativePlatform:()=>true,getPlatform:()=> 'android'},App:{addListener:(name,fn)=>{appEvents[name]=fn;return Promise.resolve()},getLaunchUrl:()=>Promise.resolve(null),exitApp(){}},Browser:{open:async()=>{}},Share:{share:async data=>{shares.push(data);if(rejectShare)throw Error('Share canceled')}},SplashScreen:{hide:async()=>{}},Clipboard:{write:async()=>{}},io:()=>socket};
 vm.runInNewContext(source,context);return {mobile:window.mobile,socket,status,navigator,winEvents,socketEvents,manager,shares,emits,paths,appEvents,active,body,storage,session,docEvents};
}
for(const game of Object.keys(games))test(`bridge ${game}: conexión y menú nativo de invitación`,async()=>{
 const f=setup(game);f.mobile.bindGame(f.mobile.connect(),()=>{});assert.equal(f.status.textContent,'En línea');assert.equal(f.status.dataset.status,'online');
 f.socket.connected=false;f.socketEvents.fire('disconnect');assert.equal(f.status.textContent,'Reconectando…');f.navigator.onLine=false;f.winEvents.fire('offline');assert.equal(f.status.textContent,'Sin conexión');f.navigator.onLine=true;f.winEvents.fire('online');assert.equal(f.status.textContent,'En línea');
 await f.mobile.shareRoom('ABC234');assert.equal(f.shares.length,1);assert.equal(new URL(f.shares[0].url).pathname,`/invite-${game}.html`);assert.equal(f.active(),undefined);
});
test('cancelar el menú de compartir no copia ni muestra otro diálogo',async()=>{const f=setup('hdp',{rejectShare:true});await f.mobile.shareRoom('ABC234');assert.equal(f.shares.length,1);assert.equal(f.active(),undefined);});
test('confirmación de salida: cancelar conserva la sesión y aceptar avisa al servidor',async()=>{
 const f=setup('virus');f.socket.connect();let cleared=false;
 const first=f.mobile.leaveToLobby(f.socket,true,'leave',()=>{cleared=true});assert.equal(f.active().children[1].textContent,'¿Salir del juego?');f.appEvents.backButton();await first;assert.equal(cleared,false);assert.deepEqual(f.emits,[]);
 const second=f.mobile.leaveToLobby(f.socket,true,'leave',()=>{cleared=true});f.active().children.at(-1).children[1].onclick();await second;assert.equal(cleared,true);assert.deepEqual(f.emits,['leave']);assert.equal(f.socket.connected,false);assert.equal(f.paths[0],'https://localhost/index.html');
});

test('la capa de transición nunca muestra el logotipo central',()=>{
 const f=setup('hdp');const layer=f.body.children.find(e=>e.className==='hab-underlay');assert.ok(layer);assert.equal(layer.children.length,0);assert.equal(layer.hidden,true);
});
test('volver al lobby no reproduce la animación de arranque',()=>{
 const f=setup(null,{started:true});f.docEvents.fire('DOMContentLoaded');assert.equal(f.body.children.some(e=>e.className==='hab-splash'),false);
});
test('la navegación interna conserva la marca de arranque',()=>{
 const f=setup('hdp');f.mobile.lobby();assert.equal(f.session.get('hab-started'),'1');assert.equal(f.paths[0],'https://localhost/index.html');
});
test('la barra nativa aplica la zona segura superior una sola vez',()=>{
 const css=readFileSync(new URL('mobile.css',src),'utf8');const screen=css.match(/\.hab-screen\{([^}]+)\}/g).find(rule=>rule.includes('position:fixed'));assert.match(screen,/padding:0 env\(safe-area-inset-right/);assert.match(css,/html\.hab-native \.hab-screen>header\{[^}]*top:0;[^}]*padding-block:calc\(5px \+ env\(safe-area-inset-top,0px\)\) 5px/);assert.match(css,/html\.hab-native \.hab-screen>header::before\{content:none\}/);
});
