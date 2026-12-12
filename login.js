/* Vitrine — connexion vendeur (version hébergée) : Google ou lien par e-mail */
function sLogin(){const H=window.__host;const em=H?.email();
let inner;
if(!H)inner='<p class="muted">Connexion indisponible.</p>';
else if(S.admin)inner=`<p class="muted">Connecté avec ${e(em)}.</p><a class="btn pri full" href="#admin" style="margin-top:14px">Ouvrir l’espace vendeur</a><button class="btn full" style="margin-top:8px" data-logout>Se déconnecter</button>`;
else if(em)inner=`<p class="muted">Le compte ${e(em)} n’a pas accès à l’espace vendeur de cette boutique.</p><button class="btn full" style="margin-top:14px" data-logout>Se déconnecter</button>`;
else if(H.needLinkEmail)inner=`<p class="muted">Pour terminer la connexion, confirmez l’adresse e-mail à laquelle le lien a été envoyé.</p>
<div class="f" style="text-align:left"><label for="lk-mail2">Adresse e-mail</label><input class="inp" id="lk-mail2" type="email" autocomplete="email"></div><button class="btn pri full" data-confirmlink>Se connecter</button>`;
else if(S.linkSent)inner=`<div class="note ok" style="text-align:left">Un lien de connexion a été envoyé à <b>${e(S.linkSent)}</b>. Ouvrez votre boîte mail (pensez aux spams) et touchez le lien <b>dans ce même navigateur</b>.</div><button class="btn ghost full" data-relink>Renvoyer un lien</button>`;
else inner=`<p class="muted">Réservé au propriétaire de la boutique.</p>
<div class="f" style="text-align:left;margin-top:14px"><label for="lk-mail">Recevoir un lien de connexion par e-mail</label><input class="inp" id="lk-mail" type="email" autocomplete="email" placeholder="votre@email.com"></div>
<button class="btn pri full" style="min-height:52px" data-sendlink>Recevoir le lien</button>
<div class="row" style="margin:16px 0;color:var(--mute);font-size:13px"><span class="grow" style="border-top:1px solid var(--line)"></span>ou<span class="grow" style="border-top:1px solid var(--line)"></span></div>
<button class="btn full" data-login>Se connecter avec Google</button>`;
if(H?.linkError)inner=`<div class="note warn" style="text-align:left">Ce lien n’est plus valable (déjà utilisé ou expiré). Demandez-en un nouveau.</div>`+inner;
const body=`<div class="box" style="text-align:center;padding:32px 22px"><div class="okc">${ic('cog')}</div><h1 style="font-size:28px">Espace vendeur</h1>${inner}</div>`;
return shell(`<div class="narrow">${body}</div>`,mbar('Espace vendeur','#compte')+`<div class="mpad">${body}</div>`)}
document.addEventListener('click',async ev=>{const t=ev.target.closest('[data-sendlink],[data-confirmlink],[data-relink]');if(!t||!window.__host)return;
if('relink' in t.dataset){S.linkSent='';render();return}
if('sendlink' in t.dataset){const m=($('#lk-mail')?.value||'').trim();if(!/^\S+@\S+\.\S+$/.test(m)){toast('Indiquez une adresse e-mail valide');return}
t.disabled=true;try{await window.__host.sendLink(m);S.linkSent=m;render()}catch(err){console.warn(err);t.disabled=false;toast('Envoi impossible : '+(err.code||'réessayez'))}return}
if('confirmlink' in t.dataset){const m=($('#lk-mail2')?.value||'').trim();if(!m){toast('Indiquez votre e-mail');return}
t.disabled=true;try{await window.__host.finishLink(m)}catch(err){console.warn(err);t.disabled=false;toast('Connexion impossible : vérifiez l’adresse ou demandez un nouveau lien')}}});
