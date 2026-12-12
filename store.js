/* =========================================================
   Vitrine — boutique client (ordinateur + mobile type app)
   ========================================================= */
const isMob=()=>matchMedia('(max-width:759px)').matches;
const logoMk=()=>`<span class="mk">${S.shop.logo?imgTag(S.shop.logo,S.shop.name):ic('shop')}</span>`;
const logoBlock=(small=true)=>`<a class="logo" href="#home">${logoMk()}<span><b>${e(S.shop.name)}</b>${small?`<small>${e(S.shop.slogan)}</small>`:''}</span></a>`;
const emptyBox=(icon,title,text,act='')=>`<div class="empty"><div class="ei">${ic(icon)}</div><b>${e(title)}</b>${e(text)}${act?`<div style="margin-top:16px">${act}</div>`:''}</div>`;

/* ---------- carte produit ---------- */
function pcard(p){const x=pImg(p),d=pct(p),r=rating(p.id),fav=S.favs.includes(p.id),out=!(p.stock>0);
const complex=(p.colors||[]).length>1||(p.sizes||[]).length>1||(p.packs||[]).length;
return`<div class="pc"><a class="im" href="#p-${e(p.id)}" aria-label="${e(p.name)}">${x?imgTag(x,p.name):ph(p.name)}${d?`<span class="disc">−${d}%</span>`:''}${out?'<span class="soldout">Épuisé</span>':''}</a>
<button class="fav ${fav?'on':''}" data-fav="${e(p.id)}" aria-label="${fav?'Retirer des':'Ajouter aux'} favoris">${ic('heart')}</button>
<div class="bd"><a class="nm" href="#p-${e(p.id)}">${e(p.name)}</a>${p.unit||p.category?`<span class="meta">${e(p.unit||p.category)}</span>`:''}
${r?`<span class="rt">${stars(r.avg)} (${r.n})</span>`:''}
<div><span class="pr">${money(p.price)}</span>${p.compare>p.price?`<span class="old">${money(p.compare)}</span>`:''}</div>
<div class="add">${out?`<button class="btn sm" disabled>Épuisé</button>`:complex?`<a class="btn sm out" href="#p-${e(p.id)}">Choisir</a>`:`<button class="btn sm pri" data-add="${e(p.id)}">${ic('plus')}Ajouter</button>`}</div></div></div>`}

/* ---------- en-tête / pied ---------- */
function dHeader(){const n=cartCount(),T=cartTotals(false);const cs=cats();const r=S.route;
const msg=S.shop.freeFrom?`Livraison offerte dès ${money(S.shop.freeFrom)}`:S.shop.delivery?`Livraison partout à ${e(S.shop.city)} · ${money(S.shop.delivery)}`:'Livraison offerte';
return`<div class="topbar"><div class="wrap"><span class="row" style="gap:6px">${ic('truck')}${msg}${S.shop.deliveryTime?` · ${e(S.shop.deliveryTime)}`:''}</span><span class="grow"></span>
<a href="#commandes">${ic('map')}Suivre ma commande</a>${S.shop.whatsapp?`<a href="https://wa.me/${e(waNum(S.shop.whatsapp))}" target="_blank" rel="noopener">${ic('wa')}${e(S.shop.whatsapp)}</a>`:''}${S.admin?`<a href="#admin">${ic('cog')}Espace vendeur</a>`:''}</div></div>
<header class="hdr"><div class="wrap">${logoBlock()}
<form class="sbar" data-search role="search"><select id="scat" aria-label="Catégorie"><option value="">Toutes catégories</option>${cs.map(c=>`<option value="${e(c.id)}" ${S.lf.cat===c.id?'selected':''}>${e(c.name)}</option>`).join('')}</select><input id="sq" type="search" placeholder="Rechercher un produit, une marque…" value="${e(S.sq)}" autocomplete="off"><button aria-label="Rechercher">${ic('search')}</button></form>
<nav class="hact"><a href="#compte">${ic('user')}<span>Mon compte<b>${e(S.buyer.name?S.buyer.name.split(' ')[0]:'Invité')}</b></span></a>
<a href="#favoris">${ic('heart')}${S.favs.length?`<em class="badge">${S.favs.length}</em>`:''}<span>Favoris<b>${S.favs.length}</b></span></a>
<a href="#panier">${ic('cart')}${n?`<em class="badge">${n}</em>`:''}<span>Panier<b>${money(T.sub)}</b></span></a></nav></div>
<nav class="cnav" aria-label="Catégories"><div class="wrap"><a class="all" href="#categories">${ic('menu')}Toutes les catégories</a>${cs.slice(0,8).map(c=>`<a href="#c-${e(c.id)}" class="${r==='c'&&S.arg===c.id?'on':''}">${e(c.name)}</a>`).join('')}<a class="hot" href="#offres">${ic('bolt')}Offres du jour</a></div></nav></header>`}
function dFooter(){const cs=cats().slice(0,6);const y=new Date().getFullYear();
return`<footer class="ft"><div class="wrap"><div class="cols"><div>${logoBlock()}<p style="margin-top:14px;max-width:36ch">${e(S.shop.about||S.shop.slogan)}</p>
${S.shop.address||S.shop.city?`<p class="row" style="gap:8px">${ic('map')}${e([S.shop.address,S.shop.city].filter(Boolean).join(', '))}</p>`:''}${S.shop.hours?`<p class="row" style="gap:8px">${ic('clock')}${e(S.shop.hours)}</p>`:''}</div>
<div><h4>Boutique</h4>${cs.map(c=>`<a href="#c-${e(c.id)}">${e(c.name)}</a>`).join('')}<a href="#offres">Offres du jour</a><a href="#tout">Tous les produits</a></div>
<div><h4>Aide</h4><a href="#commandes">Suivre ma commande</a><a href="#aide">Livraison et paiement</a><a href="#compte">Mon compte</a><a href="#favoris">Mes favoris</a>${window.__host?'<a href="#connexion">Espace vendeur</a>':''}</div>
<div><h4>Nous contacter</h4>${S.shop.whatsapp?`<a href="https://wa.me/${e(waNum(S.shop.whatsapp))}" target="_blank" rel="noopener">WhatsApp : ${e(S.shop.whatsapp)}</a>`:''}${S.shop.phone?`<a href="#aide">Mobile Money : ${e(S.shop.phone)}</a>`:''}${S.shop.email?`<a href="#aide">${e(S.shop.email)}</a>`:''}
<h4 style="margin-top:16px">Paiements acceptés</h4><div class="pays">${(S.shop.payments||[]).map(payBadge).join('')}</div></div></div>
<div class="bot"><span>© ${y} ${e(S.shop.name)}. Tous droits réservés.</span><span>Paiement à la réception ou par Mobile Money</span></div></div></footer>`}
function tabbar(){const n=cartCount(),r=S.route;const T=[['home','Accueil','home'],['categories','Catégories','grid'],['panier','Panier','cart'],['favoris','Favoris','heart'],['compte','Compte','user']];
const on=k=>k===r||(k==='categories'&&['c','offres','tout','recherche'].includes(r))||(k==='compte'&&['commandes','suivi','aide'].includes(r));
return`<nav class="tabbar" aria-label="Navigation">${T.map(([k,l,i])=>`<a href="#${k}" class="${on(k)?'on':''}">${ic(i)}${l}${k==='panier'&&n?`<em class="badge">${n}</em>`:k==='favoris'&&S.favs.length?`<em class="badge">${S.favs.length}</em>`:''}</a>`).join('')}</nav>`}
const mbar=(title,back='#home',act='')=>`<div class="mbar"><a class="btn ic" href="${back}" data-back aria-label="Retour">${ic('back')}</a><h1>${e(title)}</h1>${act||'<span class="sp"></span>'}</div>`;
const cartBtn=()=>{const n=cartCount();return`<a class="btn ic" href="#panier" aria-label="Panier">${ic('cart')}${n?`<em class="badge">${n}</em>`:''}</a>`};
function shell(desk,mob,o={}){if(isMob())return`<div class="mobile-page ${o.white?'white':''}">${mob}</div>${o.noTabs?'':tabbar()}${o.foot||''}`;return dHeader()+`<main class="store"><div class="wrap">${desk}</div></main>`+dFooter()}

/* ---------- héro (bannières) ---------- */
function heroSlides(place='hero'){const B=S.banners.filter(b=>b.active!==false&&(b.place||'hero')===place).sort((a,b)=>(a.order??0)-(b.order??0));return B}
const target=b=>b.target?'#'+b.target:'#tout';
function slideHTML(b,i,mob){const dark=b.text==='light';return`<div class="slide" style="${b.bg?`--sbg:${e(b.bg)};`:''}${dark?'--sfg:#fff;--sacc:#fff':''}">
<div class="tx">${i===0&&!mob?`<h1>${e(b.title)}</h1>`:`<h2>${e(b.title)}</h2>`}${b.subtitle?`<p>${e(b.subtitle)}</p>`:''}<a class="btn ${dark?'':'pri'}" href="${e(target(b))}" ${dark?'style="background:#fff;color:#111;border-color:#fff"':''}>${e(b.cta||'Acheter maintenant')}${ic('chev')}</a></div>
${b.img?`<div class="art">${imgTag(b.img,b.title)}</div>`:''}${b.badge?`<div class="stamp">${e(b.badge)}</div>`:''}</div>`}
function defaultSlide(mob){const v=visible();const imgs=v.filter(p=>pImg(p)).slice(0,3);const best=v.filter(dealOn)[0]||v.filter(p=>pct(p))[0];
return`<div class="slide"><div class="tx">${mob?`<h2>${e(S.shop.name)}</h2>`:`<h1>Bienvenue chez <em>${e(S.shop.name)}</em></h1>`}<p>${e(S.shop.slogan)}</p><a class="btn pri" href="#tout">Découvrir la boutique${ic('chev')}</a></div>
${imgs.length>=2?`<div class="mosaic">${imgs.map(p=>`<div>${imgTag(pImg(p),p.name)}</div>`).join('')}</div>`:imgs.length?`<div class="art">${imgTag(pImg(imgs[0]),imgs[0].name)}</div>`:`<div class="bigart">${ic('shop')}</div>`}
${best&&pct(best)?`<div class="stamp">Jusqu'à −${Math.max(...v.map(pct))}%</div>`:''}</div>`}
function hero(mob){const B=heroSlides();const slides=B.length?B.map((b,i)=>slideHTML(b,i,mob)).join(''):defaultSlide(mob);const n=Math.max(1,B.length);
return`<section class="hero ${mob?'mhero':''}" data-hero><div class="htrack" tabindex="0" aria-label="Bannières">${slides}</div>${n>1?`${mob?'':`<button class="harr l" data-hnav="-1" aria-label="Précédent">${ic('back')}</button><button class="harr r" data-hnav="1" aria-label="Suivant">${ic('chev')}</button>`}<div class="hdots">${B.map((_,i)=>`<button data-hdot="${i}" class="${i===0?'on':''}" aria-label="Bannière ${i+1}"></button>`).join('')}</div>`:''}</section>`}
function promos(){const P=heroSlides('promo');if(!P.length)return'';return`<section class="sec promos">${P.slice(0,4).map(b=>`<a class="promo" href="${e(target(b))}" style="${b.bg?`--pbg:${e(b.bg)};`:''}--pfg:${b.text==='dark'?'#111':'#fff'}"><div class="tx"><h3>${e(b.title)}</h3>${b.subtitle?`<p>${e(b.subtitle)}</p>`:''}<span class="btn sm">${e(b.cta||'Voir')}${ic('chev')}</span></div>${b.img?`<div class="art">${imgTag(b.img,b.title)}</div>`:''}${b.badge?`<span class="stamp">${e(b.badge)}</span>`:''}</a>`).join('')}</section>`}
function dealsList(){const v=visible();return v.filter(p=>dealOn(p)||pct(p)).sort((a,b)=>(dealOn(b)-dealOn(a))||pct(b)-pct(a))}
function dealEnd(){const t=visible().filter(dealOn).map(p=>new Date(p.dealUntil).getTime()).sort((a,b)=>a-b)[0];return t||null}
const cdHTML=t=>t?`<span class="cd">${ic('clock')}<span data-until="${t}">--:--:--</span></span>`:'';
function bestSellers(){return[...visible()].sort((a,b)=>(b.sold||0)-(a.sold||0)||(b.createdAt||0)-(a.createdAt||0))}
function features(){const F=[['truck','Livraison rapide',S.shop.deliveryTime?`En ${S.shop.deliveryTime}`:`Partout à ${S.shop.city}`]];
if((S.shop.payments||[]).some(k=>['om','mtn','moov','wave'].includes(k)))F.push(['phone','Mobile Money',(S.shop.payments||[]).filter(k=>['om','mtn','moov','wave'].includes(k)).map(k=>PAYM[k]).join(', ')]);
if((S.shop.payments||[]).includes('cod'))F.push(['cash','Paiement à la livraison','Payez à la réception']);
F.push(['wa','Service client',S.shop.whatsapp?'Sur WhatsApp':'Réponse rapide']);if(F.length<4)F.push(['shield','Commande suivie','Suivez chaque étape']);
return`<section class="sec feats">${F.slice(0,4).map(([i,t,s])=>`<div class="feat"><i>${ic(i)}</i><div><b>${e(t)}</b><span>${e(s)}</span></div></div>`).join('')}</section>`}
function reviewsSec(){const R=S.reviews.filter(r=>r.active!==false).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,6);if(!R.length)return'';const all=rating();
return`<section class="sec"><div class="sh"><h2>Ce que disent nos clients</h2><span class="rt row" style="gap:6px">${stars(all.avg)} <b>${all.avg.toFixed(1)}</b><span class="muted small">(${all.n} avis)</span></span></div><div class="revs">${R.map(revCard).join('')}</div></section>`}
function revCard(r){const p=prod(r.pid);return`<div class="rev">${stars(+r.rating||0)}<p style="margin-top:10px">${e(r.text)}</p>${p?`<a class="small muted" href="#p-${e(p.id)}">À propos de : ${e(p.name)}</a>`:''}<div class="who"><span class="av" style="background:${hue(r.name)}">${e(ini(r.name))}</span><div><b>${e(r.name)}</b><div class="small muted">${e(r.city||'')}${r.createdAt?` · ${dfmt(r.createdAt)}`:''}</div></div></div></div>`}
function community(){const link=S.shop.community&&/^https:\/\//.test(S.shop.community)?S.shop.community:S.shop.whatsapp?`https://wa.me/${waNum(S.shop.whatsapp)}?text=${encodeURIComponent('Bonjour, je souhaite recevoir vos nouveautés et promotions.')}`:'';if(!link)return'';
return`<section class="sec comm"><i>${ic('wa')}</i><div><h3>Rejoignez la communauté ${e(S.shop.name)}</h3><p>Nouveautés, promotions et offres réservées aux membres, directement sur WhatsApp.</p></div><a class="btn" href="${e(link)}" target="_blank" rel="noopener">${ic('wa')}Rejoindre</a></section>`}

/* ---------- ACCUEIL ---------- */
function sHome(){const v=visible(),cs=cats(),D=dealsList(),end=dealEnd(),B=bestSellers();const rec=[...v].sort((a,b)=>(b.featured?1:0)-(a.featured?1:0)||(b.createdAt||0)-(a.createdAt||0));
const catCount=c=>v.filter(p=>p.category===c.name).length;
const none=!v.length&&S.loaded.products===true?emptyBox('shop','La boutique ouvre bientôt','Nos produits arrivent très vite. Revenez nous voir !'):'';
const desk=`${hero(false)}
<div class="trust"><span><i>${ic('truck')}</i>Livraison ${S.shop.deliveryTime?'en '+e(S.shop.deliveryTime):'rapide'}</span><span><i>${ic('shield')}</i>Paiement sécurisé</span><span><i>${ic('cash')}</i>${(S.shop.payments||[]).includes('cod')?'Payez à la livraison':'Mobile Money accepté'}</span></div>
${loadingNote('products')}${none}
${cs.length&&v.length?`<section class="sec"><div class="sh"><h2>Acheter par catégorie</h2><a class="more" href="#categories">Tout voir${ic('chev')}</a></div><div class="ccirc">${cs.map(c=>`<a href="#c-${e(c.id)}"><span class="cc">${catImg(c)?imgTag(catImg(c),c.name):ph(c.name)}</span><span>${e(c.name)}<small>${catCount(c)} produit${catCount(c)>1?'s':''}</small></span></a>`).join('')}</div></section>`:''}
${promos()}
${D.length?`<section class="sec"><div class="sh"><h2>Offres du jour</h2>${cdHTML(end)}<a class="more" href="#offres">Tout voir${ic('chev')}</a></div><div class="prow">${D.slice(0,12).map(pcard).join('')}</div></section>`:''}
${v.length?`<section class="sec split"><div><div class="sh"><h2>Recommandé pour vous</h2><a class="more" href="#tout">Tout voir${ic('chev')}</a></div><div class="pgrid">${rec.slice(0,10).map(pcard).join('')}</div></div>
<aside><div class="sh"><h2>Meilleures ventes</h2></div><div class="best">${B.slice(0,6).map((p,i)=>`<a class="it" href="#p-${e(p.id)}"><span class="rk">${i+1}</span>${thumb(p,56)}<span><span class="nm">${e(p.name)}</span><br><span class="pr" style="font-size:15px">${money(p.price)}</span></span>${p.stock>0?`<button class="btn sm ic pri" data-add="${e(p.id)}" aria-label="Ajouter ${e(p.name)}">${ic('plus')}</button>`:''}</a>`).join('')}</div></aside></section>`:''}
${features()}${reviewsSec()}${community()}`;
const n=cartCount();
const mob=`<div class="mtop"><div class="r1">${logoBlock(true)}<div class="ib"><a class="ibtn" href="#commandes" aria-label="Mes commandes">${ic('orders')}</a><a class="ibtn" href="#panier" aria-label="Panier">${ic('cart')}${n?`<em class="badge">${n}</em>`:''}</a></div></div>
<a class="msearch" href="#recherche">${ic('search')}Rechercher un produit…</a></div>
${hero(true)}${loadingNote('products')}${none}
${cs.length&&v.length?`<div class="mcats">${cs.slice(0,7).map(c=>`<a href="#c-${e(c.id)}"><span class="cc">${catImg(c)?imgTag(catImg(c),c.name):ph(c.name)}</span>${e(c.name)}</a>`).join('')}<a href="#categories"><span class="cc">${ic('grid')}</span>Tout voir</a></div>`:''}
${D.length?`<section class="msec"><div class="sh mpad" style="padding-block:0"><h2>Ventes flash</h2>${cdHTML(end)}<a class="more" href="#offres">Tout${ic('chev')}</a></div><div class="mrow">${D.slice(0,10).map(pcard).join('')}</div></section>`:''}
${heroSlides('promo').length?`<div class="mpad" style="padding-bottom:0">${promos().replace('class="sec promos"','class="promos"')}</div>`:''}
${v.length?`<section class="msec mpad" style="padding-top:0"><div class="sh"><h2>Recommandé pour vous</h2><a class="more" href="#tout">Tout${ic('chev')}</a></div><div class="mgrid">${rec.slice(0,12).map(pcard).join('')}</div></section>`:''}
${reviewsSec()?`<div class="mpad">${reviewsSec()}</div>`:''}${community()?`<div class="mpad">${community()}</div>`:''}`;
return shell(desk,mob)}

/* ---------- CATÉGORIES ---------- */
function sCategories(){const cs=cats(),v=visible();const cnt=c=>v.filter(p=>p.category===c.name).length;
const tiles=`<div class="mgrid" style="grid-template-columns:repeat(auto-fill,minmax(${isMob()?'140px':'210px'},1fr))">${cs.map(c=>`<a class="pc" href="#c-${e(c.id)}" style="text-decoration:none"><span class="im" style="aspect-ratio:4/3">${catImg(c)?imgTag(catImg(c),c.name):ph(c.name)}</span><span class="bd"><b>${e(c.name)}</b><span class="meta">${cnt(c)} produit${cnt(c)>1?'s':''}</span></span></a>`).join('')}</div>`;
const chips=`<div class="chips"><a class="on" href="#categories">Toutes</a>${cs.map(c=>`<a href="#c-${e(c.id)}">${e(c.name)}</a>`).join('')}<a href="#offres">${ic('bolt')}Offres</a></div>`;
const body=cs.length?tiles:emptyBox('grid','Aucune catégorie','Les catégories de la boutique apparaîtront ici.');
return shell(`<div class="crumbs"><a href="#home">Accueil</a>›<span>Catégories</span></div><div class="lhead"><h1>Toutes les catégories</h1></div>${body}`,
mbar('Catégories','#home',`<a class="btn ic" href="#recherche" aria-label="Rechercher">${ic('search')}</a>`)+`<div class="mpad">${chips}${body}</div>`)}

/* ---------- LISTE / RECHERCHE ---------- */
function listItems(kind){const v=visible();const q=S.sq.trim().toLowerCase();const L=S.lf;let list=v,title='Tous les produits',crumb='Produits';
if(kind==='c'){const c=catById(S.arg);title=c?.name||'Catégorie';list=v.filter(p=>p.category===c?.name)}
if(kind==='offres'){title='Offres du jour';list=dealsList()}
if(kind==='recherche'){title=q?`Résultats pour « ${S.sq.trim()} »`:'Rechercher';if(L.cat){const c=catById(L.cat);if(c)list=list.filter(p=>p.category===c.name)}}
if(q)list=list.filter(p=>[p.name,p.desc,p.category,p.sku,p.unit,...(p.highlights||[])].join(' ').toLowerCase().includes(q));
if(L.min!=='')list=list.filter(p=>p.price>=+L.min);if(L.max!=='')list=list.filter(p=>p.price<=+L.max);
if(L.stock)list=list.filter(p=>p.stock>0);if(L.promo)list=list.filter(p=>pct(p)||dealOn(p));
const so={pop:(a,b)=>(b.sold||0)-(a.sold||0),new:(a,b)=>(b.createdAt||0)-(a.createdAt||0),asc:(a,b)=>a.price-b.price,desc:(a,b)=>b.price-a.price,promo:(a,b)=>pct(b)-pct(a),note:(a,b)=>(rating(b.id)?.avg||0)-(rating(a.id)?.avg||0)}[L.sort];
if(so&&kind!=='offres')list=[...list].sort(so);return{list,title}}
const SORTS={pop:'Populaires',new:'Nouveautés',asc:'Prix croissant',desc:'Prix décroissant',promo:'Meilleures remises',note:'Mieux notés'};
function sList(kind){const{list,title}=listItems(kind);const cs=cats(),v=visible();const L=S.lf;
const grid=list.length?`<div class="${isMob()?'mgrid':'pgrid'}">${list.map(pcard).join('')}</div>`:emptyBox('search','Aucun produit trouvé',S.sq?'Essayez un autre mot ou retirez des filtres.':'Revenez bientôt, de nouveaux produits arrivent.',(L.min||L.max||L.stock||L.promo)?`<button class="btn" data-reset>Effacer les filtres</button>`:'');
const sortSel=`<select class="inp" id="lsort" style="width:auto" aria-label="Trier">${Object.entries(SORTS).map(([k,l])=>`<option value="${k}" ${L.sort===k?'selected':''}>${l}</option>`).join('')}</select>`;
const end=kind==='offres'?dealEnd():null;
const filt=`<aside class="filters"><h3>Catégories</h3><a href="#tout" class="${kind==='tout'?'on':''}">Tout<span>${v.length}</span></a>${cs.map(c=>`<a href="#c-${e(c.id)}" class="${kind==='c'&&S.arg===c.id?'on':''}">${e(c.name)}<span>${v.filter(p=>p.category===c.name).length}</span></a>`).join('')}<a href="#offres" class="${kind==='offres'?'on':''}">Offres du jour<span>${dealsList().length}</span></a>
<h3>Prix (${e(S.shop.currency)})</h3><div class="f2" style="gap:8px"><input class="inp" id="lmin" type="number" inputmode="numeric" placeholder="Min" value="${e(L.min)}"><input class="inp" id="lmax" type="number" inputmode="numeric" placeholder="Max" value="${e(L.max)}"></div>
<h3>Disponibilité</h3><label class="chk"><input type="checkbox" id="lstock" ${L.stock?'checked':''}>En stock uniquement</label><label class="chk"><input type="checkbox" id="lpromo" ${L.promo?'checked':''}>En promotion</label></aside>`;
const desk=`<div class="crumbs"><a href="#home">Accueil</a>›<a href="#categories">Catégories</a>›<span>${e(title)}</span></div>
<div class="lhead"><div class="grow"><h1>${e(title)}</h1><div class="muted">${list.length} produit${list.length>1?'s':''}</div></div>${end?cdHTML(end):''}${kind!=='offres'?sortSel:''}</div>
<div class="lay">${filt}<div>${grid}</div></div>`;
const searchBox=kind==='recherche'?`<form class="msearch" data-search style="border:1px solid var(--line);margin-bottom:12px">${ic('search')}<input id="sq" type="search" placeholder="Rechercher un produit…" value="${e(S.sq)}" autocomplete="off" ${S.focusSearch?'autofocus':''}></form>`:'';
const mchips=`<div class="chips">${kind!=='offres'?`<button data-sheetsort>${ic('down')}${SORTS[L.sort]}</button>`:''}<button data-sheetfilter class="${L.min||L.max||L.stock||L.promo?'on':''}">${ic('filter')}Filtres</button>${cs.map(c=>`<a href="#c-${e(c.id)}" class="${kind==='c'&&S.arg===c.id?'on':''}">${e(c.name)}</a>`).join('')}</div>`;
const mob=mbar(kind==='recherche'?'Rechercher':title,kind==='c'?'#categories':'#home',cartBtn())+`<div class="mpad">${searchBox}${mchips}${end?`<div class="dealbar">${ic('bolt')}Se termine dans ${cdHTML(end)}</div>`:''}<div class="muted small" style="margin-bottom:10px">${list.length} produit${list.length>1?'s':''}</div>${grid}</div>`;
return shell(desk,mob)}
function filterSheet(){const L=S.lf;const s=open(`<div class="dh"><h2>Filtres</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div>
<div class="f"><label>Prix (${e(S.shop.currency)})</label><div class="f2" style="grid-template-columns:1fr 1fr"><input class="inp" id="fmin" type="number" inputmode="numeric" placeholder="Min" value="${e(L.min)}"><input class="inp" id="fmax" type="number" inputmode="numeric" placeholder="Max" value="${e(L.max)}"></div></div>
<label class="chk"><input type="checkbox" id="fstock" ${L.stock?'checked':''}>En stock uniquement</label><label class="chk"><input type="checkbox" id="fpromo" ${L.promo?'checked':''}>En promotion</label>
<div class="row" style="margin-top:16px"><button class="btn grow" data-freset>Effacer</button><button class="btn pri grow" data-fapply>Appliquer</button></div>`,'sheet',true);
s.querySelector('[data-fapply]').onclick=()=>{S.lf={...S.lf,min:s.querySelector('#fmin').value,max:s.querySelector('#fmax').value,stock:s.querySelector('#fstock').checked,promo:s.querySelector('#fpromo').checked};close();render()};
s.querySelector('[data-freset]').onclick=()=>{S.lf={...S.lf,min:'',max:'',stock:false,promo:false};close();render()}}
function sortSheet(){const s=open(`<div class="dh"><h2>Trier par</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div><div class="payl">${Object.entries(SORTS).map(([k,l])=>`<label><input type="radio" name="srt" value="${k}" ${S.lf.sort===k?'checked':''}>${l}</label>`).join('')}</div>`,'sheet',true);
s.querySelectorAll('[name=srt]').forEach(r=>r.onchange=()=>{S.lf.sort=r.value;close();render()})}

/* ---------- FICHE PRODUIT ---------- */
function sProduct(id){const p=prod(id);
if(!p||p.active===false){if(!S.loaded.products)return shell('<div class="empty">Chargement…</div>',mbar('Produit')+'<div class="empty">Chargement…</div>');
return shell(emptyBox('search','Produit introuvable','Ce produit n’est plus disponible.',`<a class="btn pri" href="#tout">Voir les produits</a>`),mbar('Produit')+emptyBox('search','Produit introuvable','Ce produit n’est plus disponible.',`<a class="btn pri" href="#tout">Voir les produits</a>`))}
if(S.pv.id!==id)S.pv={id,color:(p.colors||[])[0]?.name||'',size:(p.sizes||[])[0]||'',pack:(p.packs||[]).length?null:null,qty:1,gi:0};
const V=S.pv,imgs=pImgs(p),r=rating(p.id),d=pct(p),fav=S.favs.includes(p.id),out=!(p.stock>0),cat=cats().find(c=>c.name===p.category);
const packs=p.packs||[];const pk=V.pack!=null?packs[V.pack]:null;
const unitPrice=pk?+pk.price:+p.price;
const sim=visible().filter(x=>x.id!==p.id&&x.category===p.category).slice(0,10);const sim2=sim.length?sim:bestSellers().filter(x=>x.id!==p.id).slice(0,10);
const R=S.reviews.filter(x=>x.active!==false&&x.pid===p.id).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
const gal=`<div class="gmain"><div class="gtrack" data-gal>${imgs.length?imgs.map(x=>imgTag(x,p.name)).join(''):ph(p.name)}</div>${imgs.length>1?`<span class="gcount" data-gcount>${(V.gi||0)+1}/${imgs.length}</span>`:''}${d&&!isMob()?`<span class="disc" style="position:absolute;top:14px;left:14px;background:var(--deal);color:#fff;font-weight:800;padding:4px 10px;border-radius:9px">−${d}%</span>`:''}</div>`;
const thumbs=imgs.length>1?`<div class="gthumbs">${imgs.map((x,i)=>`<button data-gi="${i}" class="${i===(V.gi||0)?'on':''}" aria-label="Photo ${i+1}">${imgTag(x,'')}</button>`).join('')}</div>`:'';
const stockTxt=out?'<span class="low">Épuisé</span>':p.stock<=(p.lowStock??5)?`<span class="low">Plus que ${p.stock} en stock</span>`:'<span style="color:var(--ok);font-weight:700">En stock</span>';
const opts=`${(p.colors||[]).length?`<div class="opt"><span class="lbl">Couleur : <span>${e(V.color)}</span></span><div class="sw">${p.colors.map(c=>`<button data-color="${e(c.name)}" class="${V.color===c.name?'on':''}" aria-label="${e(c.name)}" title="${e(c.name)}"><i style="--c:${e(c.hex||'#ccc')}"></i></button>`).join('')}</div></div>`:''}
${(p.sizes||[]).length?`<div class="opt"><span class="lbl">Taille : <span>${e(V.size)}</span></span><div class="sz">${p.sizes.map(s=>`<button data-size="${e(s)}" class="${V.size===s?'on':''}">${e(s)}</button>`).join('')}</div></div>`:''}
${packs.length?`<div class="opt"><span class="lbl">Choisissez votre offre</span><div class="packs"><button class="pack ${V.pack==null?'on':''}" data-pack=""><span class="rd"></span><span><b>À l'unité</b><small>1 article</small></span><span class="pp">${money(p.price)}</span></button>
${packs.map((k,i)=>{const save=Math.max(0,p.price*k.qty-k.price);const best=i===packs.length-1&&packs.length>1;return`<button class="pack ${V.pack===i?'on':''}" data-pack="${i}">${k.label||best?`<span class="flag">${e(k.label||'Meilleure offre')}</span>`:''}<span class="rd"></span><span><b>Pack de ${e(k.qty)}</b><small>${money(k.price/k.qty)} l'unité${save?` · vous économisez ${money(save)}`:''}</small></span><span class="pp">${money(k.price)}${save?`<s>${money(p.price*k.qty)}</s>`:''}</span></button>`}).join('')}</div></div>`:''}`;
const hl=(p.highlights||[]).filter(Boolean);
const assur=`<div class="assur"><div><i>${ic('truck')}</i>Livraison ${e(S.shop.deliveryTime||'rapide')}</div><div><i>${ic('shield')}</i>Paiement sécurisé</div><div><i>${ic('cash')}</i>${(S.shop.payments||[]).includes('cod')?'Payez à la livraison':'Mobile Money'}</div></div>`;
const reviewsBlock=`<div class="tabsec"><h2 style="font-size:24px;margin-bottom:14px">Avis clients</h2>${r?`<div class="rsum"><span class="big">${r.avg.toFixed(1)}</span><div>${stars(r.avg,'lg')}<div class="muted">${r.n} avis vérifiés par la boutique</div></div></div><div class="revs">${R.slice(0,6).map(revCard).join('')}</div>`:'<p class="muted">Pas encore d’avis sur ce produit.</p>'}</div>`;
const dealBar=dealOn(p)?`<div class="dealbar">${ic('bolt')}Offre limitée${cdHTML(new Date(p.dealUntil).getTime())}</div>`:'';
const info=`${cat?`<a class="small b" style="color:var(--brand);text-decoration:none" href="#c-${e(cat.id)}">${e(cat.name)}</a>`:''}<h1>${e(p.name)}</h1>
<div class="rline">${r?`${stars(r.avg)} <b style="color:var(--ink)">${r.avg.toFixed(1)}</b> (${r.n} avis) ·`:''} ${p.sold?`${p.sold} vendu${p.sold>1?'s':''} ·`:''} ${stockTxt}</div>
<div class="price-l"><span class="pr">${money(unitPrice)}</span>${!pk&&p.compare>p.price?`<span class="old">${money(p.compare)}</span><span class="offtag">−${d}%</span>`:''}${p.unit?`<span class="muted">/ ${e(p.unit)}</span>`:''}</div>
${dealBar}${p.short?`<p class="muted">${e(p.short)}</p>`:''}
${hl.length?`<ul class="hl">${hl.map(h=>`<li><i>${ic('check')}</i>${e(h)}</li>`).join('')}</ul>`:''}${opts}`;
const desk=`<div class="crumbs"><a href="#home">Accueil</a>›${cat?`<a href="#c-${e(cat.id)}">${e(cat.name)}</a>›`:''}<span>${e(p.name)}</span></div>
<div class="pdp"><div class="gal">${gal}${thumbs}</div><div class="pinfo">${info}
${out?'':`<div class="opt"><span class="lbl">Quantité</span><div class="row"><div class="qty"><button data-pvq="-1" aria-label="Moins">${ic('minus')}</button><span>${V.qty}</span><button data-pvq="1" aria-label="Plus">${ic('plus')}</button></div><span class="muted small">Total : <b style="color:var(--ink)">${money(unitPrice*V.qty)}</b></span></div></div>`}
<div class="buy">${out?`<button class="btn full" disabled>Produit épuisé</button>`:`<button class="btn out" data-addp>${ic('cart')}Ajouter au panier</button><button class="btn pri" data-buy>Commander maintenant</button>`}<button class="btn ic ${fav?'':'ghost'}" data-fav="${e(p.id)}" aria-label="Favori" style="${fav?'color:var(--deal)':''}">${ic('heart')}</button></div>
${S.shop.whatsapp?`<a class="btn ghost full" style="margin-top:8px;color:var(--ok)" target="_blank" rel="noopener" href="https://wa.me/${e(waNum(S.shop.whatsapp))}?text=${encodeURIComponent('Bonjour, je suis intéressé(e) par : '+p.name+' ('+money(p.price)+')')}">${ic('wa')}Poser une question sur WhatsApp</a>`:''}
${assur}</div></div>
${p.desc?`<div class="tabsec"><h2 style="font-size:24px;margin-bottom:12px">Description</h2><div class="desc">${e(p.desc)}</div></div>`:''}
${reviewsBlock}
${sim2.length?`<section class="sec"><div class="sh"><h2>Vous aimerez aussi</h2></div><div class="prow">${sim2.map(pcard).join('')}</div></section>`:''}`;
const n=cartCount();
const mob=`<div class="mpdp"><div style="position:relative">${gal}<div class="gtop"><a class="btn ic" href="#home" data-back aria-label="Retour">${ic('back')}</a><span class="grow"></span><button class="btn ic" data-share aria-label="Partager">${ic('share')}</button><a class="btn ic" href="#panier" aria-label="Panier">${ic('cart')}${n?`<em class="badge">${n}</em>`:''}</a></div></div>
${dealOn(p)?`<div class="dealstrip">${ic('bolt')}Offre spéciale ${d?`−${d}%`:''}${cdHTML(new Date(p.dealUntil).getTime())}</div>`:''}
<div class="pinfo">${info.replace(dealBar,'')}${out?'':`<div class="opt"><span class="lbl">Quantité</span><div class="qty"><button data-pvq="-1" aria-label="Moins">${ic('minus')}</button><span>${V.qty}</span><button data-pvq="1" aria-label="Plus">${ic('plus')}</button></div></div>`}${assur}</div>
${p.desc?`<div class="mblock"><h2 style="font-size:19px;margin-bottom:8px">Description</h2><div class="desc">${e(p.desc)}</div></div>`:''}
<div class="mblock">${reviewsBlock.replace('class="tabsec"','').replace('font-size:24px','font-size:19px')}</div>
${sim2.length?`<div class="mblock" style="padding-inline:0"><div class="sh mpad" style="padding-block:0"><h2 style="font-size:19px">Vous aimerez aussi</h2></div><div class="mrow">${sim2.map(pcard).join('')}</div></div>`:''}<div style="height:20px"></div></div>`;
const foot=`<div class="mfoot"><button class="btn ic ${fav?'':''}" data-fav="${e(p.id)}" aria-label="Favori" style="${fav?'color:var(--deal)':''}">${ic('heart')}</button>${out?`<button class="btn" disabled>Épuisé</button>`:`<button class="btn out" data-addp>Ajouter au panier</button><button class="btn deal" data-buy>Acheter</button>`}</div>`;
return shell(desk,mob,{noTabs:true,white:true,foot})}

/* ---------- PANIER ---------- */
function sCart(){const all=cartLines();const T=cartTotals(true);const selN=T.L.reduce((a,l)=>a+l.qty,0);
const lines=all.map(l=>`<div class="cl"><input type="checkbox" class="cbx" data-sel="${e(l.key)}" ${l.sel?'checked':''} aria-label="Sélectionner ${e(l.p.name)}"><a href="#p-${e(l.pid)}">${thumb(l.p,isMob()?72:84)}</a>
<div><a class="nm" href="#p-${e(l.pid)}">${e(l.p.name)}</a>${l.opt?`<div class="op">${e(l.opt)}</div>`:''}<div class="pr" style="font-size:16px;margin-top:4px">${money(l.price)}</div>${l.out?'<div class="low small">Épuisé</div>':l.qty<l.want?`<div class="low small">Seulement ${l.qty} disponible${l.qty>1?'s':''}</div>`:''}</div>
<div class="rt"><div class="qty sm"><button data-cq="${e(l.key)}" data-d="-1" aria-label="Moins">${ic('minus')}</button><span>${l.qty}</span><button data-cq="${e(l.key)}" data-d="1" aria-label="Plus" ${(l.qty+1)*((l.pack!=null?(l.p.packs||[])[l.pack]?.qty:1)||1)>l.p.stock?'disabled':''}>${ic('plus')}</button></div><button class="btn sm ghost danger" data-crm="${e(l.key)}">${ic('trash')}Retirer</button></div></div>`).join('');
const coupon=`<div class="row" style="margin-bottom:12px"><input class="inp" id="cc" placeholder="Code promo" value="${e(S.cartCoupon)}" style="text-transform:uppercase"><button class="btn" data-cc>Appliquer</button></div>
${T.c?.err?`<p class="small low" style="margin-top:-6px">${e(T.c.err)}</p>`:T.c&&T.c.minOrder&&T.sub<T.c.minOrder?`<p class="small low" style="margin-top:-6px">Ce code demande un minimum de ${money(T.c.minOrder)}</p>`:T.disc?`<p class="small" style="color:var(--ok);margin-top:-6px;font-weight:700">Code ${e(T.c.code)} appliqué</p>`:''}`;
const free=S.shop.freeFrom&&T.sub-T.disc<S.shop.freeFrom&&T.sub?`<div class="note ok">${ic('truck')} Plus que <b>${money(S.shop.freeFrom-(T.sub-T.disc))}</b> pour la livraison offerte.</div>`:'';
const totals=`<div class="tot"><div><span class="muted">Sous-total (${selN} article${selN>1?'s':''})</span><span>${money(T.sub)}</span></div>${T.disc?`<div><span class="muted">Réduction</span><span style="color:var(--ok)">− ${money(T.disc)}</span></div>`:''}<div><span class="muted">Livraison</span><span>${T.delivery?money(T.delivery):'Offerte'}</span></div><div class="g"><span>Total</span><span>${money(T.total)}</span></div></div>`;
if(!all.length){const em=emptyBox('cart','Votre panier est vide','Ajoutez des produits pour passer commande.',`<a class="btn pri" href="#tout">Découvrir les produits</a>`);return shell(`<div class="lhead"><h1>Mon panier</h1></div>${em}`,mbar('Mon panier')+em)}
const allSel=all.every(l=>l.sel);
const desk=`<div class="crumbs"><a href="#home">Accueil</a>›<span>Panier</span></div><div class="lhead"><h1>Mon panier</h1><span class="muted">${all.length} article${all.length>1?'s':''}</span></div>
<div class="cartlay"><div class="box"><label class="chk" style="border-bottom:1px solid var(--line)"><input type="checkbox" data-selall ${allSel?'checked':''}>Tout sélectionner</label>${lines}</div>
<div class="box sumbox"><h2>Récapitulatif</h2>${free}${coupon}${totals}<button class="btn pri full" style="margin-top:16px;min-height:52px" data-tocheckout ${T.L.length?'':'disabled'}>Passer la commande${ic('chev')}</button><div class="secure">${ic('shield')}Paiement à la livraison ou par Mobile Money</div></div></div>`;
const mob=mbar('Mon panier','#home',`<button class="btn ic" data-clearcart aria-label="Vider le panier">${ic('trash')}</button>`)+`<div class="mpad"><div class="box" style="padding:6px 16px"><label class="chk" style="border-bottom:1px solid var(--line)"><input type="checkbox" data-selall ${allSel?'checked':''}>Tout sélectionner</label>${lines}</div>
<div class="box" style="margin-top:12px">${free}${coupon}${totals}</div></div>`;
const foot=`<div class="mfoot" style="bottom:calc(62px + env(safe-area-inset-bottom))"><div class="sum">Total<b>${money(T.total)}</b></div><button class="btn pri" data-tocheckout ${T.L.length?'':'disabled'}>Commander (${selN})</button></div>`;
return shell(desk,mob,{foot})}

/* ---------- CAISSE ---------- */
function sCheckout(){const T=cartTotals(true);if(!T.L.length){location.hash='panier';return''}
const pays=(S.shop.payments||[]).length?S.shop.payments:['cod'];const b=S.buyer;const editing=S.editAddr||!b.name||!b.phone;
if(!S.ckPay||!pays.includes(S.ckPay))S.ckPay=pays[0];
const addrForm=`<div class="f"><label for="ck-name">Nom complet</label><input class="inp" id="ck-name" autocomplete="name" value="${e(b.name)}"></div>
<div class="f"><label for="ck-phone">Téléphone</label><input class="inp" id="ck-phone" inputmode="tel" autocomplete="tel" value="${e(b.phone)}" placeholder="07 00 00 00 00"></div>
<div class="f2"><div class="f"><label for="ck-city">Ville / commune</label><input class="inp" id="ck-city" value="${e(b.city||'')}"></div><div class="f"><label for="ck-addr">Adresse / point de repère</label><input class="inp" id="ck-addr" value="${e(b.address||'')}"></div></div>`;
const addrCard=editing?addrForm:`<div class="addr"><i>${ic('map')}</i><div class="grow"><b>${e(b.name)}</b><div>${e(b.phone)}</div><div class="muted">${e([b.address,b.city].filter(Boolean).join(', ')||'Adresse à préciser')}</div></div><button class="btn sm ghost" style="color:var(--brand)" data-editaddr>Modifier</button></div>
${S.addresses.length>1?`<div class="chips" style="margin:12px 0 0">${S.addresses.map((a,i)=>`<button data-useaddr="${i}" class="${a.phone===b.phone&&a.address===b.address?'on':''}">${e(a.label||a.city||a.name)}</button>`).join('')}</div>`:''}`;
const payList=`<div class="payl">${pays.map(k=>`<label>${payBadge(k)}<input type="radio" name="ck-pay" value="${k}" ${S.ckPay===k?'checked':''} style="order:3;margin-left:auto"><span>${PAYM[k]}<small>${k==='cod'?'Payez en espèces à la réception':k==='cash'?'Retrait et paiement en boutique':S.shop.phone?`Envoyez le montant au ${e(S.shop.phone)}`:'Paiement par Mobile Money'}</small></span></label>`).join('')}</div>`;
const items=T.L.map(l=>`<div class="row" style="padding:8px 0">${thumb(l.p,48)}<div class="grow"><div class="b" style="font-size:14.5px;line-height:1.3">${e(l.p.name)}</div><div class="small muted">${l.opt?e(l.opt)+' · ':''}Qté ${l.qty}</div></div><b>${money(l.price*l.qty)}</b></div>`).join('');
const totals=`<div class="tot" style="margin-top:10px"><div><span class="muted">Sous-total</span><span>${money(T.sub)}</span></div>${T.disc?`<div><span class="muted">Réduction ${e(T.c.code)}</span><span style="color:var(--ok)">− ${money(T.disc)}</span></div>`:''}<div><span class="muted">Livraison</span><span>${T.delivery?money(T.delivery):'Offerte'}</span></div><div class="g"><span>Total</span><span>${money(T.total)}</span></div></div>`;
const note=`<div class="f" style="margin:14px 0 0"><label for="ck-note">Message pour la boutique (optionnel)</label><input class="inp" id="ck-note" placeholder="Ex. : appeler avant de livrer"></div>`;
const desk=`<div class="crumbs"><a href="#home">Accueil</a>›<a href="#panier">Panier</a>›<span>Commande</span></div><div class="lhead"><h1>Finaliser ma commande</h1></div>
<div class="cartlay"><div><div class="box"><h2>${ic('map')}Adresse de livraison</h2>${addrCard}</div><div class="box" style="margin-top:16px"><h2>${ic('cash')}Moyen de paiement</h2>${payList}${note}</div></div>
<div class="box sumbox"><h2>Votre commande</h2>${items}${totals}<button class="btn pri full" style="margin-top:16px;min-height:54px;font-size:16px" data-place>Valider la commande · ${money(T.total)}</button><div class="secure">${ic('shield')}Vos informations restent entre vous et la boutique</div></div></div>`;
const mob=mbar('Commande','#panier')+`<div class="mpad"><div class="box"><h2>${ic('map')}Adresse de livraison</h2>${addrCard}</div><div class="box" style="margin-top:12px"><h2>${ic('cash')}Paiement</h2>${payList}${note}</div><div class="box" style="margin-top:12px"><h2>Récapitulatif</h2>${items}${totals}</div><div class="secure">${ic('shield')}Vos informations restent entre vous et la boutique</div></div>`;
const foot=`<div class="mfoot"><div class="sum">Total<b>${money(T.total)}</b></div><button class="btn pri" data-place>Valider la commande</button></div>`;
return shell(desk,mob,{noTabs:true,foot})}
function readBuyer(){const g=k=>$('#ck-'+k)?.value.trim();if(!$('#ck-name'))return S.buyer;return{name:g('name'),phone:g('phone'),city:g('city'),address:g('addr')}}
async function placeOrder(btn){const buyer=readBuyer();
if(!buyer.name){toast('Indiquez votre nom');S.editAddr=true;render();return}if(phoneDigits(buyer.phone).length<8){toast('Indiquez un numéro de téléphone valide');S.editAddr=true;render();return}
const T=cartTotals(true);if(!T.L.length){toast('Sélectionnez au moins un article');return}
const pay=$('[name=ck-pay]:checked')?.value||S.ckPay||'cod';const note=$('#ck-note')?.value.trim()||'';
S.buyer=buyer;lsSet('vt-buyer',buyer);const ai=S.addresses.findIndex(a=>a.phone===buyer.phone&&a.address===buyer.address&&a.city===buyer.city);if(ai<0){S.addresses.unshift({...buyer});S.addresses=S.addresses.slice(0,5);lsSet('vt-addr',S.addresses)}S.editAddr=false;
const tk=token(),now=Date.now();
const o={number:'W-'+now.toString(36).toUpperCase().slice(-6),token:tk,customer:buyer,items:T.L.map(l=>({pid:l.pid,name:l.name,price:l.price,qty:l.qty,units:l.units})),subtotal:T.sub,discount:T.disc,coupon:T.disc?T.c.code:'',delivery:T.delivery,total:T.total,payment:pay,payStatus:'pending',status:'new',stockApplied:false,channel:'boutique',note,createdAt:now,history:{new:now}};
btn&&(btn.disabled=true);let saved=false;
if(S.db&&!S.noOrderWrite){try{await S.db.doc('orders/'+uid()).set(o);saved=true;try{await S.db.doc('track/'+tk).set({number:o.number,status:'new',history:o.history,total:o.total,items:o.items.map(({pid,name,qty,price})=>({pid,name,qty,price})),updatedAt:now})}catch(_){}if(o.coupon&&S.admin)bumpCoupon(o.coupon)}catch(err){console.warn(err);S.noOrderWrite=true}}
const code=btoa(unescape(encodeURIComponent(JSON.stringify({i:o.items.map(i=>[i.pid,i.qty,i.name,i.price,i.units]),n:buyer.name,p:buyer.phone,c:buyer.city,a:buyer.address,k:o.coupon,m:pay,o:note,t:now,tk})))).replace(/\+/g,'-').replace(/\//g,'_');
const msg=`Bonjour ${S.shop.name}, je souhaite commander :\n${o.items.map(i=>`• ${i.qty} × ${i.name} — ${money(i.qty*i.price)}`).join('\n')}\n${o.discount?`Réduction ${o.coupon} : −${money(o.discount)}\n`:''}Livraison : ${o.delivery?money(o.delivery):'offerte'}\nTOTAL : ${money(o.total)}\nPaiement : ${PAYM[pay]}\n\nNom : ${buyer.name}\nTél : ${buyer.phone}\nLieu : ${[buyer.city,buyer.address].filter(Boolean).join(', ')}${note?`\nMessage : ${note}`:''}\n\n${saved?'Réf. '+o.number:'VTR:'+code}`;
S.mine.unshift({token:tk,number:o.number,total:o.total,createdAt:now,payment:pay,saved,msg,items:o.items.map(({pid,name,qty,price})=>({pid,name,qty,price}))});S.mine=S.mine.slice(0,50);lsSet('vt-mine',S.mine);
const sel=new Set(T.L.map(l=>l.key));S.cart=S.cart.filter(c=>!sel.has(c.key));S.cart.forEach(c=>c.sel=true);S.cartCoupon='';saveCart();
location.hash='merci-'+tk}

/* ---------- MERCI / SUIVI ---------- */
function trackSub(tk){if(!S.db||S.trackSubs?.[tk])return;S.trackSubs=S.trackSubs||{};S.trackSubs[tk]=S.db.doc('track/'+tk).onSnapshot(s=>{S.tracks[tk]=s.exists?s.data():null;render(true)},()=>{})}
function timeline(st,h){if(st==='cancelled')return`<div class="note warn">Cette commande a été annulée par la boutique.</div>`;const ci=FLOW.indexOf(st);
return`<ol class="tl">${FLOW.map((s,i)=>`<li class="${i<=ci?'done':''} ${i===ci?'cur':''}"><span class="dot">${ic(['orders','check','truck','home'][i])}</span><div><b>${TRACK_LABEL[s]}</b><span>${h?.[s]?tfmt(h[s]):i===ci+1?'Prochaine étape':'En attente'}</span></div></li>`).join('')}</ol>`}
function sTrack(tk,fresh){const m=S.mine.find(x=>x.token===tk);trackSub(tk);const t=S.tracks[tk];
if(!m&&!t){const em=emptyBox('search','Commande introuvable','Vérifiez votre lien de suivi ou contactez la boutique.',`<a class="btn pri" href="#commandes">Mes commandes</a>`);return shell(em,mbar('Suivi de commande','#commandes')+em)}
const confirmed=!!t;const st=t?.status||'new';const wa=S.shop.whatsapp?`https://wa.me/${waNum(S.shop.whatsapp)}?text=${encodeURIComponent(m?.msg||('Bonjour, je souhaite des nouvelles de ma commande '+(t?.number||'')))}`:'';
const pending=m&&!m.saved&&!confirmed;
const items=(t?.items||m?.items||[]);const total=t?.total??m?.total;
const body=`<div class="box" style="text-align:center;padding:30px 22px"><div class="okc ${pending?'wait':''}">${ic(pending?'wa':'check')}</div>
<h1 style="font-size:28px">${pending?'Dernière étape !':fresh?'Commande envoyée !':'Suivi de commande'}</h1>
<p class="muted">${pending?`Envoyez votre commande à ${e(S.shop.name)} sur WhatsApp pour la confirmer. Le message est déjà rédigé.`:fresh?`Merci ${e(S.buyer.name?.split(' ')[0]||'')} ! ${e(S.shop.name)} vous contactera pour la livraison.`:'Suivez chaque étape de votre commande.'}</p>
<div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><span class="pill s-${pending?'new':st}">${pending?'À envoyer':e(STATUS[st])}</span><b>${e(t?.number||m?.number||'')}</b><span class="muted">· ${money(total)}</span></div>
${pending&&wa?`<a class="btn pri full" style="margin-top:18px;min-height:54px" href="${e(wa)}" target="_blank" rel="noopener">${ic('wa')}Envoyer ma commande sur WhatsApp</a><button class="btn full" style="margin-top:8px" data-copymsg="${e(tk)}">${ic('copy')}Copier le récapitulatif</button>`:''}
${['om','mtn','moov','wave'].includes(m?.payment)&&S.shop.phone&&st==='new'?`<div class="note ok" style="margin-top:16px;text-align:left">Paiement ${e(PAYM[m.payment])} : envoyez <b>${money(total)}</b> au <b>${e(S.shop.phone)}</b>, puis transmettez la référence à la boutique.</div>`:''}</div>
<div class="box" style="margin-top:14px"><h2>${ic('truck')}Suivi</h2>${pending?'<p class="muted small">Le suivi s’activera dès que la boutique aura enregistré votre commande.</p>':''}${timeline(pending?'new':st,t?.history||{new:m?.createdAt})}</div>
<div class="box" style="margin-top:14px"><h2>Articles</h2>${items.map(i=>{const p=prod(i.pid);return`<div class="row" style="padding:7px 0">${thumb(p||{name:i.name},44)}<div class="grow"><b style="font-size:14.5px">${e(i.name)}</b><div class="small muted">${i.qty} × ${money(i.price)}</div></div><b>${money(i.qty*i.price)}</b></div>`}).join('')}</div>
<div class="row" style="margin-top:14px;flex-wrap:wrap"><a class="btn grow" href="#home">Continuer mes achats</a>${wa&&!pending?`<a class="btn grow" href="${e(wa)}" target="_blank" rel="noopener">${ic('wa')}Contacter la boutique</a>`:''}</div>`;
return shell(`<div class="narrow">${body}</div>`,mbar('Suivi de commande','#commandes')+`<div class="mpad">${body}</div>`)}
function sOrders(){S.mine.forEach(m=>trackSub(m.token));
const list=S.mine.length?S.mine.map(m=>{const t=S.tracks[m.token];const st=t?.status||(m.saved?'new':'pending');return`<a class="ocard" href="#suivi-${e(m.token)}"><div class="row"><b>${e(t?.number||m.number)}</b>${st==='pending'?'<span class="pill s-new">À envoyer</span>':pill(st)}</div><div class="row" style="margin-top:8px"><span class="muted small">${dfmt(m.createdAt)} · ${m.items.reduce((a,i)=>a+i.qty,0)} article(s)</span><b>${money(m.total)}</b></div></a>`}).join(''):emptyBox('orders','Aucune commande','Vos commandes passées sur cet appareil apparaîtront ici.',`<a class="btn pri" href="#tout">Commencer mes achats</a>`);
return shell(`<div class="narrow"><div class="lhead"><h1>Mes commandes</h1></div>${list}</div>`,mbar('Mes commandes','#compte')+`<div class="mpad">${list}</div>`)}
function sFavs(){const L=S.favs.map(prod).filter(p=>p&&p.active!==false);
const body=L.length?`<div class="${isMob()?'mgrid':'pgrid'}">${L.map(pcard).join('')}</div>`:emptyBox('heart','Aucun favori','Touchez le cœur d’un produit pour le retrouver ici.',`<a class="btn pri" href="#tout">Voir les produits</a>`);
return shell(`<div class="lhead"><h1>Mes favoris</h1><span class="muted">${L.length} produit${L.length>1?'s':''}</span></div>${body}`,mbar('Mes favoris')+`<div class="mpad">${body}</div>`)}
function sAccount(){const b=S.buyer;const active=S.coupons.filter(c=>c.active&&!(c.expires&&new Date(c.expires+'T23:59:59')<new Date())&&c.public!==false);
const menu=`<div class="menu"><a href="#commandes"><i>${ic('orders')}</i>Mes commandes${S.mine.length?`<span class="cnt">${S.mine.length}</span>`:''}<span class="chev">${ic('chev')}</span></a>
<a href="#favoris"><i>${ic('heart')}</i>Mes favoris${S.favs.length?`<span class="cnt">${S.favs.length}</span>`:''}<span class="chev">${ic('chev')}</span></a>
<button data-addrs><i>${ic('map')}</i>Mes adresses<span class="chev">${ic('chev')}</span></button>
${active.length?`<button data-coupons><i>${ic('gift')}</i>Codes promo<span class="cnt">${active.length}</span><span class="chev">${ic('chev')}</span></button>`:''}
<a href="#aide"><i>${ic('help')}</i>Aide, livraison et paiement<span class="chev">${ic('chev')}</span></a>
${S.shop.whatsapp?`<a href="https://wa.me/${e(waNum(S.shop.whatsapp))}" target="_blank" rel="noopener"><i>${ic('wa')}</i>Contacter la boutique<span class="chev">${ic('chev')}</span></a>`:''}
${S.admin?`<a href="#admin"><i>${ic('cog')}</i>Espace vendeur<span class="chev">${ic('chev')}</span></a>`:window.__host?`<a href="#connexion"><i>${ic('cog')}</i>Espace vendeur<span class="chev">${ic('chev')}</span></a>`:''}</div>`;
const headC=`<div class="acc-h"><span class="av">${e(ini(b.name||'Invité'))}</span><div class="grow"><h2>${e(b.name||'Bienvenue !')}</h2><p>${e(b.phone||'Renseignez vos informations pour commander plus vite')}</p><span class="tag">Client ${e(S.shop.name)}</span></div><button class="btn sm" style="background:#fff;color:#111;border-color:#fff" data-editme>${ic('edit')}Modifier</button></div>`;
return shell(`<div class="narrow"><div class="lhead"><h1>Mon compte</h1></div>${headC}${menu}</div>`,`<div class="mbar"><span class="sp"></span><h1>Mon compte</h1>${cartBtn()}</div><div class="mpad">${headC}${menu}</div>`)}
function editMe(){const b=S.buyer;const m=open(`<div class="dh"><h2>Mes informations</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div><p class="small muted">Enregistrées uniquement sur cet appareil pour remplir vos commandes plus vite.</p>
<div class="f"><label for="me-name">Nom complet</label><input class="inp" id="me-name" value="${e(b.name)}"></div><div class="f"><label for="me-phone">Téléphone</label><input class="inp" id="me-phone" inputmode="tel" value="${e(b.phone)}"></div>
<div class="f"><label for="me-city">Ville / commune</label><input class="inp" id="me-city" value="${e(b.city||'')}"></div><div class="f"><label for="me-addr">Adresse</label><input class="inp" id="me-addr" value="${e(b.address||'')}"></div><button class="btn pri full" data-save>Enregistrer</button>`,isMob()?'sheet':'modal',true);
m.querySelector('[data-save]').onclick=()=>{const g=k=>m.querySelector('#me-'+k).value.trim();S.buyer={name:g('name'),phone:g('phone'),city:g('city'),address:g('addr')};lsSet('vt-buyer',S.buyer);close();render();toast('Informations enregistrées')}}
function addrSheet(){const m=open(`<div class="dh"><h2>Mes adresses</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div>${S.addresses.length?S.addresses.map((a,i)=>`<div class="addr" style="padding:12px 0;border-bottom:1px solid var(--line)"><i>${ic('map')}</i><div class="grow"><b>${e(a.name)}</b><div class="small">${e(a.phone)}</div><div class="small muted">${e([a.address,a.city].filter(Boolean).join(', '))}</div></div><button class="btn sm ghost danger" data-rmaddr="${i}" aria-label="Supprimer">${ic('trash')}</button></div>`).join(''):'<p class="muted">Vos adresses de livraison seront enregistrées ici après votre première commande.</p>'}`,isMob()?'sheet':'modal',true);
m.querySelectorAll('[data-rmaddr]').forEach(b=>b.onclick=()=>{S.addresses.splice(+b.dataset.rmaddr,1);lsSet('vt-addr',S.addresses);addrSheet()})}
function couponSheet(){const active=S.coupons.filter(c=>c.active&&!(c.expires&&new Date(c.expires+'T23:59:59')<new Date())&&c.public!==false);
const m=open(`<div class="dh"><h2>Codes promo</h2><button class="btn ic ghost" data-x aria-label="Fermer">${ic('x')}</button></div>${active.map(c=>`<div class="row" style="padding:12px;border:1.5px dashed var(--brand);border-radius:14px;margin-bottom:10px;background:var(--brand-soft)"><div class="grow"><b style="font-size:18px;letter-spacing:.04em">${e(c.code)}</b><div class="small muted">${c.type==='percent'?`−${e(c.value)} %`:`−${money(c.value)}`}${c.minOrder?` dès ${money(c.minOrder)}`:''}${c.expires?` · jusqu'au ${dfmt(c.expires+'T12:00:00')}`:''}</div></div><button class="btn sm pri" data-usec="${e(c.code)}">Utiliser</button></div>`).join('')}`,isMob()?'sheet':'modal',true);
m.querySelectorAll('[data-usec]').forEach(b=>b.onclick=()=>{S.cartCoupon=b.dataset.usec;close();toast('Code ajouté à votre panier');location.hash='panier'})}
function sHelp(){const s=S.shop;const pays=(s.payments||[]).map(k=>`<div class="row" style="padding:8px 0">${payBadge(k)}<b>${PAYM[k]}</b></div>`).join('');
const body=`<div class="box"><h2>${ic('truck')}Livraison</h2><p>${s.delivery?`Frais de livraison : <b>${money(s.delivery)}</b>`:'Livraison offerte'}${s.freeFrom?`, offerte dès <b>${money(s.freeFrom)}</b> d'achat`:''}.</p>${s.deliveryTime?`<p>Délai habituel : <b>${e(s.deliveryTime)}</b>.</p>`:''}<p class="muted">Zone principale : ${e(s.city)}.</p></div>
<div class="box" style="margin-top:14px"><h2>${ic('cash')}Paiement</h2>${pays}${s.phone?`<p class="muted small">Numéro Mobile Money de la boutique : <b style="color:var(--ink)">${e(s.phone)}</b></p>`:''}</div>
<div class="box" style="margin-top:14px"><h2>${ic('orders')}Comment commander ?</h2><ol style="padding-left:20px;margin:0;line-height:1.9"><li>Ajoutez vos produits au panier.</li><li>Indiquez votre nom, téléphone et adresse.</li><li>Choisissez votre moyen de paiement et validez.</li><li>Suivez votre commande depuis « Mes commandes ».</li></ol></div>
${s.whatsapp||s.email||s.hours?`<div class="box" style="margin-top:14px"><h2>${ic('help')}Contact</h2>${s.whatsapp?`<p>WhatsApp : <a href="https://wa.me/${e(waNum(s.whatsapp))}" target="_blank" rel="noopener"><b>${e(s.whatsapp)}</b></a></p>`:''}${s.email?`<p>E-mail : <b>${e(s.email)}</b></p>`:''}${s.hours?`<p>Horaires : ${e(s.hours)}</p>`:''}${s.address?`<p>Adresse : ${e(s.address)}, ${e(s.city)}</p>`:''}</div>`:''}`;
return shell(`<div class="narrow"><div class="lhead"><h1>Aide et informations</h1></div>${body}</div>`,mbar('Aide','#compte')+`<div class="mpad">${body}</div>`)}

/* ---------- accueil mobile (première visite) ---------- */
function splash(){if(!isMob()||lsGet('vt-welcome',false)||S.admin||S.route!=='home')return;const imgs=visible().filter(p=>pImg(p)).slice(0,3);
const d=document.createElement('div');d.className='splash';d.innerHTML=`<span class="bub" style="width:300px;height:300px;top:-90px;right:-110px"></span><span class="bub" style="width:200px;height:200px;bottom:120px;left:-90px"></span>
<div style="position:relative;margin-top:auto"><div class="mk">${S.shop.logo?imgTag(S.shop.logo,''):ic('shop')}</div><h1>${e(S.shop.name)}</h1><p>${e(S.shop.slogan)}</p>${imgs.length>=3?`<div class="stack">${imgs.map(p=>`<div>${imgTag(pImg(p),'')}</div>`).join('')}</div>`:''}</div>
<div style="position:relative;margin-top:auto;padding-top:30px"><button class="btn" data-go>Commencer mes achats</button><a class="btn ghost" href="#commandes" data-go2>Suivre une commande</a></div>`;
document.body.append(d);const done=()=>{lsSet('vt-welcome',true);d.remove()};d.querySelector('[data-go]').onclick=done;d.querySelector('[data-go2]').onclick=done}

/* ---------- carrousel, galerie, compte à rebours ---------- */
let heroTimer;
function bindHero(){clearInterval(heroTimer);const h=$('[data-hero]');if(!h)return;const tr=h.querySelector('.htrack');const dots=h.querySelectorAll('[data-hdot]');if(!dots.length)return;
const idx=()=>Math.round(tr.scrollLeft/tr.clientWidth);tr.addEventListener('scroll',()=>{const i=idx();dots.forEach((d,j)=>d.classList.toggle('on',i===j))},{passive:true});
const go=i=>{const n=dots.length;tr.scrollTo({left:((i+n)%n)*tr.clientWidth,behavior:'smooth'})};
h.querySelectorAll('[data-hnav]').forEach(b=>b.onclick=()=>go(idx()+ +b.dataset.hnav));dots.forEach(d=>d.onclick=()=>go(+d.dataset.hdot));
tr.addEventListener('keydown',ev=>{if(ev.key==='ArrowRight')go(idx()+1);if(ev.key==='ArrowLeft')go(idx()-1)});
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){let paused=false;h.addEventListener('pointerenter',()=>paused=true);h.addEventListener('pointerleave',()=>paused=false);heroTimer=setInterval(()=>{if(!paused&&!document.hidden&&document.contains(tr))go(idx()+1)},5500)}}
function bindGallery(){const g=$('[data-gal]');if(!g)return;g.addEventListener('scroll',()=>{const i=Math.round(g.scrollLeft/g.clientWidth);if(i!==S.pv.gi){S.pv.gi=i;const c=$('[data-gcount]');c&&(c.textContent=`${i+1}/${g.children.length}`);$$('.gthumbs button').forEach((b,j)=>b.classList.toggle('on',i===j))}},{passive:true});if(S.pv.gi)g.scrollLeft=S.pv.gi*g.clientWidth}
function tick(){const now=Date.now();$$('[data-until]').forEach(el=>{let s=Math.max(0,Math.floor((+el.dataset.until-now)/1000));const d=Math.floor(s/86400);s%=86400;const p=n=>String(n).padStart(2,'0');el.textContent=(d?d+' j ':'')+p(Math.floor(s/3600))+':'+p(Math.floor(s%3600/60))+':'+p(s%60)})}
setInterval(tick,1000);

/* ---------- connexion vendeur (version hébergée) ---------- */
function sLogin(){const H=window.__host;const em=H?.email();
const body=`<div class="box" style="text-align:center;padding:32px 22px"><div class="okc">${ic('cog')}</div><h1 style="font-size:28px">Espace vendeur</h1>
${!H?'<p class="muted">Connexion indisponible.</p>':S.admin?`<p class="muted">Connecté avec ${e(em)}.</p><a class="btn pri full" href="#admin" style="margin-top:14px">Ouvrir l’espace vendeur</a><button class="btn full" style="margin-top:8px" data-logout>Se déconnecter</button>`:
em?`<p class="muted">Le compte ${e(em)} n’a pas accès à l’espace vendeur de cette boutique.</p><button class="btn full" style="margin-top:14px" data-logout>Se déconnecter</button>`:
`<p class="muted">Réservé au propriétaire de la boutique. Connectez-vous avec votre compte Google.</p><button class="btn pri full" style="margin-top:14px;min-height:52px" data-login>Se connecter avec Google</button>`}</div>`;
return shell(`<div class="narrow">${body}</div>`,mbar('Espace vendeur','#compte')+`<div class="mpad">${body}</div>`)}
document.addEventListener('click',async ev=>{const t=ev.target.closest('[data-login],[data-logout]');if(!t||!window.__host)return;
try{if('login' in t.dataset)await window.__host.signIn();else await window.__host.signOut();location.hash=('login' in t.dataset)?'admin':'home';location.reload()}catch(err){console.warn(err);toast('Connexion annulée ou refusée')}});
