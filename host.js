/* =========================================================
   Vitrine — version hébergée : branche l'application sur Firebase
   (base de données Firestore + connexion Google du vendeur)
   ========================================================= */
const FIREBASE_CONFIG=window.VITRINE_CONFIG.firebase;
const OWNER_EMAILS=window.VITRINE_CONFIG.owners.map(x=>x.toLowerCase());
firebase.initializeApp(FIREBASE_CONFIG);
const FS=firebase.firestore();
try{FS.settings({ignoreUndefinedProperties:true,merge:true})}catch(_){}
const AUTH=firebase.auth();
let authReady;const authP=new Promise(r=>authReady=r);AUTH.onAuthStateChanged(()=>authReady());
const isOwner=()=>{const u=AUTH.currentUser;return!!(u&&u.email&&OWNER_EMAILS.includes(u.email.toLowerCase()))};
const mapErr=err=>{const c=err&&err.code;throw{code:c==='permission-denied'?'invalid_argument':c==='resource-exhausted'?'resource_exhausted':c==='unavailable'?'unavailable':c==='invalid-argument'?'invalid_argument':'unavailable',message:String(err&&err.message||err)}};
const wrapDoc=ref=>({id:ref.id,path:ref.path,get:()=>ref.get().catch(mapErr),set:d=>ref.set(d).catch(mapErr),update:d=>ref.update(d).catch(mapErr),delete:()=>ref.delete().catch(mapErr),
onSnapshot:(n,er)=>ref.onSnapshot(n,x=>er&&er({code:'unavailable',message:String(x)})),collection:p=>wrapColl(ref.collection(p))});
const wrapColl=ref=>({path:ref.path,doc:id=>wrapDoc(id?ref.doc(id):ref.doc()),onSnapshot:(n,er)=>ref.onSnapshot(n,x=>{console.warn(ref.path,x);er&&er({code:'unavailable',message:String(x)})}),get:()=>ref.get().catch(mapErr),
add:d=>ref.add(d).then(wrapDoc).catch(mapErr)});
const DB={doc:p=>wrapDoc(FS.doc(p)),collection:p=>wrapColl(FS.collection(p))};
/* photos : chaque image est un document « images/<id> », chargé à la demande */
const imgCache=new Map();
function loadImg(id){if(!imgCache.has(id))imgCache.set(id,FS.doc('images/'+id).get().then(s=>s.exists?s.data().data:'').catch(()=>''));return imgCache.get(id)}
function hydrate(root){(root.querySelectorAll?root:document).querySelectorAll('img[data-fs]').forEach(im=>{const id=im.dataset.fs;im.removeAttribute('data-fs');loadImg(id).then(u=>{if(u)im.src=u})})}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.matches?.('img[data-fs]'))hydrate(n.parentNode||document);else hydrate(n)}}).observe(document.documentElement,{childList:true,subtree:true});
const ASSETS={upload:async blob=>{const u=await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsDataURL(blob)});
if(u.length>900000)throw{code:'too_large',message:'Image trop lourde'};const ref=FS.collection('images').doc();await ref.set({data:u,createdAt:Date.now()}).catch(mapErr);imgCache.set(ref.id,Promise.resolve(u));return{id:'fs:'+ref.id,url:u,sizeBytes:blob.size,contentType:blob.type}}};
const DL={save:async({filename,data})=>{const b=new Blob([data],{type:/\.csv$/.test(filename)?'text/csv;charset=utf-8':'text/html;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}};
const PROV=()=>new firebase.auth.GoogleAuthProvider();
const LINK_KEY='vt-link-email';
const finishLink=async email=>{await AUTH.signInWithEmailLink(email,location.href);try{localStorage.removeItem(LINK_KEY)}catch(_){}
history.replaceState(null,'',location.pathname+'#admin');location.reload()};
window.__host={email:()=>AUTH.currentUser?.email||'',
signIn:()=>AUTH.signInWithPopup(PROV()),
sendLink:async email=>{await AUTH.sendSignInLinkToEmail(email,{url:location.origin+location.pathname+'#connexion',handleCodeInApp:true});try{localStorage.setItem(LINK_KEY,email)}catch(_){}},
needLinkEmail:false,finishLink,
signOut:()=>AUTH.signOut()};
if(AUTH.isSignInWithEmailLink(location.href)){let em='';try{em=localStorage.getItem(LINK_KEY)||''}catch(_){}
if(em)finishLink(em).catch(e=>{console.warn(e);window.__host.linkError=e.code||String(e)});else window.__host.needLinkEmail=true}
window.claude={use:async name=>{await authP;
if(name==='db')return DB;
if(name==='user')return{canEdit:async()=>isOwner(),can:async()=>isOwner(),isOwner:async()=>isOwner(),id:async()=>AUTH.currentUser?.uid||null};
if(name==='assets')return isOwner()?ASSETS:null;
if(name==='downloads')return DL;return null}};
