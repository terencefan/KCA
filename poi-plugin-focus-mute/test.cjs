const {EventEmitter}=require('node:events')
const assert=require('node:assert/strict')
const {createController}=require('./index')
const win=new EventEmitter()
let focused=true,min=false,manual=false,changed,observe
Object.assign(win,{isFocused:()=>focused,isMinimized:()=>min,isVisible:()=>true})
function guest(){
 const el=new EventEmitter()
 return Object.assign(el,{isConnected:true,muted:false,isAudioMuted:()=>el.muted,setAudioMuted:x=>el.muted=x,addEventListener:el.on,removeEventListener:el.off})
}
let view=guest()
const store={getState:()=>({config:{poi:{content:{muted:manual}}}}),subscribe:f=>{changed=f;return ()=>{changed=null}}}
class Observer{constructor(f){observe=f} observe(){} disconnect(){observe=null}}
const doc={querySelector:q=>{assert.equal(q,'webview.kancolle-webview');return view}}
const run=()=>createController({win,store,doc,Observer})
const c=run()
assert(!view.muted)
focused=false;win.emit('blur');assert(view.muted)
focused=true;win.emit('focus');assert(!view.muted)
manual=true;view.muted=true;changed()
focused=false;win.emit('blur');focused=true;win.emit('focus');assert(view.muted)
manual=false;view.muted=false;changed()
min=true;win.emit('minimize');assert(view.muted)
min=false;win.emit('restore');assert(!view.muted)
focused=false;win.emit('blur')
const old=view;view=guest();observe();c.refresh();assert(view.muted&&!old.muted)
view.muted=false;view.emit('dom-ready');assert(view.muted)
c.stop();assert(!view.muted&&!changed&&!observe&&!win.listenerCount('blur'))
manual=true;view.muted=true;const d=run();d.stop();assert(view.muted)
console.log('OK: blur, focus, manual mute, minimize, restore, guest replacement, reload, disable')
