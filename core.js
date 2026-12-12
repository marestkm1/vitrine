/* =========================================================
   Vitrine — noyau : utilitaires, état, base de données,
   photos, panier, stock et suivi des commandes
   ========================================================= */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('fr-FR');
const money=n=>nf.format(Math.round(+n||0))+' '+(S.shop.currency||'FCFA');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const token=()=>{const a=new Uint8Array(8);crypto.getRandomValues(a);return [...a].map(b=>(b%36).toString(36)).join('')+Date.now().toString(36).slice(-3)};
const dfmt=t=>new Date(t).toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
const tfmt=t=>new Date(t).toLocaleString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const PAL=['#1e8e3e','#e43225','#1f3fb4','#c2410c','#0f7c8c','#7a3e9d','#b0306a','#a8670f'];
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return PAL[h%PAL.length]};
const ini=s=>String(s||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const phoneDigits=p=>String(p||'').replace(/\D/g,'');
const waNum=p=>{let d=phoneDigits(p);if(d.length===10&&d[0]==='0')d='225'+d;return d};
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||uid();
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(_){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}};

const ICONS={
home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
orders:'<path d="M6 3h12l1 18H5z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
products:'<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
users:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
tag:'<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
shop:'<path d="M4 9h16l-1.5 11h-13z"/><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2"/>',
cog:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
x:'<path d="M6 6l12 12M18 6L6 18"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
wa:'<path d="M3 21l1.6-4.8A8.5 8.5 0 1 1 7.8 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
dl:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11.5l2-8H6.2"/>',
img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
imp:'<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
heart:'<path d="M12 20s-7-4.4-9.2-9A4.8 4.8 0 0 1 12 6.2 4.8 4.8 0 0 1 21.2 11C19 15.6 12 20 12 20z"/>',
star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
truck:'<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
back:'<path d="M15 5l-7 7 7 7"/>',chev:'<path d="M9 5l7 7-7 7"/>',down:'<path d="M6 9l6 6 6-6"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
map:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
gift:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4s0 4 4 4zm0 0s1.5-5 4-4 0 4-4 4z"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.5"/>',
filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
msg:'<path d="M4 4h16v12H8l-4 4z"/>',
share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
};
const ic=(n,cls='')=>`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

const STATUS={new:'Nouvelle',confirmed:'Confirmée',shipped:'Expédiée',delivered:'Livrée',cancelled:'Annulée'};
const TRACK_LABEL={new:'Commande passée',confirmed:'Commande confirmée',shipped:'En cours de livraison',delivered:'Livrée'};
const FLOW=['new','confirmed','shipped','delivered'];
const PAYM={om:'Orange Money',mtn:'MTN MoMo',moov:'Moov Money',wave:'Wave',cod:'Paiement à la livraison',cash:'Espèces en boutique'};
const PAYC={om:['#ff7900','#fff','OM'],mtn:['#ffcb05','#000','MTN'],moov:['#0a5bab','#fff','Moov'],wave:['#1dc8f2','#fff','Wave'],cod:['#1a1d1a','#fff','€'],cash:['#6b716b','#fff','F']};
const payBadge=k=>{const c=PAYC[k]||['#999','#fff','?'];return`<span class="pay-b" style="background:${c[0]};color:${c[1]}">${k==='cod'?ic('cash'):k==='cash'?ic('shop'):e(c[2])}</span>`};
const THEMES={vert:['Vert frais','#1e8e3e'],rouge:['Rouge vif','#e43225'],bleu:['Bleu royal','#1f3fb4'],orange:['Orange','#ea580c'],brique:['Brique','#c8371e'],noir:['Noir élégant','#1a1d1a']};
const DEFAULT_SHOP={name:'Ma boutique',slogan:'Commandez en ligne, payez par Mobile Money ou à la livraison.',about:'',phone:'',whatsapp:'',email:'',city:'Abidjan',address:'',hours:'',currency:'FCFA',delivery:1500,freeFrom:0,deliveryTime:'24 à 48 h',community:'',theme:'vert',logo:'',categories:['Mode','Beauté','Maison','Électronique'],payments:['om','mtn','moov','wave','cod']};

/* ---------- état global ---------- */
const S={shop:{...DEFAULT_SHOP},shopLoaded:false,products:[],orders:[],customers:[],coupons:[],categoriesDb:[],banners:[],reviews:[],loaded:{},
admin:false,db:null,dl:null,assets:null,route:'home',arg:'',
period:30,ofilter:'all',oq:'',pq:'',pcat:'',pstock:'',cq:'',
sq:'',lf:{sort:'pop',min:'',max:'',stock:false,promo:false},pv:{},
cart:lsGet('vt-cart2',[]),favs:lsGet('vt-favs',[]),mine:lsGet('vt-mine',[]),buyer:lsGet('vt-buyer',{}),addresses:lsGet('vt-addr',[]),cartCoupon:'',noOrderWrite:false,tracks:{}};
const saveCart=()=>lsSet('vt-cart2',S.cart);

/* ---------- thème ---------- */
function applyTheme(){const t=THEMES[S.shop.theme]||THEMES.vert;const r=document.documentElement.style;r.setProperty('--brand',t[1]);document.querySelector('meta[name=theme-color]')?.setAttribute('content',t[1])}

/* ---------- images ---------- */
const imgSrc=x=>!x?'':/^fs:/.test(x)?'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==':/^(data:|blob:|https:|\/_blob\/)/.test(x)?x:'/_blob/'+x;
const pImgs=p=>{const a=[...(p?.imgs||[])];if(p?.img&&!a.includes(p.img))a.unshift(p.img);return a.filter(Boolean)};
const pImg=p=>pImgs(p)[0]||'';
const ph=(name,cls='')=>`<span class="ph ${cls}" style="--h:${hue(name)}">${e(ini(name))}</span>`;
const imgTag=(x,alt='',cls='')=>x?`<img class="${cls}" ${/^fs:/.test(x)?`data-fs="${e(x.slice(3))}"`:''} src="${e(imgSrc(x))}" alt="${e(alt)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph broken'}))">`:'';
function resizeTo(file,max,q){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);res(c)};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(file)})}
async function uploadImage(file,max=1100){const c=await resizeTo(file,max);
if(S.assets){const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.84));
try{const up=await S.assets.upload(blob,{type:'image/jpeg'});return up.id}catch(err){if(err&&err.code==='store_unavailable'){await new Promise(r=>setTimeout(r,800));const up=await S.assets.upload(blob,{type:'image/jpeg'});return up.id}
if(err&&err.code==='quota_or_state'){toast('Espace photos plein : supprimez des photos inutilisées');throw err}}}
/* repli : image intégrée réduite */
const c2=await resizeTo(file,560);let q=.78,u=c2.toDataURL('image/jpeg',q);while(u.length>90000&&q>.4){q-=.1;u=c2.toDataURL('image/jpeg',q)}return u}

/* ---------- interface commune ---------- */
let toastT;
function toast(msg,undo){$('.toast')?.remove();clearTimeout(toastT);const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');
const s=document.createElement('span');s.textContent=msg;t.append(s);
if(undo){const b=document.createElement('button');b.textContent='Annuler';b.onclick=()=>{t.remove();undo()};t.append(b)}
document.body.append(t);toastT=setTimeout(()=>t.remove(),undo?6000:2800)}
function open(html,cls='drawer',center){close();const o=document.createElement('div');o.className='ov'+(center?' center':'')+(cls.includes('sheet')?' bottom':'');
o.innerHTML=`<div class="${cls}" role="dialog" aria-modal="true">${html}</div>`;o.addEventListener('click',ev=>{if(ev.target===o)close()});
$('#layer').append(o);const x=o.querySelector('[data-x]');x&&(x.onclick=close);
const f=o.querySelector('input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea');f&&matchMedia('(min-width:760px)').matches&&!o.querySelector('[data-nofocus]')&&f.focus();return o.firstElementChild}
function close(){$('#layer').innerHTML='';S.openOrder=null}
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close()});
function confirmBox(title,text,okLabel,fn){const m=open(`<div class="dh"><h2>${e(title)}</h2></div><p class="muted">${e(text)}</p><div class="row end" style="margin-top:18px"><button class="btn" data-x>Retour</button><button class="btn pri" data-ok>${e(okLabel)}</button></div>`,'modal',true);
m.querySelector('[data-ok]').onclick=()=>{close();fn()}}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copié')}catch(_){const m=open(`<div class="dh"><h2>Copier</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div><p class="small muted">Sélectionnez puis copiez :</p><textarea class="inp" style="min-height:240px" readonly></textarea>`,'modal',true);m.querySelector('textarea').value=text}}
async function download(filename,data){if(!S.dl){copy(data);return}try{await S.dl.save({filename,data});toast('Fichier enregistré')}catch(_){toast('Téléchargement annulé')}}
const head=(t,sub,act='')=>`<div class="top"><div class="grow"><h1>${t}</h1>${sub?`<div class="sub">${sub}</div>`:''}</div>${act}</div>`;
const pill=s=>`<span class="pill s-${e(s)}">${e(STATUS[s]||s)}</span>`;
const thumb=(p,size=44)=>{const x=pImg(p);return x?`<span class="thumb" style="width:${size}px;height:${size}px">${imgTag(x,p?.name)}</span>`:`<span class="thumb" style="width:${size}px;height:${size}px">${ph(p?.name)}</span>`};

/* ---------- base de données ---------- */
function dbErr(err){console.warn(err);const c=err&&err.code;
if(c==='quota_exceeded')toast('Base de données pleine : supprimez des éléments anciens');
else if(c==='invalid_argument')toast("Action refusée : droits d'écriture insuffisants");
else toast('Enregistrement impossible pour le moment, réessayez')}
async function w(path,data,mode='set',quiet){if(!S.db){toast('Base de données indisponible');throw new Error('nodb')}
const ref=S.db.doc(path);const run=()=>mode==='del'?ref.delete():mode==='upd'?ref.update(data):ref.set(data);
try{await run()}catch(err){if(err&&err.code==='unavailable'){await new Promise(r=>setTimeout(r,600+Math.random()*600));try{await run();return}catch(e2){quiet||dbErr(e2);throw e2}}quiet||dbErr(err);throw err}}
const plain=snap=>({id:snap.id,...snap.data()});
function sub(coll,key,sort){const timer=setTimeout(()=>{if(!S.loaded[key]){S.loaded[key]='late';render()}},10000);
S.db.collection(coll).onSnapshot(q=>{S[key]=q.docs.map(plain).sort(sort);if(!q.metadata.fromCache){clearTimeout(timer);S.loaded[key]=true}else if(!S.loaded[key])S.loaded[key]='cache';render(true);
if(key==='orders'&&S.openOrder&&$('#layer #payref'))orderDrawer(S.openOrder)},err=>{clearTimeout(timer);S.loaded[key]='err';console.warn(key,err);render(true)})}
const loadingNote=k=>S.loaded[k]==='late'?`<div class="note warn">Les données mettent du temps à arriver ; elles peuvent être incomplètes.</div>`:S.loaded[k]==='err'?`<div class="note warn">Impossible de lire ces données pour le moment.</div>`:'';

/* ---------- catalogue ---------- */
const prod=id=>S.products.find(p=>p.id===id);
const visible=()=>S.products.filter(p=>p.active!==false);
function cats(){const list=S.categoriesDb.length?S.categoriesDb:(S.shop.categories||[]).map((n,i)=>({id:slug(n),name:n,order:i,legacy:true}));return[...list].sort((a,b)=>(a.order??0)-(b.order??0)||a.name.localeCompare(b.name))}
const catById=id=>cats().find(c=>c.id===id);
const catImg=c=>c?.img||pImg(visible().find(p=>p.category===c?.name));
const live=o=>o.status!=='cancelled';
const dealOn=p=>p.dealUntil&&new Date(p.dealUntil)>new Date();
const pct=p=>p.compare>p.price?Math.round((1-p.price/p.compare)*100):0;
function rating(pid){const r=S.reviews.filter(x=>x.active!==false&&(!pid||x.pid===pid));if(!r.length)return null;return{avg:r.reduce((a,x)=>a+(+x.rating||0),0)/r.length,n:r.length}}
const stars=(v,size='')=>`<span class="stars ${size}" aria-label="${(+v).toFixed(1)} sur 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" class="${v>=i-.25?'on':v>=i-.75?'half':''}"><path d="${ICONS.star.match(/d="([^"]+)"/)[1]}"/></svg>`).join('')}</span>`;

/* ---------- calculs ---------- */
function findCoupon(code){code=String(code||'').trim().toUpperCase();if(!code)return null;const c=S.coupons.find(c=>c.code===code);
if(!c||!c.active)return{err:'Code inconnu ou inactif'};if(c.expires&&new Date(c.expires+'T23:59:59')<new Date())return{err:'Ce code a expiré'};return c}
function calcTotals(items,deliv,coupon){const sub=items.reduce((a,i)=>a+i.price*i.qty,0);let disc=0;
if(coupon&&!coupon.err&&!(coupon.minOrder&&sub<coupon.minOrder))disc=coupon.type==='percent'?Math.round(sub*coupon.value/100):Math.min(coupon.value,sub);
const free=S.shop.freeFrom&&sub-disc>=S.shop.freeFrom;const delivery=free||!items.length?0:(+deliv||0);return{sub,disc,delivery,total:Math.max(0,sub-disc+delivery)}}
function customersAll(){const map=new Map();
for(const c of S.customers)map.set(phoneDigits(c.phone)||c.id,{...c,orders:0,spent:0,last:0,manual:true});
for(const o of S.orders){const k=phoneDigits(o.customer?.phone)||('n:'+o.customer?.name);let c=map.get(k);
if(!c){c={id:null,name:o.customer?.name||'Client',phone:o.customer?.phone||'',city:o.customer?.city||'',address:o.customer?.address||'',orders:0,spent:0,last:0};map.set(k,c)}
c.orders++;if(live(o))c.spent+=o.total||0;c.last=Math.max(c.last,o.createdAt||0);if(!c.city&&o.customer?.city)c.city=o.customer.city}
return[...map.values()].sort((a,b)=>b.last-a.last||a.name.localeCompare(b.name))}
const nextNumber=()=>{const n=S.orders.reduce((m,o)=>Math.max(m,+String(o.number||'').replace(/\D/g,'')||0),1000);return'CMD-'+(n+1)};

/* ---------- panier (variantes et packs) ---------- */
const ckey=(pid,color,size,pack)=>[pid,color||'',size||'',pack??''].join('|');
function cartLines(){return S.cart.map(c=>{const p=prod(c.pid);if(!p||p.active===false)return null;const pk=c.pack!=null?(p.packs||[])[c.pack]:null;
const per=pk?+pk.qty||1:1;const maxPacks=Math.max(0,Math.floor((p.stock||0)/per));const qty=Math.min(c.qty,maxPacks);
const opt=[c.color,c.size,pk?`Pack de ${pk.qty}`:''].filter(Boolean).join(' · ');
return{key:c.key,pid:p.id,p,qty,want:c.qty,sel:c.sel!==false,color:c.color||'',size:c.size||'',pack:c.pack,price:pk?+pk.price:+p.price||0,units:qty*per,opt,name:p.name+(opt?` (${opt})`:''),out:maxPacks<1}}).filter(Boolean)}
function cartTotals(onlySel=true){const L=cartLines().filter(l=>l.qty>0&&(!onlySel||l.sel));const c=findCoupon(S.cartCoupon);return{L,...calcTotals(L,S.shop.delivery,c&&!c.err?c:null),c}}
const cartCount=()=>cartLines().reduce((a,l)=>a+l.qty,0);
function addCart(pid,qty=1,opts={}){const p=prod(pid);if(!p||!(p.stock>0)){toast('Produit épuisé');return false}
if((p.colors||[]).length&&!opts.color)opts.color=p.colors[0].name;if((p.sizes||[]).length&&!opts.size)opts.size=p.sizes[0];
const key=ckey(pid,opts.color,opts.size,opts.pack);const ex=S.cart.find(c=>c.key===key);
if(ex)ex.qty+=qty;else S.cart.push({key,pid,qty,color:opts.color||'',size:opts.size||'',pack:opts.pack??null,sel:true});
saveCart();render(true);toast(`${p.name} ajouté au panier`);return true}
function setCartQty(key,q){const c=S.cart.find(c=>c.key===key);if(!c)return;c.qty=q;if(c.qty<=0)S.cart=S.cart.filter(x=>x!==c);saveCart();render(true)}
function toggleFav(pid){const i=S.favs.indexOf(pid);if(i>=0)S.favs.splice(i,1);else S.favs.push(pid);lsSet('vt-favs',S.favs);render(true);toast(i>=0?'Retiré des favoris':'Ajouté aux favoris')}

/* ---------- stock et suivi ---------- */
async function applyStock(o,sign){for(const it of o.items||[]){const p=prod(it.pid);if(!p)continue;const u=it.units||it.qty;
await w('products/'+p.id,{stock:Math.max(0,(p.stock||0)-sign*u),sold:Math.max(0,(p.sold||0)+sign*u)},'upd')}}
async function writeTrack(o){if(!o.token)return;const h=o.history||{};
try{await w('track/'+o.token,{number:o.number,status:o.status,history:h,total:o.total,items:(o.items||[]).map(i=>({name:i.name,qty:i.qty,price:i.price,pid:i.pid})),updatedAt:Date.now()},'set',true)}catch(_){}}
async function setStatus(o,st){const now=Date.now();const history={...(o.history||{new:o.createdAt})};if(st!=='new'||!history.new)history[st]=now;
if(st==='new'){for(const k of['confirmed','shipped','delivered','cancelled'])delete history[k]}
const patch={status:st,updatedAt:now,history};if(!o.token)patch.token=token();
try{if(st==='cancelled'&&o.stockApplied){await applyStock(o,-1);patch.stockApplied=false}
else if(st!=='cancelled'&&st!=='new'&&!o.stockApplied){await applyStock(o,1);patch.stockApplied=true}
if(st==='delivered'&&o.payment==='cod'&&o.payStatus!=='paid')patch.payStatus='paid';
if(patch.history.cancelled===undefined&&st!=='cancelled')delete patch.history.cancelled;
await w('orders/'+o.id,{...o,...patch,id:undefined},'set');await writeTrack({...o,...patch});toast('Statut : '+STATUS[st])}catch(_){}}
async function bumpCoupon(code){const c=S.coupons.find(c=>c.code===code);if(c)try{await w('coupons/'+c.id,{uses:(c.uses||0)+1},'upd',true)}catch(_){}}

/* ---------- textes de commande ---------- */
function orderText(o,forClient){const L=[`${forClient?'Bonjour '+(o.customer?.name||'')+',\n':''}Commande ${o.number} — ${S.shop.name}`];
for(const it of o.items||[])L.push(`• ${it.qty} × ${it.name} — ${money(it.qty*it.price)}`);
if(o.discount)L.push(`Réduction : −${money(o.discount)}`);L.push(`Livraison : ${o.delivery?money(o.delivery):'offerte'}`);L.push(`TOTAL : ${money(o.total)}`);
L.push(`Paiement : ${PAYM[o.payment]||o.payment}${o.payStatus==='paid'?' (payé)':''}`);if(forClient)L.push(`Statut : ${STATUS[o.status]}\nMerci pour votre confiance !`);return L.join('\n')}
