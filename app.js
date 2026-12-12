/* =========================================================
   Vitrine — navigation, rendu, événements et démarrage
   ========================================================= */
const STORE_ROUTES=['connexion','home','categories','offres','tout','recherche','panier','caisse','commandes','favoris','compte','aide'];
const ADMIN_VIEWS={'admin':aDash,'admin-commandes':aOrders,'admin-produits':aProducts,'admin-clients':aCustomers,'admin-coupons':aCoupons,'admin-categories':aCategories,'admin-bannieres':aBanners,'admin-avis':aReviews,'admin-parametres':aSettings};
let navCount=0,lastKey='';
function parseRoute(){const h=decodeURIComponent(location.hash.slice(1));
if(ADMIN_VIEWS[h])return S.admin?{r:h,arg:'',adm:true}:{r:'home',arg:''};
const m=h.match(/^(c|p|merci|suivi)-([A-Za-z0-9_.-]+)$/);if(m)return{r:m[1],arg:m[2]};
if(STORE_ROUTES.includes(h))return{r:h,arg:''};
return S.admin&&!h?{r:'admin',arg:'',adm:true}:{r:'home',arg:''}}
function storeView(){switch(S.route){case'home':return sHome();case'categories':return sCategories();case'c':case'offres':case'tout':case'recherche':return sList(S.route);
case'p':return sProduct(S.arg);case'panier':return sCart();case'caisse':return sCheckout();case'merci':return sTrack(S.arg,true);case'suivi':return sTrack(S.arg,false);
case'commandes':return sOrders();case'favoris':return sFavs();case'compte':return sAccount();case'aide':return sHelp();case'connexion':return sLogin();default:return sHome()}}

/* ---------- rendu ---------- */
function render(soft){const R=parseRoute();const key=R.r+'|'+R.arg+'|'+isMob();const same=key===lastKey;S.route=R.r;S.arg=R.arg;
const root=$('#root');
/* conserver la saisie et le défilement lors d'une mise à jour en direct */
let vals=null,focus=null,scr=null;
if(same){vals=[...root.querySelectorAll('input[id]:not([type=file]),textarea[id],select[id]')].map(i=>[i.id,i.type==='checkbox'||i.type==='radio'?i.checked:i.value,i.type]);
const r=[...root.querySelectorAll('input[name]')].filter(i=>i.type==='radio'&&i.checked).map(i=>[i.name,i.value]);vals.push(...r.map(([n,v])=>['@'+n,v,'radio-name']));
const a=document.activeElement;if(a&&a.id&&root.contains(a))focus={id:a.id,s:a.selectionStart};
scr=[...root.querySelectorAll('.prow,.mrow,.chips,.htrack,[data-gal]')].map(x=>x.scrollLeft)}
document.body.classList.toggle('is-admin',!!R.adm);
const html=R.adm?adminShell(ADMIN_VIEWS[R.r]()):storeView();if(html==='')return;
root.innerHTML=html;
if(vals)for(const[id,v,t]of vals){if(t==='radio-name'){const el=root.querySelector(`input[name="${CSS.escape(id.slice(1))}"][value="${CSS.escape(v)}"]`);if(el)el.checked=true;continue}
const el=document.getElementById(id);if(!el||el.type==='file')continue;if(t==='checkbox'||t==='radio')el.checked=v;else if(el.value!==v)el.value=v}
if(focus){const el=document.getElementById(focus.id);if(el){el.focus({preventScroll:true});try{el.setSelectionRange(focus.s,focus.s)}catch(_){}}}
if(scr){const xs=[...root.querySelectorAll('.prow,.mrow,.chips,.htrack,[data-gal]')];xs.forEach((x,i)=>{if(scr[i])x.scrollLeft=scr[i]})}
if(!same&&!soft)window.scrollTo(0,0);
lastKey=key;
if(R.r==='admin'){drawChart();const c=$('#chart');c&&chartRO.observe(c)}
if(!same||!S.heroBound){bindHero();S.heroBound=true}else if(!$('[data-hero]')?.dataset.bound){bindHero()}
$('[data-hero]')&&($('[data-hero]').dataset.bound=1);
bindGallery();tick();
if(!S.splashDone&&S.loaded.products===true){S.splashDone=true;splash()}
if(S.focusSearch&&R.r==='recherche'){S.focusSearch=false;const i=$('#sq');i&&i.focus()}}
window.addEventListener('hashchange',()=>{navCount++;close();render()});
let lastMob=isMob();window.addEventListener('resize',()=>{if(isMob()!==lastMob){lastMob=isMob();render(true)}});

/* ---------- clics ---------- */
document.addEventListener('click',ev=>{const t=ev.target.closest('button,a,tr,label');if(!t||t.closest('#layer'))return;const D=t.dataset;
/* boutique */
if(D.add){ev.preventDefault();addCart(D.add)}
else if(D.fav){ev.preventDefault();toggleFav(D.fav)}
else if('back' in D){if(navCount>0){ev.preventDefault();history.back()}}
else if(D.gi!=null){const g=$('[data-gal]');g&&g.scrollTo({left:+D.gi*g.clientWidth,behavior:'smooth'})}
else if(D.color!=null){S.pv.color=D.color;render(true)}
else if(D.size!=null){S.pv.size=D.size;render(true)}
else if(D.pack!=null){S.pv.pack=D.pack===''?null:+D.pack;S.pv.qty=1;render(true)}
else if(D.pvq){const p=prod(S.pv.id);const per=S.pv.pack!=null?(p?.packs||[])[S.pv.pack]?.qty||1:1;const max=Math.max(1,Math.floor((p?.stock||1)/per));S.pv.qty=Math.min(max,Math.max(1,S.pv.qty+ +D.pvq));render(true)}
else if('addp' in D||'buy' in D){const V=S.pv;if(addCart(V.id,V.qty,{color:V.color,size:V.size,pack:V.pack})&&'buy' in D){const k=ckey(V.id,V.color,V.size,V.pack);S.cart.forEach(c=>c.sel=c.key===k);saveCart();location.hash='caisse'}}
else if('share' in D){copy(location.href.split('#')[0]+'#p-'+S.arg)}
else if(D.sel){const c=S.cart.find(c=>c.key===D.sel);if(c){c.sel=!(c.sel!==false);saveCart();render(true)}}
else if('selall' in D){const all=S.cart.every(c=>c.sel!==false);S.cart.forEach(c=>c.sel=!all);saveCart();render(true)}
else if(D.cq){const c=S.cart.find(c=>c.key===D.cq);c&&setCartQty(D.cq,c.qty+ +D.d)}
else if(D.crm){const c=S.cart.find(x=>x.key===D.crm);const i=S.cart.indexOf(c);setCartQty(D.crm,0);toast('Article retiré',()=>{S.cart.splice(i,0,c);saveCart();render(true)})}
else if('clearcart' in D){confirmBox('Vider le panier ?','Tous les articles seront retirés.','Vider',()=>{S.cart=[];saveCart();render()})}
else if('cc' in D){S.cartCoupon=($('#cc')?.value||'').trim().toUpperCase();render(true);const c=findCoupon(S.cartCoupon);toast(!c?'Code retiré':c.err?c.err:'Code promo appliqué')}
else if('tocheckout' in D){location.hash='caisse'}
else if('editaddr' in D){S.editAddr=true;render(true)}
else if(D.useaddr!=null){const a=S.addresses[+D.useaddr];if(a){S.buyer={...a};lsSet('vt-buyer',S.buyer);render(true)}}
else if('place' in D){placeOrder(t)}
else if(D.copymsg){const m=S.mine.find(x=>x.token===D.copymsg);m&&copy(m.msg)}
else if('editme' in D)editMe();
else if('addrs' in D)addrSheet();
else if('coupons' in D)couponSheet();
else if('sheetsort' in D)sortSheet();
else if('sheetfilter' in D)filterSheet();
else if('reset' in D){S.lf={...S.lf,min:'',max:'',stock:false,promo:false};render()}
/* espace vendeur */
else if('amore' in D){ev.preventDefault();moreSheet()}
else if(D.period){S.period=+D.period;render(true)}
else if('neworder' in D)newOrder();
else if('import' in D)importOrder();
else if(D.order)orderDrawer(D.order);
else if(D.ofilter){S.ofilter=D.ofilter;render(true)}
else if(D.of){S.ofilter=D.of}
else if('newproduct' in D)productForm();
else if(D.editp)productForm(D.editp);
else if(D.stk){const p=prod(D.stk);if(p){const ns=Math.max(0,(p.stock||0)+ +D.d);if(ns!==(p.stock||0))w('products/'+p.id,{stock:ns},'upd').catch(()=>{})}}
else if(D.restock){const p=prod(D.restock);p&&w('products/'+p.id,{stock:(p.stock||0)+10},'upd').then(()=>toast(`Stock de ${p.name} : ${(p.stock||0)+10}`)).catch(()=>{})}
else if('newcust' in D)custForm();
else if(D.cust!=null&&t.tagName==='TR'){let list=customersAll();const q=S.cq.toLowerCase();if(q)list=list.filter(c=>[c.name,c.phone,c.city].join(' ').toLowerCase().includes(q));custDrawer(list[+D.cust])}
else if('newcoupon' in D)couponForm();
else if(D.coupon)couponForm(D.coupon);
else if('newcat' in D)catForm();
else if(D.editcat)catForm(D.editcat);
else if('newban' in D)banForm();
else if(D.editban)banForm(D.editban);
else if('newrev' in D)revForm();
else if(D.editrev)revForm(D.editrev);
else if('exportorders' in D)exportOrders();
else if('exportproducts' in D)exportProducts();
else if('exportcustomers' in D)exportCustomers();
else if('savesettings' in D)saveSettings();
else if('rmlogo' in D){w('config/shop',{...S.shop,logo:''}).then(()=>toast('Logo retiré')).catch(()=>{})}
});
/* les tiroirs ouverts gèrent leurs propres boutons ; les liens de commande dans un tiroir restent actifs */
document.addEventListener('click',ev=>{const t=ev.target.closest('#layer tr[data-order]');if(t)orderDrawer(t.dataset.order)});

/* ---------- saisie ---------- */
let qt;
document.addEventListener('input',ev=>{const id=ev.target.id;
if(id==='sq'){S.sq=ev.target.value;if(S.route==='recherche'){clearTimeout(qt);qt=setTimeout(()=>render(true),200)}}
else if(['oq','pq','cq'].includes(id)){S[id]=ev.target.value;clearTimeout(qt);qt=setTimeout(()=>render(true),200)}
else if(id==='lmin'||id==='lmax'){S.lf[id==='lmin'?'min':'max']=ev.target.value;clearTimeout(qt);qt=setTimeout(()=>render(true),400)}});
document.addEventListener('change',async ev=>{const t=ev.target,id=t.id;
if(id==='scat')S.lf.cat=t.value;
else if(id==='lsort'){S.lf.sort=t.value;render(true)}
else if(id==='lstock'||id==='lpromo'){S.lf[id==='lstock'?'stock':'promo']=t.checked;render(true)}
else if(t.name==='ck-pay')S.ckPay=t.value;
else if(id==='pcat'){S.pcat=t.value;render(true)}
else if(id==='pstock'){S.pstock=t.value;render(true)}
else if(id==='st-logo'){const f=t.files[0];if(!f)return;try{const x=await uploadImage(f,500);await w('config/shop',{...S.shop,logo:x});toast('Logo mis à jour')}catch(_){toast("Impossible d'envoyer le logo")}}});
document.addEventListener('submit',ev=>{const f=ev.target.closest('[data-search]');if(!f)return;ev.preventDefault();S.sq=f.querySelector('input')?.value||'';if(S.route==='recherche')render(true);else location.hash='recherche'});
document.addEventListener('click',ev=>{const a=ev.target.closest('a.msearch[href="#recherche"]');if(a)S.focusSearch=true});

/* ---------- démarrage ---------- */
async function start(){const use=n=>window.claude?.use?.(n).catch?.(()=>null)??Promise.resolve(null);
const user=await use('user');try{S.admin=!!(await user?.canEdit?.())}catch(_){S.admin=false}
S.db=await use('db');if(S.admin){S.dl=await use('downloads');S.assets=await use('assets')}
applyTheme();render();
if(!S.db){$('#root').insertAdjacentHTML('afterbegin','<div class="note warn" style="margin:12px">Connectez-vous à Claude pour charger la boutique.</div>');return}
const t=setTimeout(()=>{if(!S.shopLoaded){S.loaded.shop='late';render(true)}},10000);
S.db.doc('config/shop').onSnapshot(s=>{if(s.exists)S.shop={...DEFAULT_SHOP,...s.data()};if(!s.metadata.fromCache){clearTimeout(t);S.shopLoaded=true}applyTheme();render(true)},err=>{clearTimeout(t);console.warn(err)});
sub('products','products',(a,b)=>(b.createdAt||0)-(a.createdAt||0));
sub('categories','categoriesDb',(a,b)=>(a.order??0)-(b.order??0));
sub('banners','banners',(a,b)=>(a.order??0)-(b.order??0));
sub('reviews','reviews',(a,b)=>(b.createdAt||0)-(a.createdAt||0));
sub('coupons','coupons',(a,b)=>String(a.code).localeCompare(b.code));
if(S.admin){sub('orders','orders',(a,b)=>(b.createdAt||0)-(a.createdAt||0));sub('customers','customers',(a,b)=>String(a.name).localeCompare(b.name))}}
if(window.claude&&window.claude.use)start();else{let n=0;const iv=setInterval(()=>{if(window.claude&&window.claude.use||++n>40){clearInterval(iv);start()}},100)}
window.__S=S;
