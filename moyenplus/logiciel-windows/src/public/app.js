'use strict';
/* =========================================================
   Coach Examen — Application de gestion pédagogique (v1.0)
   Appli enseignant + Espace établissement + Super admin
   Fonctionne hors connexion et se synchronise avec le serveur
   ========================================================= */
const APP_VERSION = '1.1.0';
const DEFAULT_SERVER = 'https://moyenplus.onrender.com'; // adresse du serveur en ligne (à adapter après la mise en ligne)
let DESK = null; // informations du logiciel installé (mode réseau local)
const CREDIT = 'Coach Examen CI – Service Informatique · TCHEA MARES · 07 48 88 46 37';
const MEM = {};
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return k in MEM ? MEM[k] : d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { MEM[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { delete MEM[k]; } }
};
const COLS = ['etabs','users','classes','matieres','affs','eleves','evals','appels','cahier','lecons','edt','notifs','journal','envois','officiel','pvs'];
let DB, PEND, CFG, SES;
const ST = { page: null, stack: [] };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const isoD = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoD(new Date());
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fmtD = d => d ? new Date(d.length === 10 ? d + 'T00:00' : d).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '';
const fmtDs = d => d ? new Date(d.length === 10 ? d + 'T00:00' : d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const fmtDT = t => t ? new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const fmtN = (n, d = 2) => (n == null || isNaN(n)) ? '–' : Number(n).toFixed(d).replace('.', ',');
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const NIVEAUX = ['6ème', '5ème', '4ème', '3ème', '2nde', '1ère', 'Tle'];
const TYPES = { interro: 'Interrogation', devoir: 'Devoir', compo: 'Composition', moy: 'Moyenne' };
const STATUTS = { P: 'Présent', A: 'Absent', R: 'Retard', AJ: 'Absence justifiée' };
const ETATS = { todo: 'Non abordée', cours: 'En cours', fait: 'Terminée' };
const TARIF_ANNUEL = 50000;
const fmtF = n => Number(n || 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' FCFA';
const ETAB_DEF = { periodeType: 'Trimestre', nbPeriodes: 3, periode: 1, calcul: 'pondere', poids: { interro: 1, devoir: 2, compo: 3 }, inactivite: 15, annee: '2026-2027' };

/* ---------- Stockage local ---------- */
function load() {
  DB = LS.get('mp_db', null);
  if (!DB) { DB = {}; }
  COLS.forEach(c => DB[c] = DB[c] || []);
  PEND = LS.get('mp_pend', {});
  CFG = LS.get('mp_cfg', { mode: null, server: '', lastSync: 0, read: {} });
  CFG.read = CFG.read || {};
  SES = LS.get('mp_ses', null);
}
function save() { LS.set('mp_db', DB); LS.set('mp_pend', PEND); LS.set('mp_cfg', CFG); LS.set('mp_ses', SES); }
function resetLocal() { DB = {}; COLS.forEach(c => DB[c] = []); PEND = {}; CFG.lastSync = 0; save(); }
function all(c) { return DB[c].filter(r => !r.deleted); }
function get(c, id) { return id ? DB[c].find(r => r.id === id && !r.deleted) : undefined; }
function mark(c, id) { if (CFG.mode !== 'server') return; (PEND[c] = PEND[c] || {})[id] = 1; }
function put(c, rec, resume) {
  rec.id = rec.id || uid();
  rec.updatedAt = Date.now();
  if (me()) rec.updatedBy = me().id;
  const i = DB[c].findIndex(r => r.id === rec.id);
  let out;
  if (i >= 0) { out = DB[c][i] = { ...DB[c][i], ...rec }; }
  else { rec.createdAt = rec.updatedAt; if (me()) rec.createdBy = me().id; DB[c].push(rec); out = rec; }
  mark(c, out.id);
  if (resume) logJ(i >= 0 ? 'Modification' : 'Création', c, out, resume);
  save(); schedSync();
  return out;
}
function del(c, id, resume) {
  const r = DB[c].find(x => x.id === id); if (!r) return;
  r.deleted = true; r.updatedAt = Date.now(); if (me()) r.updatedBy = me().id;
  mark(c, id);
  if (resume) logJ('Suppression', c, r, resume);
  save(); schedSync();
}
function logJ(action, col, rec, resume) {
  const u = me(); if (!u) return;
  const j = { id: uid(), etabId: rec.etabId || u.etabId || null, userId: u.id, userNom: nomU(u), action, col, recId: rec.id, resume, at: Date.now(), updatedAt: Date.now() };
  DB.journal.push(j); mark('journal', j.id);
  if (DB.journal.length > 4000) DB.journal = DB.journal.slice(-3000);
}

/* ---------- Contexte ---------- */
const me = () => SES ? get('users', SES.userId) : null;
const role = () => me()?.role;
function etabId() { return role() === 'super' ? ST.etabView : me()?.etabId; }
function etab() { return get('etabs', etabId()) || {}; }
function conf() { const e = etab(); return { ...ETAB_DEF, ...e, poids: { ...ETAB_DEF.poids, ...(e.poids || {}) } }; }
function E(c) { const id = etabId(); return all(c).filter(r => r.etabId === id); }
const classe = id => get('classes', id) || {};
const matiere = id => get('matieres', id) || {};
const user = id => get('users', id) || {};
const nomU = u => u && u.nom ? ((u.civ ? u.civ + ' ' : '') + u.nom + ' ' + (u.prenoms || '')).trim() : '–';
const nomE = e => e ? (e.nom + ' ' + (e.prenoms || '')).trim() : '';
const nivIdx = c => { const i = NIVEAUX.indexOf(c.niveau); if (i >= 0) return i; const n = String(c.nom || '').toLowerCase(); const j = NIVEAUX.findIndex(v => n.startsWith(v.toLowerCase().slice(0, 2))); return j >= 0 ? j : 99; };
const sortCl = (a, b) => (nivIdx(a) - nivIdx(b)) || String(a.nom).localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' });
const classesE = () => E('classes').sort(sortCl);
const elevesDe = cid => all('eleves').filter(e => e.classeId === cid).sort((a, b) => nomE(a).localeCompare(nomE(b), 'fr'));
const affLabel = a => (classe(a.classeId).nom || '?') + ' · ' + (matiere(a.matiereId).nom || '?');
const affsClasse = cid => all('affs').filter(a => a.classeId === cid).sort((x, y) => String(matiere(x.matiereId).nom).localeCompare(matiere(y.matiereId).nom, 'fr'));
function myAffs() { const u = me(); return all('affs').filter(a => a.profId === u.id).sort((x, y) => sortCl(classe(x.classeId), classe(y.classeId)) || String(matiere(x.matiereId).nom).localeCompare(matiere(y.matiereId).nom)); }
const perLabel = p => conf().periodeType + ' ' + p;
const perOpts = () => Array.from({ length: +conf().nbPeriodes || 3 }, (_, i) => [i + 1, perLabel(i + 1)]);
/* Trimestres ouverts par l'administration : les professeurs ne saisissent et ne mettent en ligne que dans ces périodes */
const perOuverte = p => (etab().periodesOuvertes || []).map(Number).includes(+p);
const perFermeMsg = p => `Le ${perLabel(p).toLowerCase()} n’est pas encore ouvert par l’administration de l’établissement : la saisie et la mise en ligne des moyennes sont impossibles pour l’instant.`;
function verifPer(p) { if (role() === 'prof' && !perOuverte(p)) { toast(perFermeMsg(p), 5000); return false; } return true; }
function cartePeriodes() {
  const n = +conf().nbPeriodes || 3; const e = etab(); const h = e.periodesHist || {};
  return `<div class="card perbox" style="margin-bottom:12px"><h3>Ouverture des ${conf().periodeType.toLowerCase()}s <small class="muted" style="font-weight:400">— les professeurs ne peuvent saisir et mettre en ligne leurs moyennes que pour un ${conf().periodeType.toLowerCase()} ouvert</small></h3>
   <div class="pergrid">${Array.from({ length: n }, (_, i) => i + 1).map(p => { const o = perOuverte(p); const x = h[p]; return `<div class="peritem ${o ? 'on' : ''}"><div><b>${esc(perLabel(p))}</b><small>${o ? 'Ouvert' : 'Fermé'}${x ? ' · ' + (o ? 'ouvert' : 'fermé') + ' le ' + fmtDs(isoD(new Date(x.le))) + ' par ' + esc(x.par) : ''}</small></div><button class="btn ${o ? 'ghost' : 'gr'} sm" onclick="basculerPeriode(${p})">${o ? '<i class=ic-lock></i> Fermer' : '<i class=ic-unlock></i> Ouvrir'}</button></div>`; }).join('')}</div></div>`;
}
function basculerPeriode(p) {
  const e = etab(); const o = perOuverte(p); const lab = perLabel(p);
  const go_ = () => {
    const ouv = new Set((e.periodesOuvertes || []).map(Number)); o ? ouv.delete(+p) : ouv.add(+p);
    put('etabs', { id: e.id, periodesOuvertes: [...ouv].sort(), periodesHist: { ...(e.periodesHist || {}), [p]: { le: Date.now(), par: nomU(me()), ouvert: !o } } }, `${lab} ${o ? 'fermé' : 'ouvert'} pour la saisie des moyennes`);
    notify('profs', o ? `${lab} fermé` : `${lab} ouvert`, o ? `La saisie et la mise en ligne des moyennes du ${lab.toLowerCase()} sont fermées par l’administration.` : `Vous pouvez saisir et mettre en ligne vos moyennes du ${lab.toLowerCase()}.`, 'info');
    toast(`${lab} ${o ? 'fermé' : 'ouvert'} — les professeurs ont été prévenus`, 3500); render();
  };
  if (o) confirmBox(`Fermer le <b>${esc(lab)}</b> ?<br><br>Les professeurs ne pourront plus saisir, modifier ni mettre en ligne de moyennes pour ce ${conf().periodeType.toLowerCase()}. Les moyennes déjà récupérées ne changent pas.`, go_, 'Fermer');
  else go_();
}

/* ---------- Calculs ---------- */
function noteVal(ev, eid) {
  const n = ev.notes && ev.notes[eid];
  if (n === '' || n == null) return null;
  const v = parseFloat(String(n).replace(',', '.'));
  return isNaN(v) ? null : v * 20 / (+ev.bareme || 20);
}
function evalsOf(affId, per) { return all('evals').filter(e => e.affId === affId && (per == null || +e.periode === +per)).sort((a, b) => String(a.date).localeCompare(b.date)); }
const offId = (affId, per) => affId + '|' + per;
function officielDe(affId, per) { return get('officiel', offId(affId, per)); }
function moyMat(affId, eid, per, evs) {
  if (SES && role() !== 'prof') { const o = officielDe(affId, per); if (!o) return null; const v = o.notes && o.notes[eid]; return v == null || v === '' ? null : +v; }
  return moyCalc(affId, eid, per, evs);
}
function moyCalc(affId, eid, per, evs) {
  const c = conf(); evs = evs || evalsOf(affId, per);
  // moyenne saisie directement par l'enseignant : elle fait foi
  for (const e of evs) if (e.type === 'moy') { const v = noteVal(e, eid); if (v != null) return v; }
  evs = evs.filter(e => e.type !== 'moy');
  if (c.calcul === 'ci') {
    const cl = [], co = [];
    evs.forEach(e => { const v = noteVal(e, eid); if (v == null) return; (e.type === 'compo' ? co : cl).push(v); });
    const mc = avg(cl), mo = avg(co);
    if (mc != null && mo != null) return (mc + mo) / 2;
    return mc ?? mo;
  }
  let s = 0, w = 0;
  evs.forEach(e => { const v = noteVal(e, eid); if (v == null) return; const p = +c.poids[e.type] || 1; s += v * p; w += p; });
  return w ? s / w : null;
}
const FR_PARTS = ['FRANCAIS', 'ORTHO', 'ORAL'];
/* Total, coefficients et moyenne générale. Si la classe a des sous-matières de Français
   (composition, orthographe-grammaire, expression orale), elles forment une seule note FR
   (leur moyenne) avec le coefficient du Français. */
function detailGen(cid, eid, per, mmGet) {
  let s = 0, k = 0, bonus = 0, nAcad = 0; const fr = []; let frC = null;
  const affs = affsClasse(cid); const parts = affs.filter(a => FR_PARTS.includes(codeSig(matiere(a.matiereId))));
  const grp = parts.length > 1;
  affs.forEach(a => {
    const m = mmGet ? mmGet(a, eid) : moyMat(a.id, eid, per); const c = +a.coef || 1;
    if (codeSig(matiere(a.matiereId)) === 'BONUS') { if (m != null) bonus += m; return; }
    if (grp && parts.includes(a)) { const code = codeSig(matiere(a.matiereId)); if (code === 'FRANCAIS' || frC == null) frC = code === 'FRANCAIS' ? c : Math.max(frC || 0, c); if (m != null) fr.push(m); return; }
    if (m == null) return; s += m * c; k += c; if (codeSig(matiere(a.matiereId)) !== 'CONDUITE') nAcad++;
  });
  const frM = fr.length ? avg(fr) : null; if (frM != null) { s += frM * frC; k += frC; nAcad++; }
  if (!nAcad) return { tot: 0, tcf: 0, mg: null, fr: null, frCoef: frC, grp }; // aucune moyenne de matière (la Conduite seule ne classe pas l'élève)
  if (k) s += bonus; // points de bonus ajoutés au total
  return { tot: s, tcf: k, mg: k ? s / k : null, fr: frM, frCoef: frC, grp };
}
function moyGen(cid, eid, per) { return detailGen(cid, eid, per).mg; }
function rangs(list) {
  const s = list.filter(x => x.v != null).sort((a, b) => b.v - a.v);
  const r = {}; s.forEach((x, i) => { r[x.id] = (i > 0 && Math.abs(s[i - 1].v - x.v) < 1e-9) ? r[s[i - 1].id] : i + 1; });
  const cnt = {}; Object.values(r).forEach(v => cnt[v] = (cnt[v] || 0) + 1);
  const out = {}; for (const id in r) out[id] = r[id] + (r[id] === 1 ? 'er' : 'e') + (cnt[r[id]] > 1 ? ' ex' : '');
  return out;
}
const appr = m => m == null ? '' : m >= 18 ? 'Excellent' : m >= 16 ? 'Très bien' : m >= 14 ? 'Bien' : m >= 12 ? 'Assez bien' : m >= 10 ? 'Passable' : m >= 8 ? 'Insuffisant' : m >= 6 ? 'Faible' : 'Médiocre';
function dureeH(hd, hf) { if (!hd || !hf) return 1; const [a, b] = hd.split(':').map(Number), [c, d] = hf.split(':').map(Number); const h = ((c * 60 + d) - (a * 60 + b)) / 60; return h > 0 ? h : 1; }
function absStats(eid, appels) {
  let A = 0, AJ = 0, R = 0;
  appels.forEach(p => { const s = p.statuts && p.statuts[eid]; if (!s) return; const h = dureeH(p.hd, p.hf); if (s.s === 'A') A += h; else if (s.s === 'AJ') AJ += h; else if (s.s === 'R') R++; });
  return { A, AJ, R, T: A + AJ };
}
function lecOf(affId) { return all('lecons').filter(l => l.affId === affId).sort((a, b) => (a.ordre || 0) - (b.ordre || 0)); }
function taux(affId) { const l = lecOf(affId); if (!l.length) return null; return Math.round(l.filter(x => x.etat === 'fait').length * 100 / l.length); }
const fmtH = h => h ? (Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')) + ' h' : '0 h';

/* ---------- Mot de passe ---------- */
async function sha(s) {
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) | 0; return 'x' + (h >>> 0).toString(16); }
}
const pwHash = (login, pw) => sha(String(login).trim().toLowerCase() + '|' + pw);

/* ---------- UI helpers ---------- */
function toast(m, ms = 2800) { const d = document.createElement('div'); d.textContent = m; $('#toast').appendChild(d); setTimeout(() => d.remove(), ms); }
function openModal(title, body, foot, wide) {
  $('#modal').innerHTML = `<div class="ov" onclick="if(event.target===this)closeModal()"><div class="md ${wide ? 'wide' : ''}"><div class="mh"><h3>${esc(title)}</h3><button onclick="closeModal()">✕</button></div><div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div></div>`;
}
function closeModal() { $('#modal').innerHTML = ''; }
function confirmBox(msg, ok, label = 'Confirmer', danger) {
  openModal('Confirmation', `<p>${msg}</p>`, `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn ${danger ? 'rd' : ''}" id="cfok">${esc(label)}</button>`);
  $('#cfok').onclick = () => { closeModal(); ok(); };
}
function fieldHtml(f, v) {
  v = v ?? f.def ?? ''; const id = 'f_' + f.k;
  if (f.type === 'select') return `<label>${esc(f.label)}<select id="${id}">${f.opts.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(v) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  if (f.type === 'textarea') return `<label>${esc(f.label)}<textarea id="${id}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}>${esc(v)}</textarea></label>`;
  if (f.type === 'check') return `<label class="chk"><input type="checkbox" id="${id}"${v ? ' checked' : ''}> ${esc(f.label)}</label>`;
  if (f.type === 'html') return f.html;
  return `<label>${esc(f.label)}<input id="${id}" type="${f.type || 'text'}" ${f.type === 'password' ? 'autocomplete="new-password"' : ''} value="${f.type === 'password' ? '' : esc(v)}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${f.step ? `step="${f.step}"` : ''}></label>`;
}
function formModal(title, fields, vals, onSave, extra = '', wide) {
  openModal(title, `<div class="form">${fields.map(f => f.row ? `<div class="row2">${f.row.map(x => fieldHtml(x, vals[x.k])).join('')}</div>` : fieldHtml(f, vals[f.k])).join('')}</div>`,
    `${extra}<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" id="fsave">Enregistrer</button>`, wide);
  $('#fsave').onclick = async () => {
    const o = {}; const flat = fields.flatMap(f => f.row || [f]).filter(f => f.type !== 'html');
    for (const f of flat) {
      const el = $('#f_' + f.k); if (!el) continue;
      let v = f.type === 'check' ? el.checked : el.value.trim();
      if (f.type === 'number') v = v === '' ? '' : +v;
      if (f.req && (v === '' || v == null)) { toast('Champ obligatoire : ' + f.label); el.focus(); return; }
      o[f.k] = v;
    }
    const r = await onSave(o); if (r !== false) { closeModal(); render(); }
  };
}
const tbl = (head, rows, cls = '') => `<div class="tw"><table class="t ${cls}"><thead><tr>${head.map(h => Array.isArray(h) ? `<th class="${h[1]}">${h[0]}</th>` : `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="muted c" style="padding:18px">${ST['q_' + ST.page] ? 'Aucun résultat pour « ' + esc(ST['q_' + ST.page]) + ' »' : 'Aucune donnée'}</td></tr>`}</tbody></table></div>`;
const empty = (t, ic = '<i class=ic-inbox></i> ', act = '') => `<div class="card empty"><span class="ic">${ic}</span>${t}${act ? `<div style="margin-top:12px">${act}</div>` : ''}</div>`;
const selOpts = (arr, v) => arr.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(v) ? ' selected' : ''}>${esc(o[1])}</option>`).join('');
const barH = v => `<div class="bar"><i style="width:${v || 0}%"></i></div>`;
const moyPill = m => m == null ? '<span class="pill">–</span>' : `<span class="pill ${m >= 10 ? 'gr' : m >= 8 ? 'or' : 'rd'}">${fmtN(m)}</span>`;
function setS(k, v) { ST[k] = v; render(); }
/* Choix d'une classe : grille de dossiers (effectif dans le rond), puis barre compacte une fois la classe ouverte */
const DOSSIER = n => `<span class="fdr"><svg viewBox="0 0 120 86" aria-hidden="true"><path class="fb" d="M8 4h34l10 10h60a6 6 0 0 1 6 6v58a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z"/><path class="ff" d="M2 24a6 6 0 0 1 6-6h104a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z"/></svg><b>${n}</b></span>`;
function grilleClasses(cls, act, opt = {}) {
  if (!cls.length) return empty('Aucune classe.', '<i class=ic-school></i> ');
  const groupes = [];
  cls.forEach(c => { const g = c.niveau || '—'; let x = groupes.find(y => y.g === g); if (!x) groupes.push(x = { g, l: [] }); x.l.push(c); });
  const eff = c => opt.eff ? opt.eff(c) : elevesDe(c.id).length;
  return `${opt.titre === false ? '' : `<div class="clsinfo"><i class=ic-info></i><div><b>${esc(opt.titre || 'Choisissez une classe')}</b><small>${esc(opt.aide || 'Le chiffre dans le dossier indique l’effectif de la classe.')}</small></div></div>`}
   <div class="clstot">${cls.length} classe${cls.length > 1 ? 's' : ''} · ${cls.reduce((n, c) => n + eff(c), 0)} élèves</div><div class="clsgrid">${cls.map(c => `<button class="dossier" onclick="${act(c)}" title="${esc(c.nom)} — ${eff(c)} élève(s)">${DOSSIER(eff(c))}<span class="nm">${esc(c.nom)}</span>${opt.sous ? `<small>${opt.sous(c)}</small>` : ''}</button>`).join('')}</div>`;
}
function pickCls(cls, key, opt = {}) {
  const c = cls.find(x => x.id === ST[key]);
  if (!c) return { c: null, html: grilleClasses(cls, x => `setS('${key}','${x.id}')`, opt) };
  const n = elevesDe(c.id).length; const pp = c.ppId ? nomU(user(c.ppId)) : '';
  return { c, html: `<div class="clsbar"><button class="btn ghost sm" onclick="setS('${key}','')" title="Revenir à la liste des classes"><i class=ic-grid></i> Toutes les classes</button><span class="cur">${DOSSIER(n)}<span><b>${esc(c.nom)}</b><small>${n} élève${n > 1 ? 's' : ''}${pp ? ' · PP : ' + esc(pp) : ''}</small></span></span><span class="sp"></span><label class="small muted" style="margin:0">Changer :</label><select onchange="setS('${key}',this.value)">${selOpts(cls.map(x => [x.id, x.nom + ' (' + elevesDe(x.id).length + ')']), c.id)}</select></div>` };
}

/* ---------- Exports ---------- */
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => { const t = document.createElement('script'); t.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; t.onload = () => ok(window.XLSX); t.onerror = ko; document.head.appendChild(t); }; document.head.appendChild(s); });
}
function dl(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 800); }
const fname = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]/g, '').replace(/\s+/g, '_');
async function exportXLS(name, sheets) {
  try {
    const X = await loadXLSX(); const wb = X.utils.book_new();
    sheets.forEach(s => { const ws = X.utils.aoa_to_sheet(s.rows); ws['!cols'] = (s.rows[0] || []).map((_, i) => ({ wch: Math.min(40, Math.max(8, ...s.rows.map(r => String(r[i] ?? '').length + 2))) })); X.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31).replace(/[\\/?*[\]:]/g, '-')); });
    X.writeFile(wb, fname(name) + '.xlsx'); toast('Fichier Excel téléchargé');
  } catch (e) {
    const csv = '\ufeff' + sheets[0].rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    dl(fname(name) + '.csv', csv, 'text/csv'); toast('Hors connexion : export en CSV (ouvrable avec Excel)');
  }
}
/* Ajuste chaque page imprimée à la largeur utile de la feuille A4 (marges de 10 mm) :
   si un tableau est plus large que la page, la page est réduite pour tout faire tenir. */
function fitPrint(landscape, measureOnly) {
  const p = $('#print'); const wmm = (landscape ? 297 : 210) - 20;
  p.style.cssText = 'display:block;position:absolute;left:-30000px;top:0;visibility:hidden;width:' + wmm + 'mm';
  const avail = p.clientWidth;
  p.querySelectorAll('.pp').forEach(pp => {
    pp.style.zoom = '';
    let need = pp.scrollWidth; pp.querySelectorAll('table').forEach(t => { need = Math.max(need, t.scrollWidth); });
    if (need > avail) pp.style.zoom = (Math.floor(avail / need * 1000) / 1000 - 0.005).toFixed(3);
  });
  let minZ = Math.min(1, ...[...p.querySelectorAll('.pp')].map(x => +(x.style.zoom || 1)));
  // cellules trop étroites (texte coupé) : la page est jugée trop serrée
  if ([...p.querySelectorAll('.pp th, .pp td')].some(td => td.scrollWidth > td.clientWidth + 2)) minZ = Math.min(minZ, 0.5);
  p.style.cssText = '';
  return minZ;
}
function printDoc(title, pages, landscape, noCredit, bare) {
  const e = etab(); const c = conf();
  const head = `<div class="ph">${e.logo ? `<img src="${e.logo}">` : ''}<div><b>${esc(e.nom || 'Coach Examen')}</b><br><small>${esc(e.ville || '')}${e.drena ? ' · DRENA ' + esc(e.drena) : ''}${e.tel ? ' · ' + esc(e.tel) : ''}<br>Année scolaire ${esc(c.annee)}</small></div><div class="pt">${esc(title)}</div></div>`;
  const foot = `<div class="pf">Édité le ${new Date().toLocaleString('fr-FR')}${noCredit ? '' : ' — Coach Examen · ' + CREDIT}</div>`;
  pages = Array.isArray(pages) ? pages : [pages];
  const fill = l => { $('#print').innerHTML = `<style>@page{size:A4 ${l ? 'landscape' : 'portrait'};margin:10mm}</style>` + pages.map(p => `<div class="pp">${bare ? '' : head}${p}${bare ? '' : foot}</div>`).join(''); return fitPrint(l); };
  // trop large pour une page en portrait : passage automatique en paysage
  if (fill(landscape) < 0.92 && !landscape) { landscape = true; fill(true); }
  if (window.mpDesktop) {
    const nm = fname(title + ' ' + (e.nom || '') + ' ' + today());
    openModal(title, `<p>Le document est prêt (${pages.length} page${pages.length > 1 ? 's' : ''}).</p>`, `<button class="btn ghost" onclick="closeModal()">Fermer</button><button class="btn ghost" onclick="closeModal();window.print()"><i class=ic-print></i> Imprimer</button><button class="btn" onclick="closeModal();mpDesktop.savePDF({name:'${nm}',landscape:${!!landscape}}).then(r=>r&&toast('PDF enregistré : '+r))"><i class=ic-download></i> Enregistrer en PDF</button>`);
    return;
  }
  setTimeout(() => window.print(), 150);
}

/* ---------- Synchronisation ---------- */
let syncT = null, syncing = false, syncState = 'ok';
function pendCount() { return Object.values(PEND).reduce((n, o) => n + Object.keys(o || {}).length, 0); }
function schedSync() { if (CFG.mode !== 'server') return; updSync(); clearTimeout(syncT); syncT = setTimeout(() => sync(), 2500); }
async function api(path, body) {
  const r = await fetch(CFG.server.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(SES && SES.token ? { Authorization: 'Bearer ' + SES.token } : {}) }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const er = new Error(j.error || ('Erreur ' + r.status)); er.status = r.status; throw er; }
  return j;
}
async function sync(manual) {
  if (CFG.mode !== 'server' || !SES || !SES.token || syncing) return;
  if (!navigator.onLine) { syncState = 'off'; updSync(); if (manual) toast('Pas de connexion. Vos saisies restent sur l’appareil et partiront au retour du réseau.'); return; }
  syncing = true; syncState = 'run'; updSync();
  const sent = {}, changes = {};
  for (const c in PEND) {
    const ids = Object.keys(PEND[c] || {}); if (!ids.length) continue;
    changes[c] = ids.map(id => DB[c].find(r => r.id === id)).filter(Boolean);
    sent[c] = changes[c].map(r => [r.id, r.updatedAt]);
  }
  try {
    const res = await api('/api/sync', { since: CFG.lastSync || 0, changes });
    for (const c in sent) sent[c].forEach(([id, u]) => { const r = DB[c].find(x => x.id === id); if (!r || r.updatedAt === u) delete PEND[c][id]; });
    let n = 0;
    for (const c in (res.records || {})) {
      if (!DB[c]) continue;
      res.records[c].forEach(rec => {
        const i = DB[c].findIndex(x => x.id === rec.id);
        if (i < 0) { DB[c].push(rec); n++; return; }
        const loc = DB[c][i];
        if (PEND[c] && PEND[c][rec.id] && loc.updatedAt > rec.updatedAt) return;
        DB[c][i] = rec; n++;
      });
    }
    (res.rejected || []).forEach(({ c, id }) => { if (DB[c] && !((res.records || {})[c] || []).some(r => r.id === id)) { DB[c] = DB[c].filter(r => r.id !== id); n++; } });
    if (res.licence) CFG.licence = res.licence;
    CFG.lastSync = res.serverTime; CFG.lastOk = Date.now(); save();
    syncState = 'ok'; updSync();
    if (res.rejected && res.rejected.length) toast(res.rejected.length + ' modification(s) refusée(s) par le serveur (droits insuffisants ou identifiant déjà utilisé).', 4500);
    if (manual) toast('Synchronisation réussie');
    if (n && !$('#modal').innerHTML && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) render();
  } catch (e) {
    if (e.status === 401) { toast('Session expirée : reconnectez-vous.'); doLogout(true); }
    else if (e.status === 403) { toast(e.message, 5000); doLogout(true); }
    else { syncState = 'err'; updSync(); if (manual) toast('Échec de la synchronisation : ' + e.message); }
  } finally { syncing = false; }
}
function syncBadge() {
  if (CFG.mode !== 'server') return `<span class="sync" title="Données enregistrées sur cet appareil" onclick="toast('Mode démo : les données restent sur cet appareil.')"><i class=ic-phone></i> Démo</span>`;
  const p = pendCount();
  let cls = syncState, t;
  if (syncState === 'run') t = '<i class=ic-refresh></i> Synchro…';
  else if (!navigator.onLine || syncState === 'off') { cls = 'off'; t = '<i class=ic-alert></i> Hors ligne' + (p ? ' · ' + p : ''); }
  else if (syncState === 'err') t = '<i class=ic-alert></i> Erreur synchro';
  else if (p) { cls = 'pend'; t = '<i class=ic-refresh></i> ' + p + ' en attente'; }
  else t = '✓ Synchronisé';
  return `<span class="sync ${cls}" id="syncb" onclick="sync(true)" title="Dernière synchro : ${esc(fmtDT(CFG.lastOk))}">${t}</span>`;
}
function updSync() { const b = $('#syncb'); if (b) b.outerHTML = syncBadge(); }
addEventListener('online', () => { syncState = 'ok'; updSync(); sync(); toast('Connexion rétablie : synchronisation…'); });
addEventListener('offline', () => { syncState = 'off'; updSync(); });
setInterval(() => sync(), 60000);

/* ---------- Connexion ---------- */
let LOGIN_MODE = null;
function pageLogin(msg) {
  if (DESK) return pageLoginDesk(msg);
  const m = LOGIN_MODE || CFG.mode || 'demo';
  $('#app').innerHTML = `<div class="login"><div class="lcard">
   <img class="loglogo" src="logo.png" alt="Coach Examen CI"><div class="logsub"><b>Coach Examen</b><span>Logiciel de gestion pédagogique et scolaire</span></div>
   <div class="seg"><button class="${m === 'server' ? 'on' : ''}" onclick="LOGIN_MODE='server';pageLogin()">Mon établissement</button><button class="${m === 'demo' ? 'on' : ''}" onclick="LOGIN_MODE='demo';pageLogin()">Démo sur cet appareil</button></div>
   ${msg ? `<div class="notif warn" style="margin-top:10px"><small style="color:#8a5a00">${esc(msg)}</small></div>` : ''}
   ${m === 'server' ? `<label>Adresse du serveur<input id="lsrv" value="${esc(CFG.server || (location.protocol.startsWith('http') ? location.origin : ''))}" placeholder="https://moyenplus.onrender.com"></label>` : ''}
   <label>Identifiant<input id="llog" autocapitalize="none" autocomplete="username" value="${esc(CFG.lastLogin || '')}"></label>
   <label>Mot de passe<input id="lpw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')doLogin()"></label>
   <button class="btn block" id="lbtn" onclick="doLogin()">Se connecter</button>
   ${m === 'demo' ? `<div class="demo"><b>Comptes de démonstration</b> (mot de passe <code>demo123</code>)<br>
     Enseignant : <code onclick="fillL('prof')">prof</code> · Établissement : <code onclick="fillL('admin')">admin</code> · Plateforme : <code onclick="fillL('superadmin')">superadmin</code>
     <div style="margin-top:8px"><a href="#" onclick="event.preventDefault();resetDemo()">Réinitialiser les données de démo</a></div></div>` : `<p class="small muted" style="margin-top:14px">Vos identifiants vous sont remis par l’administration de votre établissement.</p>`}
   <p class="small muted" style="text-align:center;margin:14px 0 0">v${APP_VERSION}</p>
  </div></div>`;
}
function pageLoginDesk(msg) {
  const e = DESK.etab || {};
  $('#app').innerHTML = `<div class="login"><div class="lcard">
   <div class="brand">${e.logo ? `<img class="elogo" src="${e.logo}" style="width:52px;height:52px">` : '<img class="logo" src="logo-mark.png" alt="Coach Examen">'}<div><b style="font-size:${e.nom && e.nom.length > 22 ? 17 : 21}px">${esc(e.nom || 'Coach Examen')}</b><small>${e.nom ? 'Coach Examen · Gestion pédagogique' : 'Gestion pédagogique et scolaire'}</small></div></div>
   ${msg ? `<div class="notif warn" style="margin-top:10px"><small style="color:#8a5a00">${esc(msg)}</small></div>` : ''}
   <input id="lsrv" type="hidden" value="${esc(location.origin)}">
   <label>Identifiant<input id="llog" autocapitalize="none" autocomplete="username" value="${esc(CFG.lastLogin || '')}"></label>
   <label>Mot de passe<input id="lpw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')doLogin()"></label>
   <button class="btn block" id="lbtn" onclick="doLogin()">Se connecter</button>
   <p class="small muted" style="margin-top:14px">Vos identifiants vous sont remis par l’administration de l’établissement.</p>
   <div class="credit">Coach Examen v${esc(DESK.version || APP_VERSION)} · ${CREDIT}</div>
  </div></div>`;
}
/* Assistant de première installation */
let SETUP_LOGO = '';
function pageSetup() {
  $('#app').innerHTML = `<div class="setup"><div class="box"><div class="hd"><img class="logo" src="logo-mark.png" alt="Coach Examen"><div><h2>Bienvenue dans Coach Examen</h2><small>Configuration de votre établissement — à faire une seule fois</small></div></div><div class="bd form">
   <h4>1. Votre établissement</h4>
   <label>Nom de l’établissement *<input id="s_nom" placeholder="ex. Lycée Moderne de Daloa"></label>
   <div class="row2"><label>Ville / commune<input id="s_ville"></label><label>DRENA<input id="s_drena"></label></div>
   <div class="row2"><label>Téléphone<input id="s_tel"></label><label>Année scolaire<input id="s_annee" value="${new Date().getMonth() >= 7 ? new Date().getFullYear() + '-' + (new Date().getFullYear() + 1) : (new Date().getFullYear() - 1) + '-' + new Date().getFullYear()}"></label></div>
   <label>Logo (facultatif, imprimé sur les documents)<input type="file" accept="image/*" onchange="setupLogo(this)"></label><div id="s_logo"></div>
   <h4>2. Compte de l’administrateur</h4>
   <div class="row2"><label>Civilité<select id="s_civ"><option>M.</option><option>Mme</option><option>Mlle</option></select></label><label>Fonction<input id="s_fct" placeholder="Proviseur, censeur, directeur des études…"></label></div>
   <div class="row2"><label>Nom *<input id="s_anom"></label><label>Prénoms<input id="s_apre"></label></div>
   <label>Identifiant de connexion *<input id="s_login" autocapitalize="none" value="admin"></label>
   <div class="row2"><label>Mot de passe * (6 caractères min.)<input id="s_pw" type="password" autocomplete="new-password"></label><label>Confirmer *<input id="s_pw2" type="password" autocomplete="new-password"></label></div>
   <button class="btn block" id="s_go" onclick="doSetup()">Terminer la configuration</button>
   <p class="small muted" style="margin-top:12px">Période d’essai gratuite de 7 jours, puis activation par code. Toutes les données restent sur cet ordinateur.</p>
   <div class="credit">${CREDIT}</div></div></div></div>`;
}
function setupLogo(inp) { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 240 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = img.width * k; cv.height = img.height * k; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); SETUP_LOGO = cv.toDataURL('image/png'); $('#s_logo').innerHTML = `<img src="${SETUP_LOGO}" style="height:60px;margin-top:8px;border-radius:8px;border:1px solid var(--b)">`; }; img.src = r.result; }; r.readAsDataURL(f); }
async function doSetup() {
  const v = k => $('#s_' + k).value.trim();
  if (!v('nom')) return toast('Indiquez le nom de l’établissement');
  if (!v('anom')) return toast('Indiquez le nom de l’administrateur');
  const login = v('login').toLowerCase().replace(/\s+/g, '');
  if (!login) return toast('Indiquez un identifiant');
  if ($('#s_pw').value.length < 6) return toast('Mot de passe : 6 caractères minimum');
  if ($('#s_pw').value !== $('#s_pw2').value) return toast('Les deux mots de passe ne correspondent pas');
  $('#s_go').disabled = true;
  try {
    CFG.server = location.origin;
    await api('/api/setup', { etab: { nom: v('nom'), ville: v('ville'), drena: v('drena'), tel: v('tel'), annee: v('annee'), logo: SETUP_LOGO }, admin: { civ: v('civ'), nom: v('anom'), prenoms: v('apre'), fonction: v('fct'), login, hash: await pwHash(login, $('#s_pw').value) } });
    const pw = $('#s_pw').value;
    DESK.setup = false; DESK.etab = { nom: v('nom'), logo: SETUP_LOGO };
    pageLogin(); $('#llog').value = login; $('#lpw').value = pw; doLogin();
  } catch (e) { $('#s_go').disabled = false; toast(e.message, 4000); }
}
function fillL(l) { $('#llog').value = l; $('#lpw').value = 'demo123'; }
async function resetDemo() { confirmBox('Effacer toutes les données de démo sur cet appareil et recréer l’exemple ?', async () => { CFG.mode = 'demo'; resetLocal(); await seedDemo(); toast('Démo réinitialisée'); pageLogin(); }, 'Réinitialiser', true); }
function etabBloque(eid) {
  const e = get('etabs', eid); if (!e) return 'Établissement introuvable.';
  if (e.actif === false) return 'Votre établissement est suspendu. Contactez Coach Examen.';
  if (e.finAbonnement && e.finAbonnement < today()) return 'L’abonnement de votre établissement a expiré le ' + fmtDs(e.finAbonnement) + '. Contactez Coach Examen pour le renouveler.';
  return null;
}
async function doLogin() {
  const login = $('#llog').value.trim().toLowerCase(), pw = $('#lpw').value;
  if (!login || !pw) return toast('Saisissez votre identifiant et votre mot de passe');
  const m = LOGIN_MODE || CFG.mode || 'demo';
  const h = await pwHash(login, pw);
  $('#lbtn').disabled = true; $('#lbtn').textContent = 'Connexion…';
  try {
    if (m === 'demo') {
      if (CFG.mode !== 'demo') { CFG.mode = 'demo'; resetLocal(); }
      if (!all('users').length) await seedDemo();
      const u = all('users').find(x => String(x.login).toLowerCase() === login);
      if (!u || u.pwd !== h) throw new Error('Identifiant ou mot de passe incorrect.');
      if (u.actif === false) throw new Error('Ce compte est désactivé.');
      if (u.role !== 'super') { const b = etabBloque(u.etabId); if (b) throw new Error(b); }
      SES = { userId: u.id, at: Date.now() };
    } else {
      let srv = ($('#lsrv').value || '').trim().replace(/\/$/, '');
      if (!srv) throw new Error('Indiquez l’adresse du serveur.');
      if (!/^https?:\/\//.test(srv)) srv = 'https://' + srv;
      const owner = srv + '|' + login;
      try {
        CFG.server = srv;
        const r = await api('/api/login', { login, hash: h });
        if (CFG.owner !== owner || CFG.mode !== 'server') { CFG.mode = 'server'; resetLocal(); CFG.owner = owner; }
        CFG.offline = { login, hash: h, userId: r.user.id, token: r.token }; if (r.licence) CFG.licence = r.licence;
        SES = { userId: r.user.id, token: r.token, at: Date.now() };
        const i = DB.users.findIndex(x => x.id === r.user.id); if (i >= 0) DB.users[i] = r.user; else DB.users.push(r.user);
        save(); CFG.lastSync = 0;
        await sync();
      } catch (e) {
        if (e.status) throw e;
        if (CFG.offline && CFG.offline.login === login && CFG.offline.hash === h && CFG.owner === owner) {
          SES = { userId: CFG.offline.userId, token: CFG.offline.token, at: Date.now() };
          toast('Serveur injoignable : connexion hors ligne avec vos données enregistrées.', 4000);
        } else throw new Error('Serveur injoignable. Vérifiez la connexion Internet et l’adresse du serveur. (La première connexion doit se faire en ligne.)');
      }
    }
    CFG.lastLogin = login; ST.stack = []; ST.page = null; ST.etabView = null; save();
    lastAct = Date.now(); render();
  } catch (e) {
    $('#lbtn').disabled = false; $('#lbtn').textContent = 'Se connecter'; toast(e.message, 4000);
  }
}
function logout() {
  const p = pendCount();
  if (p) confirmBox(`<b>${p} modification(s)</b> ne sont pas encore envoyées au serveur. Elles restent sur cet appareil et partiront à votre prochaine connexion. Se déconnecter ?`, () => doLogout(), 'Se déconnecter', true);
  else doLogout();
}
function doLogout(keep) { SES = null; ST.etabView = null; save(); closeModal(); pageLogin(); }
let lastAct = Date.now();
['click', 'keydown', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, () => lastAct = Date.now(), { passive: true }));
setInterval(() => { if (SES && Date.now() - lastAct > (+conf().inactivite || 15) * 60000) { doLogout(); toast('Déconnexion automatique après inactivité.'); } }, 20000);

/* ---------- Navigation ---------- */
const NAV = {
  prof: [['home', 'Accueil', '<i class=ic-home></i> '], ['notes', 'Notes', '<i class=ic-notes></i> '], ['appel', 'Appel', '<i class=ic-check></i> '], ['cahier', 'Cahier de textes', '<i class=ic-book></i> '], ['progression', 'Progression', '<i class=ic-chart></i> '], ['edt', 'Emploi du temps', '<i class=ic-calendar></i> '], ['eleves', 'Mes élèves', '<i class=ic-users></i> '], ['notifs', 'Notifications', '<i class=ic-bell></i> '], ['historique', 'Historique', '<i class=ic-history></i> '], ['compte', 'Mon compte', '<i class=ic-settings></i> ']],
  admin: [['adash', 'Tableau de bord', '<i class=ic-home></i> '], ['profs', 'Enseignants', '<i class=ic-teacher></i> '], ['classes', 'Classes', '<i class=ic-school></i> '], ['matieres', 'Matières', '<i class=ic-books></i> '], ['affs', 'Affectations et coefficients', '<i class=ic-link></i> '], ['aeleves', 'Élèves', '<i class=ic-users></i> '], ['aedt', 'Emplois du temps', '<i class=ic-calendar></i> '], ['anotes', 'Réception des moyennes', '<i class=ic-download></i> '], ['aabs', 'Absences', '<i class=ic-check></i> '], ['acahier', 'Cahiers de textes', '<i class=ic-book></i> '], ['aprog', 'Progressions', '<i class=ic-chart></i> '], ['bulletins', 'Bulletins', '<i class=ic-grad></i> '], ['pv', 'Procès-verbaux (PV)', '<i class=ic-book></i> '], ['docs', 'Documents à imprimer', '<i class=ic-print></i> '], ['sigfne', 'Dépôt SIGFNE (DESPS)', '<i class=ic-upload></i> '], ['rapports', 'Rapports et statistiques', '<i class=ic-xls></i> '], ['anotifs', 'Notifications', '<i class=ic-bell></i> '], ['journal', 'Journal des modifications', '<i class=ic-history></i> '], ['params', 'Paramètres', '<i class=ic-settings></i> '], ['compte', 'Mon compte', '<i class=ic-user></i> ']],
  super: [['sdash', 'Tableau de bord', '<i class=ic-home></i> '], ['etabs', 'Établissements et abonnements', '<i class=ic-school></i> '], ['paiements', 'Paiements', '<i class=ic-xls></i> '], ['admins', 'Administrateurs', '<i class=ic-user></i> '], ['splat', 'Plateforme', '<i class=ic-settings></i> '], ['compte', 'Mon compte', '<i class=ic-key></i> ']]
};
function navAdminCount() { const n = E('envois').filter(e => e.statut === 'envoye' || e.statut === 'en_attente').length; return n; }
function navFor() { const r = role(); if (DESK && r === 'admin') return [...NAV.admin.slice(0, -1), ['reseau', 'Téléphones et réseau', '<i class=ic-wifi></i>'], ['licence', 'Licence', '<i class=ic-shield></i>'], NAV.admin[NAV.admin.length - 1]]; if (r === 'super' && ST.etabView) return [['__back', '← Retour plateforme', '<i class=ic-back></i> '], ...NAV.admin.filter(x => x[0] !== 'compte')]; return NAV[r] || []; }
function go(p, keep) { if (p === '__back') { ST.etabView = null; ST.page = 'etabs'; ST.stack = []; return render(); } if (keep) ST.stack.push(ST.page); else ST.stack = []; ST.page = p; closeDrawer(); render(); window.scrollTo(0, 0); }
function back() { ST.page = ST.stack.pop() || navFor()[0][0]; render(); }
function openDrawer() {
  const d = document.createElement('div'); d.className = 'drawer'; d.id = 'drawer';
  d.onclick = e => { if (e.target === d) closeDrawer(); };
  d.innerHTML = `<div class="in"><div class="brand" style="padding:0 8px 12px"><img class="logo" src="logo-mark.png" alt="Coach Examen"><div><b style="font-size:18px">Coach Examen</b><small>${esc(nomU(me()))}</small></div></div><div class="nav">${navFor().map(n => `<a class="${ST.page === n[0] ? 'on' : ''}" onclick="go('${n[0]}')"><span class="ic">${n[2]}</span>${n[1]}</a>`).join('')}<a onclick="logout()"><span class="ic"><i class=ic-logout></i> </span>Déconnexion</a></div></div>`;
  document.body.appendChild(d);
}
function closeDrawer() { const d = $('#drawer'); if (d) d.remove(); }
const TITLES = { evalEdit: 'Saisie des notes', cahierEdit: 'Séance du cahier de textes', bulletinView: 'Bulletin' };

function render() {
  if (!SES || !me()) { SES = null; return pageLogin(); }
  const nav = navFor();
  if (licBlocked() && role() === 'admin') ST.page = 'licence';
  if (!ST.page || (!P[ST.page])) ST.page = nav[0][0] === '__back' ? nav[1][0] : nav[0][0];
  const u = me();
  const title = TITLES[ST.page] || (nav.find(n => n[0] === ST.page) || [, ''])[1];
  let body;
  try { body = P[ST.page](); } catch (e) { console.error(e); body = empty('Une erreur est survenue : ' + esc(e.message), '<i class=ic-alert></i> '); }
  const bn = nav.filter(n => n[0] !== '__back').slice(0, 4);
  $('#app').innerHTML = `<div class="shell">
   <aside class="side"><div class="brand">${etab().logo ? `<img class="elogo" src="${etab().logo}">` : '<img class="logo" src="logo-mark.png" alt="Coach Examen">'}<div><b>Coach Examen</b><small>${esc(role() === 'super' && !ST.etabView ? 'Administration plateforme' : (etab().nom || ''))}</small></div></div>
    <div class="nav">${nav.map(n => `<a class="${ST.page === n[0] ? 'on' : ''}" onclick="go('${n[0]}')"><span class="ic">${n[2]}</span>${n[1]}${n[0] === 'anotes' && navAdminCount() ? ` <span class="nbadge">${navAdminCount()}</span>` : ''}</a>`).join('')}<a onclick="logout()"><span class="ic"><i class=ic-logout></i> </span>Déconnexion</a></div>
    <div class="sfoot">${licPill()}<b>Coach Examen</b> v${APP_VERSION}<br>Conçu par Coach Examen CI – Service Informatique<br>Assistance : TCHEA MARES · 07 48 88 46 37</div></aside>
   <main class="main"><div class="top">${ST.stack.length ? `<button class="back" onclick="back()">←</button>` : ''}<h1>${esc(title)}</h1>${syncBadge()}<div class="av" onclick="openDrawer()" title="${esc(nomU(u))}">${esc((u.prenoms || u.nom || '?')[0])}${esc((u.nom || '')[0] || '')}</div></div>
    <div class="content">${body}</div></main>
   <nav class="bnav">${bn.map(n => `<a class="${ST.page === n[0] ? 'on' : ''}" onclick="go('${n[0]}')"><span class="ic">${n[2]}</span>${n[1].split(' ')[0]}</a>`).join('')}<a onclick="openDrawer()"><span class="ic"><i class=ic-menu></i> </span>Menu</a></nav></div>`;
  if (AFTER[ST.page]) AFTER[ST.page]();
}
const P = {}, AFTER = {};

/* =========================================================
   ESPACE ENSEIGNANT
   ========================================================= */
function selAff(affs) { let a = affs.find(x => x.id === ST.aff); if (!a) { a = affs[0]; ST.aff = a && a.id; } return a; }
const affChips = (affs, a, fn = 'setS(\'aff\',') => `<div class="chips">${affs.map(x => `<button class="chip ${x.id === a.id ? 'on' : ''}" onclick="${fn}'${x.id}')">${esc(affLabel(x))}</button>`).join('')}</div>`;
const perSel = per => `<select onchange="setS('per',+this.value)">${selOpts(perOpts().map(([v, l]) => [v, l + (perOuverte(v) ? '' : ' (fermé)')]), per)}</select>`;
function curPer() { return ST.per || conf().periode || 1; }
function myNotifs() { const u = me(); return E('notifs').filter(n => n.to === 'profs' || n.to === u.id).sort((a, b) => b.at - a.at); }
function rappels() {
  const out = []; const affs = myAffs(); const ids = new Set(affs.map(a => a.id));
  const slots = all('edt').filter(s => ids.has(s.affId));
  const cah = all('cahier').filter(c => ids.has(c.affId));
  for (let k = 1; k <= 7 && out.length < 3; k++) {
    const d = new Date(); d.setDate(d.getDate() - k); const j = (d.getDay() + 6) % 7; const ds = isoD(d);
    slots.filter(s => +s.jour === j).forEach(s => { if (!cah.some(c => c.affId === s.affId && c.date === ds) && out.length < 3) out.push({ t: 'Cahier de textes à remplir', m: affLabel(get('affs', s.affId)) + ' — ' + fmtD(ds) + ' (' + s.hd + ')', act: `newCahier('${s.affId}','${ds}','${s.hd}','${s.hf}')` }); });
  }
  const per = conf().periode;
  affs.forEach(a => { if (!evalsOf(a.id, per).length && out.length < 5) out.push({ t: 'Rappel de saisie des notes', m: 'Aucune note en ' + affLabel(a) + ' pour le ' + perLabel(per).toLowerCase() + '.', act: `ST.aff='${a.id}';go('notes')` }); });
  return out;
}
P.home = () => {
  const u = me(), affs = myAffs(), cls = [...new Set(affs.map(a => a.classeId))], mats = [...new Set(affs.map(a => a.matiereId))];
  const nbEl = cls.reduce((n, c) => n + elevesDe(c).length, 0);
  const ids = new Set(affs.map(a => a.id));
  const tx = affs.map(a => taux(a.id)).filter(x => x != null);
  const txM = tx.length ? Math.round(avg(tx)) : 0;
  const j = (new Date().getDay() + 6) % 7, hm = nowHM();
  const slots = all('edt').filter(s => ids.has(s.affId));
  const next = [];
  for (let k = 0; k < 7 && next.length < 3; k++) { const jj = (j + k) % 7; slots.filter(s => +s.jour === jj && (k > 0 || s.hf > hm)).sort((a, b) => a.hd.localeCompare(b.hd)).forEach(s => next.length < 3 && next.push({ s, k })); }
  const evs = all('evals').filter(e => ids.has(e.affId)).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 4);
  const aps = all('appels').filter(e => ids.has(e.affId)).sort((a, b) => (b.date + b.hd).localeCompare(a.date + a.hd)).slice(0, 4);
  const nts = myNotifs().slice(0, 3); const rps = rappels();
  const h = new Date().getHours();
  return `<div class="phead"><h2>Bienvenue, ${esc(u.civ || '')} ${esc(u.nom)}</h2><div>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${esc(etab().nom || '')} · ${esc(perLabel(conf().periode))}</div></div>
  <div class="grid g2 g4"><div class="card stat"><span class="v">${cls.length}</span><span class="l">Classes affectées</span></div><div class="card stat"><span class="v">${nbEl}</span><span class="l">Élèves au total</span></div><div class="card stat"><span class="v">${mats.length}</span><span class="l">${esc(mats.map(m => matiere(m).nom).join(', ') || 'Matières')}</span></div><div class="card stat"><span class="v">${txM}%</span><span class="l">Exécution des programmes</span></div></div>
  <div class="grid gcol2" style="margin-top:12px">
   <div class="card"><h3>Prochains cours <a class="small" onclick="go('edt')">Voir tout</a></h3><div class="list">${next.length ? next.map(({ s, k }) => { const a = get('affs', s.affId); return `<div class="li click" onclick="ST.aff='${a.id}';go('appel')"><span class="pill ${k === 0 ? 'or' : 'bl'}">${k === 0 ? 'Aujourd’hui' : k === 1 ? 'Demain' : JOURS[(j + k) % 7] || ''}</span><div class="tx"><b>${esc(affLabel(a))}</b><small>${s.hd} – ${s.hf}${s.salle ? ' · Salle ' + esc(s.salle) : ''}</small></div><i class=ic-check></i></div>`; }).join('') : '<p class="muted small">Aucun cours programmé.</p>'}</div></div>
   <div class="card"><h3>Notifications et rappels <a class="small" onclick="go('notifs')">Tout voir</a></h3>${rps.map(r => `<div class="notif warn" style="cursor:pointer" onclick="${r.act}"><i class=ic-clock></i><div><b>${esc(r.t)}</b><small>${esc(r.m)}</small></div></div>`).join('')}${nts.map(n => `<div class="notif"><i class=ic-bell></i><div><b>${esc(n.titre)}</b><small>${esc(n.msg)} · ${fmtDT(n.at)}</small></div></div>`).join('')}${!rps.length && !nts.length ? '<p class="muted small">Rien de nouveau. Tout est à jour.</p>' : ''}</div>
   <div class="card"><h3>Dernières évaluations <a class="small" onclick="go('notes')">Notes</a></h3><div class="list">${evs.length ? evs.map(e => { const a = get('affs', e.affId) || {}; const vals = elevesDe(a.classeId).map(x => noteVal(e, x.id)).filter(v => v != null); return `<div class="li click" onclick="ST.aff='${e.affId}';saisie('${e.id}')"><div class="tx"><b>${esc(e.titre || TYPES[e.type])}</b><small>${esc(affLabel(a))} · ${fmtDs(e.date)}</small></div>${moyPill(avg(vals))}</div>`; }).join('') : '<p class="muted small">Aucune évaluation.</p>'}</div></div>
   <div class="card"><h3>Appels récents <a class="small" onclick="go('appel')">Faire l’appel</a></h3><div class="list">${aps.length ? aps.map(p => { const a = get('affs', p.affId) || {}; const st = Object.values(p.statuts || {}); const ab = st.filter(s => s.s === 'A' || s.s === 'AJ').length, rt = st.filter(s => s.s === 'R').length; return `<div class="li"><div class="tx"><b>${esc(affLabel(a))}</b><small>${fmtD(p.date)} · ${p.hd}–${p.hf}</small></div><span class="pill ${ab ? 'rd' : 'gr'}">${ab} abs.</span>${rt ? `<span class="pill or">${rt} ret.</span>` : ''}</div>`; }).join('') : '<p class="muted small">Aucun appel enregistré.</p>'}</div></div>
  </div>
  <div class="card" style="margin-top:12px"><h3>Taux d’exécution des programmes <a class="small" onclick="go('progression')">Détail</a></h3>${affs.map(a => { const t = taux(a.id); return `<div style="margin:8px 0"><div class="small" style="display:flex;justify-content:space-between"><span>${esc(affLabel(a))}</span><b>${t == null ? '–' : t + '%'}</b></div>${barH(t)}</div>`; }).join('') || '<p class="muted small">–</p>'}</div>`;
};

/* ----- Notes ----- */
P.notes = () => {
  const affs = myAffs(); if (!affs.length) return empty('Aucune classe ne vous est encore affectée. L’administration de votre établissement doit vous affecter vos classes.', '<i class=ic-school></i> ');
  const a = selAff(affs), per = curPer(), tab = ST.ntab || 'evals';
  const evs = evalsOf(a.id, per).reverse();
  const els = elevesDe(a.classeId);
  const ouvert = perOuverte(per);
  let html = affChips(affs, a) + `<div class="bar-tools">${perSel(per)}<span class="sp"></span>${ouvert ? `<button class="btn gr" onclick="saisirMoyennes()"><i class=ic-edit></i> Saisir les moyennes</button><button class="btn or" onclick="newEval()"><i class=ic-plus></i> Nouvelle évaluation</button>` : ''}</div>
   ${ouvert ? carteEnvoi(a, per) : `<div class="notif warn" style="margin-bottom:12px"><i class=ic-lock></i><div><b>${esc(perLabel(per))} fermé</b><small>${esc(perFermeMsg(per))} Vous serez prévenu dès son ouverture.</small></div></div>`}
   <div class="tabs"><a class="${tab === 'evals' ? 'on' : ''}" onclick="setS('ntab','evals')">Évaluations (${evs.length})</a><a class="${tab === 'moy' ? 'on' : ''}" onclick="setS('ntab','moy')">Moyennes et statistiques</a></div>`;
  if (tab === 'evals') {
    html += evs.length ? evs.map(e => { const vals = els.map(x => noteVal(e, x.id)).filter(v => v != null); return `<div class="entry" style="cursor:pointer" onclick="saisie('${e.id}')"><div class="hd"><div><b>${esc(e.titre || TYPES[e.type])}</b><br><small class="muted">${fmtD(e.date)} · sur ${e.bareme || 20}</small></div><span class="pill ${e.type === 'moy' ? 'gr' : e.type === 'compo' ? 'or' : e.type === 'devoir' ? 'bl' : ''}">${TYPES[e.type]}</span></div><div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap"><span>Notes saisies : <b>${vals.length}/${els.length}</b></span><span>Moyenne : <b>${fmtN(avg(vals))}</b>/20</span><span>Max : <b>${fmtN(vals.length ? Math.max(...vals) : null)}</b></span><span>Min : <b>${fmtN(vals.length ? Math.min(...vals) : null)}</b></span></div></div>`; }).join('')
      : empty('Aucune évaluation pour ce ' + conf().periodeType.toLowerCase() + '.', '<i class=ic-notes></i> ', ouvert ? `<button class="btn or" onclick="newEval()">Créer une évaluation</button>` : '');
  } else {
    const rows = els.map(x => ({ x, v: moyMat(a.id, x.id, per) }));
    const rg = rangs(rows.map(r => ({ id: r.x.id, v: r.v })));
    const vals = rows.map(r => r.v).filter(v => v != null);
    const sorted = rows.filter(r => r.v != null).sort((p, q) => q.v - p.v);
    html += `<div class="grid g2 g4" style="margin-bottom:12px"><div class="card stat"><span class="v">${fmtN(avg(vals))}</span><span class="l">Moyenne de la classe</span></div><div class="card stat"><span class="v">${vals.length ? Math.round(vals.filter(v => v >= 10).length * 100 / vals.length) : 0}%</span><span class="l">Moyennes ≥ 10</span></div><div class="card stat"><span class="v">${fmtN(vals.length ? Math.max(...vals) : null)}</span><span class="l">Plus forte moyenne</span></div><div class="card stat rd"><span class="v">${fmtN(vals.length ? Math.min(...vals) : null)}</span><span class="l">Plus faible moyenne</span></div></div>
     <div class="grid gcol2" style="margin-bottom:12px"><div class="card"><h3>Meilleurs élèves</h3>${sorted.slice(0, 3).map(r => `<div class="li"><div class="tx"><b>${esc(nomE(r.x))}</b></div>${moyPill(r.v)}</div>`).join('') || '<p class="muted small">–</p>'}</div><div class="card"><h3>À accompagner</h3>${sorted.slice(-3).reverse().filter(r => r.v < 10).map(r => `<div class="li"><div class="tx"><b>${esc(nomE(r.x))}</b></div>${moyPill(r.v)}</div>`).join('') || '<p class="muted small">Aucun élève sous la moyenne.</p>'}</div></div>
     <div class="bar-tools">${qBox('Rechercher un élève')}${triSel()}<span class="sp"></span><button class="btn sm" onclick="docFeuille('${a.id}',${per},'print')"><i class=ic-print></i> Feuille de notes</button><button class="btn ghost sm" onclick="docFeuille('${a.id}',${per},'pdf')">PDF</button><button class="btn ghost sm" onclick="docFeuille('${a.id}',${per},'xls')"><i class=ic-xls></i> Excel</button><button class="btn ghost sm" onclick="printRegNotes('${a.id}',${per})"><i class=ic-print></i> Registre</button><button class="btn ghost sm" onclick="xlsRegNotes('${a.id}',${per})"><i class=ic-xls></i> Excel</button></div>
     ${regNotesTable(a.id, per)}
     <p class="small muted">Calcul : ${conf().calcul === 'ci' ? '(moyenne des interrogations et devoirs + composition) ÷ 2' : `moyenne pondérée — interrogation ×${conf().poids.interro}, devoir ×${conf().poids.devoir}, composition ×${conf().poids.compo}`}. Règle fixée par l’établissement.</p>`;
  }
  return html;
};
function regNotesData(affId, per) {
  const a = get('affs', affId), evs = role() === 'prof' ? evalsOf(affId, per) : [], els = elevesDe(a.classeId);
  const rows = els.map(x => ({ x, notes: evs.map(e => e.notes && e.notes[x.id] !== '' && e.notes[x.id] != null ? e.notes[x.id] : ''), m: moyMat(affId, x.id, per, evs) }));
  const rg = rangs(rows.map(r => ({ id: r.x.id, v: r.m })));
  return { a, evs, rows, rg };
}
function regNotesTable(affId, per) {
  const { evs, rows: rows0, rg } = regNotesData(affId, per); const rows = trier(rows0.filter(r => qEl(r.x)), r => r.x, r => r.m);
  return tbl(['N°', 'Élève', ...evs.map(e => [`${esc((TYPES[e.type] || '').slice(0, 5))}.<br><small>${fmtDs(e.date).slice(0, 5)} /${e.bareme || 20}</small>`, 'c']), ['Moy.', 'c'], ['Rang', 'c'], 'Appréciation'],
    rows.map((r, i) => `<tr><td class="muted">${i + 1}</td><td><b>${esc(nomE(r.x))}</b><br><small class="muted">${esc(r.x.matricule || '')}</small></td>${r.notes.map(n => `<td class="c">${esc(String(n).replace('.', ','))}</td>`).join('')}<td class="c">${moyPill(r.m)}</td><td class="c">${rg[r.x.id] || '–'}</td><td class="small">${appr(r.m)}</td></tr>`));
}
function printRegNotes(affId, per) {
  const { a, evs, rows, rg } = regNotesData(affId, per);
  const p = me().role === 'prof' ? me() : user(a.profId);
  printDoc('Registre de notes', `<div class="pbox"><div><b>Classe :</b> ${esc(classe(a.classeId).nom)} · <b>Matière :</b> ${esc(matiere(a.matiereId).nom)} (coef. ${a.coef || 1})</div><div><b>${esc(perLabel(per))}</b> · Enseignant : ${esc(nomU(p))}</div></div>
   <table class="pt2"><tr><th>N°</th><th>Matricule</th><th>Nom et prénoms</th>${evs.map(e => `<th>${esc(TYPES[e.type])}<br>${fmtDs(e.date)} /${e.bareme || 20}</th>`).join('')}<th>Moyenne</th><th>Rang</th><th>Appréciation</th></tr>
   ${rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.x.matricule || '')}</td><td>${esc(nomE(r.x))}</td>${r.notes.map(n => `<td class="c">${esc(String(n).replace('.', ','))}</td>`).join('')}<td class="c"><b>${fmtN(r.m)}</b></td><td class="c">${rg[r.x.id] || ''}</td><td>${appr(r.m)}</td></tr>`).join('')}</table>
   <div class="psign"><div>L’enseignant</div><div>Le censeur / Directeur des études</div><div>Le chef d’établissement</div></div>`, evs.length > 6);
}
function xlsRegNotes(affId, per) {
  const { a, evs, rows, rg } = regNotesData(affId, per);
  exportXLS('Notes ' + affLabel(a) + ' ' + perLabel(per), [{ name: 'Notes', rows: [['N°', 'Matricule', 'Nom et prénoms', ...evs.map(e => TYPES[e.type] + ' ' + fmtDs(e.date) + ' /' + (e.bareme || 20)), 'Moyenne', 'Rang', 'Appréciation'], ...rows.map((r, i) => [i + 1, r.x.matricule || '', nomE(r.x), ...r.notes.map(n => n === '' ? '' : +String(n).replace(',', '.')), r.m == null ? '' : +r.m.toFixed(2), rg[r.x.id] || '', appr(r.m)])] }]);
}
function newEval() {
  const a = get('affs', ST.aff); if (!verifPer(curPer())) return;
  formModal('Nouvelle évaluation — ' + affLabel(a), [
    { k: 'type', label: 'Type d’évaluation', type: 'select', opts: Object.entries(TYPES).filter(t => t[0] !== 'moy') },
    { k: 'titre', label: 'Intitulé', ph: 'Ex. : Interrogation n°2 – Les alcools' },
    { row: [{ k: 'date', label: 'Date', type: 'date', def: today(), req: true }, { k: 'bareme', label: 'Noté sur', type: 'number', def: 20 }] },
    { k: 'periode', label: 'Période', type: 'select', opts: perOpts().filter(([v]) => perOuverte(v)), def: curPer() }
  ], {}, o => {
    if (!verifPer(o.periode)) return false;
    if (!(o.bareme > 0)) o.bareme = 20;
    const e = put('evals', { etabId: a.etabId, affId: a.id, type: o.type, titre: o.titre || TYPES[o.type], date: o.date, bareme: o.bareme, periode: +o.periode, notes: {} }, 'Évaluation « ' + (o.titre || TYPES[o.type]) + ' » — ' + affLabel(a));
    closeModal(); saisie(e.id); return false;
  });
}
function editEval(id) { ST.evalId = id; go('evalEdit', true); }
/* ----- Saisie élève par élève : Valider → élève suivant ----- */
function saisirMoyennes() {
  const a = get('affs', ST.aff), per = curPer(); if (!verifPer(per)) return;
  let e = all('evals').find(x => x.affId === a.id && x.type === 'moy' && +x.periode === +per);
  if (!e) e = put('evals', { etabId: a.etabId, affId: a.id, type: 'moy', titre: 'Moyennes du ' + perLabel(per).toLowerCase(), date: today(), bareme: 20, periode: per, notes: {} }, 'Saisie des moyennes — ' + affLabel(a) + ' — ' + perLabel(per));
  saisie(e.id);
}
function saisie(id, i) {
  const e = get('evals', id); const els = elevesDe(get('affs', e.affId).classeId);
  ST.evalId = id;
  ST.si = i != null ? i : Math.max(0, els.findIndex(x => e.notes[x.id] == null || e.notes[x.id] === '')); if (ST.si < 0) ST.si = 0;
  go('saisie', true);
}
P.saisie = () => {
  const e = get('evals', ST.evalId); if (!e) return empty('Évaluation introuvable');
  const a = get('affs', e.affId), els = elevesDe(a.classeId); const n = els.length;
  if (!n) return empty('Aucun élève dans cette classe.');
  const mine = a.profId === me().id && perOuverte(e.periode);
  const i = ST.si = Math.min(Math.max(0, ST.si || 0), n);
  const done = els.filter(x => e.notes[x.id] != null && e.notes[x.id] !== '').length;
  const fini = i >= n;
  const x = els[Math.min(i, n - 1)]; const cur = e.notes[x.id];
  const head = `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><b style="font-size:16px">${esc(e.titre)}</b><div class="small muted">${esc(affLabel(a))} · ${esc(perLabel(e.periode))} · sur ${e.bareme || 20}</div></div><button class="btn ghost sm" onclick="ST.evalId='${e.id}';ST.page='evalEdit';render()"><i class=ic-xls></i> Vue liste</button></div>
    <div class="small" style="display:flex;justify-content:space-between;margin:10px 0 5px"><span><b>${done}</b> / ${n} saisis</span><span>${Math.round(done * 100 / n)} %</span></div>${barH(Math.round(done * 100 / n))}</div>`;
  if (fini) return head + `<div class="card sbox" style="text-align:center"><i class=ic-check2 style="width:46px;height:46px;color:var(--g)"></i><h2 style="margin:10px 0 4px">Saisie terminée</h2><p class="muted">${done} ${e.type === 'moy' ? 'moyenne(s)' : 'note(s)'} sur ${n} élèves. Tout est enregistré sur l’appareil${CFG.mode === 'server' ? ' et partira en ligne dès qu’il y aura Internet' : ''}.</p>
    <div class="btns" style="justify-content:center;margin-top:14px"><button class="btn ghost" onclick="ST.si=${n - 1};render()">← Revenir au dernier élève</button><button class="btn ghost" onclick="back()">Terminer plus tard</button><button class="btn or" onclick="mettreEnLigne('${a.id}',${e.periode})"><i class=ic-upload></i> Mettre en ligne les moyennes</button></div>${n - done ? `<p class="small" style="color:var(--y);margin-top:12px">${n - done} élève(s) sans ${e.type === 'moy' ? 'moyenne' : 'note'} : touchez leur numéro ci-dessous pour compléter.</p>` : ''}</div>` + sGrid(e, els, i);
  return head + `<div class="card sbox">
    <div class="small muted">Élève ${i + 1} sur ${n}${x.matricule ? ' · ' + esc(x.matricule) : ''}</div>
    <div class="sname">${esc(x.nom)} <span>${esc(x.prenoms || '')}</span></div>
    <div class="sinput"><input id="sv" inputmode="decimal" autocomplete="off" value="${cur == null ? '' : esc(String(cur).replace('.', ','))}" ${mine ? '' : 'disabled'} placeholder="" onkeydown="if(event.key==='Enter'){event.preventDefault();sValider()}else if(event.key==='ArrowUp'){event.preventDefault();sGo(-1)}else if(event.key==='ArrowDown'){event.preventDefault();sGo(1)}"><span>/ ${e.bareme || 20}</span></div>
    <div id="serr" class="small" style="color:var(--r);min-height:18px"></div>
    ${!perOuverte(e.periode) ? `<div class="notif warn" style="text-align:left"><i class=ic-lock></i><div><b>${esc(perLabel(e.periode))} fermé</b><small>${esc(perFermeMsg(e.periode))}</small></div></div>` : ''}${mine ? `<button class="btn gr sbig" onclick="sValider()"><i class=ic-check2></i> Valider${i < n - 1 ? ' et passer au suivant' : ''}</button>
    <div class="snav"><button class="btn ghost" onclick="sGo(-1)" ${i === 0 ? 'disabled' : ''}>← Précédent</button><button class="btn ghost" onclick="sAbsent()">Absent / non noté</button><button class="btn ghost" onclick="sGo(1)">Suivant →</button></div>` : '<p class="muted small">Lecture seule.</p>'}
  </div>` + sGrid(e, els, i);
};
function sGrid(e, els, i) {
  return `<div class="card" style="margin-top:12px"><h3>Aller directement à un élève</h3><div class="sgrid">${els.map((x, k) => { const v = e.notes[x.id]; const has = v != null && v !== ''; return `<button class="${k === i ? 'on' : has ? 'ok' : ''}" onclick="sSave(false);ST.si=${k};render()" title="${esc(nomE(x))}"><b>${k + 1}</b><span>${has ? esc(String(v).replace('.', ',')) : '—'}</span></button>`; }).join('')}</div></div>`;
}
AFTER.saisie = () => { const i = $('#sv'); if (i && !i.disabled) { i.focus(); i.select(); } };
function sSave(strict) {
  const e = get('evals', ST.evalId); const inp = $('#sv'); if (!e || !inp || inp.disabled) return true; if (!perOuverte(e.periode)) return true;
  const a = get('affs', e.affId); const x = elevesDe(a.classeId)[ST.si]; if (!x) return true;
  const raw = inp.value.trim().replace(',', '.'); const b = +e.bareme || 20;
  const old = e.notes[x.id];
  if (raw === '') { if (!strict) return true; if (old == null || old === '') return true; }
  else { const v = +raw; if (isNaN(v) || v < 0 || v > b) { if (strict) { $('#serr').textContent = 'La valeur doit être comprise entre 0 et ' + b + '.'; inp.focus(); inp.select(); } return false; } if (old === v) return true; }
  const notes = { ...e.notes }; if (raw === '') delete notes[x.id]; else notes[x.id] = +raw;
  put('evals', { id: e.id, notes });
  return true;
}
function sValider() { if (!sSave(true)) return; ST.si++; sLog(); render(); }
function sGo(d) { if (!sSave(false)) { $('#serr').textContent = 'Valeur incorrecte : corrigez-la ou effacez-la.'; return; } ST.si = Math.max(0, ST.si + d); sLog(); render(); }
function sAbsent() { const e = get('evals', ST.evalId); if (!verifPer(e.periode)) return; const x = elevesDe(get('affs', e.affId).classeId)[ST.si]; const notes = { ...e.notes }; delete notes[x.id]; put('evals', { id: e.id, notes }); ST.si++; render(); }
let sLogT = null;
function sLog() { clearTimeout(sLogT); const id = ST.evalId; sLogT = setTimeout(() => { const e = get('evals', id); if (e) { logJ('Modification', 'evals', e, (e.type === 'moy' ? 'Moyennes saisies : ' : 'Notes saisies : ') + e.titre + ' — ' + affLabel(get('affs', e.affId))); save(); } }, 4000); }
P.evalEdit = () => {
  const e = get('evals', ST.evalId); if (!e) return empty('Évaluation introuvable');
  const a = get('affs', e.affId), els = elevesDe(a.classeId);
  const mine = a.profId === me().id && perOuverte(e.periode);
  return `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><b style="font-size:16px">${esc(e.titre)}</b><div class="small muted">${esc(affLabel(a))} · ${fmtD(e.date)} · ${esc(perLabel(e.periode))}</div></div><span class="pill or">${TYPES[e.type]} /${e.bareme || 20}</span></div>
   <div class="small" style="margin-top:8px;display:flex;gap:14px"><span>Saisies : <b id="ecount">–</b></span><span>Moyenne : <b id="eavg">–</b></span></div></div>
   <div class="card">${els.map((x, i) => `<div class="srow"><span class="num">${i + 1}</span><div class="nm"><b>${esc(nomE(x))}</b><small>${esc(x.matricule || '')}</small></div><input class="note" inputmode="decimal" data-id="${x.id}" value="${esc(e.notes && e.notes[x.id] != null ? String(e.notes[x.id]).replace('.', ',') : '')}" ${mine ? '' : 'disabled'} oninput="evalLive()" onkeydown="if(event.key==='Enter'){event.preventDefault();const n=document.querySelectorAll('input.note')[${i + 1}];if(n)n.focus();else saveEval()}"></div>`).join('') || '<p class="muted">Aucun élève dans cette classe.</p>'}
   <p class="small muted">Laissez vide pour un élève absent ou non noté (il n’est pas compté dans la moyenne).</p></div>
   ${mine ? `<div class="sticky-save"><button class="btn rd" style="flex:0 0 auto" onclick="delEval()"><i class=ic-trash></i> </button><button class="btn ghost" style="flex:0 0 auto" onclick="editEvalInfo()"><i class=ic-edit></i> Infos</button><button class="btn gr" onclick="saveEval()"><i class=ic-save></i> Enregistrer les notes</button></div>` : ''}`;
};
AFTER.evalEdit = () => evalLive();
function evalLive() {
  const e = get('evals', ST.evalId); if (!e) return; const b = +e.bareme || 20; const vals = [];
  document.querySelectorAll('input.note').forEach(i => { const s = i.value.trim().replace(',', '.'); if (s === '') { i.classList.remove('bad'); return; } const v = +s; const bad = isNaN(v) || v < 0 || v > b; i.classList.toggle('bad', bad); if (!bad) vals.push(v * 20 / b); });
  const c = $('#ecount'), m = $('#eavg'); if (c) c.textContent = vals.length + '/' + document.querySelectorAll('input.note').length; if (m) m.textContent = fmtN(avg(vals)) + '/20';
}
function saveEval() {
  const e = get('evals', ST.evalId); if (!verifPer(e.periode)) return; const b = +e.bareme || 20; const notes = {}; let err = 0;
  document.querySelectorAll('input.note').forEach(i => { const s = i.value.trim().replace(',', '.'); if (s === '') return; const v = +s; if (isNaN(v) || v < 0 || v > b) { err++; return; } notes[i.dataset.id] = v; });
  if (err) return toast(err + ' note(s) invalide(s) : elles doivent être comprises entre 0 et ' + b + '.');
  put('evals', { id: e.id, notes }, 'Notes saisies : ' + e.titre + ' — ' + affLabel(get('affs', e.affId)));
  toast('Notes enregistrées' + (CFG.mode === 'server' ? '' : '')); back();
}
function editEvalInfo() {
  const e = get('evals', ST.evalId);
  formModal('Modifier l’évaluation', [{ k: 'type', label: 'Type', type: 'select', opts: Object.entries(TYPES) }, { k: 'titre', label: 'Intitulé' }, { row: [{ k: 'date', label: 'Date', type: 'date', req: true }, { k: 'bareme', label: 'Noté sur', type: 'number' }] }, { k: 'periode', label: 'Période', type: 'select', opts: perOpts() }], e,
    o => { put('evals', { id: e.id, type: o.type, titre: o.titre, date: o.date, bareme: o.bareme > 0 ? o.bareme : 20, periode: +o.periode }, 'Évaluation modifiée : ' + o.titre); });
}
function delEval() { const e = get('evals', ST.evalId); if (!verifPer(e.periode)) return; confirmBox('Supprimer l’évaluation « ' + esc(e.titre) + ' » et toutes ses notes ?', () => { del('evals', e.id, 'Évaluation supprimée : ' + e.titre); toast('Évaluation supprimée'); back(); }, 'Supprimer', true); }

/* ----- Appel ----- */
P.appel = () => {
  const affs = myAffs(); if (!affs.length) return empty('Aucune classe affectée.', '<i class=ic-school></i> ');
  const a = selAff(affs);
  const d = ST.adate || today();
  const j = (new Date(d + 'T00:00').getDay() + 6) % 7;
  const slot = all('edt').filter(s => s.affId === a.id && +s.jour === j).sort((x, y) => x.hd.localeCompare(y.hd))[0];
  const hd = ST.ahd || (slot ? slot.hd : '07:30'), hf = ST.ahf || (slot ? slot.hf : '09:30');
  const ex = all('appels').find(p => p.affId === a.id && p.date === d && p.hd === hd);
  if (!ST.adraft || ST.adraft.key !== a.id + d + hd) ST.adraft = { key: a.id + d + hd, statuts: JSON.parse(JSON.stringify((ex && ex.statuts) || {})) };
  const S = ST.adraft.statuts;
  const els = elevesDe(a.classeId);
  const cnt = { P: 0, A: 0, R: 0, AJ: 0 }; els.forEach(x => cnt[(S[x.id] || {}).s || 'P']++);
  const tab = ST.atab || 'appel';
  let html = affChips(affs, a, "ST.adraft=null;ST.ahd=null;ST.ahf=null;setS('aff',") + `<div class="tabs"><a class="${tab === 'appel' ? 'on' : ''}" onclick="setS('atab','appel')">Faire l’appel</a><a class="${tab === 'hist' ? 'on' : ''}" onclick="setS('atab','hist')">Historique</a><a class="${tab === 'recap' ? 'on' : ''}" onclick="setS('atab','recap')">Heures d’absence</a></div>`;
  if (tab === 'appel') {
    html += `<div class="card" style="margin-bottom:12px"><div class="row2" style="display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px"><label style="margin:0">Date<input type="date" value="${d}" onchange="ST.adate=this.value;ST.ahd=null;ST.ahf=null;render()"></label><label style="margin:0">Début<input type="time" value="${hd}" onchange="ST.ahd=this.value;render()"></label><label style="margin:0">Fin<input type="time" value="${hf}" onchange="ST.ahf=this.value;render()"></label></div>
     ${ex ? `<p class="small" style="color:var(--y);margin:8px 0 0"><i class=ic-edit></i> Appel déjà enregistré pour ce cours : vous le modifiez.</p>` : ''}
     <div class="small" style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><span class="pill gr">${cnt.P} présents</span><span class="pill rd">${cnt.A} absents</span><span class="pill or">${cnt.R} retards</span><span class="pill bl">${cnt.AJ} justifiés</span></div></div>
     <div class="card"><div class="small muted" style="display:flex;justify-content:space-between;margin-bottom:4px"><span>P = présent · A = absent · R = retard · AJ = absence justifiée</span><a onclick="allPresent()" style="cursor:pointer">Tous présents</a></div>
     <div style="margin:2px 0 6px">${qBox('Rechercher un élève')}</div>
     ${els.map((x, i) => { if (!qEl(x)) return ''; const s = (S[x.id] || {}).s || 'P'; return `<div class="srow"><span class="num">${i + 1}</span><div class="nm"><b>${esc(nomE(x))}</b><small>${esc(x.matricule || '')}</small></div><div class="st4">${['P', 'A', 'R', 'AJ'].map(k => `<button class="${k} ${s === k ? 'on' : ''}" onclick="setSt('${x.id}','${k}')">${k}</button>`).join('')}</div></div>${s !== 'P' ? `<div class="motif"><input placeholder="${s === 'R' ? 'Heure d’arrivée / remarque' : 'Motif (si connu)'}" value="${esc((S[x.id] || {}).motif || '')}" oninput="setMotif('${x.id}',this.value)"></div>` : ''}`; }).join('')}</div>
     <div class="sticky-save">${ex ? `<button class="btn rd" style="flex:0 0 auto" onclick="delAppel('${ex.id}')"><i class=ic-trash></i> </button>` : ''}<button class="btn gr" onclick="saveAppel()"><i class=ic-save></i> Enregistrer l’appel</button></div>`;
  } else if (tab === 'hist') {
    const aps = all('appels').filter(p => p.affId === a.id).sort((x, y) => (y.date + y.hd).localeCompare(x.date + x.hd));
    html += `<div class="bar-tools"><span class="sp"></span><button class="btn ghost sm" onclick="printAppels('${a.id}')"><i class=ic-print></i> Registre d’appel PDF</button></div>` + (aps.length ? `<div class="card"><div class="list">${aps.map(p => { const st = Object.entries(p.statuts || {}).filter(([, s]) => s.s !== 'P'); return `<div class="li click" onclick="ST.atab='appel';ST.adate='${p.date}';ST.ahd='${p.hd}';ST.ahf='${p.hf}';ST.adraft=null;render()"><div class="tx"><b>${fmtD(p.date)} · ${p.hd}–${p.hf}</b><small>${st.length ? st.map(([id, s]) => esc(nomE(get('eleves', id))) + ' (' + s.s + ')').join(', ') : 'Tous présents'}</small></div><span>›</span></div>`; }).join('')}</div></div>` : empty('Aucun appel enregistré pour cette classe.', '<i class=ic-check></i> '));
  } else {
    const per = curPer();
    const aps = all('appels').filter(p => p.affId === a.id && +p.periode === +per);
    html += `<div class="bar-tools">${perSel(per)}<span class="small muted">${aps.length} cours enregistrés</span></div>` + tbl(['Élève', ['Abs. non just.', 'c'], ['Abs. justifiées', 'c'], ['Total', 'c'], ['Retards', 'c']], els.map(x => { const s = absStats(x.id, aps); return `<tr><td>${esc(nomE(x))}</td><td class="c">${s.A ? `<span class="pill rd">${fmtH(s.A)}</span>` : '–'}</td><td class="c">${s.AJ ? fmtH(s.AJ) : '–'}</td><td class="c"><b>${fmtH(s.T)}</b></td><td class="c">${s.R || '–'}</td></tr>`; }));
  }
  return html;
};
function setSt(id, s) { const S = ST.adraft.statuts; if (s === 'P') delete S[id]; else S[id] = { ...(S[id] || {}), s }; render(); }
function setMotif(id, v) { const S = ST.adraft.statuts; if (S[id]) S[id].motif = v; }
function allPresent() { ST.adraft.statuts = {}; render(); }
function saveAppel() {
  const a = get('affs', ST.aff); const d = ST.adate || today();
  const j = (new Date(d + 'T00:00').getDay() + 6) % 7;
  const slot = all('edt').filter(s => s.affId === a.id && +s.jour === j).sort((x, y) => x.hd.localeCompare(y.hd))[0];
  const hd = ST.ahd || (slot ? slot.hd : '07:30'), hf = ST.ahf || (slot ? slot.hf : '09:30');
  if (hf <= hd) return toast('L’heure de fin doit être après l’heure de début.');
  const ex = all('appels').find(p => p.affId === a.id && p.date === d && p.hd === hd);
  const statuts = {}; Object.entries(ST.adraft.statuts).forEach(([id, s]) => { if (s.s && s.s !== 'P') statuts[id] = s; });
  const nb = Object.values(statuts).filter(s => s.s === 'A' || s.s === 'AJ').length;
  put('appels', { id: ex ? ex.id : undefined, etabId: a.etabId, affId: a.id, classeId: a.classeId, date: d, hd, hf, periode: ex ? ex.periode : conf().periode, statuts }, 'Appel ' + affLabel(a) + ' du ' + fmtDs(d) + ' (' + nb + ' absent(s))');
  ST.adraft = null; toast('Appel enregistré — ' + nb + ' absent(s)'); render();
}
function delAppel(id) { confirmBox('Supprimer cet appel ?', () => { const p = get('appels', id); del('appels', id, 'Appel supprimé du ' + fmtDs(p.date)); ST.adraft = null; render(); }, 'Supprimer', true); }
function printAppels(affId) {
  const a = get('affs', affId), els = elevesDe(a.classeId);
  const aps = all('appels').filter(p => p.affId === affId).sort((x, y) => (x.date + x.hd).localeCompare(y.date + y.hd)).slice(-14);
  printDoc('Registre d’appel', `<div class="pbox"><div><b>Classe :</b> ${esc(classe(a.classeId).nom)} · <b>Matière :</b> ${esc(matiere(a.matiereId).nom)}</div><div>Enseignant : ${esc(nomU(user(a.profId)))}</div></div>
   <table class="pt2"><tr><th>N°</th><th>Nom et prénoms</th>${aps.map(p => `<th>${fmtDs(p.date).slice(0, 5)}<br>${p.hd}</th>`).join('')}<th>H. abs.</th><th>Ret.</th></tr>
   ${els.map((x, i) => { const s = absStats(x.id, aps); return `<tr><td class="c">${i + 1}</td><td>${esc(nomE(x))}</td>${aps.map(p => { const v = p.statuts && p.statuts[x.id]; return `<td class="c">${v ? v.s : '•'}</td>`; }).join('')}<td class="c">${s.T || ''}</td><td class="c">${s.R || ''}</td></tr>`; }).join('')}</table><p style="font-size:9.5px">• présent · A absent · R retard · AJ absence justifiée</p>`, true);
}

/* ----- Cahier de textes ----- */
P.cahier = () => {
  const affs = myAffs(); if (!affs.length) return empty('Aucune classe affectée.', '<i class=ic-school></i> ');
  const f = ST.cf || 'all'; const q = ST.cq || '';
  const ids = f === 'all' ? new Set(affs.map(a => a.id)) : new Set([f]);
  const list = all('cahier').filter(c => ids.has(c.affId) && (!q || c.date === q) && okQ(c.chapitre, c.lecon, c.contenu, c.travail)).sort((a, b) => (b.date + b.hd).localeCompare(a.date + a.hd));
  return `<div class="chips"><button class="chip ${f === 'all' ? 'on' : ''}" onclick="setS('cf','all')">Toutes mes classes</button>${affs.map(a => `<button class="chip ${f === a.id ? 'on' : ''}" onclick="setS('cf','${a.id}')">${esc(affLabel(a))}</button>`).join('')}</div>
   <div class="bar-tools">${qBox('Rechercher une leçon…')}<input type="date" value="${q}" onchange="setS('cq',this.value)" title="Rechercher par date">${q ? `<button class="btn ghost sm" onclick="setS('cq','')">✕</button>` : ''}<span class="sp"></span>${f !== 'all' ? `<button class="btn ghost sm" onclick="printCahier('${f}')"><i class=ic-print></i> PDF</button>` : ''}<button class="btn or" onclick="newCahier()"><i class=ic-plus></i> Nouvelle séance</button></div>
   ${list.length ? list.map(c => entryCahier(c, true)).join('') : empty(q ? 'Aucune séance à cette date.' : 'Votre cahier de textes est vide.', '<i class=ic-book></i> ', `<button class="btn or" onclick="newCahier()">Remplir une séance</button>`)}`;
};
function entryCahier(c, edit) {
  const a = get('affs', c.affId) || {};
  return `<div class="entry"><div class="hd"><div><b>${esc(c.lecon || c.chapitre || 'Séance')}</b><br><small class="muted">${esc(affLabel(a))} · ${fmtD(c.date)} · ${c.hd || ''}–${c.hf || ''}</small></div><div class="btns">${c.visa ? `<span class="pill gr" title="${esc(c.visa.remarque || '')}"><i class=ic-check2></i> Visé</span>` : ''}${edit && !c.visa ? `<button class="btn ghost sm" onclick="editCahier('${c.id}')"><i class=ic-edit></i> </button>` : ''}</div></div>
   ${c.chapitre ? `<div class="k">Chapitre</div><p>${esc(c.chapitre)}</p>` : ''}${c.contenu ? `<div class="k">Contenu du cours</div><p>${esc(c.contenu)}</p>` : ''}${c.exercices ? `<div class="k">Exercices réalisés</div><p>${esc(c.exercices)}</p>` : ''}${c.travail ? `<div class="k">Travail à faire</div><p>${esc(c.travail)}</p>` : ''}${c.obs ? `<div class="k">Observations</div><p>${esc(c.obs)}</p>` : ''}
   ${c.visa ? `<p class="small" style="color:var(--g)">Visé par ${esc(c.visa.by)} le ${fmtDT(c.visa.at)}${c.visa.remarque ? ' — « ' + esc(c.visa.remarque) + ' »' : ''}</p>` : ''}</div>`;
}
function newCahier(affId, date, hd, hf) { ST.cedit = { affId: affId || (ST.cf && ST.cf !== 'all' ? ST.cf : (myAffs()[0] || {}).id), date: date || today(), hd: hd || '', hf: hf || '' }; go('cahierEdit', true); }
function editCahier(id) { ST.cedit = { ...get('cahier', id) }; go('cahierEdit', true); }
P.cahierEdit = () => {
  const c = ST.cedit || {}; const affs = myAffs();
  if (!c.hd) { const j = (new Date((c.date || today()) + 'T00:00').getDay() + 6) % 7; const s = all('edt').find(x => x.affId === c.affId && +x.jour === j); if (s) { c.hd = s.hd; c.hf = s.hf; } }
  const lec = lecOf(c.affId);
  return `<div class="card"><div class="form">
   <label>Classe et matière<select id="c_aff" onchange="ST.cedit.affId=this.value;render()">${selOpts(affs.map(a => [a.id, affLabel(a)]), c.affId)}</select></label>
   <div style="display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px"><label>Date<input type="date" id="c_date" value="${esc(c.date || today())}"></label><label>Début<input type="time" id="c_hd" value="${esc(c.hd || '')}"></label><label>Fin<input type="time" id="c_hf" value="${esc(c.hf || '')}"></label></div>
   ${lec.length ? `<label>Reprendre une leçon de la progression<select onchange="pickLecon(this.value)"><option value="">— Choisir —</option>${lec.map(l => `<option value="${l.id}">${esc(l.chapitre + ' › ' + l.titre)}</option>`).join('')}</select></label>` : ''}
   <label>Chapitre étudié<input id="c_chapitre" value="${esc(c.chapitre || '')}"></label>
   <label>Leçon effectuée<input id="c_lecon" value="${esc(c.lecon || '')}"></label>
   <label>Contenu du cours<textarea id="c_contenu" placeholder="Plan, notions vues, définitions…">${esc(c.contenu || '')}</textarea></label>
   <label>Exercices réalisés<textarea id="c_exercices" style="min-height:60px">${esc(c.exercices || '')}</textarea></label>
   <label>Travail à faire à domicile<textarea id="c_travail" style="min-height:60px">${esc(c.travail || '')}</textarea></label>
   <label>Observations éventuelles<textarea id="c_obs" style="min-height:50px">${esc(c.obs || '')}</textarea></label>
   ${lec.length ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="c_mark" ${c.lecId ? 'checked' : ''}> Marquer la leçon comme terminée dans la progression</label>` : ''}
  </div></div>
  <div class="sticky-save">${c.id ? `<button class="btn rd" style="flex:0 0 auto" onclick="delCahier('${c.id}')"><i class=ic-trash></i> </button>` : ''}<button class="btn gr" onclick="saveCahier()"><i class=ic-save></i> Enregistrer la séance</button></div>`;
};
function pickLecon(id) { const l = get('lecons', id); if (!l) return; $('#c_chapitre').value = l.chapitre; $('#c_lecon').value = l.titre; ST.cedit.lecId = id; const m = $('#c_mark'); if (m) m.checked = true; }
function saveCahier() {
  const c = ST.cedit; const v = k => ($('#c_' + k) || {}).value?.trim() || '';
  const o = { affId: $('#c_aff').value, date: v('date'), hd: v('hd'), hf: v('hf'), chapitre: v('chapitre'), lecon: v('lecon'), contenu: v('contenu'), exercices: v('exercices'), travail: v('travail'), obs: v('obs') };
  if (!o.date) return toast('Indiquez la date du cours.');
  if (!o.lecon && !o.chapitre && !o.contenu) return toast('Renseignez au moins le chapitre, la leçon ou le contenu.');
  const a = get('affs', o.affId);
  put('cahier', { id: c.id, etabId: a.etabId, classeId: a.classeId, ...o }, 'Cahier de textes ' + affLabel(a) + ' du ' + fmtDs(o.date));
  const m = $('#c_mark'); if (m && m.checked && c.lecId) { const l = get('lecons', c.lecId); if (l && l.etat !== 'fait') put('lecons', { id: l.id, etat: 'fait', faitLe: o.date }, 'Leçon terminée : ' + l.titre); }
  toast('Séance enregistrée'); back();
}
function delCahier(id) { confirmBox('Supprimer cette séance du cahier de textes ?', () => { del('cahier', id, 'Séance supprimée du cahier de textes'); back(); }, 'Supprimer', true); }
function printCahier(affId) {
  const a = get('affs', affId); const list = all('cahier').filter(c => c.affId === affId).sort((x, y) => (x.date + x.hd).localeCompare(y.date + y.hd));
  printDoc('Cahier de textes', `<div class="pbox"><div><b>Classe :</b> ${esc(classe(a.classeId).nom)} · <b>Matière :</b> ${esc(matiere(a.matiereId).nom)}</div><div>Enseignant : ${esc(nomU(user(a.profId)))}</div></div>
   <table class="pt2"><tr><th style="width:70px">Date / heure</th><th style="width:22%">Chapitre / leçon</th><th>Contenu et exercices</th><th style="width:20%">Travail à faire</th><th style="width:60px">Visa</th></tr>
   ${list.map(c => `<tr><td>${fmtDs(c.date)}<br>${c.hd || ''}–${c.hf || ''}</td><td><b>${esc(c.chapitre)}</b><br>${esc(c.lecon)}</td><td>${esc(c.contenu).replace(/\n/g, '<br>')}${c.exercices ? '<br><i>Exercices : ' + esc(c.exercices) + '</i>' : ''}${c.obs ? '<br><small>Obs. : ' + esc(c.obs) + '</small>' : ''}</td><td>${esc(c.travail)}</td><td class="c">${c.visa ? '<i class=ic-check2></i> ' + fmtDs(new Date(c.visa.at).toISOString().slice(0, 10)) : ''}</td></tr>`).join('')}</table>`);
}

/* ----- Progression ----- */
P.progression = () => {
  const affs = myAffs(); if (!affs.length) return empty('Aucune classe affectée.', '<i class=ic-school></i> ');
  const a = selAff(affs); const l = lecOf(a.id); const t = taux(a.id) || 0;
  const chaps = [...new Set(l.map(x => x.chapitre))];
  const nf = l.filter(x => x.etat === 'fait').length, nc = l.filter(x => x.etat === 'cours').length;
  return affChips(affs, a) + `<div class="card" style="display:flex;gap:16px;align-items:center;margin-bottom:12px"><div class="ring" style="--v:${t}"><span>${t}%<small>exécuté</small></span></div><div style="flex:1"><b>${esc(affLabel(a))}</b><div class="small" style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><span class="pill gr">${nf} terminée(s)</span><span class="pill or">${nc} en cours</span><span class="pill">${l.length - nf - nc} non abordée(s)</span></div><div class="btns" style="margin-top:10px"><button class="btn or sm" onclick="addLecon()"><i class=ic-plus></i> Leçon</button><button class="btn ghost sm" onclick="importProg()"><i class=ic-clip></i> Coller un programme</button><button class="btn ghost sm" onclick="printProg('${a.id}')"><i class=ic-print></i> PDF</button></div></div></div>
   ${l.length ? `<div class="bar-tools">${qBox('Rechercher une leçon ou un chapitre')}</div>` : ''}${l.length ? chaps.map(ch => { const ls = l.filter(x => x.chapitre === ch && okQ(x.chapitre, x.titre)); if (!ls.length) return ''; const f = ls.filter(x => x.etat === 'fait').length; return `<div class="chap"><h4><span>${esc(ch)}</span><span class="small muted">${f}/${ls.length}</span></h4>${ls.map(x => `<div class="les"><div class="tx">${esc(x.titre)}${x.faitLe ? `<br><small class="muted">Terminée le ${fmtDs(x.faitLe)}</small>` : ''}</div><button class="state ${x.etat || 'todo'}" onclick="cycleLecon('${x.id}')">${ETATS[x.etat || 'todo']}</button><button class="mini" onclick="moveLecon('${x.id}',-1)">↑</button><button class="mini" onclick="moveLecon('${x.id}',1)">↓</button><button class="mini" onclick="editLecon('${x.id}')"><i class=ic-edit></i> </button></div>`).join('')}</div>`; }).join('')
      : empty('Aucune leçon enregistrée. Ajoutez les chapitres et leçons de votre programme, ou collez-le en une fois.', '<i class=ic-chart></i> ')}
   <p class="small muted">Touchez l’état d’une leçon pour le changer : non abordée → en cours → terminée.</p>`;
};
function cycleLecon(id) { const l = get('lecons', id); const n = { todo: 'cours', cours: 'fait', fait: 'todo' }[l.etat || 'todo']; put('lecons', { id, etat: n, faitLe: n === 'fait' ? today() : '' }, 'Leçon « ' + l.titre + ' » : ' + ETATS[n]); render(); }
function moveLecon(id, d) { const l = get('lecons', id); const ls = lecOf(l.affId); const i = ls.findIndex(x => x.id === id), j = i + d; if (j < 0 || j >= ls.length) return; [ls[i], ls[j]] = [ls[j], ls[i]]; ls.forEach((x, k) => { if (x.ordre !== k + 1) put('lecons', { id: x.id, ordre: k + 1 }); }); render(); }
function addLecon() {
  const a = get('affs', ST.aff); const chaps = [...new Set(lecOf(a.id).map(x => x.chapitre))];
  formModal('Nouvelle leçon', [{ k: 'chapitre', label: 'Chapitre', type: chaps.length ? 'select' : 'text', opts: [...chaps.map(c => [c, c]), ['__new', 'Nouveau chapitre…']], req: true }, { k: 'nouveau', label: 'Nom du nouveau chapitre (si nouveau)' }, { k: 'titre', label: 'Titre de la leçon', req: true }], {},
    o => { const ch = o.chapitre === '__new' || !chaps.length ? (o.nouveau || o.chapitre) : o.chapitre; if (!ch || ch === '__new') { toast('Indiquez le chapitre'); return false; } const ls = lecOf(a.id); put('lecons', { etabId: a.etabId, affId: a.id, chapitre: ch, titre: o.titre, etat: 'todo', ordre: ls.length + 1 }, 'Leçon ajoutée : ' + o.titre); });
}
function editLecon(id) {
  const l = get('lecons', id);
  formModal('Modifier la leçon', [{ k: 'chapitre', label: 'Chapitre', req: true }, { k: 'titre', label: 'Titre', req: true }, { k: 'etat', label: 'État', type: 'select', opts: Object.entries(ETATS) }], l,
    o => { put('lecons', { id, ...o, faitLe: o.etat === 'fait' ? (l.faitLe || today()) : '' }, 'Leçon modifiée : ' + o.titre); }, `<button class="btn rd" onclick="closeModal();del('lecons','${id}','Leçon supprimée');render()">Supprimer</button>`);
}
function importProg() {
  openModal('Coller un programme', `<p class="small muted">Une ligne par élément. Commencez les chapitres par <b>#</b>. Exemple :</p><pre class="small" style="background:var(--bg);padding:8px;border-radius:8px"># Mécanique\nCinématique du point\nMouvement du centre d’inertie\n# Chimie\nLes alcools</pre><textarea id="ptxt" style="width:100%;min-height:180px"></textarea>`, `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" onclick="doImportProg()">Ajouter</button>`);
}
function doImportProg() {
  const a = get('affs', ST.aff); let ch = 'Programme', n = lecOf(a.id).length, k = 0;
  $('#ptxt').value.split('\n').map(s => s.trim()).filter(Boolean).forEach(s => { if (s.startsWith('#')) ch = s.replace(/^#+\s*/, ''); else { put('lecons', { etabId: a.etabId, affId: a.id, chapitre: ch, titre: s.replace(/^[-•*\d.)\s]+/, ''), etat: 'todo', ordre: ++n }); k++; } });
  logJ('Création', 'lecons', { id: a.id, etabId: a.etabId }, k + ' leçons importées — ' + affLabel(a)); save();
  closeModal(); toast(k + ' leçon(s) ajoutée(s)'); render();
}
function printProg(affId) {
  const a = get('affs', affId), l = lecOf(affId), t = taux(affId) || 0;
  printDoc('Fiche de progression', `<div class="pbox"><div><b>Classe :</b> ${esc(classe(a.classeId).nom)} · <b>Matière :</b> ${esc(matiere(a.matiereId).nom)}</div><div>Enseignant : ${esc(nomU(user(a.profId)))} · <b>Taux d’exécution : ${t}%</b></div></div>
   <table class="pt2"><tr><th>N°</th><th>Chapitre</th><th>Leçon</th><th>État</th><th>Terminée le</th></tr>${l.map((x, i) => `<tr><td class="c">${i + 1}</td><td>${esc(x.chapitre)}</td><td>${esc(x.titre)}</td><td>${ETATS[x.etat || 'todo']}</td><td class="c">${x.faitLe ? fmtDs(x.faitLe) : ''}</td></tr>`).join('')}</table>`);
}

/* ----- Emploi du temps / élèves / notifs / historique ----- */
function edtView(slots, lab) {
  const j = (new Date().getDay() + 6) % 7;
  return JOURS.map((d, i) => { const s = slots.filter(x => +x.jour === i).sort((a, b) => a.hd.localeCompare(b.hd)); if (!s.length) return ''; return `<div class="day ${i === j ? 'today' : ''}"><h4>${d}${i === j ? ' · aujourd’hui' : ''}</h4>${s.map(x => `<div class="slot"><span class="h">${x.hd} – ${x.hf}</span><div style="flex:1"><b>${esc(lab(x))}</b>${x.salle ? `<br><small class="muted">Salle ${esc(x.salle)}</small>` : ''}</div></div>`).join('')}</div>`; }).join('') || empty('Aucun cours dans l’emploi du temps.', '<i class=ic-calendar></i> ');
}
P.edt = () => { const ids = new Set(myAffs().map(a => a.id)); return edtView(all('edt').filter(s => ids.has(s.affId)), s => affLabel(get('affs', s.affId))); };
P.eleves = () => {
  const affs = myAffs(); const cls = [...new Set(affs.map(a => a.classeId))].map(classe).sort(sortCl);
  if (!cls.length) return empty('Aucune classe affectée.', '<i class=ic-school></i> ');
  const pk = pickCls(cls, 'ecl', { titre: 'Mes classes', aide: 'Touchez une classe pour voir ses élèves.' }); if (!pk.c) return pk.html; const c = pk.c; const els = elevesDe(c.id); const q = (ST.eq || '').toLowerCase();
  const f = els.filter(e => !q || (nomE(e) + ' ' + (e.matricule || '')).toLowerCase().includes(q));
  return `${pk.html}
   <div class="bar-tools"><input placeholder="Rechercher un élève" value="${esc(ST.eq || '')}" oninput="ST.eq=this.value;clearTimeout(window._eqT);window._eqT=setTimeout(()=>{render();const i=document.querySelector('.bar-tools input');i.focus();i.setSelectionRange(99,99)},300)" style="flex:1"></div>
   <div class="card"><div class="list">${f.map((e, i) => `<div class="li click" onclick="ficheEleve('${e.id}')"><span class="av" style="width:34px;height:34px;font-size:12px;background:${e.sexe === 'F' ? '#D9577A' : 'var(--p2)'}">${esc((e.nom || '?')[0] + (e.prenoms || ' ')[0])}</span><div class="tx"><b>${esc(nomE(e))}</b><small>${esc(e.matricule || 'Sans matricule')} · ${e.sexe === 'F' ? 'Fille' : 'Garçon'}</small></div><span>›</span></div>`).join('') || '<p class="muted">Aucun élève.</p>'}</div></div>`;
};
function ficheEleve(id) {
  const e = get('eleves', id); const per = conf().periode; const r = role();
  const affs = r === 'prof' ? myAffs().filter(a => a.classeId === e.classeId) : affsClasse(e.classeId);
  const aps = all('appels').filter(p => affs.some(a => a.id === p.affId));
  const s = absStats(id, aps);
  openModal(nomE(e), `${e.photo ? `<img src="${e.photo}" style="float:right;width:84px;height:112px;object-fit:cover;border:1px solid var(--b);margin:10px 0 6px 10px">` : ''}<div class="grid g2" style="margin-top:10px"><div><small class="muted">Matricule</small><br><b>${esc(e.matricule || '–')}</b></div><div><small class="muted">Classe</small><br><b>${esc(classe(e.classeId).nom)}</b></div><div><small class="muted">Sexe</small><br><b>${e.sexe === 'F' ? 'Féminin' : 'Masculin'}</b></div><div><small class="muted">Date de naissance</small><br><b>${e.naissance ? fmtDs(e.naissance) : 'Non renseignée'}</b></div>${e.contact ? `<div><small class="muted">Contact parent</small><br><b>${esc(e.contact)}</b></div>` : ''}</div>
   <h4 style="margin:16px 0 6px">Moyennes — ${esc(perLabel(per))}</h4>${affs.map(a => `<div class="li"><div class="tx"><b>${esc(matiere(a.matiereId).nom)}</b></div>${moyPill(moyMat(a.id, id, per))}</div>`).join('') || '<p class="muted small">–</p>'}
   <h4 style="margin:16px 0 6px">Assiduité ${r === 'prof' ? '(dans vos cours)' : ''}</h4><div class="btns"><span class="pill rd">${fmtH(s.A)} non justifiées</span><span class="pill bl">${fmtH(s.AJ)} justifiées</span><span class="pill or">${s.R} retard(s)</span></div>
   ${r === 'prof' ? '<p class="small muted" style="margin-top:14px">Les informations administratives sont gérées par l’établissement.</p>' : ''}`);
}
P.notifs = () => {
  const ns = myNotifs(); const rps = rappels(); ns.forEach(n => CFG.read[n.id] = 1); save();
  return (rps.length ? `<div class="card" style="margin-bottom:12px"><h3>Rappels</h3>${rps.map(r => `<div class="notif warn" style="cursor:pointer" onclick="${r.act}"><i class=ic-clock></i><div><b>${esc(r.t)}</b><small>${esc(r.m)}</small></div></div>`).join('')}</div>` : '') +
    `<div class="card"><h3>Messages de l’administration</h3>${ns.map(n => `<div class="notif"><i class=ic-${n.kind === 'edt' ? 'calendar' : n.kind === 'aff' ? 'school' : 'bell'}></i><div><b>${esc(n.titre)}</b><small>${esc(n.msg)}<br>${fmtDT(n.at)}${n.auteur ? ' · ' + esc(n.auteur) : ''}</small></div></div>`).join('') || '<p class="muted small">Aucun message.</p>'}</div>`;
};
P.historique = () => {
  const j = all('journal').filter(x => x.userId === me().id && okQ(x.resume, x.action)).sort((a, b) => b.at - a.at).slice(0, 200);
  return `<div class="bar-tools">${qBox('Rechercher dans mon historique')}</div><div class="card"><div class="list">${j.map(x => `<div class="li"><span>${x.action === 'Création' ? '<span class=dot></span>' : x.action === 'Suppression' ? '<span class="dot r"></span>' : '<span class="dot o"></span>'}</span><div class="tx"><b>${esc(x.resume)}</b><small>${fmtDT(x.at)} · ${esc(x.action)}</small></div></div>`).join('') || '<p class="muted small">Aucune activité pour le moment.</p>'}</div></div>`;
};
P.compte = () => {
  const u = me();
  return `<div class="card"><h3>${esc(nomU(u))}</h3><div class="small muted">Identifiant : <b>${esc(u.login)}</b> · Profil : <b>${{ prof: 'Enseignant', admin: 'Administrateur d’établissement', super: 'Administrateur général' }[u.role]}</b>${u.tel ? ' · ' + esc(u.tel) : ''}</div>${u.etabId ? `<div class="small muted" style="margin-top:4px">${esc(get('etabs', u.etabId)?.nom || '')}</div>` : ''}
   <div class="btns" style="margin-top:14px"><button class="btn" onclick="changePw()"><i class=ic-key></i> Changer mon mot de passe</button><button class="btn ghost" onclick="logout()"><i class=ic-logout></i> Déconnexion</button></div></div>
   <div class="card" style="margin-top:12px"><h3>Synchronisation</h3>${CFG.mode === 'server' ? `<p class="small">Serveur : <b>${esc(CFG.server)}</b><br>Dernière synchronisation : <b>${fmtDT(CFG.lastOk) || 'jamais'}</b><br>Modifications en attente : <b>${pendCount()}</b></p><button class="btn ghost" onclick="sync(true)"><i class=ic-refresh></i> Synchroniser maintenant</button>` : `<p class="small muted">Mode démonstration : les données sont enregistrées uniquement sur cet appareil.</p>`}
   <p class="small muted" style="margin-top:10px">Sans Internet, l’application continue de fonctionner : vos notes, appels et séances sont gardés sur le téléphone et envoyés automatiquement au retour de la connexion.</p></div>
   <div class="card" style="margin-top:12px"><h3>Installer l’application</h3><p class="small muted">Android (Chrome) : menu ⋮ → « Installer l’application » ou « Ajouter à l’écran d’accueil ».<br>iPhone (Safari) : bouton Partager → « Sur l’écran d’accueil ».</p><p class="small muted">Version ${APP_VERSION}</p></div>`;
};
function changePw() {
  formModal('Changer mon mot de passe', [{ k: 'old', label: 'Mot de passe actuel', type: 'password', req: true }, { k: 'n1', label: 'Nouveau mot de passe (6 caractères min.)', type: 'password', req: true }, { k: 'n2', label: 'Confirmer', type: 'password', req: true }], {}, async o => {
    const u = me();
    if (o.n1.length < 6) { toast('6 caractères minimum'); return false; }
    if (o.n1 !== o.n2) { toast('Les deux mots de passe ne correspondent pas'); return false; }
    const ho = await pwHash(u.login, o.old);
    if (CFG.mode === 'demo' && u.pwd !== ho) { toast('Mot de passe actuel incorrect'); return false; }
    if (CFG.mode === 'server' && CFG.offline && CFG.offline.hash !== ho) { toast('Mot de passe actuel incorrect'); return false; }
    const hn = await pwHash(u.login, o.n1);
    put('users', { id: u.id, pwd: hn }, 'Mot de passe modifié');
    if (CFG.offline) CFG.offline.hash = hn; save();
    toast('Mot de passe modifié');
  });
}

/* =========================================================
   ESPACE ÉTABLISSEMENT
   ========================================================= */
const profsE = () => E('users').filter(u => u.role === 'prof').sort((a, b) => nomU(a).localeCompare(nomU(b), 'fr'));
function lastActivity(uid_) { const j = all('journal').filter(x => x.userId === uid_); return j.length ? Math.max(...j.map(x => x.at)) : null; }
function bandeauAbo() {
  const e = etab(); if (!e.finAbonnement || role() !== 'admin') return '';
  const j = Math.ceil((new Date(e.finAbonnement + 'T23:59') - Date.now()) / 864e5);
  if (j > 30) return '';
  return `<div class="notif warn" style="margin-bottom:12px"><i class=ic-alert></i><div><b>${e.formule === 'Essai' ? 'Période d’essai' : 'Abonnement'} : ${j > 0 ? j + ' jour(s) restant(s)' : 'expiré'} (fin le ${fmtDs(e.finAbonnement)})</b><small>Abonnement annuel Coach Examen : ${fmtF(TARIF_ANNUEL)}. Paiement par Wave ou Mobile Money auprès de Coach Examen CI — TCHEA MARES, 07 48 88 46 37 (WhatsApp). <a href="https://wa.me/2250748884637?text=${encodeURIComponent('Bonjour, je souhaite renouveler l’abonnement Coach Examen de ' + (e.nom || ''))}" target="_blank" rel="noopener">Écrire sur WhatsApp</a></small></div></div>`;
}
P.adash = () => {
  const cls = classesE(), profs = profsE(), els = cls.reduce((n, c) => n + elevesDe(c.id).length, 0);
  const per = conf().periode; const affs = E('affs');
  const evs = E('envois').filter(e => e.statut === 'envoye' || e.statut === 'en_attente').length;
  const tx = affs.map(a => taux(a.id)).filter(x => x != null);
  const d7 = isoD(new Date(Date.now() - 7 * 864e5));
  const aps = E('appels').filter(p => p.date >= d7);
  const absH = aps.reduce((n, p) => n + Object.values(p.statuts || {}).filter(s => s.s === 'A' || s.s === 'AJ').length * dureeH(p.hd, p.hf), 0);
  const cah7 = E('cahier').filter(c => c.date >= d7).length;
  const perAlerte = !(etab().periodesOuvertes || []).length ? `<div class="notif warn" style="margin-bottom:12px"><i class=ic-lock></i><div><b>Aucun ${conf().periodeType.toLowerCase()} ouvert</b><small>Les professeurs ne peuvent pas encore saisir leurs moyennes. Ouvrez le ${conf().periodeType.toLowerCase()} en cours dans « Réception des moyennes ».</small></div><button class="btn gr sm" onclick="go('anotes')">Ouvrir un ${conf().periodeType.toLowerCase()}</button></div>` : '';
  return perAlerte + `${bandeauAbo()}<div class="phead"><h2>${esc(etab().nom || 'Mon établissement')}</h2><div>${esc(etab().ville || '')}${etab().ville ? ' · ' : ''}Année scolaire ${esc(conf().annee)} · ${esc(perLabel(per))}</div></div>
  <div class="grid g2 g4"><div class="card stat"><span class="v">${profs.length}</span><span class="l">Enseignants</span></div><div class="card stat"><span class="v">${els}</span><span class="l">Élèves</span></div><div class="card stat"><span class="v">${cls.length}</span><span class="l">Classes</span></div><div class="card stat"><span class="v">${tx.length ? Math.round(avg(tx)) : 0}%</span><span class="l">Exécution moyenne des programmes</span></div>
   <div class="card stat" style="cursor:pointer" onclick="go('anotes')"><span class="v">${evs}</span><span class="l">Mise(s) en ligne de moyennes à traiter</span></div><div class="card stat"><span class="v">${aps.length}</span><span class="l">Appels (7 derniers jours)</span></div><div class="card stat rd"><span class="v">${fmtH(absH)}</span><span class="l">Heures d’absence (7 jours)</span></div><div class="card stat"><span class="v">${cah7}</span><span class="l">Séances au cahier (7 jours)</span></div></div>
  <div class="grid gcol2" style="margin-top:12px">
   <div class="card"><h3>Activité des enseignants <a class="small" onclick="go('rapports')">Rapport</a></h3><div class="list">${profs.map(p => { const la = lastActivity(p.id); const old = !la || Date.now() - la > 7 * 864e5; return `<div class="li"><div class="tx"><b>${esc(nomU(p))}</b><small>${la ? 'Dernière activité : ' + fmtDT(la) : 'Aucune activité'}</small></div><span class="pill ${old ? 'rd' : 'gr'}">${old ? 'Inactif' : 'Actif'}</span></div>`; }).join('') || '<p class="muted small">Ajoutez vos enseignants.</p>'}</div></div>
   <div class="card"><h3>Moyennes par classe — ${esc(perLabel(per))}</h3><div class="list">${cls.map(c => { const v = elevesDe(c.id).map(e => moyGen(c.id, e.id, per)).filter(x => x != null); return `<div class="li"><div class="tx"><b>${esc(c.nom)}</b><small>${elevesDe(c.id).length} élèves · ${v.length ? Math.round(v.filter(x => x >= 10).length * 100 / v.length) + '% de moyennes ≥ 10' : 'pas encore de notes'}</small></div>${moyPill(avg(v))}</div>`; }).join('') || '<p class="muted small">Créez vos classes.</p>'}</div></div>
  </div>
  ${!cls.length || !profs.length ? `<div class="card" style="margin-top:12px"><h3>Pour démarrer</h3><ol class="small" style="margin:0;padding-left:18px;line-height:1.9"><li>Créez les <a onclick="go('classes')">classes</a> et les <a onclick="go('matieres')">matières</a></li><li>Ajoutez les <a onclick="go('profs')">enseignants</a> (identifiant + mot de passe)</li><li>Importez les <a onclick="go('aeleves')">listes d’élèves</a> (Excel)</li><li>Faites les <a onclick="go('affs')">affectations</a> et l’<a onclick="go('aedt')">emploi du temps</a></li></ol></div>` : ''}`;
};
/* enseignants */
P.profs = () => {
  const ps = profsE().filter(p => okQ(nomU(p), p.login, p.tel, all('affs').filter(x => x.profId === p.id).map(affLabel).join(' ')));
  return `<div class="bar-tools">${qBox('Rechercher un enseignant, une classe ou une matière')}<span class="muted small">${ps.length} enseignant(s)</span><span class="sp"></span><button class="btn ghost sm" onclick="xlsProfs()"><i class=ic-xls></i> Excel</button><button class="btn or" onclick="editUser(null,'prof')"><i class=ic-plus></i> Ajouter un enseignant</button></div>` +
    tbl(['Nom et prénoms', 'Identifiant', 'Téléphone', 'Classes et matières', 'Statut', ''], ps.map(p => { const a = all('affs').filter(x => x.profId === p.id); return `<tr><td><b>${esc(nomU(p))}</b></td><td>${esc(p.login)}</td><td>${esc(p.tel || '')}</td><td class="small">${a.map(x => esc(affLabel(x))).join('<br>') || '<span class="muted">Aucune</span>'}</td><td>${p.actif === false ? '<span class="pill rd">Désactivé</span>' : '<span class="pill gr">Actif</span>'}</td><td><button class="btn ghost sm" onclick="editUser('${p.id}','prof')"><i class=ic-edit></i> </button></td></tr>`; }));
};
function xlsProfs() { exportXLS('Enseignants', [{ name: 'Enseignants', rows: [['Civilité', 'Nom', 'Prénoms', 'Identifiant', 'Téléphone', 'Affectations', 'Statut'], ...profsE().map(p => [p.civ || '', p.nom, p.prenoms || '', p.login, p.tel || '', all('affs').filter(x => x.profId === p.id).map(affLabel).join(' ; '), p.actif === false ? 'Désactivé' : 'Actif'])] }]); }
function loginPris(login, id) { return all('users').some(u => u.id !== id && String(u.login).toLowerCase() === login.toLowerCase()); }
function editUser(id, roleU, etabForce) {
  const u = id ? get('users', id) : { actif: true, civ: 'M.' };
  formModal(id ? 'Modifier le compte' : (roleU === 'admin' ? 'Nouvel administrateur' : 'Nouvel enseignant'), [
    { row: [{ k: 'civ', label: 'Civilité', type: 'select', opts: [['M.', 'M.'], ['Mme', 'Mme'], ['Mlle', 'Mlle']] }, { k: 'tel', label: 'Téléphone', type: 'tel' }] },
    { row: [{ k: 'nom', label: 'Nom', req: true }, { k: 'prenoms', label: 'Prénoms' }] },
    ...(roleU === 'admin' ? [{ k: 'fonction', label: 'Fonction', ph: 'Proviseur, censeur, directeur des études…' }] : []),
    ...(roleU === 'admin' && role() === 'super' && !etabForce ? [{ k: 'etabId', label: 'Établissement', type: 'select', opts: all('etabs').map(e => [e.id, e.nom]), req: true }] : []),
    { k: 'login', label: 'Identifiant de connexion', req: true, ph: 'ex. kouame.serge' },
    { k: 'pw', label: id ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe (6 caractères min.)', type: 'password', req: !id },
    { k: 'actif', label: 'Compte actif', type: 'check' }
  ], u, async o => {
    o.login = o.login.toLowerCase().replace(/\s+/g, '');
    if (loginPris(o.login, id)) { toast('Cet identifiant est déjà utilisé.'); return false; }
    if (o.pw && o.pw.length < 6) { toast('Mot de passe : 6 caractères minimum'); return false; }
    const rec = { id: id || undefined, role: roleU, etabId: o.etabId || etabForce || u.etabId || etabId(), civ: o.civ, nom: o.nom.toUpperCase(), prenoms: o.prenoms, tel: o.tel, login: o.login, actif: o.actif, fonction: o.fonction || u.fonction || '' };
    if (o.pw) rec.pwd = await pwHash(o.login, o.pw);
    else if (id && u.login !== o.login) { toast('Changement d’identifiant : redéfinissez aussi le mot de passe.'); return false; }
    put('users', rec, (id ? 'Compte modifié : ' : 'Compte créé : ') + rec.nom + ' ' + (rec.prenoms || ''));
    toast(id ? 'Compte mis à jour' : `Compte créé. Communiquez à l’enseignant : identifiant « ${o.login} » et son mot de passe.`, 5000);
  });
}
/* classes */
P.classes = () => {
  const cls = classesE();
  const vue = ST.clsv || 'dossiers'; const tot = cls.reduce((n, c) => n + elevesDe(c.id).length, 0);
  const barre = `<div class="bar-tools">${qBox('Rechercher une classe')}<span class="muted small">${cls.length} classe(s) · ${tot} élèves</span><span class="seg sm"><button class="${vue === 'dossiers' ? 'on' : ''}" onclick="setS('clsv','dossiers')"><i class=ic-grid></i> Dossiers</button><button class="${vue === 'liste' ? 'on' : ''}" onclick="setS('clsv','liste')"><i class=ic-list></i> Liste</button></span><span class="sp"></span><button class="btn ghost" onclick="creerClasses()"><i class=ic-plus></i> Créer plusieurs classes</button><button class="btn or" onclick="editClasse()"><i class=ic-plus></i> Ajouter une classe</button></div>`;
  if (vue === 'dossiers') return barre + (cls.length ? grilleClasses(cls.filter(c => okQ(c.nom, c.niveau, c.ppId ? nomU(user(c.ppId)) : '')), x => `ST.ecl='${x.id}';go('aeleves')`, { titre: 'Classes de l’établissement', aide: 'Touchez une classe pour ouvrir la liste de ses élèves. Passez en vue « Liste » pour modifier une classe.', sous: x => x.ppId ? 'PP : ' + esc(nomU(user(x.ppId))) : (x.salle ? 'Salle ' + esc(x.salle) : '') }) : empty('Aucune classe. Créez vos classes en un clic.', '<i class=ic-school></i> ', `<button class="btn or" onclick="creerClasses()">Créer plusieurs classes</button>`));
  return barre +
    tbl(['Classe', 'Niveau', 'Effectif', 'Professeur principal', 'Salle', 'Matières', ''], cls.filter(c => okQ(c.nom, c.niveau, c.ppId ? nomU(user(c.ppId)) : '')).map(c => `<tr><td><b>${esc(c.nom)}</b></td><td>${esc(c.niveau)}</td><td>${elevesDe(c.id).length}</td><td>${esc(c.ppId ? nomU(user(c.ppId)) : '–')}</td><td>${esc(c.salle || '')}</td><td>${affsClasse(c.id).length}</td><td><button class="btn ghost sm" onclick="editClasse('${c.id}')"><i class=ic-edit></i> </button></td></tr>`));
};
const LYCEE = ['2nde', '1ère', 'Tle'];
const SERIES = { '2nde': ['A', 'C'], '1ère': ['A', 'C', 'D'], 'Tle': ['A', 'C', 'D'] };
function suffixeDe(c) { return c.nom && c.niveau && c.nom.startsWith(c.niveau) ? c.nom.slice(c.niveau.length).trim() : (c.nom || ''); }
function editClasse(id) {
  const c = id ? get('classes', id) : { niveau: '6ème' };
  formModal(id ? 'Modifier la classe' : 'Nouvelle classe', [
    { row: [{ k: 'niveau', label: 'Niveau', type: 'select', opts: NIVEAUX.map(n => [n, n]) }, { k: 'suffixe', label: 'Numéro ou série', req: true, ph: '1, 2, 3… ou A, C, D' }] },
    { type: 'html', html: '<p class="small muted" style="margin:6px 0 0">Exemples : 6ème + 1 → « 6ème 1 » · 2nde + A → « 2nde A » · Tle + D → « Tle D » · 1ère + D2 → « 1ère D2 »</p>' },
    { row: [{ k: 'salle', label: 'Salle' }, { k: 'ppId', label: 'Professeur principal', type: 'select', opts: [['', '—'], ...profsE().map(p => [p.id, nomU(p)])] }] }
  ], { ...c, suffixe: suffixeDe(c) },
    o => {
      const suf = String(o.suffixe).toUpperCase().replace(/\s+/g, '');
      const nom = o.niveau + ' ' + suf;
      if (classesE().some(x => x.id !== id && x.nom.toLowerCase() === nom.toLowerCase())) { toast('La classe ' + nom + ' existe déjà'); return false; }
      const cc = put('classes', { id, etabId: etabId(), nom, niveau: o.niveau, serie: LYCEE.includes(o.niveau) ? suf.replace(/\d+/g, '') : '', salle: o.salle, ppId: o.ppId }, (id ? 'Classe modifiée : ' : 'Classe créée : ') + nom); assurerConduite([cc.id]);
    },
    id ? `<button class="btn rd" onclick="delClasse('${id}')">Supprimer</button>` : '');
}
function creerClasses() {
  const col = NIVEAUX.filter(n => !LYCEE.includes(n));
  openModal('Créer plusieurs classes', `<p class="small muted">Indiquez combien de classes vous avez par niveau. Les noms sont créés automatiquement (ex. 6ème 1, 6ème 2, 6ème 3).</p>
   <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${col.map(n => `<label>${n}<input type="number" min="0" max="20" id="cc_${n}" value="0"></label>`).join('')}</div>
   <h4 style="margin:16px 0 4px">Lycée : séries</h4><p class="small muted" style="margin:0">Cochez les séries et indiquez le nombre de classes (1 → « Tle D » ; 2 → « Tle D1 », « Tle D2 »).</p>
   ${LYCEE.map(n => `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><b style="width:46px">${n}</b>${['A', 'C', 'D', 'B', 'E', 'F', 'G'].map(sr => `<label class="chk" style="margin:0;gap:4px;padding:6px 8px;border:1px solid var(--b);border-radius:9px"><input type="checkbox" id="cs_${n}_${sr}" ${SERIES[n].includes(sr) ? 'checked' : ''}> ${sr} <input type="number" min="1" max="9" value="1" id="cn_${n}_${sr}" style="width:46px;min-height:30px;padding:3px 5px;margin:0"></label>`).join('')}</div>`).join('')}
   <div id="ccprev" class="small" style="margin-top:12px"></div>`,
    `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn ghost" onclick="ccNoms(true)">Aperçu</button><button class="btn" onclick="ccCreer()">Créer les classes</button>`, true);
}
function ccNoms(show) {
  const out = [];
  NIVEAUX.filter(n => !LYCEE.includes(n)).forEach(n => { const k = +($('#cc_' + n).value || 0); for (let i = 1; i <= Math.min(20, k); i++) out.push([n, n + ' ' + i, '']); });
  LYCEE.forEach(n => ['A', 'C', 'D', 'B', 'E', 'F', 'G'].forEach(sr => { if (!$('#cs_' + n + '_' + sr).checked) return; const k = Math.max(1, Math.min(9, +($('#cn_' + n + '_' + sr).value || 1))); if (k === 1) out.push([n, n + ' ' + sr, sr]); else for (let i = 1; i <= k; i++) out.push([n, n + ' ' + sr + i, sr]); }));
  const ex = new Set(classesE().map(c => c.nom.toLowerCase())); const nv = out.filter(o => !ex.has(o[1].toLowerCase()));
  if (show) $('#ccprev').innerHTML = nv.length ? `<b>${nv.length} classe(s) à créer :</b> ${nv.map(o => esc(o[1])).join(', ')}` : 'Aucune nouvelle classe (elles existent déjà).';
  return nv;
}
/* La Conduite est obligatoire : matière créée si besoin et présente dans chaque classe (coef. 1, sans enseignant) */
function assurerConduite(cids) {
  if (!['admin', 'super'].includes(role()) || !etabId()) return;
  let m = E('matieres').find(x => codeSig(x) === 'CONDUITE');
  if (!m) m = put('matieres', { etabId: etabId(), nom: 'Conduite', code: 'COND', coef: 1, codeSigfne: 'CONDUITE', bilan: 'AUTRES' }, 'Matière obligatoire créée : Conduite');
  (cids || classesE().map(c => c.id)).forEach(cid => { if (!affsClasse(cid).some(a => a.matiereId === m.id || codeSig(matiere(a.matiereId)) === 'CONDUITE')) put('affs', { etabId: etabId(), classeId: cid, matiereId: m.id, coef: m.coef || 1, profId: '' }); });
}
/* Collège (6ème à 3ème) : le Français a trois parties — Composition française (CF), Orthographe (OG), Expression écrite (EO) */
const COLLEGE = ['6ème', '5ème', '4ème', '3ème'];
const estCollege = c => COLLEGE.includes(c.niveau) || /^[3-6](e|è|ème|eme)/i.test(String(c.nom || ''));
function assurerFrancais(cids) {
  if (!['admin', 'super'].includes(role()) || !etabId()) return;
  const defs = [['ORTHO', 'Orthographe', 'OG'], ['ORAL', 'Expression écrite', 'EO']];
  (cids || classesE().map(c => c.id)).forEach(cid => {
    if (!estCollege(classe(cid))) return;
    const affs = affsClasse(cid); const fa = affs.find(a => codeSig(matiere(a.matiereId)) === 'FRANCAIS'); if (!fa) return;
    defs.forEach(([code, nom, ab]) => {
      let m = E('matieres').find(x => codeSig(x) === code);
      if (!m) m = put('matieres', { etabId: etabId(), nom, code: ab, coef: 1, codeSigfne: code, bilan: 'LETTRES' }, 'Partie du Français créée : ' + nom);
      const pa = affs.find(a => codeSig(matiere(a.matiereId)) === code);
      if (!pa) put('affs', { etabId: etabId(), classeId: cid, matiereId: m.id, coef: +fa.coef || 1, profId: fa.profId || '' });
      else if (!pa.profId && fa.profId) put('affs', { id: pa.id, profId: fa.profId });
    });
  });
}
function ccCreer() { const nv = ccNoms(false); if (!nv.length) return toast('Aucune nouvelle classe à créer'); nv.forEach(([niv, nom, sr]) => { const c = put('classes', { etabId: etabId(), nom, niveau: niv, serie: sr }); assurerConduite([c.id]); }); logJ('Création', 'classes', { id: etabId(), etabId: etabId() }, nv.length + ' classes créées : ' + nv.map(o => o[1]).join(', ')); save(); closeModal(); toast(nv.length + ' classe(s) créée(s)'); render(); }
function delClasse(id) { if (elevesDe(id).length) return toast('Impossible : la classe contient des élèves.'); closeModal(); confirmBox('Supprimer cette classe ?', () => { affsClasse(id).forEach(a => del('affs', a.id)); del('classes', id, 'Classe supprimée : ' + classe(id).nom); render(); }, 'Supprimer', true); }
/* matières */
P.matieres = () => {
  const ms = E('matieres').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return `<div class="bar-tools"><span class="muted small">${ms.length} matière(s)</span><span class="sp"></span><button class="btn or" onclick="editMat()"><i class=ic-plus></i> Ajouter une matière</button></div>` +
    tbl(['Matière', 'Code', ['Coef. par défaut', 'c'], 'Groupe du bulletin', ['Classes', 'c'], ''], ms.map(m => `<tr><td><b>${esc(m.nom)}</b></td><td>${esc(m.code || '')}</td><td class="c">${m.coef || 1}</td><td>${codeSig(m) === 'CONDUITE' ? '<span class="small">Bilan Autres <span class="muted">(obligatoire)</span></span>' : `<select onchange="put('matieres',{id:'${m.id}',bilan:this.value},'Groupe du bulletin de ${esc(m.nom).replace(/'/g, '’')} : '+this.value);toast('Enregistré',1000)">${selOpts([['LETTRES', 'Bilan Lettres'], ['SCIENCES', 'Bilan Sciences'], ['AUTRES', 'Bilan Autres']], bilanDe(m))}</select>`}</td><td class="c">${all('affs').filter(a => a.matiereId === m.id).length}</td><td><button class="btn ghost sm" onclick="editMat('${m.id}')"><i class=ic-edit></i> </button></td></tr>`)) +
    `<p class="small muted">Le coefficient réel de chaque matière se règle par classe dans « Affectations et coefficients ». Le groupe du bulletin indique sous quel bilan la matière est imprimée.</p>`;
}
function editMat(id) {
  const m = id ? get('matieres', id) : { coef: 1 };
  formModal(id ? 'Modifier la matière' : 'Nouvelle matière', [{ k: 'nom', label: 'Nom', req: true }, { row: [{ k: 'code', label: 'Code court', ph: 'PC, MATH…' }, { k: 'coef', label: 'Coefficient par défaut', type: 'number' }] }], m,
    o => { put('matieres', { id, etabId: etabId(), ...o, coef: o.coef || 1 }, (id ? 'Matière modifiée : ' : 'Matière créée : ') + o.nom); },
    id ? `<button class="btn rd" onclick="if(all('affs').some(a=>a.matiereId==='${id}'))return toast('Retirez d’abord la matière des classes.');closeModal();del('matieres','${id}','Matière supprimée');render()">Supprimer</button>` : '');
}
/* affectations */
P.affs = () => {
  assurerConduite(); assurerFrancais();
  const cls = classesE(); if (!cls.length) return empty('Créez d’abord vos classes.', '<i class=ic-school></i> ', `<button class="btn" onclick="go('classes')">Classes</button>`);
  const pk = pickCls(cls, 'acl', { titre: 'Affectations par classe', aide: 'Choisissez une classe pour attribuer les matières aux enseignants et régler les coefficients.', sous: x => affsClasse(x.id).length + ' matière(s)' }); if (!pk.c) return pk.html; const c = pk.c;
  const affs = affsClasse(c.id); const used = new Set(affs.map(a => a.matiereId));
  const libres = E('matieres').filter(m => !used.has(m.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const profs = profsE(); const tc = affs.reduce((n, a) => n + (+a.coef || 0), 0);
  return `${pk.html}
   <div class="bar-tools"><select id="addm">${libres.length ? selOpts(libres.map(m => [m.id, m.nom])) : '<option value="">Toutes les matières sont ajoutées</option>'}</select><button class="btn or sm" onclick="addAff()" ${libres.length ? '' : 'disabled'}><i class=ic-plus></i> Ajouter à ${esc(c.nom)}</button>${libres.length ? `<button class="btn ghost sm" onclick="addAllAff()">Tout ajouter</button>` : ''}<span class="sp"></span><span class="small muted">Total des coefficients : <b>${tc}</b></span></div>` +
    tbl(['Matière', ['Coefficient', 'c'], 'Enseignant', ''], affs.map(a => `<tr><td><b>${esc(matiere(a.matiereId).nom)}</b></td><td class="c"><input type="number" min="0" step="0.5" value="${a.coef ?? 1}" onchange="updAff('${a.id}','coef',+this.value)"></td><td><select onchange="updAff('${a.id}','profId',this.value)"><option value="">— Non affecté —</option>${selOpts(profs.map(p => [p.id, nomU(p)]), a.profId)}</select></td><td><button class="btn ghost sm" onclick="delAff('${a.id}')">✕</button></td></tr>`)) +
    `<p class="small muted">Chaque modification est enregistrée immédiatement. L’enseignant reçoit une notification lors d’une nouvelle affectation.</p>`;
};
function addAff() { const mid = $('#addm').value; if (!mid) return; const m = matiere(mid); put('affs', { etabId: etabId(), classeId: ST.acl, matiereId: mid, coef: m.coef || 1, profId: '' }, 'Matière ' + m.nom + ' ajoutée en ' + classe(ST.acl).nom); render(); }
function addAllAff() { const used = new Set(affsClasse(ST.acl).map(a => a.matiereId)); E('matieres').filter(m => !used.has(m.id)).forEach(m => put('affs', { etabId: etabId(), classeId: ST.acl, matiereId: m.id, coef: m.coef || 1, profId: '' })); render(); }
function updAff(id, k, v) {
  const a = get('affs', id); put('affs', { id, [k]: v }, k === 'coef' ? `Coefficient ${affLabel(a)} : ${v}` : `Affectation ${affLabel(a)} : ${v ? nomU(user(v)) : 'aucun enseignant'}`);
  if (k === 'profId' && v) notify(v, 'Nouvelle affectation de classe', `Vous êtes affecté(e) en ${affLabel(a)}.`, 'aff');
  toast('Enregistré', 1200); if (k === 'coef') render();
}
function delAff(id) { const a = get('affs', id); if (codeSig(matiere(a.matiereId)) === 'CONDUITE') return toast('La Conduite est obligatoire sur le bulletin : elle ne peut pas être retirée de la classe.', 4000); const n = all('evals').filter(e => e.affId === id).length; confirmBox(`Retirer ${esc(affLabel(a))} ?${n ? ` <b>${n} évaluation(s)</b> y sont liées et ne seront plus visibles.` : ''}`, () => { del('affs', id, 'Matière retirée : ' + affLabel(a)); render(); }, 'Retirer', true); }
function notify(to, titre, msg, kind) { put('notifs', { etabId: etabId(), to, titre, msg, kind: kind || 'info', at: Date.now(), auteur: nomU(me()) }); }
/* élèves */
P.aeleves = () => {
  const cls = classesE(); if (!cls.length) return empty('Aucune classe. Créez vos classes, ou importez un fichier de moyennes SIGFNE : la classe et ses élèves seront créés automatiquement.', '<i class=ic-school></i> ', `<button class="btn" onclick="go('classes')">Classes</button> <button class="btn or" onclick="importSigfne()">Importer un fichier SIGFNE</button>`);
  const pk = pickCls(cls, 'ecl', { titre: 'Élèves par classe', aide: 'Choisissez une classe pour gérer ses élèves (ajout, import Excel, photos).' }); if (!pk.c) return `<div class="bar-tools"><span class="sp"></span><button class="btn ghost" onclick="importSigfne()"><i class=ic-download></i> Importer un fichier SIGFNE (élèves + moyennes)</button></div>` + pk.html; const c = pk.c; const els = elevesDe(c.id);
  const q = (ST.eq2 || '').toLowerCase(); const f = els.filter(e => !q || (nomE(e) + ' ' + (e.matricule || '')).toLowerCase().includes(q));
  return `${pk.html}
   <div class="bar-tools"><input placeholder="Rechercher" value="${esc(ST.eq2 || '')}" onchange="setS('eq2',this.value)"><span class="sp"></span><button class="btn ghost sm" onclick="importEleves()"><i class=ic-download></i> Importer (Excel/CSV)</button><button class="btn ghost sm" onclick="document.getElementById('phlot').click()">Importer des photos</button><input type="file" id="phlot" accept="image/*" multiple style="display:none" onchange="photosLot(this)"><button class="btn ghost sm" onclick="xlsEleves('${c.id}')"><i class=ic-xls></i> Exporter</button><button class="btn or" onclick="editEleve()"><i class=ic-plus></i> Élève</button></div>
   <div class="small muted" style="margin-bottom:8px">${els.length} élève(s) · ${els.filter(e => e.sexe === 'F').length} fille(s), ${els.filter(e => e.sexe !== 'F').length} garçon(s)</div>` +
    tbl(['N°', '', 'Matricule', 'Nom et prénoms', 'Sexe', 'Né(e) le', 'Contact parent', ''], f.map((e, i) => `<tr class="click" onclick="ficheEleve('${e.id}')"><td class="muted">${i + 1}</td><td>${e.photo ? `<img class="mini-ph" src="${e.photo}">` : '<span class="mini-ph"></span>'}</td><td>${esc(e.matricule || '')}</td><td><b>${esc(nomE(e))}</b></td><td>${e.sexe === 'F' ? 'F' : 'M'}</td><td>${e.naissance ? fmtDs(e.naissance) : ''}</td><td>${esc(e.contact || '')}</td><td><button class="btn ghost sm" onclick="event.stopPropagation();editEleve('${e.id}')"><i class=ic-edit></i> </button></td></tr>`));
};
let PHOTO_TMP = undefined;
function photoBox(src) { return `<div class="phbox">${src ? `<img src="${src}">` : '<span>Pas de photo</span>'}</div>`; }
function choisirPhoto(inp) { const f = inp.files[0]; if (!f) return; reduirePhoto(f).then(d => { PHOTO_TMP = d; $('#phprev').innerHTML = photoBox(d); }).catch(() => toast('Image illisible')); }
function reduirePhoto(f) {
  return new Promise((ok, ko) => { const r = new FileReader(); r.onerror = ko; r.onload = () => { const img = new Image(); img.onerror = ko; img.onload = () => {
    // format photo d'identité 3:4, recadrée au centre, 150 × 200 px
    const W = 150, H = 200, ra = W / H; let sw = img.width, sh = img.height, sx = 0, sy = 0;
    if (sw / sh > ra) { sw = sh * ra; sx = (img.width - sw) / 2; } else { sh = sw / ra; sy = Math.max(0, (img.height - sh) * 0.3); }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    ok(cv.toDataURL('image/jpeg', 0.78)); }; img.src = r.result; }; r.readAsDataURL(f); });
}
async function photosLot(inp) {
  const fs = [...inp.files]; inp.value = ''; if (!fs.length) return;
  const els = E('eleves'); const norm = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let ok = 0; const inconnus = [];
  for (const f of fs) { const k = norm(f.name.replace(/\.[^.]+$/, '')); const el = els.find(x => x.matricule && norm(x.matricule) === k); if (!el) { inconnus.push(f.name); continue; } try { put('eleves', { id: el.id, photo: await reduirePhoto(f) }); ok++; } catch (e) { inconnus.push(f.name); } }
  logJ('Modification', 'eleves', { id: etabId(), etabId: etabId() }, ok + ' photo(s) d’élèves importée(s)'); save();
  openModal('Import des photos', `<p><b>${ok}</b> photo(s) associée(s) aux élèves.</p>${inconnus.length ? `<p class="small" style="color:var(--r)">${inconnus.length} fichier(s) sans élève correspondant (le nom du fichier doit être le matricule, ex. <b>23623439Y.jpg</b>) :<br>${inconnus.slice(0, 15).map(esc).join(', ')}${inconnus.length > 15 ? '…' : ''}</p>` : ''}`, '<button class="btn" onclick="closeModal();render()">Fermer</button>');
}
function editEleve(id) {
  const e = id ? get('eleves', id) : { classeId: ST.ecl, sexe: 'M' };
  PHOTO_TMP = undefined;
  formModal(id ? 'Modifier l’élève' : 'Nouvel élève', [{ type: 'html', html: `<div class="phedit"><div id="phprev">${photoBox(e.photo)}</div><div><label style="margin-top:0">Photo de l’élève<input type="file" accept="image/*" onchange="choisirPhoto(this)"></label><p class="small muted" style="margin:4px 0">Photo d’identité, de face. Elle est recadrée automatiquement et imprimée sur le bulletin.</p>${e.photo ? `<a onclick="PHOTO_TMP='';document.getElementById('phprev').innerHTML=photoBox('')">Retirer la photo</a>` : ''}</div></div>` },{ row: [{ k: 'matricule', label: 'Matricule' }, { k: 'classeId', label: 'Classe', type: 'select', opts: classesE().map(c => [c.id, c.nom]) }] }, { row: [{ k: 'nom', label: 'Nom', req: true }, { k: 'prenoms', label: 'Prénoms', req: true }] }, { row: [{ k: 'sexe', label: 'Sexe', type: 'select', opts: [['M', 'Masculin'], ['F', 'Féminin']] }, { k: 'naissance', label: 'Date de naissance', type: 'date' }] }, { k: 'lieuNaissance', label: 'Lieu de naissance' }, { row: [{ k: 'nationalite', label: 'Nationalité (code)', ph: 'IV', def: 'IV' }, { k: 'statut', label: 'Statut', type: 'select', opts: [['NAFF', 'Non affecté (NAFF)'], ['AFF', 'Affecté (AFF)']] }] }, { row: [{ k: 'redoublant', label: 'Redoublant', type: 'select', opts: [['NRed', 'Non (NRed)'], ['Red', 'Oui (Red)']] }, { k: 'lv2', label: 'LV2', type: 'select', opts: [['', '—'], ['ALL', 'Allemand (ALL)'], ['ESP', 'Espagnol (ESP)']] }] }, { k: 'contact', label: 'Contact du parent', type: 'tel' }], e,
    o => { o.nom = o.nom.toUpperCase(); o.matricule = o.matricule.toUpperCase(); o.nationalite = (o.nationalite || 'IV').toUpperCase(); if (o.matricule && all('eleves').some(x => x.id !== id && x.etabId === etabId() && x.matricule === o.matricule)) { toast('Ce matricule existe déjà.'); return false; } if (PHOTO_TMP !== undefined) o.photo = PHOTO_TMP; put('eleves', { id, etabId: etabId(), ...o }, (id ? 'Élève modifié : ' : 'Élève ajouté : ') + o.nom + ' ' + o.prenoms); },
    id ? `<button class="btn rd" onclick="closeModal();confirmBox('Supprimer cet élève ?',()=>{del('eleves','${id}','Élève supprimé');render()},'Supprimer',true)">Supprimer</button>` : '');
}
function xlsEleves(cid) { exportXLS('Eleves ' + classe(cid).nom, [{ name: classe(cid).nom, rows: [['Matricule', 'Nom', 'Prénoms', 'Sexe', 'Date de naissance', 'Nationalité', 'Redoublant', 'LV2', 'Statut', 'Contact parent'], ...elevesDe(cid).map(e => [e.matricule || '', e.nom, e.prenoms || '', e.sexe || '', e.naissance ? fmtDs(e.naissance) : '', e.nationalite || 'IV', e.redoublant || 'NRed', e.lv2 || '', e.statut || 'NAFF', e.contact || ''])] }]); }
function importEleves() {
  openModal('Importer une liste d’élèves', `<p class="small">Fichier Excel (.xlsx) ou CSV avec une ligne d’en-tête contenant de préférence : <b>Matricule, Nom, Prénoms, Sexe, Date de naissance</b>. Une colonne <b>Classe</b> est possible pour importer plusieurs classes d’un coup.</p>
   <label>Classe de destination (si le fichier n’a pas de colonne Classe)<select id="impcl">${selOpts(classesE().map(c => [c.id, c.nom]), ST.ecl)}</select></label>
   <label>Fichier<input type="file" id="impf" accept=".xlsx,.xls,.csv"></label><div id="impprev" class="small" style="margin-top:10px"></div>
   <p class="small muted"><a href="#" onclick="event.preventDefault();modeleImport()">Télécharger un modèle Excel</a></p>`, `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn" id="impgo" disabled onclick="doImport()">Importer</button>`);
  $('#impf').onchange = readImport;
}
function modeleImport() { exportXLS('Modele import eleves', [{ name: 'Eleves', rows: [['Matricule', 'Nom', 'Prénoms', 'Sexe', 'Date de naissance', 'Classe', 'Nationalité', 'Redoublant', 'LV2', 'Statut', 'Contact parent'], ['21234567A', 'KOUASSI', 'Aya Grâce', 'F', '12/03/2011', '4ème 1', 'IV', 'NRed', 'ESP', 'NAFF', '0707070707']] }]); }
let IMP = [];
async function readImport() {
  const f = $('#impf').files[0]; if (!f) return; $('#impprev').textContent = 'Lecture…';
  try {
    let rows;
    if (/\.csv$/i.test(f.name)) { const t = await f.text(); const sep = (t.split('\n')[0].match(/;/g) || []).length >= (t.split('\n')[0].match(/,/g) || []).length ? ';' : ','; rows = t.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(sep).map(s => s.replace(/^"|"$/g, '').trim())); }
    else { const X = await loadXLSX(); const wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, dateNF: 'dd/mm/yyyy' }); }
    rows = rows.filter(r => r && r.some(c => String(c || '').trim()));
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const h = rows[0].map(norm); const has = h.some(x => /nom|matric/.test(x));
    const idx = k => h.findIndex(x => k.test(x));
    const col = has ? { mat: idx(/matric/), nom: h.findIndex(x => /^nom/.test(x) && !/prenom/.test(x)), pre: idx(/prenom/), sexe: idx(/sexe|genre/), nai: h.findIndex(x => /naiss|ne le|date/.test(x) && !/lieu/.test(x)), lieu: idx(/lieu/), cl: idx(/classe/), ct: idx(/contact|tel|parent/), nat: idx(/^nat/), red: idx(/^red|redoubl/), lv2: idx(/lv2|langue/), st: idx(/statut|affect/) } : { mat: 0, nom: 1, pre: 2, sexe: 3, nai: 4, cl: -1, ct: -1 };
    if (has && col.nom < 0) col.nom = idx(/nom/);
    const data = has ? rows.slice(1) : rows;
    const toDate = v => { if (!v) return ''; const s = String(v).trim(); let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); if (m) { let y = +m[3]; if (y < 100) y += 2000; return y + '-' + pad(m[2]) + '-' + pad(m[1]); } m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; };
    const cls = classesE();
    IMP = data.map(r => { let nom = String(r[col.nom] || '').trim(), pre = col.pre >= 0 ? String(r[col.pre] || '').trim() : ''; if (!pre && nom.includes(' ')) { const p = nom.split(/\s+/); nom = p.shift(); pre = p.join(' '); } const cn = col.cl >= 0 ? norm(r[col.cl]).replace(/\s/g, '') : ''; const c = cn ? cls.find(x => norm(x.nom).replace(/\s/g, '') === cn) : null; return { matricule: String(col.mat >= 0 ? r[col.mat] || '' : '').trim().toUpperCase(), nom: nom.toUpperCase(), prenoms: pre, sexe: /^f/i.test(String(r[col.sexe] || '')) ? 'F' : 'M', naissance: col.nai >= 0 ? toDate(r[col.nai]) : '', contact: col.ct >= 0 ? String(r[col.ct] || '') : '', lieuNaissance: col.lieu >= 0 ? String(r[col.lieu] || '').trim() : '', nationalite: col.nat >= 0 && r[col.nat] ? String(r[col.nat]).trim().toUpperCase() : 'IV', redoublant: col.red >= 0 && /^(red|oui|o|r|1|x)$/i.test(String(r[col.red] || '').trim()) ? 'Red' : 'NRed', lv2: col.lv2 >= 0 ? (/all/i.test(String(r[col.lv2] || '')) ? 'ALL' : /esp/i.test(String(r[col.lv2] || '')) ? 'ESP' : '') : '', statut: col.st >= 0 && /^(aff|affect|oui|a)/i.test(String(r[col.st] || '').trim()) && !/^naff|non/i.test(String(r[col.st] || '').trim()) ? 'AFF' : 'NAFF', classeId: c ? c.id : null, classeTxt: col.cl >= 0 ? r[col.cl] : '' }; }).filter(x => x.nom);
    const sansCl = IMP.filter(x => col.cl >= 0 && !x.classeId).length;
    $('#impprev').innerHTML = `<b>${IMP.length} élève(s) détecté(s).</b>${sansCl ? `<br><span style="color:var(--r)">${sansCl} élève(s) avec une classe inconnue iront dans la classe choisie ci-dessus.</span>` : ''}<br><span class="muted">Ex. : ${IMP.slice(0, 3).map(x => esc(x.nom + ' ' + x.prenoms)).join(', ')}…</span><br><span class="muted">Un élève dont le matricule existe déjà est mis à jour, pas dupliqué.</span>`;
    $('#impgo').disabled = !IMP.length;
  } catch (e) { $('#impprev').textContent = 'Fichier illisible : ' + e.message; }
}
function doImport() {
  const def = $('#impcl').value; let n = 0, u = 0;
  IMP.forEach(x => { const cid = x.classeId || def; const ex = x.matricule ? all('eleves').find(e => e.etabId === etabId() && e.matricule === x.matricule) : all('eleves').find(e => e.classeId === cid && e.nom === x.nom && e.prenoms === x.prenoms); const rec = { etabId: etabId(), classeId: cid, matricule: x.matricule, nom: x.nom, prenoms: x.prenoms, sexe: x.sexe, naissance: x.naissance, lieuNaissance: x.lieuNaissance, contact: x.contact, nationalite: x.nationalite, redoublant: x.redoublant, lv2: x.lv2, statut: x.statut }; if (ex) { put('eleves', { id: ex.id, ...rec }); u++; } else { put('eleves', rec); n++; } });
  logJ('Création', 'eleves', { id: def, etabId: etabId() }, `Import d’élèves : ${n} ajouté(s), ${u} mis à jour`); save();
  closeModal(); toast(`${n} élève(s) ajouté(s), ${u} mis à jour`, 4000); render();
}
/* emplois du temps */
P.aedt = () => {
  const cls = classesE(); if (!cls.length) return empty('Créez d’abord vos classes.', '<i class=ic-school></i> ');
  const vue = ST.edtv || 'classe';
  let html = `<div class="tabs"><a class="${vue === 'classe' ? 'on' : ''}" onclick="setS('edtv','classe')">Par classe</a><a class="${vue === 'prof' ? 'on' : ''}" onclick="setS('edtv','prof')">Par enseignant</a></div>`;
  if (vue === 'classe') {
    const pk = pickCls(cls, 'acl', { titre: 'Emploi du temps par classe' }); if (!pk.c) return html + pk.html; const c = pk.c; const affIds = new Set(affsClasse(c.id).map(a => a.id));
    const slots = all('edt').filter(s => affIds.has(s.affId));
    html += `${pk.html}<div class="bar-tools"><span class="small muted">${slots.length} créneau(x) · ${fmtH(slots.reduce((n, s) => n + dureeH(s.hd, s.hf), 0))} par semaine</span><span class="sp"></span><button class="btn ghost sm" onclick="printEdt('${c.id}')"><i class=ic-print></i> PDF</button><button class="btn or" onclick="editSlot()"><i class=ic-plus></i> Créneau</button></div>` +
      JOURS.map((d, i) => { const s = slots.filter(x => +x.jour === i).sort((a, b) => a.hd.localeCompare(b.hd)); return `<div class="day"><h4>${d}</h4>${s.map(x => { const a = get('affs', x.affId); return `<div class="slot" style="cursor:pointer" onclick="editSlot('${x.id}')"><span class="h">${x.hd} – ${x.hf}</span><div style="flex:1"><b>${esc(matiere(a.matiereId).nom)}</b><br><small class="muted">${esc(a.profId ? nomU(user(a.profId)) : 'Sans enseignant')}${x.salle ? ' · Salle ' + esc(x.salle) : ''}</small></div><span><i class=ic-edit></i> </span></div>`; }).join('') || '<p class="small muted" style="margin:0 0 6px">—</p>'}</div>`; }).join('');
  } else {
    const ps = profsE(); if (!ps.length) return html + empty('Aucun enseignant.');
    const p = ps.find(x => x.id === ST.eprof) || ps[0]; const ids = new Set(all('affs').filter(a => a.profId === p.id).map(a => a.id));
    html += `<div class="bar-tools"><select onchange="setS('eprof',this.value)">${selOpts(ps.map(x => [x.id, nomU(x)]), p.id)}</select></div>` + edtView(all('edt').filter(s => ids.has(s.affId)), s => affLabel(get('affs', s.affId)));
  }
  return html + ``;
};
function editSlot(id) {
  const s = id ? get('edt', id) : { jour: 0, hd: '07:30', hf: '09:30' };
  const cid = id ? get('affs', s.affId).classeId : ST.acl; const affs = affsClasse(cid);
  if (!affs.length) return toast('Ajoutez d’abord les matières de la classe (Affectations).');
  formModal(id ? 'Modifier le créneau' : 'Nouveau créneau — ' + classe(cid).nom, [{ k: 'affId', label: 'Matière', type: 'select', opts: affs.map(a => [a.id, matiere(a.matiereId).nom + (a.profId ? ' — ' + nomU(user(a.profId)) : '')]) }, { k: 'jour', label: 'Jour', type: 'select', opts: JOURS.map((d, i) => [i, d]) }, { row: [{ k: 'hd', label: 'Début', type: 'time', req: true }, { k: 'hf', label: 'Fin', type: 'time', req: true }] }, { k: 'salle', label: 'Salle' }], s,
    o => {
      if (o.hf <= o.hd) { toast('L’heure de fin doit être après le début'); return false; }
      const a = get('affs', o.affId);
      const clash = all('edt').find(x => x.id !== id && +x.jour === +o.jour && x.hd < o.hf && o.hd < x.hf && (get('affs', x.affId)?.classeId === cid || (a.profId && get('affs', x.affId)?.profId === a.profId)));
      if (clash) { const ca = get('affs', clash.affId); toast(`Conflit avec ${affLabel(ca)} (${JOURS[clash.jour]} ${clash.hd}–${clash.hf}).`, 4500); return false; }
      put('edt', { id, etabId: etabId(), ...o, jour: +o.jour }, `Emploi du temps ${affLabel(a)} : ${JOURS[o.jour]} ${o.hd}–${o.hf}`);
      if (a.profId) notify(a.profId, 'Modification de l’emploi du temps', `${affLabel(a)} : ${JOURS[o.jour]} ${o.hd}–${o.hf}${o.salle ? ', salle ' + o.salle : ''}.`, 'edt');
    }, id ? `<button class="btn rd" onclick="closeModal();const s=get('edt','${id}');const a=get('affs',s.affId);del('edt','${id}','Créneau supprimé');if(a.profId)notify(a.profId,'Modification de l’emploi du temps','Cours supprimé : '+affLabel(a)+' le '+JOURS[s.jour]+' '+s.hd+'.','edt');render()">Supprimer</button>` : '');
}
function printEdt(cid) {
  const affIds = new Set(affsClasse(cid).map(a => a.id)); const slots = all('edt').filter(s => affIds.has(s.affId));
  const hours = [...new Set(slots.map(s => s.hd + '–' + s.hf))].sort();
  printDoc('Emploi du temps — ' + classe(cid).nom, `<table class="pt2"><tr><th>Horaire</th>${JOURS.map(d => `<th>${d}</th>`).join('')}</tr>${hours.map(h => `<tr><td><b>${h}</b></td>${JOURS.map((d, i) => { const s = slots.find(x => +x.jour === i && x.hd + '–' + x.hf === h); if (!s) return '<td></td>'; const a = get('affs', s.affId); return `<td class="c"><b>${esc(matiere(a.matiereId).nom)}</b><br>${esc(a.profId ? nomU(user(a.profId)) : '')}${s.salle ? '<br>Salle ' + esc(s.salle) : ''}</td>`; }).join('')}</tr>`).join('')}</table>`, true);
}
/* notes (admin) */
const ST_ENV = { envoye: ['À récupérer', 'or'], en_attente: ['Correction en attente', 'ye'], recupere: ['Récupérée', 'gr'], rejete: ['Rejetée', 'rd'], remplace: ['Remplacée', ''] };
const envLabel = e => { const x = ST_ENV[e.statut] || ['—', '']; return `<span class="pill ${x[1]}">${x[0]}</span>`; };
P.anotes = () => {
  assurerConduite(); assurerFrancais();
  const tab = ST.rtab || 'recevoir'; const per = curPer();
  const env = E('envois').filter(e => +e.periode === +per).sort((a, b) => b.at - a.at);
  const nA = env.filter(e => e.statut === 'envoye').length, nB = env.filter(e => e.statut === 'en_attente').length;
  let html = cartePeriodes() + `<div class="bar-tools">${perSel(per)}<span class="small muted">Les bulletins utilisent uniquement les moyennes récupérées.</span></div>
   <div class="bar-tools">${qBox(tab === 'off' ? 'Rechercher un élève' : 'Rechercher une classe, une matière ou un enseignant')}</div>
   <div class="tabs"><a class="${tab === 'recevoir' ? 'on' : ''}" onclick="setS('rtab','recevoir')">À récupérer (${nA})</a><a class="${tab === 'attente' ? 'on' : ''}" onclick="setS('rtab','attente')">Corrections en attente (${nB})</a><a class="${tab === 'histo' ? 'on' : ''}" onclick="setS('rtab','histo')">Historique</a><a class="${tab === 'off' ? 'on' : ''}" onclick="setS('rtab','off')">Moyennes récupérées</a></div>`;
  const vis = e => { const a = get('affs', e.affId) || {}; return okQ(classe(a.classeId).nom, matiere(a.matiereId).nom, nomU(user(e.profId))); };
  const row = e => { const a = get('affs', e.affId) || {}; return `<tr><td><b>${esc(classe(a.classeId).nom || '?')}</b></td><td>${esc(matiere(a.matiereId).nom || '?')}</td><td>${esc(nomU(user(e.profId)))}</td><td class="c">v${e.version || 1}</td><td class="small">${fmtDT(e.at)}</td><td class="c">${e.nb || 0}/${e.total || '?'}</td><td>${envLabel(e)}${e.motif ? `<br><small class="muted">${esc(e.motif)}</small>` : ''}</td><td><div class="btns"><button class="btn ghost sm" onclick="voirEnvoi('${e.id}')">Voir</button>${e.statut === 'envoye' ? `<button class="btn gr sm" onclick="recuperer('${e.id}')"><i class=ic-download></i> Récupérer</button><button class="btn rd sm" onclick="rejeter('${e.id}')">Rejeter</button>` : ''}${e.statut === 'en_attente' ? `<button class="btn rd sm" onclick="rejeter('${e.id}')">Rejeter</button>` : ''}</div></td></tr>`; };
  const head = ['Classe', 'Matière', 'Enseignant', ['Version', 'c'], 'Mise en ligne le', ['Moyennes', 'c'], 'État', ''];
  if (tab === 'recevoir') html += (nA ? `<div class="bar-tools"><span class="sp"></span><button class="btn gr" onclick="toutRecuperer(${per})"><i class=ic-download></i> Tout récupérer (${nA})</button></div>` : '') + tbl(head, env.filter(e => e.statut === 'envoye' && vis(e)).map(row));
  else if (tab === 'attente') html += `<div class="notif warn" style="margin-bottom:10px"><i class=ic-alert></i><div><b>Moyennes déjà récupérées</b><small>Ces envois arrivent après votre récupération : ils restent en attente et ne modifient pas les bulletins. Ouvrez « Voir » pour comparer, puis rejetez-les ou, si la correction est justifiée, acceptez-la.</small></div></div>` + tbl(head, env.filter(e => e.statut === 'en_attente' && vis(e)).map(row));
  else if (tab === 'histo') html += tbl(head, env.filter(vis).map(row));
  else {
    const cls = classesE(); if (!cls.length) return html + empty('Aucune classe.');
    const pk = pickCls(cls, 'acl', { titre: 'Moyennes récupérées par classe' }); if (!pk.c) return html + pk.html; const c = pk.c; const affs = affsClasse(c.id);
    html += `${pk.html}` +
      `<div class="bar-tools">${triSel()}<span class="small muted">« Saisir » : matières sans enseignant (Conduite, Bonus…). « Corriger » ou clic sur une case : correction exceptionnelle, avec motif.</span></div>` + tbl(['N°', 'Élève', ...affs.map(a => [`${esc(matiere(a.matiereId).nom)}<br><small>coef. ${a.coef || 1}${officielDe(a.id, per) ? '' : ' · non reçue'}</small>${!a.profId ? `<br><button class="btn ghost sm" onclick="saisieAdmin('${a.id}',${per})">Saisir</button>` : officielDe(a.id, per) ? `<br><button class="btn ghost sm" onclick="saisieAdmin('${a.id}',${per})">Corriger</button>` : ''}`, 'c']), ['Moy. gén.', 'c']], trier(elevesDe(c.id).filter(qEl), e => e, e => moyGen(c.id, e.id, per)).map((e, k) => `<tr><td class="muted">${k + 1}</td><td><b>${esc(nomE(e))}</b></td>${affs.map(a => { const o = officielDe(a.id, per); const cr = o && corrigesDe(o).has(e.id); return `<td class="c${o || !a.profId ? ' editable' : ''}${cr ? ' corr' : ''}"${o || !a.profId ? ` onclick="saisieAdmin('${a.id}',${per},'${e.id}')" title="${cr ? 'Corrigée par l’administration — ' : ''}Cliquer pour modifier"` : ''}>${fmtN(moyMat(a.id, e.id, per))}</td>`; }).join('')}<td class="c">${moyPill(moyGen(c.id, e.id, per))}</td></tr>`));
  }
  return html;
};
/* Saisie (matières sans enseignant) ou correction exceptionnelle (moyennes récupérées) par l'administration */
function saisieAdmin(affId, per, focusId) {
  const a = get('affs', affId); const els = elevesDe(a.classeId); const o = officielDe(affId, per); const max = codeSig(matiere(a.matiereId)) === 'BONUS' ? 5 : 20;
  const corr = !!(a.profId && o); const fixes = corrigesDe(o);
  const titre = (corr ? 'Corriger — ' : '') + affLabel(a) + ' — ' + perLabel(per);
  const head = corr ? `<div class="notif warn" style="margin-top:8px"><i class=ic-alert></i><div><b>Correction exceptionnelle</b><small>Ces moyennes ont été mises en ligne par ${esc(nomU(user(a.profId)))} et récupérées. Ne les modifiez qu’en cas d’erreur majeure : le motif est obligatoire, l’enseignant est prévenu et l’ancienne valeur est conservée dans l’historique.</small></div></div>` : '';
  const hist = o && o.corrections && o.corrections.length ? `<details style="margin-top:8px"><summary class="small" style="cursor:pointer">Historique des corrections (${o.corrections.length})</summary>${o.corrections.slice().reverse().map(c => `<div class="small" style="margin:6px 0;padding:6px 8px;background:#f6f9fc;border:1px solid var(--b);border-radius:3px"><b>${fmtDT(c.at)}</b> — ${esc(c.par)}<br><i>« ${esc(c.motif)} »</i><br>${c.changes.map(x => `${esc(nomE(get('eleves', x.id)) || '?')} : ${x.avant == null ? '—' : fmtN(x.avant)} → <b>${x.apres == null ? '—' : fmtN(x.apres)}</b>`).join(' · ')}</div>`).join('')}</details>` : '';
  openModal(titre, head + `${corr ? `<label>Motif de la correction (obligatoire)<textarea id="cmotif" style="min-height:54px" placeholder="ex. Erreur de saisie signalée par l’enseignant : 18 au lieu de 8"></textarea></label>` : ''}<p class="small muted" style="margin:8px 0 4px">Valeurs de 0 à ${max}. Entrée = élève suivant.</p>` + els.map((x, k) => `<div class="srow${focusId === x.id ? ' focus' : ''}"><span class="num">${k + 1}</span><div class="nm"><b>${esc(nomE(x))}</b>${fixes.has(x.id) ? '<small class="corr-lbl">corrigée</small>' : ''}</div><input class="note" inputmode="decimal" data-id="${x.id}" data-old="${o && o.notes[x.id] != null ? o.notes[x.id] : ''}" value="${o && o.notes[x.id] != null ? String(o.notes[x.id]).replace('.', ',') : ''}" oninput="this.classList.toggle('chg', this.value.trim().replace(',', '.') !== String(this.dataset.old))" onkeydown="if(event.key==='Enter'){event.preventDefault();const n=document.querySelectorAll('#modal input.note')[${k + 1}];if(n)n.focus()}"></div>`).join('') + hist,
    `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn gr" onclick="saveSaisieAdmin('${affId}',${per},${max})">${corr ? 'Enregistrer la correction' : 'Enregistrer'}</button>`, true);
  if (focusId) setTimeout(() => { const inp = document.querySelector(`#modal input.note[data-id="${focusId}"]`); if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus(); inp.select(); } }, 50);
}
function corrigesDe(o) { const set = new Set(); (o && o.corrections || []).forEach(c => c.changes.forEach(x => set.add(x.id))); return set; }
function saveSaisieAdmin(affId, per, max) {
  const a = get('affs', affId); const o = officielDe(affId, per); const corr = !!(a.profId && o);
  const notes = {}; let bad = 0;
  document.querySelectorAll('#modal input.note').forEach(i => { const s = i.value.trim().replace(',', '.'); if (s === '') return; const v = +s; if (isNaN(v) || v < 0 || v > max) bad++; else notes[i.dataset.id] = Math.round(v * 100) / 100; });
  if (bad) return toast(bad + ' valeur(s) invalide(s) (0 à ' + max + ')');
  const old = (o && o.notes) || {};
  const changes = [...new Set([...Object.keys(old), ...Object.keys(notes)])].filter(id => (old[id] ?? null) !== (notes[id] ?? null)).map(id => ({ id, avant: old[id] ?? null, apres: notes[id] ?? null }));
  if (!changes.length) { closeModal(); return toast('Aucune modification'); }
  if (corr) {
    const motif = ($('#cmotif').value || '').trim();
    if (motif.length < 5) { toast('Indiquez le motif de la correction'); $('#cmotif').focus(); return; }
    const c = { at: Date.now(), par: nomU(me()), motif, changes };
    put('officiel', { id: o.id, notes, corrections: [...(o.corrections || []), c] }, `Correction des moyennes récupérées : ${affLabel(a)} — ${perLabel(per)} (${changes.length} élève(s)). Motif : ${motif}`);
    notify(a.profId, 'Moyennes corrigées par l’administration', `${affLabel(a)} (${perLabel(per)}) : ${changes.map(x => nomE(get('eleves', x.id)) + ' ' + (x.avant == null ? '—' : fmtN(x.avant)) + ' → ' + (x.apres == null ? '—' : fmtN(x.apres))).join(', ')}. Motif : ${motif}`, 'info');
    closeModal(); toast(changes.length + ' moyenne(s) corrigée(s). L’enseignant a été prévenu.', 4000); render(); return;
  }
  put('officiel', { id: offId(affId, per), etabId: a.etabId, affId, periode: per, notes, source: o ? o.source || 'administration' : 'administration', recupereLe: o ? o.recupereLe : Date.now(), recuperePar: o ? o.recuperePar : nomU(me()), corrections: o ? o.corrections : undefined }, 'Moyennes saisies par l’administration : ' + affLabel(a) + ' — ' + perLabel(per));
  closeModal(); toast('Enregistré'); render();
}
function voirEnvoi(id) {
  const e = get('envois', id); const a = get('affs', e.affId); const o = officielDe(e.affId, e.periode);
  const cmp = e.statut === 'en_attente' && o; let nd = 0;
  const rows = elevesDe(a.classeId).map((x, k) => { const v = e.data[x.id], w = o ? o.notes[x.id] : null; const diff = cmp && (v ?? null) !== (w ?? null); if (diff) nd++; return `<tr${diff ? ' style="background:#FEF6E7"' : ''}><td class="muted">${k + 1}</td><td>${esc(nomE(x))}</td>${cmp ? `<td class="c">${fmtN(w)}</td>` : ''}<td class="c"><b>${fmtN(v)}</b></td></tr>`; });
  openModal(affLabel(a) + ' — v' + (e.version || 1), `<p class="small muted">${esc(nomU(user(e.profId)))} · ${esc(perLabel(e.periode))} · mise en ligne le ${fmtDT(e.at)} · ${envLabel(e)}</p>${cmp ? `<p class="small"><b>${nd}</b> moyenne(s) différente(s) de la version récupérée (lignes surlignées).</p>` : ''}` + tbl(['N°', 'Élève', ...(cmp ? [['Récupérée', 'c']] : []), [cmp ? 'Nouvelle' : 'Moyenne', 'c']], rows),
    `${e.statut === 'envoye' ? `<button class="btn rd" onclick="closeModal();rejeter('${id}')">Rejeter</button><button class="btn gr" onclick="closeModal();recuperer('${id}')">Récupérer</button>` : ''}${e.statut === 'en_attente' ? `<button class="btn rd" onclick="closeModal();rejeter('${id}')">Rejeter</button><button class="btn ghost" onclick="closeModal();accepterCorrection('${id}')">Accepter la correction</button>` : ''}<button class="btn ghost" onclick="closeModal()">Fermer</button>`, true);
}
function recuperer(id, silent) {
  const e = get('envois', id); if (!e || e.statut !== 'envoye') return;
  const a = get('affs', e.affId);
  put('officiel', { id: offId(e.affId, e.periode), etabId: e.etabId, affId: e.affId, periode: e.periode, notes: e.data, envoiId: e.id, version: e.version, recupereLe: Date.now(), recuperePar: nomU(me()) }, 'Moyennes récupérées : ' + affLabel(a) + ' — ' + perLabel(e.periode) + ' (v' + e.version + ')');
  put('envois', { id, statut: 'recupere', traitePar: nomU(me()), traiteLe: Date.now() });
  notify(e.profId, 'Moyennes récupérées', `Vos moyennes de ${affLabel(a)} (${perLabel(e.periode)}) ont été récupérées par l’administration. Une nouvelle mise en ligne restera en attente de validation.`, 'aff');
  if (!silent) { toast('Moyennes récupérées'); render(); }
}
function toutRecuperer(per) { const l = E('envois').filter(e => e.statut === 'envoye' && +e.periode === +per); confirmBox(`Récupérer les ${l.length} mise(s) en ligne ? Les bulletins seront calculés avec ces moyennes.`, () => { l.forEach(e => recuperer(e.id, true)); toast(l.length + ' récupérée(s)'); render(); }, 'Tout récupérer'); }
function rejeter(id) {
  const e = get('envois', id); const a = get('affs', e.affId);
  formModal('Rejeter la mise en ligne', [{ k: 'motif', label: 'Motif (envoyé à l’enseignant)', type: 'textarea', ph: e.statut === 'en_attente' ? 'Moyennes déjà récupérées pour les bulletins.' : 'ex. Il manque des moyennes.' }], {}, o => {
    const motif = o.motif || (e.statut === 'en_attente' ? 'Moyennes déjà récupérées par l’administration.' : '');
    put('envois', { id, statut: 'rejete', motif, traitePar: nomU(me()), traiteLe: Date.now() }, 'Mise en ligne rejetée : ' + affLabel(a) + ' (v' + e.version + ')');
    notify(e.profId, 'Mise en ligne rejetée', `${affLabel(a)} (${perLabel(e.periode)}), version ${e.version} : ${motif || 'rejetée par l’administration'}.`, 'info');
    toast('Mise en ligne rejetée');
  });
}
function accepterCorrection(id) {
  const e = get('envois', id); const a = get('affs', e.affId);
  confirmBox(`Remplacer les moyennes récupérées de ${esc(affLabel(a))} par cette version ${e.version} ? Les bulletins seront recalculés.`, () => {
    E('envois').filter(x => x.affId === e.affId && +x.periode === +e.periode && x.statut === 'recupere').forEach(x => put('envois', { id: x.id, statut: 'remplace' }));
    put('envois', { id, statut: 'envoye' }); recuperer(id, true); toast('Correction acceptée'); render();
  }, 'Accepter la correction');
}
/* ----- enseignant : mise en ligne ----- */
function carteEnvoi(a, per) {
  const l = all('envois').filter(e => e.affId === a.id && +e.periode === +per).sort((x, y) => y.at - x.at);
  const last = l[0]; const pend = last && PEND.envois && PEND.envois[last.id];
  const etat = !last ? '<span class="pill">Pas encore mises en ligne</span>' : pend ? '<span class="pill bl">Prête à partir — en attente de connexion</span>' : envLabel(last).replace('À récupérer', 'Envoyée — en attente de récupération');
  return `<div class="card envcard"><div style="flex:1;min-width:0"><b>Mise en ligne des moyennes — ${esc(perLabel(per))}</b><div class="small" style="margin-top:4px">${etat}${last ? ` <span class="muted">v${last.version} du ${fmtDT(last.at)}</span>` : ''}</div>${last && last.motif && last.statut === 'rejete' ? `<div class="small" style="color:var(--r);margin-top:3px">Motif : ${esc(last.motif)}</div>` : ''}${l.length > 1 ? `<a class="small" onclick="histEnvois('${a.id}',${per})">Voir l’historique (${l.length})</a>` : ''}</div><button class="btn or" onclick="mettreEnLigne('${a.id}',${per})"><i class=ic-upload></i> ${last ? 'Remettre en ligne' : 'Mettre en ligne'}</button></div>`;
}
function histEnvois(affId, per) { const l = all('envois').filter(e => e.affId === affId && +e.periode === +per).sort((x, y) => y.at - x.at); openModal('Historique des mises en ligne', `<div class="list">${l.map(e => `<div class="li"><div class="tx"><b>Version ${e.version} — ${fmtDT(e.at)}</b><small>${e.nb}/${e.total} moyennes${e.traitePar ? ' · traité par ' + esc(e.traitePar) + ' le ' + fmtDT(e.traiteLe) : ''}${e.motif ? ' · ' + esc(e.motif) : ''}</small></div>${envLabel(e)}</div>`).join('')}</div>`); }
function mettreEnLigne(affId, per) {
  if (!verifPer(per)) return;
  const a = get('affs', affId); const els = elevesDe(a.classeId);
  const data = {}; els.forEach(x => { const m = moyCalc(affId, x.id, per); if (m != null) data[x.id] = Math.round(m * 100) / 100; });
  const nb = Object.keys(data).length;
  if (!nb) return toast('Aucune moyenne à mettre en ligne : saisissez d’abord les moyennes.');
  const prev = all('envois').filter(e => e.affId === affId && +e.periode === +per);
  const dejaRecup = prev.some(e => e.statut === 'recupere');
  confirmBox(`<b>${esc(affLabel(a))} — ${esc(perLabel(per))}</b><br>${nb} moyenne(s) sur ${els.length} élèves${nb < els.length ? ` <span style="color:var(--y)">(${els.length - nb} sans moyenne)</span>` : ''}.${dejaRecup ? '<br><br><b>L’administration a déjà récupéré vos moyennes.</b> Ce nouvel envoi restera en attente : elle décidera de l’accepter ou de le rejeter.' : ''}${!navigator.onLine || CFG.mode !== 'server' ? '' : ''}`, () => {
    const vMax = prev.reduce((m, e) => Math.max(m, e.version || 0), 0);
    // statut provisoire (le serveur le confirme à la réception)
    const statut = dejaRecup ? 'en_attente' : 'envoye';
    if (!dejaRecup) prev.filter(e => e.statut === 'envoye').forEach(e => { if (CFG.mode !== 'server') put('envois', { id: e.id, statut: 'remplace' }); });
    put('envois', { etabId: a.etabId, affId, classeId: a.classeId, matiereId: a.matiereId, periode: per, profId: me().id, version: vMax + 1, data, nb, total: els.length, at: Date.now(), statut }, `Moyennes mises en ligne : ${affLabel(a)} — ${perLabel(per)} (v${vMax + 1})`);
    if (CFG.mode === 'server' && !navigator.onLine) toast('Pas de connexion : la mise en ligne partira automatiquement au retour d’Internet.', 4500);
    else toast(dejaRecup ? 'Envoyé : en attente de validation par l’administration' : 'Moyennes mises en ligne', 3500);
    if (CFG.mode === 'server') sync();
    if (ST.page === 'saisie') back(); else render();
  }, 'Mettre en ligne');
}
/* ===== Recherche ===== */
function qBox(ph) { const k = 'q_' + ST.page; return `<span class="qwrap"><input class="qbox" id="qbox" placeholder="${esc(ph || 'Rechercher…')}" value="${esc(ST[k] || '')}" oninput="qSet(this.value)">${ST[k] ? `<button class="qx" onclick="qSet('');document.getElementById('qbox').value=''">✕</button>` : ''}</span>`; }
let qT = null;
function qSet(v) { ST['q_' + ST.page] = v; clearTimeout(qT); qT = setTimeout(() => { render(); const i = $('#qbox'); if (i) { i.focus(); const n = i.value.length; i.setSelectionRange(n, n); } }, 250); }
function okQ(...txt) { const q = sansAcc(ST['q_' + ST.page] || '').toLowerCase().trim(); if (!q) return true; const t = sansAcc(txt.join(' ')).toLowerCase(); return q.split(/\s+/).every(w => t.includes(w)); }
const qEl = e => okQ(e.nom, e.prenoms, e.matricule);
/* ===== Tris ===== */
const TRIS = [['merite', 'Ordre de mérite'], ['alpha', 'Ordre alphabétique'], ['matricule', 'Matricule'], ['moyasc', 'Moyenne croissante']];
function triSel() { return `<select onchange="setS('tri',this.value)" title="Trier">${selOpts(TRIS.map(t => [t[0], 'Tri : ' + t[1]]), ST.tri || 'alpha')}</select>`; }
function trier(list, elOf, moyOf, mode) {
  mode = mode || ST.tri || 'alpha';
  const nm = x => nomE(elOf(x)); const l = list.slice();
  if (mode === 'merite') l.sort((a, b) => (moyOf(b) ?? -1) - (moyOf(a) ?? -1) || nm(a).localeCompare(nm(b), 'fr'));
  else if (mode === 'moyasc') l.sort((a, b) => (moyOf(a) ?? 99) - (moyOf(b) ?? 99) || nm(a).localeCompare(nm(b), 'fr'));
  else if (mode === 'matricule') l.sort((a, b) => String(elOf(a).matricule || '~').localeCompare(String(elOf(b).matricule || '~')));
  else l.sort((a, b) => nm(a).localeCompare(nm(b), 'fr'));
  return l;
}
/* ===== Documents officiels ===== */
const clsDoc = c => sansAcc(c.nom || '').toUpperCase().replace(/\s+(\d)/, '$1');
const perDoc = p => (p == 1 ? '1er' : p + 'eme') + ' ' + conf().periodeType.toLowerCase();
const nomDoc = e => (String(e.nom || '') + ' ' + String(e.prenoms || '')).trim().toUpperCase();
const n2 = v => v == null || v === '' || isNaN(v) ? '' : String(Math.round(+v * 100) / 100);
const n2c = v => n2(v).replace('.', ',');
const anDoc = () => String(conf().annee).replace(/\s*-\s*/, ' - ');
const rangNum = r => r ? String(parseInt(r, 10)) + (parseInt(r, 10) === 1 ? 'er' : 'e') + (/ex/.test(r) ? ' ex' : '') : '';
const DOCS = [['verif', 'Fiche de vérification des moyennes (par classe)'], ['top', 'Liste des premiers élèves de chaque classe (ordre de mérite)'], ['feuille', 'Feuille de notes (par classe et matière)']];
P.docs = () => {
  const cls = classesE(); if (!cls.length) return empty('Aucune classe.');
  const type = ST.dtype || 'verif'; const per = curPer();
  const choisie = cls.find(x => x.id === ST.acl); const c = choisie || cls[0];
  let html = `<div class="card" style="margin-bottom:12px"><div class="bar-tools" style="margin:0"><select onchange="setS('dtype',this.value)">${selOpts(DOCS, type)}</select>${perSel(per)}${type !== 'top' ? `<select onchange="setS('acl',this.value)">${choisie ? '' : '<option value="">— Choisir une classe —</option>'}${selOpts(cls.map(x => [x.id, x.nom + ' (' + elevesDe(x.id).length + ')']), choisie ? c.id : '')}</select>` : `<select onchange="setS('dnb',+this.value)">${selOpts([[3, '3 premiers'], [5, '5 premiers'], [10, '10 premiers']], ST.dnb || 3)}</select><select onchange="setS('dniv',this.value)"><option value="">Tous les niveaux</option>${selOpts([...new Set(cls.map(x => x.niveau))].map(n => [n, n]), ST.dniv || '')}</select>`}${type !== 'top' ? triSel() : ''}
   <span class="sp"></span><button class="btn" onclick="docGo('print')"><i class=ic-print></i> Imprimer</button><button class="btn ghost" onclick="docGo('pdf')"><i class=ic-download></i> PDF</button><button class="btn ghost" onclick="docGo('xls')"><i class=ic-xls></i> Excel</button></div></div>`;
  if (type !== 'top' && !choisie) return html + grilleClasses(cls, x => `setS('acl','${x.id}')`, { titre: 'Choisissez la classe', aide: 'Le document sera préparé pour la classe choisie.' });
  if (type === 'feuille') {
    const affs = affsClasse(c.id); if (!affs.length) return html + empty('Aucune matière dans cette classe.');
    const a = affs.find(x => x.id === ST.daff) || affs[0]; ST.daff = a.id;
    html = html.replace('<span class="sp"></span>', `<select onchange="setS('daff',this.value)">${selOpts(affs.map(x => [x.id, matiere(x.matiereId).nom]), a.id)}</select><span class="sp"></span>`);
  }
  return html + `<div class="docprev">${docHTML(type, per, c.id)}</div><p class="small muted">Aperçu du document. Les moyennes sont celles récupérées par l’administration${type === 'feuille' ? ' ; les notes N1… N6 apparaissent sur la feuille imprimée par l’enseignant depuis son espace' : ''}.</p>`;
};
function docGo(mode) { const type = ST.dtype || 'verif', per = curPer(); if (type === 'feuille') return docFeuille(ST.daff, per, mode); const c = ST.acl; if (mode === 'xls') return docXLS(type, per, c); printDoc(DOCS.find(d => d[0] === type)[1], docPages(type, per, c), true, true, true); if (mode === 'pdf' && !window.mpDesktop) toast('Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».', 4500); }
function docHTML(type, per, cid) { if (type === 'feuille') return feuillePage(ST.daff, per); return docPages(type, per, cid).join('<hr class="pbreak">'); }
function docPages(type, per, cid) { return type === 'top' ? topPages(per) : [verifPage(cid, per)]; }
/* largeurs fixes : colonnes N°, matricule, nom (en %), le reste partagé à parts égales */
function colsDoc(first, n) { const rest = (100 - first.reduce((a, b) => a + b, 0)) / n; return '<colgroup>' + first.map(w => `<col style="width:${w}%">`).join('') + Array.from({ length: n }, () => `<col style="width:${rest.toFixed(3)}%">`).join('') + '</colgroup>'; }
/* --- Fiche de vérification des moyennes avec les élèves --- */
const nfDoc = v => v == null || v === '' || isNaN(v) ? '' : (Math.round(+v * 100) / 100).toFixed(2).replace('.', ',').padStart(5, '0');
/* Colonnes de la fiche : groupes FRANCAIS (CF, OG, EO, FR), LV2 (ALL, ESP), ARTS (AP, MUS) */
const VERIF_COLS = [['CF', 'FRANCAIS', 'FRANCAIS'], ['OG', 'ORTHO', 'FRANCAIS'], ['EO', 'ORAL', 'FRANCAIS'], ['FR', '_FR', 'FRANCAIS'], ['PH', 'PHILO'], ['HG', 'HG'], ['AN', 'ANGLAIS'], ['ALL', 'ALL', 'LV2'], ['ESP', 'ESP', 'LV2'], ['MATH', 'MATHS'], ['PC', 'PHYSIQUE'], ['SVT', 'SVT'], ['AP', 'ART', 'ARTS'], ['MUS', 'MUS', 'ARTS'], ['EPS', 'EPS'], ['EDHC', 'EDHC'], ['BON', 'BONUS'], ['COND', 'CONDUITE'], ['TICE', 'TIC']];
function verifData(cid, per) {
  const c = classe(cid); const affs = affsClasse(cid); const els = elevesDe(cid);
  const byCode = {}; const autres = [];
  affs.forEach(a => { const code = codeSig(matiere(a.matiereId)); if (code && !byCode[code]) byCode[code] = a; else autres.push(a); });
  const parts = !!(byCode.ORTHO || byCode.ORAL);
  const cols = [...VERIF_COLS, ...autres.map(a => [sansAcc(matiere(a.matiereId).code || matiere(a.matiereId).nom).toUpperCase().slice(0, 6), a.id])];
  const rows = els.map(e => {
    const d = detailGen(cid, e.id, per); const v = {};
    const val = a => a ? moyMat(a.id, e.id, per) : null;
    cols.forEach(([lab, k]) => {
      if (k === '_FR') v[lab] = parts ? d.fr : val(byCode.FRANCAIS);
      else if (k === 'FRANCAIS') v[lab] = parts && (val(byCode.ORTHO) != null || val(byCode.ORAL) != null) ? val(byCode.FRANCAIS) : null; // moyenne seule : colonne FR uniquement
      else if (byCode[k]) v[lab] = val(byCode[k]);
      else { const a = affs.find(x => x.id === k); v[lab] = a ? val(a) : null; }
    });
    return { e, v, tcf: d.tcf, tot: d.tot, mg: d.mg };
  });
  const rg = rangs(rows.map(r => ({ id: r.e.id, v: r.mg })));
  return { c, cols, rows, rg };
}
function verifPage(cid, per) {
  const { c, cols, rows, rg } = verifData(cid, per); const e = etab();
  const sorted = trier(rows, r => r.e, r => r.mg);
  const labs = cols.map(x => x[0]); const grp = l => (cols.find(x => x[0] === l) || [])[2];
  let head1 = '<th rowspan="2">N°</th><th rowspan="2">MATRIC</th><th rowspan="2">NOM ET PRENOMS</th>', head2 = '';
  for (let i = 0; i < cols.length; i++) {
    const g = cols[i][2];
    if (g) { if (i === 0 || cols[i - 1][2] !== g) { const n = cols.filter(x => x[2] === g).length; head1 += `<th colspan="${n}">${g}</th>`; } head2 += `<th>${cols[i][0]}</th>`; }
    else head1 += `<th rowspan="2">${cols[i][0]}</th>`;
  }
  head1 += '<th colspan="4">RESULT. DU TRIMESTRE</th>'; head2 += '<th>TCf</th><th>TOT</th><th>MG</th><th>Rang</th>';
  const body = sorted.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.e.matricule || '')}</td><td>${esc(nomDoc(r.e))}</td>${labs.map(l => `<td class="c${l === 'FR' ? ' b' : ''}">${nfDoc(r.v[l])}</td>`).join('')}<td class="c">${r.tcf || ''}</td><td class="c b">${r.tot ? nfDoc(r.tot) : ''}</td><td class="c b${r.mg != null && r.mg < 10 ? ' bleu' : ''}">${nfDoc(r.mg)}</td><td class="c">${rangNum(rg[r.e.id])}</td></tr>`).join('');
  const colVals = l => rows.map(r => r.v[l]).filter(v => v != null);
  const mgs = rows.map(r => r.mg).filter(v => v != null);
  const stat = (lab, f) => `<tr class="st"><td colspan="3" class="c"><b><i>${lab}</i></b></td>${labs.map(l => { const a = colVals(l); return `<td class="c"><b><i>${a.length ? f(a) : ''}</i></b></td>`; }).join('')}<td colspan="4" class="c"><b><i>${mgs.length ? f(mgs) : ''}</i></b></td></tr>`;
  const cnt = p => a => a.filter(p).length;
  const pp = user(c.ppId);
  const now = new Date(); const imp = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return `<div class="vh"><div><b>${esc(String(e.nom || '').toUpperCase())}</b></div><div class="rt">Année scolaire ${esc(String(conf().annee).replace(/\s/g, ''))}</div></div>
   <div class="vh2"><div class="vt">FICHE DE VERIFICATION DES MOYENNES AVEC LES ELEVES - ${esc(perDoc(per))}</div><div class="vc">${esc(c.nom)}</div></div>
   <div class="vh3"><span>Effectif : <b>${rows.length}</b></span><span>${c.ppId ? 'Prof. Princ: <b>' + esc(nomDoc(pp)) + '</b>' : ''}</span></div>
   <table class="dt fix verif">${colsDoc([2.4, 7.4, 16], labs.length + 4)}<thead><tr>${head1}</tr><tr>${head2}</tr></thead><tbody>${body}
   ${stat('Moyenne de la classe', a => nfDoc(avg(a)))}${stat('Moyenne Sup. ou égal à 10', cnt(v => v >= 10))}${stat('8.5 < Moyenne < 9.99', cnt(v => v > 8.5 && v < 10))}${stat('Moyenne < 8.5', cnt(v => v <= 8.5))}${stat('Moyenne Maxi', a => nfDoc(Math.max(...a)))}${stat('Moyenne Mini', a => nfDoc(Math.min(...a)))}</tbody></table>
   <div class="vf"><span>Imprimé le: ${imp}</span><span>Imprimé par ${esc(nomU(me()).toUpperCase())}</span><b><i>${esc(c.nom)}</i></b></div>`;
}
/* --- Liste des premiers élèves de chaque classe par ordre de mérite --- */
function topData(per) {
  const nb = ST.dnb || 3;
  return classesE().filter(c => !ST.dniv || c.niveau === ST.dniv).map(c => { const l = elevesDe(c.id).map(e => ({ e, m: moyGen(c.id, e.id, per) })).filter(x => x.m != null).sort((a, b) => b.m - a.m); const rg = rangs(l.map(x => ({ id: x.e.id, v: x.m }))); return { c, l: l.slice(0, nb).map(x => ({ ...x, r: parseInt(rg[x.e.id], 10) })) }; });
}
function enteteOfficiel(per, titre) {
  const e = etab();
  return `<div class="oh"><div class="ol">${esc((e.ministere || MINISTERE_DEF).toUpperCase())}<br>.....................<br><small>DIRECTION REGIONALE DE ${esc(sansAcc(e.drena || '').toUpperCase() || '...........')}<br>${esc(String(e.nom || '').toUpperCase())}</small></div><div class="om">${e.logo ? `<img src="${e.logo}">` : ''}</div><div class="or">REPUBLIQUE DE COTE D'IVOIRE<br><i>Union - Discipline - Travail</i><br>Année Scolaire ${esc(anDoc())}</div></div>
   <div class="otitre"><span>${esc(titre)}</span><span>${esc(String(per == 1 ? '1ER' : per + 'EME'))} ${esc(conf().periodeType.toUpperCase())}</span></div>`;
}
function topPages(per) {
  const data = topData(per); const nb = ST.dnb || 3;
  const titre = `LISTE DES ${nb} PREMIERS ELEVES DE CHAQUE CLASSE PAR ORDRE DE MERITE`;
  const dn = d => { if (!d) return '//'; const x = new Date(d + 'T00:00'); return x.getDate() + '/' + (x.getMonth() + 1) + '/' + x.getFullYear(); };
  const bloc = ({ c, l }) => `<table class="ot"><tr><th colspan="11" class="cl">Classe: ${esc(clsDoc(c))}</th></tr><tr><th>N°</th><th>Matricule</th><th>Noms et prénoms</th><th>Date de naiss</th><th>Nat</th><th>Sexe</th><th>Red</th><th>LV2</th><th>Statut</th><th>Moy Trim</th><th>Rang</th></tr>
    ${l.length ? l.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(String(x.e.matricule || '').replace(/\s/g, ''))}</td><td>${esc(nomDoc(x.e))}</td><td class="c">${dn(x.e.naissance)}</td><td class="c">${esc(x.e.nationalite || 'IV')}</td><td class="c">${x.e.sexe === 'F' ? 'F' : 'M'}</td><td class="c">${esc(x.e.redoublant || 'NRed')}</td><td class="c">${esc(x.e.lv2 || '')}</td><td class="c">${esc(x.e.statut || 'NAFF')}</td><td class="c mt r${Math.min(x.r, 3)}">${n2c(x.m)}</td><td class="c">${x.r}</td></tr>`).join('') : '<tr><td colspan="11" class="c">Aucune moyenne récupérée</td></tr>'}</table>`;
  const per_page = nb <= 3 ? 3 : nb <= 5 ? 2 : 1; const pages = [];
  for (let i = 0; i < data.length; i += per_page) pages.push(enteteOfficiel(per, titre) + data.slice(i, i + per_page).map(bloc).join(''));
  return pages.length ? pages : [enteteOfficiel(per, titre) + '<p>Aucune classe.</p>'];
}
/* --- Feuille de notes (classe + matière) --- */
function feuilleData(affId, per) {
  const a = get('affs', affId); const c = classe(a.classeId);
  const isProf = role() === 'prof';
  const evs = isProf ? evalsOf(affId, per).filter(e => e.type !== 'moy') : [];
  const ncol = Math.max(6, evs.length);
  const rows = elevesDe(a.classeId).map(e => ({ e, notes: evs.map(ev => noteVal(ev, e.id)), m: moyMat(affId, e.id, per) }));
  const rg = rangs(rows.map(r => ({ id: r.e.id, v: r.m })));
  return { a, c, evs, ncol, rows: trier(rows, r => r.e, r => r.m), rg, coef: +a.coef || 1 };
}
function feuillePage(affId, per) {
  const { a, c, ncol, rows, rg, coef } = feuilleData(affId, per); const e = etab();
  const prof = a.profId ? user(a.profId) : null;
  const pn = prof ? (String(prof.nom || '') + ' ' + String(prof.prenoms || '')).toUpperCase() : '';
  return `<div class="dh3 fdn"><div>${esc(String(e.nom || '').toUpperCase())}<br>Classe: <b>${esc(clsDoc(c))}</b><br>Effectif : <b>${rows.length}</b></div><div class="mid" style="padding-top:18px;font-size:13px">FEUILLE DE NOTES</div><div class="rt" style="text-align:left">Année scolaire: <b>${esc(anDoc())}</b><br>Trimestre:${esc(perDoc(per))}<br>Matière: ${esc(matiere(a.matiereId).nom)}<br>Prof: ${esc(pn)}</div></div>
   <table class="dt fdt fix">${colsDoc([4, 12, 27], ncol + 3)}<thead><tr><th rowspan="2">N°</th><th rowspan="2">MATRICULE</th><th rowspan="2">NOM ET PRENOMS</th><th colspan="${ncol}">INTERROGATIONS ET DEVOIRS</th><th rowspan="2">MOY</th><th rowspan="2">MOY<br>x Cf</th><th rowspan="2">RANG</th></tr><tr>${Array.from({ length: ncol }, (_, i) => `<th>N${i + 1}</th>`).join('')}</tr></thead>
   <tbody>${rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.e.matricule || '')}</td><td>${esc(nomDoc(r.e))}</td>${Array.from({ length: ncol }, (_, k) => `<td class="c">${n2(r.notes[k])}</td>`).join('')}<td class="c">${n2c(r.m)}</td><td class="c">${r.m == null ? '' : n2c(r.m * coef)}</td><td class="c">${r.m == null ? '' : rangNum(rg[r.e.id])}</td></tr>`).join('')}</tbody></table>
   <div class="ffoot">${esc(clsDoc(c))}</div>`;
}
function docFeuille(affId, per, mode) {
  const d = feuilleData(affId, per);
  if (mode === 'xls') return exportXLS('Feuille de notes ' + clsDoc(d.c) + ' ' + matiere(d.a.matiereId).nom, [{ name: 'Feuille de notes', rows: [['N°', 'MATRICULE', 'NOM ET PRENOMS', ...Array.from({ length: d.ncol }, (_, i) => 'N' + (i + 1)), 'MOY', 'MOY x Cf', 'RANG'], ...d.rows.map((r, i) => [i + 1, r.e.matricule || '', nomDoc(r.e), ...Array.from({ length: d.ncol }, (_, k) => r.notes[k] == null ? '' : +n2(r.notes[k])), r.m == null ? '' : +n2(r.m), r.m == null ? '' : +n2(r.m * d.coef), r.m == null ? '' : rangNum(d.rg[r.e.id])])] }]);
  printDoc('Feuille de notes', [feuillePage(affId, per)], false, true, true);
  if (mode === 'pdf' && !window.mpDesktop) toast('Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».', 4500);
}
function docXLS(type, per, cid) {
  if (type === 'top') { const rows = [['Classe', 'N°', 'Matricule', 'Noms et prénoms', 'Date de naiss', 'Nat', 'Sexe', 'Red', 'LV2', 'Statut', 'Moy Trim', 'Rang']]; topData(per).forEach(({ c, l }) => l.forEach((x, i) => rows.push([clsDoc(c), i + 1, x.e.matricule || '', nomDoc(x.e), x.e.naissance ? fmtDs(x.e.naissance) : '', x.e.nationalite || 'IV', x.e.sexe || 'M', x.e.redoublant || 'NRed', x.e.lv2 || '', x.e.statut || 'NAFF', +n2(x.m), x.r]))); return exportXLS('Liste des premiers par classe ' + perLabel(per), [{ name: 'Premiers', rows }]); }
  const { c, cols, rows, rg } = verifData(cid, per); const labs = cols.map(x => x[0]);
  exportXLS('Fiche de verification ' + clsDoc(c) + ' ' + perLabel(per), [{ name: clsDoc(c), rows: [['N°', 'MATRICULE', 'NOM ET PRENOMS', ...labs, 'TCF', 'TOT', 'MG', 'Rang'], ...trier(rows, r => r.e, r => r.mg).map((r, i) => [i + 1, r.e.matricule || '', nomDoc(r.e), ...labs.map(l => r.v[l] == null ? '' : +n2(r.v[l])), r.tcf || '', +n2(r.tot) || '', r.mg == null ? '' : +n2(r.mg), rangNum(rg[r.e.id])])] }]);
}
/* ----- Dépôt des moyennes sur la plateforme SIGFNE (DESPS) ----- */
const SIG_CODES = [['FRANCAIS', 'Français'], ['ORTHO', 'Orthographe'], ['ORAL', 'Expression écrite'], ['ANGLAIS', 'Anglais'], ['ALL', 'Allemand'], ['ESP', 'Espagnol'], ['HG', 'Histoire-Géographie'], ['MATHS', 'Mathématiques'], ['PHYSIQUE', 'Physique-Chimie'], ['SVT', 'SVT'], ['EPS', 'EPS'], ['EDHC', 'EDHC'], ['ART', 'Art plastique'], ['MUS', 'Musique'], ['TIC', 'TIC'], ['PHILO', 'Philosophie'], ['CONDUITE', 'Conduite'], ['BONUS', 'Bonus']];
const SIG_NIV = { '6ème': '6EME', '5ème': '5EME', '4ème': '4EME', '3ème': '3EME', '2nde': '2NDE', '1ère': '1ERE', 'Tle': 'TLE' };
const sansAcc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function codeSig(m) {
  if (m.codeSigfne) return m.codeSigfne;
  const n = sansAcc(m.nom).toLowerCase();
  const G = [[/^fran|^fr$/, 'FRANCAIS'], [/ortho/, 'ORTHO'], [/oral|expression/, 'ORAL'], [/angl/, 'ANGLAIS'], [/allem/, 'ALL'], [/espa/, 'ESP'], [/hist|geo/, 'HG'], [/math/, 'MATHS'], [/phys|chim|^pc$/, 'PHYSIQUE'], [/svt|vie|terre/, 'SVT'], [/eps|sport|physique et/, 'EPS'], [/edhc|civi/, 'EDHC'], [/art|dessin/, 'ART'], [/musi/, 'MUS'], [/tic|info/, 'TIC'], [/philo/, 'PHILO'], [/condui/, 'CONDUITE'], [/bonus/, 'BONUS']];
  for (const [r, c] of G) if (r.test(n)) return c;
  return '';
}
function nomOfficiel(e) { return e.nomOfficiel || sansAcc(e.nom || '').toUpperCase(); }
function modeEmploiSig(niv, per, code, nom, annee) {
  return [`MODE D'EMPLOI - SAISIE DES MOYENNES (T${per})`, null,
    `1. Ce fichier contient les élèves de : Niveau ${niv} (${code} ${nom}).`,
    "2. Saisissez les moyennes dans l'onglet « Saisie », une ligne par élève, une colonne par matière.",
    '3. Valeurs acceptées :', '     - de 0 à 20, avec 2 décimales au plus (12,5 ou 12.5) ;', '     - 21 : élève NON CLASSÉ dans la matière ;', '     - 22 : matière NON ENSEIGNÉE ;',
    "     - la moyenne générale n'est pas à saisir : elle est calculée par la plateforme ;", '     - Rang : nombre entier ; Bonus : de 0 à 5 points au maximum (ni 21 ni 22) ;',
    "     - Allemand / Espagnol et Art plastique / Musique : une seule des deux par élève ; l'autre est mise à 22 (NE) automatiquement ;",
    "     - case vide : la valeur actuelle n'est pas modifiée (un 0 non confirmé comme « vrai 0 » est laissé vide dans ce modèle) ;",
    '     - un 0 saisi devra être confirmé comme « vrai 0 » sur la page de saisie.',
    "4. Ne modifiez pas la colonne « Matricule », ni la ligne des en-têtes : chaque colonne porte le code de la matière (voir l'onglet « Codes matières »).",
    "5. Vous pouvez supprimer des lignes ou des colonnes inutiles ; ne rajoutez pas d'élève.",
    `6. Ce fichier est prévu pour le TRIMESTRE ${per} de l'année ${annee} uniquement.`,
    '7. Sur la page de saisie : « Importer un fichier », vérifiez les valeurs affichées, puis « Enregistrer ».',
    "8. Ne sont jamais modifiées : les moyennes d'un élève dont la MGA/DFA est approuvée, d'un trimestre déjà approuvé, les matières clôturées dans AGCS-Note,",
    "    et les matières qui ne concernent pas la série de l'élève.", '9. Enregistrez le fichier au format Excel (.xlsx).'].map(x => [x]);
}
/* lit le code et le nom de l'établissement dans un fichier SIGFNE (titre + ligne 1 du mode d'emploi) */
function lireIdentiteSig(X, wb) {
  const out = {}; const ws = wb.Sheets['Saisie'] || wb.Sheets[wb.SheetNames[0]];
  const t = String((ws['A1'] || {}).v || ''); let m = t.match(/-\s*T(\d)\s*-\s*(\S+)\s+Niveau\s+(\S+)\s*-\s*(\S+)/i);
  if (m) Object.assign(out, { per: +m[1], code: m[2], niv: m[3], annee: m[4] });
  const me_ = wb.Sheets["Mode d'emploi"] || wb.Sheets[wb.SheetNames.find(n => /mode/i.test(n))];
  if (me_) { const rows = X.utils.sheet_to_json(me_, { header: 1, defval: '' }); for (const r of rows) { const l = String(r[0] || ''); const k = l.match(/Niveau\s+(\S+)\s*\((\S+)\s+(.+)\)\.?\s*$/); if (k) { out.niv = out.niv || k[1]; out.code = out.code || k[2]; out.nom = k[3].trim(); break; } } }
  return out;
}
const valSig = (v, code) => { if (v == null || v === '' || isNaN(v)) return null; let x = Math.round(+v * 100) / 100; if (code === 'BONUS') x = Math.min(5, Math.max(0, x)); else x = Math.min(20, Math.max(0, x)); return x; };
P.sigfne = () => {
  const c = conf(); const e = etab(); const per = curPer();
  const nivs = [...new Set(classesE().map(x => x.niveau))].sort((a, b) => NIVEAUX.indexOf(a) - NIVEAUX.indexOf(b));
  if (!nivs.length) return empty('Aucune classe pour l’instant. Créez vos classes, ou importez directement un fichier de moyennes SIGFNE : la classe, les élèves et les moyennes seront créés.', '<i class=ic-upload></i> ', `<button class="btn or" onclick="importSigfne()">Importer un fichier SIGFNE</button>`);
  const niv = nivs.includes(ST.snv) ? ST.snv : nivs[0]; ST.snv = niv;
  const cls = classesE().filter(x => x.niveau === niv);
  const affs = cls.flatMap(x => affsClasse(x.id));
  const mats = [...new Set(affs.map(a => a.matiereId))].map(matiere).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const recues = cls.map(x => { const af = affsClasse(x.id); return { x, n: af.filter(a => officielDe(a.id, per)).length, t: af.length }; });
  return `<div class="card" style="margin-bottom:12px"><h3>Déposer les moyennes sur la plateforme SIGFNE</h3>
    <ol class="small" style="margin:0;padding-left:18px;line-height:1.85"><li>Sur <a href="https://agfne.sigfne.net/admin/" target="_blank" rel="noopener">agfne.sigfne.net/admin</a>, téléchargez le fichier Excel des moyennes du niveau (ex. <i>Moyennes_2627_T1_240208_3EME_1.xlsx</i>).</li><li>Ici, cliquez sur <b>« Remplir le fichier SIGFNE »</b> et choisissez ce fichier : Coach Examen le complète élève par élève grâce au matricule.</li><li>Sur la plateforme : <b>« Importer un fichier »</b>, vérifiez les valeurs affichées, puis <b>« Enregistrer »</b>.</li></ol>
    <p class="small muted" style="margin:8px 0 0">Seules les moyennes <b>récupérées</b> (Réception des moyennes) sont exportées. Case vide = la plateforme garde sa valeur actuelle. La moyenne générale n’est pas exportée : la plateforme la calcule.</p></div>
   ${!e.codeEtab ? `<div class="notif warn" style="margin-bottom:12px"><i class=ic-alert></i><div><b>Code établissement manquant</b><small>Renseignez-le dans <a onclick="go('params')">Paramètres</a> (ex. 240208), ou importez une première fois le fichier téléchargé sur SIGFNE : le code et le nom officiel seront lus automatiquement.</small></div></div>` : ''}
   <div class="bar-tools"><select onchange="setS('snv',this.value)">${selOpts(nivs.map(n => [n, 'Niveau ' + n]), niv)}</select>${perSel(per)}<span class="sp"></span>
    <button class="btn or" onclick="document.getElementById('sigf').click()"><i class=ic-upload></i> Remplir le fichier SIGFNE</button><input type="file" id="sigf" accept=".xlsx" style="display:none" onchange="remplirSig(this)">
    <button class="btn ghost" onclick="genererSig('${niv}',${per})"><i class=ic-xls></i> Créer le fichier du niveau</button><button class="btn ghost" onclick="importSigfne()" title="Créer la classe, les élèves et les moyennes à partir d'un fichier SIGFNE déjà rempli"><i class=ic-download></i> Importer un fichier SIGFNE</button></div>
   <div class="grid gcol2"><div class="card"><h3>Moyennes récupérées — ${esc(perLabel(per))}</h3>${recues.map(r => `<div class="li"><div class="tx"><b>${esc(r.x.nom)}</b><small>${elevesDe(r.x.id).length} élèves · ${elevesDe(r.x.id).filter(el => !el.matricule).length ? `<span style="color:var(--r)">${elevesDe(r.x.id).filter(el => !el.matricule).length} sans matricule</span>` : 'matricules complets'}</small></div><span class="pill ${r.n === r.t && r.t ? 'gr' : r.n ? 'or' : 'rd'}">${r.n}/${r.t} matières</span></div>`).join('')}</div>
   <div class="card"><h3>Correspondance des matières</h3><p class="small muted" style="margin-top:-4px">Code de colonne utilisé dans le fichier SIGFNE.</p>${mats.map(m => `<div class="li"><div class="tx"><b>${esc(m.nom)}</b></div><select onchange="put('matieres',{id:'${m.id}',codeSigfne:this.value},'Code SIGFNE de '+${JSON.stringify(m.nom).replace(/"/g, '&quot;')}+' : '+this.value);toast('Enregistré',1000)"><option value="">— Ne pas exporter —</option>${selOpts(SIG_CODES.map(x => [x[0], x[0] + ' (' + x[1] + ')']), codeSig(m))}</select></div>`).join('')}</div></div>`;
};

/* ----- Import d'un fichier SIGFNE déjà rempli : crée la classe, les élèves, les matières et les moyennes récupérées ----- */
const OPTION_SIG = ['ALL', 'ESP', 'ART', 'MUS']; // matières au choix : ligne masquée sur le bulletin si l'élève ne la suit pas
const COEF_SIG = { FRANCAIS: 3, ORTHO: 1, ORAL: 1, ANGLAIS: 2, ALL: 2, ESP: 2, HG: 2, MATHS: 3, PHYSIQUE: 2, SVT: 2, EPS: 1, EDHC: 1, ART: 1, MUS: 1, TIC: 1, CONDUITE: 1, BONUS: 1, PHILO: 2 };
const NIV_SIG = Object.fromEntries(Object.entries(SIG_NIV).map(([k, v]) => [v, k]));
let SIGIMP = null;
function importSigfne() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx'; i.onchange = () => lireSigImport(i.files[0]); i.click(); }
async function lireSigImport(f) {
  if (!f) return;
  try {
    const X = await loadXLSX(); const wb = X.read(await f.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets['Saisie'] || wb.Sheets[wb.SheetNames[0]];
    const rows = X.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true });
    const hr = rows.findIndex(r => r && String(r[0] || '').trim().toLowerCase() === 'matricule');
    if (hr < 0) throw new Error('colonne « Matricule » introuvable : est-ce bien un fichier de moyennes SIGFNE ?');
    const hdr = rows[hr].map(h => String(h || '').trim().toUpperCase());
    const idf = lireIdentiteSig(X, wb);
    const codes = hdr.map((h, i) => [h, i]).filter(([h]) => SIG_CODES.some(x => x[0] === h));
    const eleves = rows.slice(hr + 1).filter(r => r && String(r[0] || '').trim()).map(r => {
      const notes = {}; codes.forEach(([h, i]) => { const v = r[i]; if (v == null || v === '') return; const x = parseFloat(String(v).replace(',', '.')); if (isNaN(x) || x === 21 || x === 22) return; const y = valSig(x, h); if (y != null) notes[h] = y; });
      return { mat: String(r[0]).trim().toUpperCase(), nom: String(r[1] || '').replace(/\s+/g, ' ').trim(), notes };
    });
    if (!eleves.length) throw new Error('aucun élève dans le fichier.');
    const utiles = codes.map(c => c[0]).filter(h => eleves.some(e => h in e.notes));
    const niv = NIV_SIG[String(idf.niv || '').toUpperCase()] || (String(f.name).match(/_(6|5|4|3)EME/i) ? RegExp.$1 + 'ème' : '');
    const num = (String(f.name).match(/_(?:6|5|4|3)EME_(\d+)/i) || [])[1];
    const per = idf.per || curPer();
    SIGIMP = { f: f.name, idf, eleves, utiles, niv, per };
    const cls = classesE().filter(c => !niv || c.niveau === niv);
    const defNom = niv ? niv + ' ' + (num || '1') : '';
    const exist = classesE().find(c => c.nom.toLowerCase() === defNom.toLowerCase());
    const et = etab(); const autre = idf.code && et.codeEtab && String(idf.code) !== String(et.codeEtab);
    const nM = eleves.filter(e => Object.keys(e.notes).length).length;
    openModal('Importer un fichier SIGFNE', `${autre ? `<div class="notif warn"><i class=ic-alert></i><div><b>Établissement différent</b><small>Le fichier est celui de <b>${esc(idf.code)} ${esc(idf.nom || '')}</b>, votre code est ${esc(et.codeEtab)}.</small></div></div>` : ''}
      <div class="li"><div class="tx"><b>${esc(idf.nom || 'Établissement')}</b><small>Code ${esc(idf.code || '—')} · Niveau ${esc(idf.niv || niv || '—')} · ${esc(perLabel(per))} · ${esc(idf.annee || conf().annee)}</small></div></div>
      <p class="small">${eleves.length} élèves dans le fichier, dont <b>${nM}</b> avec des moyennes. Matières trouvées : ${utiles.map(h => `<span class="pill">${esc((SIG_CODES.find(x => x[0] === h) || [h, h])[1])}</span>`).join(' ') || '—'}</p>
      <label>Classe de destination<select id="sicl" onchange="document.getElementById('sinewl').style.display=this.value==='__new'?'':'none'">${cls.map(c => `<option value="${c.id}"${exist && exist.id === c.id ? ' selected' : ''}>${esc(c.nom)} (${elevesDe(c.id).length} élèves)</option>`).join('')}<option value="__new"${exist ? '' : ' selected'}>+ Créer une nouvelle classe</option></select></label>
      <label id="sinewl" style="${exist ? 'display:none' : ''}">Nom de la nouvelle classe<input id="sinew" value="${esc(defNom)}" placeholder="ex. 3ème 1"></label>
      <label class="chk" style="display:flex;gap:8px;align-items:center;font-weight:normal"><input type="checkbox" id="simoy" checked style="width:auto;margin:0"> Enregistrer les moyennes comme <b>récupérées</b> (${esc(perLabel(per))})</label>
      <p class="small muted">Les élèves sont reconnus par leur matricule : un élève déjà enregistré est mis à jour, pas dupliqué. Les coefficients proposés sont modifiables ensuite dans « Affectations et coefficients ».</p>`,
      `<button class="btn ghost" onclick="closeModal()">Annuler</button><button class="btn gr" onclick="faireSigImport()">Importer</button>`);
  } catch (e) { toast('Impossible de lire ce fichier : ' + e.message, 6000); }
}
function faireSigImport() {
  const S = SIGIMP; if (!S) return; let cid = $('#sicl').value;
  if (cid === '__new') {
    const nom = ($('#sinew').value || '').trim(); if (!nom) return toast('Donnez un nom à la classe');
    const ex = classesE().find(c => c.nom.toLowerCase() === nom.toLowerCase());
    cid = ex ? ex.id : put('classes', { etabId: etabId(), nom, niveau: S.niv || (nom.match(/^\S+/) || [''])[0] }, 'Classe créée (import SIGFNE) : ' + nom).id;
  }
  const c = classe(cid); const et = etab();
  if (S.idf.code && (!et.codeEtab || !et.nomOfficiel)) put('etabs', { id: etabId(), codeEtab: et.codeEtab || S.idf.code, nomOfficiel: et.nomOfficiel || S.idf.nom || '' }, 'Code et nom SIGFNE enregistrés : ' + S.idf.code);
  // élèves
  const parMat = {}; E('eleves').forEach(e => { if (e.matricule) parMat[String(e.matricule).trim().toUpperCase()] = e; });
  let nNew = 0, nUpd = 0; const ids = {};
  S.eleves.forEach(x => {
    const p = x.nom.split(' '); const nom = p.shift() || x.nom; const prenoms = p.join(' ');
    const ex = parMat[x.mat];
    if (ex) { put('eleves', { id: ex.id, classeId: cid, nomOfficiel: x.nom }); ids[x.mat] = ex.id; nUpd++; }
    else { const r = put('eleves', { etabId: etabId(), classeId: cid, matricule: x.mat, nom, prenoms, nomOfficiel: x.nom, statut: 'Affecté' }); ids[x.mat] = r.id; nNew++; }
  });
  // matières et affectations
  let nMat = 0, nMoy = 0; const affs = affsClasse(cid);
  S.utiles.forEach(code => {
    let m = E('matieres').find(y => codeSig(y) === code);
    if (!m) { const lib = (SIG_CODES.find(y => y[0] === code) || [code, code])[1]; m = put('matieres', { etabId: etabId(), nom: lib, code: code.slice(0, 4), coef: COEF_SIG[code] || 1, codeSigfne: code }, 'Matière créée (import SIGFNE) : ' + lib); }
    let a = affs.find(y => y.matiereId === m.id);
    if (!a) { a = put('affs', { etabId: etabId(), classeId: cid, matiereId: m.id, coef: COEF_SIG[code] || +m.coef || 1, profId: '' }); affs.push(a); nMat++; }
    if (!$('#simoy').checked) return;
    const o = officielDe(a.id, S.per); const notes = { ...(o ? o.notes : {}) };
    S.eleves.forEach(x => { if (code in x.notes) { notes[ids[x.mat]] = x.notes[code]; nMoy++; } });
    put('officiel', { id: offId(a.id, S.per), etabId: etabId(), affId: a.id, periode: S.per, notes, source: 'Import SIGFNE', recupereLe: Date.now(), recuperePar: nomU(me()) });
  });
  assurerConduite([cid]); assurerFrancais([cid]);
  logJ('Création', 'envois', { id: uid(), etabId: etabId() }, `Import SIGFNE ${S.f} → ${c.nom} : ${nNew} élèves ajoutés, ${nUpd} mis à jour, ${nMoy} moyennes`); save();
  closeModal(); SIGIMP = null; ST.acl = cid; ST.ecl = cid;
  openModal('Import terminé', `<p><b>${esc(c.nom)}</b> : ${nNew} élève(s) ajouté(s), ${nUpd} mis à jour, ${nMat} matière(s) ajoutée(s) à la classe, <b>${nMoy}</b> moyennes enregistrées (${esc(perLabel(S.per))}).</p><p class="small muted">Pensez à attribuer les enseignants et vérifier les coefficients dans « Affectations et coefficients », et à compléter le sexe des élèves dans « Élèves ».</p>`,
    `<button class="btn ghost" onclick="closeModal();go('affs')">Affectations</button><button class="btn" onclick="closeModal();go('bulletins')">Voir les bulletins</button>`);
  render();
}
function donneesSig(eleves, per) {
  // matricule → { code → valeur } à partir des moyennes récupérées
  const out = {};
  eleves.forEach(el => {
    const row = {};
    affsClasse(el.classeId).forEach(a => { const code = codeSig(matiere(a.matiereId)); if (!code) return; const o = officielDe(a.id, per); if (!o) return; const v = valSig(o.notes[el.id], code); if (v != null) row[code] = v; });
    out[String(el.matricule || '').trim().toUpperCase()] = { el, row };
  });
  return out;
}
async function remplirSig(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  try {
    const X = await loadXLSX(); const wb = X.read(await f.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets['Saisie'] || wb.Sheets[wb.SheetNames[0]];
    const rg = X.utils.decode_range(ws['!ref']);
    let hr = -1; for (let r = rg.s.r; r <= Math.min(rg.e.r, 10); r++) { const v = ws[X.utils.encode_cell({ r, c: 0 })]; if (v && String(v.v).trim().toLowerCase() === 'matricule') { hr = r; break; } }
    if (hr < 0) throw new Error('colonne « Matricule » introuvable : est-ce bien le fichier téléchargé sur SIGFNE ?');
    const cols = {}; for (let c = rg.s.c; c <= rg.e.c; c++) { const v = ws[X.utils.encode_cell({ r: hr, c })]; if (v) cols[String(v.v).trim().toUpperCase()] = c; }
    const idf = lireIdentiteSig(X, wb); const per = idf.per || curPer();
    const et = etab();
    if (idf.code && et.codeEtab && String(idf.code) !== String(et.codeEtab)) {
      const ok = await new Promise(r => { confirmBox(`<b>Attention :</b> ce fichier est celui de l’établissement <b>${esc(idf.code)} ${esc(idf.nom || '')}</b>, alors que votre code est <b>${esc(et.codeEtab)}</b>.<br><br>Continuer quand même ?`, () => r(true), 'Continuer', true); const c = document.querySelector('#modal .btn.ghost'); if (c) c.addEventListener('click', () => r(false)); });
      if (!ok) return;
    }
    if (idf.code && (!et.codeEtab || !et.nomOfficiel)) put('etabs', { id: etabId(), codeEtab: et.codeEtab || idf.code, nomOfficiel: et.nomOfficiel || idf.nom || '' }, `Code et nom SIGFNE enregistrés : ${idf.code} ${idf.nom || ''}`);
    const data = donneesSig(E('eleves'), per);
    let nEl = 0, nVal = 0, zeros = 0; const absents = [];
    for (let r = hr + 1; r <= rg.e.r; r++) {
      const cm = ws[X.utils.encode_cell({ r, c: 0 })]; if (!cm || !String(cm.v).trim()) continue;
      const d = data[String(cm.v).trim().toUpperCase()]; if (!d) { absents.push(String(cm.v) + ' ' + String((ws[X.utils.encode_cell({ r, c: 1 })] || {}).v || '')); continue; }
      let any = false;
      for (const [code, v] of Object.entries(d.row)) { if (!(code in cols)) continue; ws[X.utils.encode_cell({ r, c: cols[code] })] = { t: 'n', v }; nVal++; any = true; if (v === 0) zeros++; }
      if (any) nEl++;
    }
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
    dl(f.name, out, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    logJ('Création', 'envois', { id: uid(), etabId: etabId() }, `Fichier SIGFNE rempli : ${f.name} (${nEl} élèves, ${nVal} moyennes)`); save();
    openModal('Fichier SIGFNE rempli', `<p><b>${esc(f.name)}</b> a été complété (${esc(perLabel(per))}) et téléchargé.</p>${idf.code ? `<p class="small">Établissement du fichier : <b>${esc(idf.code)} ${esc(idf.nom || '')}</b>${idf.niv ? ' · Niveau ' + esc(idf.niv) : ''}</p>` : ''}<ul class="small" style="line-height:1.8"><li><b>${nEl}</b> élève(s) complété(s), <b>${nVal}</b> moyenne(s) écrites.</li>${zeros ? `<li style="color:var(--y)">${zeros} moyenne(s) égale(s) à 0 : la plateforme demandera de confirmer chaque « vrai 0 ».</li>` : ''}${absents.length ? `<li style="color:var(--r)">${absents.length} élève(s) du fichier introuvable(s) dans Coach Examen (matricule absent ou différent) : leurs cases restent vides.<br><small>${absents.slice(0, 12).map(esc).join(' · ')}${absents.length > 12 ? '…' : ''}</small></li>` : ''}</ul><p class="small muted">Étape suivante : sur agfne.sigfne.net, « Importer un fichier » → vérifier → « Enregistrer ».</p>`, `<a class="btn" href="https://agfne.sigfne.net/admin/" target="_blank" rel="noopener">Ouvrir SIGFNE</a><button class="btn ghost" onclick="closeModal()">Fermer</button>`);
  } catch (e) { toast('Impossible de lire ce fichier : ' + e.message, 5000); }
}
async function genererSig(niv, per) {
  const e = etab(); const c = conf(); const code = e.codeEtab || 'CODE';
  const cls = classesE().filter(x => x.niveau === niv);
  const els = cls.flatMap(x => elevesDe(x.id)).sort((a, b) => sansAcc(nomE(a)).localeCompare(sansAcc(nomE(b)), 'fr'));
  const used = new Set(cls.flatMap(x => affsClasse(x.id)).map(a => codeSig(matiere(a.matiereId))).filter(Boolean));
  const base = ['FRANCAIS', 'ORTHO', 'ORAL', 'ANGLAIS', 'ALL', 'ESP', 'HG', 'MATHS', 'PHYSIQUE', 'SVT', 'EPS', 'EDHC', 'ART', 'MUS', 'TIC', 'CONDUITE', 'BONUS'];
  const codes = LYCEE.includes(niv) ? SIG_CODES.map(x => x[0]).filter(k => used.has(k) || ['CONDUITE', 'BONUS'].includes(k)) : base.concat([...used].filter(k => !base.includes(k)));
  const data = donneesSig(els, per); const yy = String(c.annee).replace(/\D/g, '');
  const an = yy.length >= 8 ? yy.slice(2, 4) + yy.slice(6, 8) : yy;
  const nivC = SIG_NIV[niv] || niv.toUpperCase();
  const rows = [[`Moyennes - T${per} - ${code} Niveau ${nivC} - ${c.annee}`], ['Matricule', 'Nom et prénoms', 'Classe', 'RANG', ...codes],
    ...els.map(el => { const d = data[String(el.matricule || '').trim().toUpperCase()] || { row: {} }; return [el.matricule || '', sansAcc(nomE(el)).toUpperCase(), '', '', ...codes.map(k => d.row[k] ?? '')]; })];
  const sans = els.filter(el => !el.matricule).length;
  try {
    const X = await loadXLSX(); const wb = X.utils.book_new();
    const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 12.8 }, { wch: 30.8 }, { wch: 7.8 }, { wch: 7.8 }, ...codes.map(k => ({ wch: k.length > 7 ? 10.8 : 7.8 }))];
    X.utils.book_append_sheet(wb, ws, 'Saisie');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Code', 'Matière'], ['RANG', 'Rang T' + per], ...SIG_CODES.filter(x => codes.includes(x[0]))]), 'Codes matières');
    const wm = X.utils.aoa_to_sheet(modeEmploiSig(nivC, per, code, nomOfficiel(e), c.annee)); wm['!cols'] = [{ wch: 120.8 }];
    X.utils.book_append_sheet(wb, wm, "Mode d'emploi");
    X.writeFile(wb, `Moyennes_${an}_T${per}_${code}_${nivC}_1.xlsx`);
    toast(`Fichier créé : ${els.length} élèves${sans ? ' — attention, ' + sans + ' sans matricule' : ''}`, 4500);
  } catch (x) { toast('Export impossible : ' + x.message); }
}
/* absences (admin) */
P.aabs = () => {
  const cls = classesE(); if (!cls.length) return empty('Aucune classe.');
  const pk = pickCls(cls, 'acl', { titre: 'Absences par classe' }); if (!pk.c) return pk.html; const c = pk.c; const per = curPer();
  const aps = all('appels').filter(p => p.classeId === c.id && +p.periode === +per);
  const rows = elevesDe(c.id).filter(qEl).map(e => ({ e, s: absStats(e.id, aps) })).sort((x, y) => y.s.T - x.s.T);
  const tot = rows.reduce((n, r) => n + r.s.T, 0);
  const recent = aps.sort((x, y) => (y.date + y.hd).localeCompare(x.date + x.hd)).slice(0, 12);
  return `${pk.html}
   <div class="bar-tools">${perSel(per)}${qBox('Rechercher un élève')}<span class="small muted">${aps.length} appel(s) · ${fmtH(tot)} d’absence</span><span class="sp"></span><button class="btn ghost sm" onclick="printAbs('${c.id}',${per})"><i class=ic-print></i> Rapport PDF</button><button class="btn ghost sm" onclick="xlsAbs('${c.id}',${per})"><i class=ic-xls></i> Excel</button></div>
   <div class="grid gcol2"><div>${tbl(['Élève', ['Non just.', 'c'], ['Justifiées', 'c'], ['Total', 'c'], ['Retards', 'c']], rows.map(r => `<tr class="click" onclick="ficheEleve('${r.e.id}')"><td>${esc(nomE(r.e))}</td><td class="c">${r.s.A ? `<span class="pill rd">${fmtH(r.s.A)}</span>` : '–'}</td><td class="c">${r.s.AJ ? fmtH(r.s.AJ) : '–'}</td><td class="c"><b>${fmtH(r.s.T)}</b></td><td class="c">${r.s.R || '–'}</td></tr>`))}</div>
   <div class="card"><h3>Derniers appels</h3><div class="list">${recent.map(p => { const a = get('affs', p.affId) || {}; const ab = Object.entries(p.statuts || {}).filter(([, s]) => s.s !== 'P'); return `<div class="li"><div class="tx"><b>${esc(matiere(a.matiereId).nom || '')} · ${fmtDs(p.date)} ${p.hd}</b><small>${esc(nomU(user(a.profId)))} — ${ab.length ? ab.map(([id, s]) => esc(nomE(get('eleves', id))) + ' (' + s.s + (s.motif ? ' : ' + esc(s.motif) : '') + ')').join(', ') : 'tous présents'}</small></div></div>`; }).join('') || '<p class="muted small">Aucun appel.</p>'}</div></div></div>`;
};
function absRows(cid, per) { const aps = all('appels').filter(p => p.classeId === cid && +p.periode === +per); return elevesDe(cid).map(e => ({ e, s: absStats(e.id, aps) })); }
function printAbs(cid, per) { const rows = absRows(cid, per); printDoc('Rapport d’absences', `<div class="pbox"><div><b>Classe :</b> ${esc(classe(cid).nom)}</div><div><b>${esc(perLabel(per))}</b></div></div><table class="pt2"><tr><th>N°</th><th>Matricule</th><th>Nom et prénoms</th><th>Abs. non justifiées</th><th>Abs. justifiées</th><th>Total heures</th><th>Retards</th></tr>${rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.e.matricule || '')}</td><td>${esc(nomE(r.e))}</td><td class="c">${r.s.A || ''}</td><td class="c">${r.s.AJ || ''}</td><td class="c"><b>${r.s.T || ''}</b></td><td class="c">${r.s.R || ''}</td></tr>`).join('')}</table>`); }
function xlsAbs(cid, per) { exportXLS('Absences ' + classe(cid).nom + ' ' + perLabel(per), [{ name: 'Absences', rows: [['Matricule', 'Nom et prénoms', 'Heures non justifiées', 'Heures justifiées', 'Total heures', 'Retards'], ...absRows(cid, per).map(r => [r.e.matricule || '', nomE(r.e), r.s.A, r.s.AJ, r.s.T, r.s.R])] }]); }
/* cahiers (admin) */
P.acahier = () => {
  const ps = profsE(); const cls = classesE();
  const fp = ST.cfp || '', fc = ST.cfc || '';
  const list = E('cahier').filter(c => { const a = get('affs', c.affId); if (!a) return false; return (!fp || a.profId === fp) && (!fc || a.classeId === fc) && okQ(c.chapitre, c.lecon, c.contenu, c.travail, nomU(user(a.profId)), classe(a.classeId).nom, matiere(a.matiereId).nom); }).sort((a, b) => (b.date + b.hd).localeCompare(a.date + a.hd)).slice(0, 60);
  const nv = E('cahier').filter(c => !c.visa).length;
  return `<div class="bar-tools">${qBox('Rechercher une leçon, un chapitre…')}<select onchange="setS('cfp',this.value)"><option value="">Tous les enseignants</option>${selOpts(ps.map(p => [p.id, nomU(p)]), fp)}</select><select onchange="setS('cfc',this.value)"><option value="">Toutes les classes</option>${selOpts(cls.map(c => [c.id, c.nom]), fc)}</select><span class="sp"></span><span class="pill or">${nv} séance(s) non visée(s)</span></div>
   ${list.map(c => { const a = get('affs', c.affId); return `<div>${entryCahier(c).replace('<div class="entry">', `<div class="entry"><div class="small muted" style="margin-bottom:4px"><i class=ic-user></i> ${esc(nomU(user(a.profId)))}</div>`)}${!c.visa ? `<div style="margin:-6px 0 12px;text-align:right"><button class="btn gr sm" onclick="viser('${c.id}')"><i class=ic-check2></i> Viser la séance</button></div>` : ''}</div>`; }).join('') || empty('Aucune séance enregistrée.', '<i class=ic-book></i> ')}`;
};
function viser(id) {
  formModal('Viser la séance', [{ k: 'remarque', label: 'Remarque (facultatif)', type: 'textarea' }], {}, o => { const c = get('cahier', id); put('cahier', { id, visa: { by: nomU(me()), at: Date.now(), remarque: o.remarque } }, 'Cahier de textes visé : ' + affLabel(get('affs', c.affId)) + ' du ' + fmtDs(c.date)); if (o.remarque) notify(get('affs', c.affId).profId, 'Remarque sur votre cahier de textes', `${affLabel(get('affs', c.affId))} (${fmtDs(c.date)}) : ${o.remarque}`); toast('Séance visée'); });
}
/* progressions (admin) */
P.aprog = () => {
  const affs = E('affs').filter(a => a.profId && okQ(classe(a.classeId).nom, matiere(a.matiereId).nom, nomU(user(a.profId)))).sort((a, b) => sortCl(classe(a.classeId), classe(b.classeId)));
  return `<div class="bar-tools">${qBox('Rechercher une classe, une matière ou un enseignant')}</div>` + tbl(['Classe', 'Matière', 'Enseignant', ['Leçons', 'c'], ['Terminées', 'c'], ['En cours', 'c'], 'Taux d’exécution'], affs.map(a => { const l = lecOf(a.id); const t = taux(a.id); return `<tr class="click" onclick="progDetail('${a.id}')"><td><b>${esc(classe(a.classeId).nom)}</b></td><td>${esc(matiere(a.matiereId).nom)}</td><td>${esc(nomU(user(a.profId)))}</td><td class="c">${l.length}</td><td class="c">${l.filter(x => x.etat === 'fait').length}</td><td class="c">${l.filter(x => x.etat === 'cours').length}</td><td style="min-width:140px">${t == null ? '<span class="muted small">Non renseigné</span>' : `<div class="small"><b>${t}%</b></div>${barH(t)}`}</td></tr>`; }));
};
function progDetail(id) { const a = get('affs', id); const l = lecOf(id); openModal(affLabel(a), `<p class="small muted">${esc(nomU(user(a.profId)))} · Taux : <b>${taux(id) ?? 0}%</b></p>${[...new Set(l.map(x => x.chapitre))].map(ch => `<div class="chap"><h4>${esc(ch)}</h4>${l.filter(x => x.chapitre === ch).map(x => `<div class="les"><div class="tx">${esc(x.titre)}</div><span class="state ${x.etat || 'todo'}">${ETATS[x.etat || 'todo']}</span></div>`).join('')}</div>`).join('') || '<p class="muted">Aucune leçon.</p>'}`, `<button class="btn ghost" onclick="printProg('${id}')"><i class=ic-print></i> PDF</button>`); }
/* bulletins */
function bulletinData(cid, per) {
  const els = elevesDe(cid), affs = affsClasse(cid);
  const aps = all('appels').filter(p => p.classeId === cid && +p.periode === +per);
  const mm = {}; affs.forEach(a => { const evs = evalsOf(a.id, per); mm[a.id] = {}; els.forEach(e => mm[a.id][e.id] = moyMat(a.id, e.id, per, evs)); });
  const rgM = {}; affs.forEach(a => rgM[a.id] = rangs(els.map(e => ({ id: e.id, v: mm[a.id][e.id] }))));
  const det = {}, mg = {}; els.forEach(e => { det[e.id] = detailGen(cid, e.id, per, (a, x) => mm[a.id][x]); mg[e.id] = det[e.id].mg; });
  const rg = rangs(els.map(e => ({ id: e.id, v: mg[e.id] })));
  const vals = Object.values(mg).filter(v => v != null);
  const prev = {}; if (per > 1) els.forEach(e => { const l = []; for (let p = 1; p < per; p++) { const v = moyGen(cid, e.id, p); if (v != null) l.push(v); } prev[e.id] = l; });
  return { els, affs, mm, rgM, mg, det, rg, aps, stats: { moy: avg(vals), max: vals.length ? Math.max(...vals) : null, min: vals.length ? Math.min(...vals) : null, n: vals.length }, prev };
}
/* ================= Procès-verbaux du Directeur des études ================= */
const PV_TR = [[16, 99, '16 et plus'], [14, 16, 'De 14 à 15,99'], [12, 14, 'De 12 à 13,99'], [10, 12, 'De 10 à 11,99'], [8.5, 10, 'De 8,5 à 9,99'], [0, 8.5, 'Moins de 8,5']];
const pct = (a, b) => b ? (Math.round(a * 1000 / b) / 10).toFixed(1).replace('.', ',') + ' %' : '–';
const pctN = (a, b) => b ? a * 100 / b : null;
function sexes(list, f) { const l = f ? list.filter(f) : list; return { G: l.filter(e => e.sexe !== 'F').length, F: l.filter(e => e.sexe === 'F').length, T: l.length }; }
function pvRec(id) { return get('pvs', id) || {}; }
function pvData(cid, per) {
  const d = bulletinData(cid, per); const c = classe(cid); const els = d.els;
  const cl = els.filter(e => d.mg[e.id] != null); const mg = e => d.mg[e.id];
  const condA = d.affs.find(a => codeSig(matiere(a.matiereId)) === 'CONDUITE');
  const cond = e => condA ? d.mm[condA.id][e.id] : null;
  const disc = d.affs.filter(a => codeSig(matiere(a.matiereId)) !== 'BONUS').map(a => {
    const l = els.map(e => ({ e, v: d.mm[a.id][e.id] })).filter(x => x.v != null);
    const vs = l.map(x => x.v); const n10 = vs.filter(v => v >= 10).length;
    return { a, m: matiere(a.matiereId), prof: a.profId ? nomU(user(a.profId)) : '–', coef: a.coef || 1, n: vs.length, moy: avg(vs), max: vs.length ? Math.max(...vs) : null, min: vs.length ? Math.min(...vs) : null, n10, taux: pctN(n10, vs.length) };
  });
  const dist = { fel: [], enc: [], th: [], avt: [], blt: [], avc: [], blc: [] };
  cl.forEach(e => { const m = mentionsConseil(mg(e), cond(e)); if (m.d === 'fel') { dist.fel.push(e); } else if (m.d === 'enc') dist.enc.push(e); else if (m.d === 'th') dist.th.push(e); if (m.sw) dist[m.sw].push(e); if (m.sc) dist[m.sc].push(e); });
  Object.values(dist).forEach(l => l.sort((a, b) => (mg(b) ?? -1) - (mg(a) ?? -1)));
  const abs = els.map(e => ({ e, ...absStats(e.id, d.aps) }));
  const absT = abs.reduce((s, x) => ({ A: s.A + x.A, AJ: s.AJ + x.AJ, R: s.R + x.R }), { A: 0, AJ: 0, R: 0 });
  const ord = cl.slice().sort((a, b) => mg(b) - mg(a));
  let prev = null;
  if (per > 1) { const pv = els.map(e => moyGen(cid, e.id, per - 1)).filter(v => v != null); if (pv.length) prev = { moy: avg(pv), taux: pctN(pv.filter(v => v >= 10).length, pv.length), n: pv.length }; }
  return { c, per, d, els, cl, mg, cond, condA, disc, dist, abs, absT, ord,
    eff: sexes(els), cls: sexes(cl), red: sexes(els, e => /^Red/i.test(e.redoublant || '') && !/NRed/i.test(e.redoublant)),
    tranches: PV_TR.map(([a, b, l]) => ({ l, ...sexes(cl, e => mg(e) >= a && mg(e) < b) })),
    reu: sexes(cl, e => mg(e) >= 10), moy: avg(cl.map(mg)), moyG: avg(cl.filter(e => e.sexe !== 'F').map(mg)), moyF: avg(cl.filter(e => e.sexe === 'F').map(mg)),
    max: ord[0], min: ord[ord.length - 1], prev,
    diff: cl.filter(e => mg(e) < 8.5).sort((a, b) => mg(a) - mg(b)) };
}
const niveauTaux = t => t == null ? '' : t >= 75 ? 'très satisfaisants' : t >= 60 ? 'satisfaisants' : t >= 50 ? 'moyens' : t >= 35 ? 'insuffisants' : 'faibles';
const ordinal = p => p == 1 ? 'premier' : p == 2 ? 'deuxième' : p == 3 ? 'troisième' : p + 'e';
const listeNoms = (l, n = 99) => l.slice(0, n).map(e => nomE(e)).join(', ') + (l.length > n ? '…' : '');
/* Texte d'analyse rédigé automatiquement à partir des résultats */
function pvTexteAuto(x) {
  const P = conf().periodeType.toLowerCase(); const t = pctN(x.reu.T, x.cls.T);
  const fort = x.disc.filter(r => r.taux != null && codeSig(r.m) !== 'CONDUITE').sort((a, b) => b.taux - a.taux); const faibles = fort.filter(r => r.taux < 50).reverse();
  let a = `Au terme du ${ordinal(x.per)} ${P}, la classe de ${x.c.nom} compte ${x.eff.T} élève${x.eff.T > 1 ? 's' : ''} inscrit${x.eff.T > 1 ? 's' : ''} (${x.eff.G} garçon${x.eff.G > 1 ? 's' : ''} et ${x.eff.F} fille${x.eff.F > 1 ? 's' : ''}), dont ${x.cls.T} classé${x.cls.T > 1 ? 's' : ''}. `;
  if (x.cls.T) {
    a += `La moyenne générale de la classe est de ${fmtN(x.moy)}/20. ${x.reu.T} élève${x.reu.T > 1 ? 's ont' : ' a'} obtenu une moyenne supérieure ou égale à 10, soit un taux de réussite de ${pct(x.reu.T, x.cls.T)} ; les résultats sont donc ${niveauTaux(t)}. `;
    if (x.cls.G && x.cls.F) a += `Les filles réussissent à ${pct(x.reu.F, x.cls.F)} (moyenne ${fmtN(x.moyF)}) et les garçons à ${pct(x.reu.G, x.cls.G)} (moyenne ${fmtN(x.moyG)}). `;
    a += `La plus forte moyenne (${fmtN(x.mg(x.max))}) est obtenue par ${nomE(x.max)} et la plus faible (${fmtN(x.mg(x.min))}) par ${nomE(x.min)}. `;
    if (x.prev) { const dm = x.moy - x.prev.moy; a += Math.abs(dm) < 0.05 ? `Les résultats sont stables par rapport au ${P} précédent (moyenne ${fmtN(x.prev.moy)}).` : `Par rapport au ${P} précédent, la moyenne de la classe est en ${dm > 0 ? 'hausse' : 'baisse'} de ${fmtN(Math.abs(dm))} point${Math.abs(dm) >= 2 ? 's' : ''} (${fmtN(x.prev.moy)} → ${fmtN(x.moy)}) et le taux de réussite passe de ${fmtN(x.prev.taux, 1)} % à ${fmtN(t, 1)} %.`; }
  }
  let b = '';
  if (fort.length) b += `Les meilleurs résultats sont enregistrés en ${fort.slice(0, 3).map(r => `${r.m.nom} (${fmtN(r.taux, 1)} % de réussite)`).join(', ')}. `;
  if (faibles.length) b += `Des difficultés importantes sont constatées en ${faibles.slice(0, 4).map(r => `${r.m.nom} (${fmtN(r.taux, 1)} %)`).join(', ')}. `;
  if (x.diff.length) b += `${x.diff.length} élève${x.diff.length > 1 ? 's ont' : ' a'} une moyenne inférieure à 8,5 et ${x.diff.length > 1 ? 'nécessitent' : 'nécessite'} un suivi particulier. `;
  if (x.absT.A) b += `Les absences non justifiées s'élèvent à ${fmtH(x.absT.A)} pour l'ensemble de la classe. `;
  const nAvc = x.dist.avc.length + x.dist.blc.length; if (nAvc) b += `${nAvc} élève${nAvc > 1 ? 's sont sanctionnés' : ' est sanctionné'} pour la conduite.`;
  if (!b) b = 'Aucune difficulté particulière n’a été relevée au cours de la période.';
  const r = [];
  if (faibles.length) r.push(`Renforcer les heures de remédiation en ${faibles.slice(0, 3).map(r => r.m.nom).join(', ')}.`);
  if (x.diff.length) r.push('Convoquer les parents des élèves en difficulté et mettre en place un suivi individualisé.');
  if (x.absT.A > 0) r.push('Renforcer le contrôle de l’assiduité et informer les parents des absences non justifiées.');
  if (nAvc) r.push('Poursuivre l’encadrement disciplinaire avec la vie scolaire.');
  r.push('Encourager les élèves méritants et maintenir l’effort pour le ' + (x.per < conf().nbPeriodes ? P + ' suivant.' : 'passage en classe supérieure.'));
  return { appr: a.trim(), diff: b.trim(), reco: r.map(s => '- ' + s).join('\n') };
}
function pvTexteEtab(s) {
  const P = conf().periodeType.toLowerCase(); const t = pctN(s.tot.reu.T, s.tot.cls.T);
  let a = `Au ${ordinal(s.per)} ${P} de l'année scolaire ${anDoc()}, l'établissement compte ${s.lignes.length} classe${s.lignes.length > 1 ? 's' : ''} pour un effectif de ${s.tot.eff.T} élèves (${s.tot.eff.G} garçons et ${s.tot.eff.F} filles), dont ${s.tot.cls.T} classés. `;
  if (s.tot.cls.T) {
    a += `${s.tot.reu.T} élèves ont obtenu la moyenne, soit un taux de réussite global de ${pct(s.tot.reu.T, s.tot.cls.T)} (${niveauTaux(t)}), pour une moyenne générale de ${fmtN(s.tot.moy)}/20. `;
    if (s.tot.cls.G && s.tot.cls.F) a += `Le taux de réussite est de ${pct(s.tot.reu.F, s.tot.cls.F)} chez les filles et de ${pct(s.tot.reu.G, s.tot.cls.G)} chez les garçons. `;
    const cl = s.lignes.filter(l => l.x.cls.T).sort((a, b) => b.taux - a.taux);
    if (cl.length > 1) a += `La meilleure classe est la ${cl[0].x.c.nom} (${fmtN(cl[0].taux, 1)} %), la plus faible est la ${cl[cl.length - 1].x.c.nom} (${fmtN(cl[cl.length - 1].taux, 1)} %).`;
  }
  const dd = s.disc.filter(r => r.taux != null).sort((a, b) => b.taux - a.taux);
  let b = '';
  if (dd.length) b += `Les disciplines les mieux réussies sont : ${dd.slice(0, 3).map(r => `${r.nom} (${fmtN(r.taux, 1)} %)`).join(', ')}. `;
  const fb = dd.filter(r => r.taux < 50).reverse(); if (fb.length) b += `Les disciplines les moins réussies sont : ${fb.slice(0, 4).map(r => `${r.nom} (${fmtN(r.taux, 1)} %)`).join(', ')}. `;
  if (s.tot.absA) b += `Le volume des absences non justifiées atteint ${fmtH(s.tot.absA)} pour l'établissement.`;
  const r = [];
  if (fb.length) r.push(`Organiser des séances de remédiation et des conseils d'enseignement en ${fb.slice(0, 3).map(r => r.nom).join(', ')}.`);
  const faibles = s.lignes.filter(l => l.x.cls.T && l.taux < 50); if (faibles.length) r.push(`Suivre de près les classes à faible rendement : ${faibles.map(l => l.x.c.nom).join(', ')}.`);
  r.push('Renforcer le suivi des cahiers de textes et des progressions par les responsables pédagogiques.');
  r.push('Associer davantage les parents d’élèves au suivi du travail scolaire.');
  return { appr: a.trim(), diff: b.trim() || 'Aucune difficulté particulière n’a été relevée.', reco: r.map(x => '- ' + x).join('\n') };
}
function pvSynthese(per) {
  const lignes = classesE().map(c => { const x = pvData(c.id, per); return { x, taux: pctN(x.reu.T, x.cls.T) }; });
  const sum = (l, k) => ['G', 'F', 'T'].reduce((o, s) => (o[s] = l.reduce((n, y) => n + y.x[k][s], 0), o), {});
  const agg = l => { const allMg = l.flatMap(y => y.x.cl.map(y.x.mg)); return { eff: sum(l, 'eff'), cls: sum(l, 'cls'), reu: sum(l, 'reu'), moy: avg(allMg), max: allMg.length ? Math.max(...allMg) : null, min: allMg.length ? Math.min(...allMg) : null, absA: l.reduce((n, y) => n + y.x.absT.A, 0), absJ: l.reduce((n, y) => n + y.x.absT.AJ, 0), tranches: PV_TR.map((t, i) => ({ l: t[2], ...['G', 'F', 'T'].reduce((o, s) => (o[s] = l.reduce((n, y) => n + y.x.tranches[i][s], 0), o), {}) })), dist: Object.fromEntries(Object.keys(l[0] ? l[0].x.dist : {}).map(k => [k, l.reduce((n, y) => n + y.x.dist[k].length, 0)])) }; };
  const NIVS = ['6ème', '5ème', '4ème', '3ème', '2nde', '1ère', 'Tle'];
  const nivs = [...new Set(lignes.map(l => l.x.c.niveau || '–'))].sort((a, b) => NIVS.indexOf(a) - NIVS.indexOf(b));
  const parNiv = nivs.map(n => { const l = lignes.filter(y => (y.x.c.niveau || '–') === n); const ord = l.flatMap(y => y.x.cl.map(e => ({ e, c: y.x.c, v: y.x.mg(e) }))).sort((a, b) => b.v - a.v); return { n, l, ...agg(l), major: ord[0] }; });
  const dm = {};
  lignes.forEach(y => y.x.disc.forEach(r => { if (codeSig(r.m) === 'CONDUITE') return; const k = r.m.nom; const o = dm[k] = dm[k] || { nom: k, vs: [], n10: 0, n: 0, best: null }; y.x.els.forEach(e => { const v = y.x.d.mm[r.a.id][e.id]; if (v != null) o.vs.push(v); }); o.n10 += r.n10; o.n += r.n; if (r.moy != null && (!o.best || r.moy > o.best.moy)) o.best = { c: y.x.c, moy: r.moy }; }));
  const disc = Object.values(dm).map(o => ({ ...o, moy: avg(o.vs), taux: pctN(o.n10, o.n) })).sort((a, b) => (b.taux ?? -1) - (a.taux ?? -1));
  return { per, lignes, parNiv, tot: agg(lignes), disc };
}
/* ---------- Mise en page ---------- */
const tdc = v => `<td class="c">${v}</td>`;
function pvTitre(t1, t2) { return `<div class="pvt"><b>${esc(t1)}</b>${t2 ? `<span>${esc(t2)}</span>` : ''}</div>`; }
const pvSec = (n, t) => `<h4 class="pvh"><span>${n}</span>${esc(t)}</h4>`;
const pvTexte = t => `<div class="pvtx">${esc(t || '').split(/\n/).map(l => l.trim() ? `<p>${l}</p>` : '').join('')}</div>`;
function pvEnteteDoc(per, t1, t2) { const e = etab(); return `<div class="oh"><div class="ol">${esc((e.ministere || MINISTERE_DEF).toUpperCase())}<br>.....................<br><small>DIRECTION REGIONALE DE ${esc(sansAcc(e.drena || '').toUpperCase() || '...........')}<br>${esc(String(e.nom || '').toUpperCase())}${e.codeEtab ? '<br>Code : ' + esc(e.codeEtab) : ''}</small></div><div class="om">${e.logo ? `<img src="${e.logo}">` : ''}</div><div class="or">REPUBLIQUE DE COTE D'IVOIRE<br><i>Union - Discipline - Travail</i><br>Année scolaire ${esc(anDoc())}</div></div>` + pvTitre(t1, t2); }
function trSx(lab, o, tot, bold) { return `<tr${bold ? ' class="b"' : ''}><td>${lab}</td>${tdc(o.G)}${tdc(o.F)}${tdc(o.T)}${tot != null ? tdc(pct(o.T, tot)) : ''}</tr>`; }
function pvSignatures(l) { const e = etab(); return `<p class="pvfait">Fait à ${esc(e.ville || '................')}, le ${esc(l.date ? fmtDs(l.date) : new Date().toLocaleDateString('fr-FR'))}</p><div class="pvsig">${l.sig.map(s => `<div><b>${esc(s[0])}</b><span>${esc(s[1] || '') || '<i style="font-weight:normal">..............................</i>'}</span></div>`).join('')}</div>`; }
function pvClassePages(cid, per) {
  const x = pvData(cid, per); const r = pvRec('pv_' + cid + '_' + per); const auto = pvTexteAuto(x); const cf = conf();
  const pp = x.c.ppId ? nomU(user(x.c.ppId)) : (r.pp || '');
  const pres = r.president || pvPresidentDef();
  const absents = new Set(r.absents || []);
  const profs = [...new Map(x.d.affs.filter(a => a.profId).map(a => [a.profId, a])).values()];
  const membres = profs.map(a => [nomU(user(a.profId)), x.d.affs.filter(b => b.profId === a.profId).map(b => matiere(b.matiereId).nom).join(', '), !absents.has(a.profId)]);
  const nP = membres.filter(m => m[2]).length;
  let h = pvEnteteDoc(per, 'PROCÈS-VERBAL DU CONSEIL DE CLASSE', `Classe : ${x.c.nom} — ${perLabel(per)}`);
  h += pvSec('I', 'Informations générales') + `<table class="pvi"><tr><td>Date du conseil</td><td><b>${r.date ? fmtDs(r.date) : '........................'}</b></td><td>Heure</td><td><b>${esc(r.hd || '.......')} à ${esc(r.hf || '.......')}</b></td></tr>
    <tr><td>Lieu</td><td><b>${esc(r.lieu || salleDe(x.c) || '........................')}</b></td><td>Président de séance</td><td><b>${esc(pres)}</b></td></tr>
    <tr><td>Professeur principal</td><td><b>${esc(pp || '........................')}</b></td><td>Éducateur</td><td><b>${esc(r.educ || '........................')}</b></td></tr>
    <tr><td>Délégués des élèves</td><td><b>${esc(r.delegues || '........................')}</b></td><td>Représentant des parents</td><td><b>${esc(r.parents || '........................')}</b></td></tr></table>
    <p class="pvp">Membres du conseil : <b>${nP}</b> enseignant${nP > 1 ? 's' : ''} présent${nP > 1 ? 's' : ''} sur ${membres.length}.</p>
    <table class="dt pvd"><thead><tr><th style="width:5%">N°</th><th>Enseignant</th><th>Discipline(s)</th><th style="width:12%">Présence</th></tr></thead><tbody>${membres.map((m, i) => `<tr>${tdc(i + 1)}<td>${esc(m[0])}</td><td>${esc(m[1])}</td>${tdc(m[2] ? 'Présent' : '<b>Absent</b>')}</tr>`).join('') || '<tr><td colspan="4" class="c">Aucun enseignant affecté</td></tr>'}</tbody></table>`;
  h += pvSec('II', 'Effectifs') + `<table class="dt pvd"><thead><tr><th>Effectifs</th><th style="width:13%">Garçons</th><th style="width:13%">Filles</th><th style="width:13%">Total</th></tr></thead><tbody>${trSx('Inscrits', x.eff, null)}${trSx('Classés (ayant une moyenne)', x.cls, null)}${trSx('Non classés', { G: x.eff.G - x.cls.G, F: x.eff.F - x.cls.F, T: x.eff.T - x.cls.T }, null)}${x.red.T ? trSx('Redoublants', x.red, null) : ''}</tbody></table>`;
  h += pvSec('III', 'Résultats généraux') + `<table class="pvi pvk"><tr><td>Moyenne de la classe</td><td><b>${fmtN(x.moy)}</b></td><td>Taux de réussite (moyenne ≥ 10)</td><td><b>${pct(x.reu.T, x.cls.T)}</b></td></tr>
    <tr><td>Plus forte moyenne</td><td><b>${x.max ? fmtN(x.mg(x.max)) + '</b> — ' + esc(nomE(x.max)) : '–</b>'}</td><td>Plus faible moyenne</td><td><b>${x.min ? fmtN(x.mg(x.min)) + '</b> — ' + esc(nomE(x.min)) : '–</b>'}</td></tr>
    <tr><td>Moyenne des garçons</td><td><b>${fmtN(x.moyG)}</b></td><td>Moyenne des filles</td><td><b>${fmtN(x.moyF)}</b></td></tr>
    ${x.prev ? `<tr><td>Moyenne au ${cf.periodeType.toLowerCase()} précédent</td><td><b>${fmtN(x.prev.moy)}</b> (${x.moy >= x.prev.moy ? '▲ +' : '▼ '}${fmtN(x.moy - x.prev.moy)})</td><td>Taux au ${cf.periodeType.toLowerCase()} précédent</td><td><b>${fmtN(x.prev.taux, 1)} %</b></td></tr>` : ''}</table>
    <table class="dt pvd"><thead><tr><th>Répartition des moyennes</th><th style="width:12%">Garçons</th><th style="width:12%">Filles</th><th style="width:12%">Total</th><th style="width:13%">Pourcentage</th></tr></thead><tbody>${x.tranches.map(t => trSx(t.l, t, x.cls.T)).join('')}${trSx('Moyenne ≥ 10', x.reu, x.cls.T, true)}${trSx('Moyenne &lt; 10', { G: x.cls.G - x.reu.G, F: x.cls.F - x.reu.F, T: x.cls.T - x.reu.T }, x.cls.T, true)}<tr class="b"><td>Taux de réussite par sexe</td>${tdc(pct(x.reu.G, x.cls.G))}${tdc(pct(x.reu.F, x.cls.F))}${tdc(pct(x.reu.T, x.cls.T))}<td></td></tr></tbody></table>`;
  const dq = x.disc.filter(r => r.taux != null && codeSig(r.m) !== 'CONDUITE'); const best = Math.max(...dq.map(r => r.taux)), worst = Math.min(...dq.map(r => r.taux));
  h += pvSec('IV', 'Résultats par discipline') + `<table class="dt pvd"><thead><tr><th>Discipline</th><th>Enseignant</th><th>Coef.</th><th>Moy. classe</th><th>Plus forte</th><th>Plus faible</th><th>Moy. ≥ 10</th><th>Taux de réussite</th><th>Appréciation</th></tr></thead><tbody>${x.disc.map(r => `<tr${codeSig(r.m) === 'CONDUITE' ? '' : r.taux === best ? ' class="pvbest"' : r.taux === worst && r.taux < 50 ? ' class="pvlow"' : ''}><td>${esc(r.m.nom)}</td><td>${esc(r.prof)}</td>${tdc(r.coef)}${tdc('<b>' + fmtN(r.moy) + '</b>')}${tdc(fmtN(r.max))}${tdc(fmtN(r.min))}${tdc(r.n10 + '/' + r.n)}${tdc(r.taux == null ? '–' : fmtN(r.taux, 1) + ' %')}<td>${esc(appr(r.moy))}</td></tr>`).join('')}</tbody></table>`;
  const D = [['fel', 'Tableau d’honneur + Félicitations'], ['enc', 'Tableau d’honneur + Encouragements'], ['th', 'Tableau d’honneur'], ['avt', 'Avertissement pour le travail'], ['blt', 'Blâme pour le travail'], ['avc', 'Avertissement pour la conduite'], ['blc', 'Blâme pour la conduite']];
  h += pvSec('V', 'Distinctions et sanctions') + `<table class="dt pvd"><thead><tr><th style="width:30%">Décision du conseil</th><th style="width:8%">Nombre</th><th>Élèves concernés</th></tr></thead><tbody>${D.map(([k, l]) => `<tr><td>${l}</td>${tdc(x.dist[k].length)}<td class="wrap">${x.dist[k].map(e => esc(nomE(e)) + ' (' + fmtN(k === 'avc' || k === 'blc' ? x.cond(e) : x.mg(e)) + ')').join(', ') || '–'}</td></tr>`).join('')}</tbody></table>`;
  h += pvSec('VI', 'Classement : les cinq premiers et les élèves en difficulté') + `<div class="pv2"><table class="dt pvd"><thead><tr><th>Rang</th><th>Les cinq premiers</th><th>Moy.</th></tr></thead><tbody>${x.ord.slice(0, 5).map(e => `<tr>${tdc(x.d.rg[e.id] || '')}<td>${esc(nomE(e))}</td>${tdc(fmtN(x.mg(e)))}</tr>`).join('') || '<tr><td colspan="3" class="c">–</td></tr>'}</tbody></table>
    <table class="dt pvd"><thead><tr><th>Rang</th><th>Élèves en difficulté (moyenne &lt; 8,5)</th><th>Moy.</th></tr></thead><tbody>${x.diff.slice(0, 12).map(e => `<tr>${tdc(x.d.rg[e.id] || '')}<td>${esc(nomE(e))}</td>${tdc(fmtN(x.mg(e)))}</tr>`).join('') || '<tr><td colspan="3" class="c">Aucun</td></tr>'}${x.diff.length > 12 ? `<tr><td colspan="3" class="c">… et ${x.diff.length - 12} autre(s)</td></tr>` : ''}</tbody></table></div>`;
  const abs = x.abs.filter(a => a.A || a.AJ || a.R).sort((a, b) => b.A - a.A || b.AJ - a.AJ).slice(0, 6);
  h += pvSec('VII', 'Assiduité') + `<table class="pvi pvk"><tr><td>Absences non justifiées</td><td><b>${fmtH(x.absT.A)}</b></td><td>Absences justifiées</td><td><b>${fmtH(x.absT.AJ)}</b></td></tr><tr><td>Total des absences</td><td><b>${fmtH(x.absT.A + x.absT.AJ)}</b></td><td>Retards</td><td><b>${x.absT.R}</b></td></tr></table>
    ${abs.length ? `<table class="dt pvd"><thead><tr><th>Élèves les plus absents</th><th style="width:16%">Non justifiées</th><th style="width:16%">Justifiées</th><th style="width:12%">Retards</th></tr></thead><tbody>${abs.map(a => `<tr><td>${esc(nomE(a.e))}</td>${tdc(fmtH(a.A))}${tdc(fmtH(a.AJ))}${tdc(a.R)}</tr>`).join('')}</tbody></table>` : '<p class="pvp">Aucune absence enregistrée pour la période.</p>'}`;
  h += pvSec('VIII', 'Appréciation générale du conseil') + pvTexte(r.appr || auto.appr);
  h += pvSec('IX', 'Difficultés constatées') + pvTexte(r.diff || auto.diff);
  h += pvSec('X', 'Résolutions et recommandations') + pvTexte(r.reco || auto.reco);
  if (r.divers) h += pvSec('XI', 'Divers') + pvTexte(r.divers);
  h += `<p class="pvp">L’ordre du jour étant épuisé, la séance a été levée à ${esc(r.hf || '.......')}.</p>`;
  h += pvSignatures({ date: r.date, sig: [['Le Professeur principal', pp], ['Le Directeur des études', pres], ['Le Chef d’établissement', r.chef || pvChefDef()]] });
  return [h];
}
function pvEtabPages(per) {
  const s = pvSynthese(per); const r = pvRec('pv_etab_' + per); const auto = pvTexteEtab(s); const t = s.tot;
  let h = pvEnteteDoc(per, 'RAPPORT DE SYNTHÈSE DES RÉSULTATS SCOLAIRES', `${perLabel(per)} — Rapport du Directeur des études`);
  h += pvSec('I', 'Effectifs de l’établissement') + `<table class="dt pvd"><thead><tr><th rowspan="2">Niveau</th><th rowspan="2">Classes</th><th colspan="3">Inscrits</th><th colspan="3">Classés</th></tr><tr><th>G</th><th>F</th><th>T</th><th>G</th><th>F</th><th>T</th></tr></thead><tbody>${s.parNiv.map(n => `<tr><td>${esc(n.n)}</td>${tdc(n.l.length)}${tdc(n.eff.G)}${tdc(n.eff.F)}${tdc(n.eff.T)}${tdc(n.cls.G)}${tdc(n.cls.F)}${tdc(n.cls.T)}</tr>`).join('')}<tr class="b"><td>Total</td>${tdc(s.lignes.length)}${tdc(t.eff.G)}${tdc(t.eff.F)}${tdc(t.eff.T)}${tdc(t.cls.G)}${tdc(t.cls.F)}${tdc(t.cls.T)}</tr></tbody></table>`;
  h += pvSec('II', 'Résultats par classe') + `<table class="dt pvd"><thead><tr><th rowspan="2">Classe</th><th rowspan="2">Prof. principal</th><th rowspan="2">Eff.</th><th rowspan="2">Classés</th><th rowspan="2">Moy. classe</th><th rowspan="2">Plus forte</th><th rowspan="2">Plus faible</th><th colspan="3">Moyenne ≥ 10</th><th rowspan="2">Taux</th><th rowspan="2">Rang</th></tr><tr><th>G</th><th>F</th><th>T</th></tr></thead><tbody>${(() => { const rg = rangs(s.lignes.map(l => ({ id: l.x.c.id, v: l.taux }))); return s.lignes.map(l => `<tr><td><b>${esc(l.x.c.nom)}</b></td><td>${esc(l.x.c.ppId ? nomU(user(l.x.c.ppId)) : '')}</td>${tdc(l.x.eff.T)}${tdc(l.x.cls.T)}${tdc('<b>' + fmtN(l.x.moy) + '</b>')}${tdc(l.x.max ? fmtN(l.x.mg(l.x.max)) : '–')}${tdc(l.x.min ? fmtN(l.x.mg(l.x.min)) : '–')}${tdc(l.x.reu.G)}${tdc(l.x.reu.F)}${tdc(l.x.reu.T)}${tdc(l.taux == null ? '–' : '<b>' + fmtN(l.taux, 1) + ' %</b>')}${tdc(rg[l.x.c.id] || '')}</tr>`).join(''); })()}</tbody></table>`;
  h += pvSec('III', 'Résultats par niveau') + `<table class="dt pvd"><thead><tr><th rowspan="2">Niveau</th><th rowspan="2">Classés</th><th rowspan="2">Moyenne</th><th colspan="3">Moyenne ≥ 10</th><th colspan="3">Taux de réussite</th><th rowspan="2">Major du niveau</th></tr><tr><th>G</th><th>F</th><th>T</th><th>G</th><th>F</th><th>T</th></tr></thead><tbody>${s.parNiv.map(n => `<tr><td>${esc(n.n)}</td>${tdc(n.cls.T)}${tdc(fmtN(n.moy))}${tdc(n.reu.G)}${tdc(n.reu.F)}${tdc(n.reu.T)}${tdc(pct(n.reu.G, n.cls.G))}${tdc(pct(n.reu.F, n.cls.F))}${tdc('<b>' + pct(n.reu.T, n.cls.T) + '</b>')}<td>${n.major ? esc(nomE(n.major.e)) + ' (' + esc(n.major.c.nom) + ', ' + fmtN(n.major.v) + ')' : '–'}</td></tr>`).join('')}<tr class="b"><td>Établissement</td>${tdc(t.cls.T)}${tdc(fmtN(t.moy))}${tdc(t.reu.G)}${tdc(t.reu.F)}${tdc(t.reu.T)}${tdc(pct(t.reu.G, t.cls.G))}${tdc(pct(t.reu.F, t.cls.F))}${tdc(pct(t.reu.T, t.cls.T))}<td></td></tr></tbody></table>
    <table class="dt pvd"><thead><tr><th>Répartition des moyennes (établissement)</th><th style="width:11%">Garçons</th><th style="width:11%">Filles</th><th style="width:11%">Total</th><th style="width:13%">Pourcentage</th></tr></thead><tbody>${t.tranches.map(x => trSx(x.l, x, t.cls.T)).join('')}</tbody></table>`;
  h += pvSec('IV', 'Résultats par discipline') + `<table class="dt pvd"><thead><tr><th>Discipline</th><th>Notes</th><th>Moyenne</th><th>Moy. ≥ 10</th><th>Taux de réussite</th><th>Meilleure classe</th><th>Appréciation</th></tr></thead><tbody>${s.disc.map(d => `<tr><td>${esc(d.nom)}</td>${tdc(d.n)}${tdc('<b>' + fmtN(d.moy) + '</b>')}${tdc(d.n10)}${tdc(d.taux == null ? '–' : fmtN(d.taux, 1) + ' %')}<td>${d.best ? esc(d.best.c.nom) + ' (' + fmtN(d.best.moy) + ')' : '–'}</td><td>${esc(appr(d.moy))}</td></tr>`).join('')}</tbody></table>`;
  const DK = [['fel', 'Félicitations'], ['enc', 'Encouragements'], ['th', 'Tableau d’honneur'], ['avt', 'Avert. travail'], ['blt', 'Blâme travail'], ['avc', 'Avert. conduite'], ['blc', 'Blâme conduite']];
  h += pvSec('V', 'Distinctions, sanctions et assiduité') + `<table class="dt pvd"><thead><tr><th>Niveau</th>${DK.map(k => `<th>${k[1]}</th>`).join('')}<th>Abs. non just.</th><th>Abs. just.</th></tr></thead><tbody>${s.parNiv.map(n => `<tr><td>${esc(n.n)}</td>${DK.map(k => tdc(n.dist[k[0]] || 0)).join('')}${tdc(fmtH(n.absA))}${tdc(fmtH(n.absJ))}</tr>`).join('')}<tr class="b"><td>Total</td>${DK.map(k => tdc(t.dist[k[0]] || 0)).join('')}${tdc(fmtH(t.absA))}${tdc(fmtH(t.absJ))}</tr></tbody></table>`;
  h += pvSec('VI', 'Analyse des résultats') + pvTexte(r.appr || auto.appr);
  h += pvSec('VII', 'Difficultés constatées') + pvTexte(r.diff || auto.diff);
  h += pvSec('VIII', 'Recommandations et perspectives') + pvTexte(r.reco || auto.reco);
  if (r.divers) h += pvSec('IX', 'Divers') + pvTexte(r.divers);
  h += pvSignatures({ date: r.date, sig: [['Le Directeur des études', r.president || pvPresidentDef()], ['Le Chef d’établissement', r.chef || pvChefDef()]] });
  return [h];
}
const salleDe = c => !c.salle ? '' : /^\d+$/.test(String(c.salle)) ? 'Salle ' + c.salle : String(c.salle);
function pvPresidentDef() { const u = me(); return u && u.role !== 'super' ? nomU(u) : ''; }
function pvChefDef() { const a = all('users').find(u => u.role === 'admin' && /provis|princip|direct(eur|rice)$|fondat|chef/i.test(u.fonction || '') && !/étude|etude/i.test(u.fonction || '')); return a ? nomU(a) : ''; }
/* ---------- Écran ---------- */
P.pv = () => {
  const cls = classesE(); if (!cls.length) return empty('Aucune classe.');
  const type = ST.pvtype || 'classe'; const per = curPer();
  const choisie = cls.find(x => x.id === ST.acl); const c = choisie || cls[0];
  if (type === 'classe' && !choisie) return `<div class="card" style="margin-bottom:12px"><div class="bar-tools" style="margin:0"><select onchange="setS('pvtype',this.value)">${selOpts([['classe', 'Procès-verbal du conseil de classe'], ['etab', 'Rapport de synthèse de l’établissement']], type)}</select>${perSel(per)}</div></div>` + grilleClasses(cls, x => `setS('acl','${x.id}')`, { titre: 'Procès-verbal : choisissez la classe', aide: 'Le PV du conseil de classe est calculé automatiquement pour la classe choisie.', sous: x => all('pvs').some(p => p.id === 'pv_' + x.id + '_' + per && p.valide) ? '✔ PV validé' : '' });
  const id = type === 'classe' ? 'pv_' + c.id + '_' + per : 'pv_etab_' + per; const r = pvRec(id);
  const auto = type === 'classe' ? pvTexteAuto(pvData(c.id, per)) : pvTexteEtab(pvSynthese(per));
  const profs = type === 'classe' ? [...new Map(affsClasse(c.id).filter(a => a.profId).map(a => [a.profId, user(a.profId)])).values()] : [];
  const ab = new Set(r.absents || []);
  const ta = (k, l) => `<label>${l} ${r[k] ? '<span class="pill" style="font-size:10px">modifié</span>' : '<span class="small muted">(rédigé automatiquement)</span>'}<textarea id="pv_${k}" style="min-height:${k === 'reco' ? 96 : 110}px">${esc(r[k] || auto[k])}</textarea></label>`;
  const nbOk = all('pvs').filter(p => !p.deleted && String(p.id).endsWith('_' + per) && p.valide).length;
  return `<div class="card" style="margin-bottom:12px"><div class="bar-tools" style="margin:0"><select onchange="setS('pvtype',this.value)">${selOpts([['classe', 'Procès-verbal du conseil de classe'], ['etab', 'Rapport de synthèse de l’établissement']], type)}</select>${perSel(per)}${type === 'classe' ? `<button class="btn ghost sm" onclick="setS('acl','')"><i class=ic-grid></i> Toutes les classes</button><select onchange="setS('acl',this.value)">${selOpts(cls.map(x => [x.id, x.nom + ' (' + elevesDe(x.id).length + ')']), c.id)}</select>` : ''}
    <span class="sp"></span><button class="btn" onclick="pvGo('print')"><i class=ic-print></i> Imprimer</button><button class="btn ghost" onclick="pvGo('pdf')"><i class=ic-download></i> PDF</button><button class="btn ghost" onclick="pvGo('xls')"><i class=ic-xls></i> Excel</button>${type === 'classe' ? `<button class="btn ghost" onclick="pvTous()" title="Tous les PV de la période en un seul document"><i class=ic-print></i> Tous les PV</button>` : ''}</div></div>
   <div class="grid pvgrid"><div class="card"><h3>${type === 'classe' ? 'Informations du conseil' : 'Informations du rapport'}${r.valide ? '<span class="pill ok">Validé</span>' : ''}</h3>
     <div class="row2"><label>Date<input type="date" id="pv_date" value="${esc(r.date || '')}"></label>${type === 'classe' ? `<label>Lieu<input id="pv_lieu" value="${esc(r.lieu || salleDe(c))}" placeholder="Salle des professeurs"></label>` : '<span></span>'}</div>
     ${type === 'classe' ? `<div class="row2"><label>Heure de début<input type="time" id="pv_hd" value="${esc(r.hd || '')}"></label><label>Heure de fin<input type="time" id="pv_hf" value="${esc(r.hf || '')}"></label></div>` : ''}
     <div class="row2"><label>${type === 'classe' ? 'Président de séance' : 'Directeur des études'}<input id="pv_president" value="${esc(r.president || pvPresidentDef())}"></label><label>Chef d’établissement<input id="pv_chef" value="${esc(r.chef || pvChefDef())}"></label></div>
     ${type === 'classe' ? `${c.ppId ? '' : `<label>Professeur principal<input id="pv_pp" value="${esc(r.pp || '')}" placeholder="Non défini dans la fiche de la classe"></label>`}<div class="row2"><label>Éducateur<input id="pv_educ" value="${esc(r.educ || '')}"></label><label>Représentant des parents<input id="pv_parents" value="${esc(r.parents || '')}"></label></div><label>Délégués des élèves<input id="pv_delegues" value="${esc(r.delegues || '')}"></label>
     ${profs.length ? `<label>Enseignants présents</label><div class="pvprofs">${profs.map(u => `<label class="chk"><input type="checkbox" class="pv_pr" value="${u.id}"${ab.has(u.id) ? '' : ' checked'}> ${esc(nomU(u))}</label>`).join('')}</div>` : ''}` : ''}
     ${ta('appr', type === 'classe' ? 'Appréciation générale' : 'Analyse des résultats')}${ta('diff', 'Difficultés constatées')}${ta('reco', 'Résolutions et recommandations')}
     <label>Divers (facultatif)<textarea id="pv_divers" style="min-height:54px">${esc(r.divers || '')}</textarea></label>
     <div class="bar-tools" style="margin:10px 0 0"><button class="btn gr" onclick="pvSave('${id}')">Enregistrer</button><button class="btn ghost" onclick="pvSave('${id}',true)">${r.valide ? 'Retirer la validation' : 'Valider le PV'}</button><span class="sp"></span><button class="btn ghost sm" onclick="pvReset('${id}')" title="Remplacer les textes par la rédaction automatique">Texte automatique</button></div>
     <p class="small muted" style="margin:8px 0 0">Les chiffres sont calculés automatiquement à partir des moyennes récupérées et des absences. ${nbOk} PV validé(s) pour cette période.</p></div>
   <div><div class="docprev pvprev">${(type === 'classe' ? pvClassePages(c.id, per) : pvEtabPages(per)).join('<hr class="pbreak">')}</div><p class="small muted">Aperçu du document tel qu’il sera imprimé.</p></div></div>`;
};
function pvSave(id, toggleValid) {
  const r = pvRec(id); const g = k => { const el = $('#pv_' + k); return el ? el.value.trim() : undefined; };
  const isC = id.startsWith('pv_etab_') ? false : true; const parts = id.split('_');
  const x = isC ? pvTexteAuto(pvData(parts[1], +parts[2])) : pvTexteEtab(pvSynthese(+parts[2]));
  const rec = { id, etabId: etabId(), date: g('date'), lieu: g('lieu'), hd: g('hd'), hf: g('hf'), president: g('president'), chef: g('chef'), pp: g('pp'), educ: g('educ'), parents: g('parents'), delegues: g('delegues'), divers: g('divers') };
  ['appr', 'diff', 'reco'].forEach(k => { const v = g(k); rec[k] = v && v !== x[k] ? v : ''; });
  if (document.querySelector('.pv_pr')) rec.absents = [...document.querySelectorAll('.pv_pr')].filter(i => !i.checked).map(i => i.value);
  rec.valide = toggleValid ? !r.valide : !!r.valide; if (toggleValid && rec.valide) { rec.validePar = nomU(me()); rec.valideLe = Date.now(); }
  Object.keys(rec).forEach(k => rec[k] === undefined && delete rec[k]);
  put('pvs', rec, (toggleValid ? (rec.valide ? 'Validation' : 'Retrait de validation') : 'Mise à jour') + ' du procès-verbal : ' + (isC ? classe(parts[1]).nom + ' — ' : 'synthèse — ') + perLabel(+parts[2]));
  toast(toggleValid ? (rec.valide ? 'PV validé' : 'Validation retirée') : 'Enregistré'); render();
}
function pvReset(id) { confirmBox('Remplacer l’appréciation, les difficultés et les recommandations par le texte rédigé automatiquement à partir des résultats actuels ?', () => { const r = pvRec(id); if (r.id) put('pvs', { id, appr: '', diff: '', reco: '' }, 'Texte automatique du procès-verbal'); render(); }, 'Remplacer'); }
function pvGo(mode) {
  const type = ST.pvtype || 'classe', per = curPer(); const c = classe(ST.acl);
  if (mode === 'xls') return pvXLS(type, per, c.id);
  const titre = type === 'classe' ? 'PV conseil de classe ' + c.nom + ' ' + perLabel(per) : 'Rapport de synthese ' + perLabel(per);
  printDoc(titre, type === 'classe' ? pvClassePages(c.id, per) : pvEtabPages(per), false, true, true);
  if (mode === 'pdf' && !window.mpDesktop) toast('Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».', 4500);
}
function pvTous() { const per = curPer(); printDoc('PV conseils de classe ' + perLabel(per), classesE().flatMap(c => pvClassePages(c.id, per)), false, true, true); }
function pvXLS(type, per, cid) {
  if (type === 'classe') {
    const x = pvData(cid, per); const nm = clsDoc(x.c).slice(0, 25);
    return exportXLS('PV ' + clsDoc(x.c) + ' ' + perLabel(per), [
      { name: 'Résultats', rows: [['PROCÈS-VERBAL DU CONSEIL DE CLASSE — ' + x.c.nom + ' — ' + perLabel(per)], [], ['Effectifs', 'Garçons', 'Filles', 'Total'], ['Inscrits', x.eff.G, x.eff.F, x.eff.T], ['Classés', x.cls.G, x.cls.F, x.cls.T], [], ['Moyenne de la classe', +n2(x.moy) || ''], ['Taux de réussite (%)', +n2(pctN(x.reu.T, x.cls.T)) || 0], [], ['Répartition', 'Garçons', 'Filles', 'Total', '%'], ...x.tranches.map(t => [t.l, t.G, t.F, t.T, +n2(pctN(t.T, x.cls.T)) || 0]), ['Moyenne ≥ 10', x.reu.G, x.reu.F, x.reu.T, +n2(pctN(x.reu.T, x.cls.T)) || 0]] },
      { name: 'Disciplines', rows: [['Discipline', 'Enseignant', 'Coef', 'Moy. classe', 'Plus forte', 'Plus faible', 'Nb ≥ 10', 'Notes', 'Taux (%)', 'Appréciation'], ...x.disc.map(r => [r.m.nom, r.prof, r.coef, +n2(r.moy) || '', +n2(r.max) || '', +n2(r.min) || '', r.n10, r.n, +n2(r.taux) || 0, appr(r.moy)])] },
      { name: 'Classement', rows: [['Rang', 'Matricule', 'Nom et prénoms', 'Sexe', 'Moyenne', 'Décision', 'Abs. non just. (h)', 'Abs. just. (h)'], ...x.ord.map(e => { const m = mentionsConseil(x.mg(e), x.cond(e)); const a = x.abs.find(y => y.e.id === e.id); return [x.d.rg[e.id], e.matricule || '', nomDoc(e), e.sexe || 'M', +n2(x.mg(e)), { fel: 'TH + Félicitations', enc: 'TH + Encouragements', th: 'Tableau d’honneur' }[m.d] || { avt: 'Avertissement travail', blt: 'Blâme travail' }[m.sw] || '', a.A, a.AJ]; })] }]);
  }
  const s = pvSynthese(per);
  exportXLS('Rapport de synthese ' + perLabel(per), [
    { name: 'Par classe', rows: [['Classe', 'Effectif', 'Classés', 'Moyenne', 'Plus forte', 'Plus faible', '≥10 G', '≥10 F', '≥10 T', 'Taux (%)'], ...s.lignes.map(l => [l.x.c.nom, l.x.eff.T, l.x.cls.T, +n2(l.x.moy) || '', l.x.max ? +n2(l.x.mg(l.x.max)) : '', l.x.min ? +n2(l.x.mg(l.x.min)) : '', l.x.reu.G, l.x.reu.F, l.x.reu.T, +n2(l.taux) || 0])] },
    { name: 'Par niveau', rows: [['Niveau', 'Classes', 'Inscrits', 'Classés', 'Moyenne', '≥10 G', '≥10 F', '≥10 T', 'Taux G (%)', 'Taux F (%)', 'Taux (%)', 'Major'], ...s.parNiv.map(n => [n.n, n.l.length, n.eff.T, n.cls.T, +n2(n.moy) || '', n.reu.G, n.reu.F, n.reu.T, +n2(pctN(n.reu.G, n.cls.G)) || 0, +n2(pctN(n.reu.F, n.cls.F)) || 0, +n2(pctN(n.reu.T, n.cls.T)) || 0, n.major ? nomDoc(n.major.e) + ' (' + n.major.c.nom + ')' : '']), ['Établissement', s.lignes.length, s.tot.eff.T, s.tot.cls.T, +n2(s.tot.moy) || '', s.tot.reu.G, s.tot.reu.F, s.tot.reu.T, +n2(pctN(s.tot.reu.G, s.tot.cls.G)) || 0, +n2(pctN(s.tot.reu.F, s.tot.cls.F)) || 0, +n2(pctN(s.tot.reu.T, s.tot.cls.T)) || 0, '']] },
    { name: 'Par discipline', rows: [['Discipline', 'Notes', 'Moyenne', 'Nb ≥ 10', 'Taux (%)', 'Meilleure classe'], ...s.disc.map(d => [d.nom, d.n, +n2(d.moy) || '', d.n10, +n2(d.taux) || 0, d.best ? d.best.c.nom : ''])] }]);
}

P.bulletins = () => {
  assurerConduite(); assurerFrancais();
  const cls = classesE(); if (!cls.length) return empty('Aucune classe.');
  const pk = pickCls(cls, 'acl', { titre: 'Bulletins par classe', aide: 'Choisissez une classe pour voir le classement et imprimer les bulletins.' }); if (!pk.c) return pk.html; const c = pk.c; const per = curPer();
  const d = bulletinData(c.id, per);
  return `${pk.html}
   <div class="bar-tools">${perSel(per)}<span class="sp"></span><button class="btn ghost sm" onclick="xlsReleve('${c.id}',${per})"><i class=ic-xls></i> Relevé Excel</button><button class="btn or" onclick="printBulletins('${c.id}',${per})"><i class=ic-print></i> Tous les bulletins (PDF)</button></div>
   <div class="grid g2 g4" style="margin-bottom:12px"><div class="card stat"><span class="v">${fmtN(d.stats.moy)}</span><span class="l">Moyenne de la classe</span></div><div class="card stat"><span class="v">${d.stats.n ? Math.round(Object.values(d.mg).filter(v => v != null && v >= 10).length * 100 / d.stats.n) : 0}%</span><span class="l">Admis (≥ 10)</span></div><div class="card stat"><span class="v">${fmtN(d.stats.max)}</span><span class="l">Plus forte moyenne</span></div><div class="card stat rd"><span class="v">${fmtN(d.stats.min)}</span><span class="l">Plus faible moyenne</span></div></div>` +
    `<div class="bar-tools">${qBox('Rechercher un élève (nom ou matricule)')}${triSel()}</div>` + tbl(['Rang', 'Élève', ['Moy. générale', 'c'], 'Appréciation', ['Abs. (h)', 'c'], ''], trier(d.els.filter(qEl), e => e, e => d.mg[e.id]).map(e => `<tr><td><b>${d.rg[e.id] || '–'}</b></td><td>${esc(nomE(e))}<br><small class="muted">${esc(e.matricule || '')}</small></td><td class="c">${moyPill(d.mg[e.id])}</td><td class="small">${appr(d.mg[e.id])}</td><td class="c">${absStats(e.id, d.aps).T || '–'}</td><td><button class="btn ghost sm" onclick="printBulletins('${c.id}',${per},'${e.id}')"><i class=ic-print></i> </button></td></tr>`)) +
    `<p class="small muted">Les moyennes se mettent à jour dès que les enseignants saisissent leurs notes. Matières sans note : non comptées.</p>`;
};
/* ===== Bulletin trimestriel (modèle officiel) ===== */
const MINISTERE_DEF = "MINISTÈRE DE L'ÉDUCATION NATIONALE ET DE L'ALPHABÉTISATION";
const BILANS = [['LETTRES', 'BILAN LETTRES'], ['SCIENCES', 'BILAN SCIENCES'], ['AUTRES', 'BILAN AUTRES']];
const BIL_DEF = { FRANCAIS: 'LETTRES', ORTHO: 'LETTRES', ORAL: 'LETTRES', PHILO: 'LETTRES', ANGLAIS: 'LETTRES', ALL: 'LETTRES', ESP: 'LETTRES', HG: 'LETTRES', EDHC: 'LETTRES', MATHS: 'SCIENCES', PHYSIQUE: 'SCIENCES', SVT: 'SCIENCES', TIC: 'SCIENCES', EPS: 'SCIENCES', ART: 'AUTRES', MUS: 'AUTRES', CONDUITE: 'AUTRES' };
const ORDRE = ['FRANCAIS', 'PHILO', 'ANGLAIS', 'ALL', 'ESP', 'HG', 'EDHC', 'MATHS', 'PHYSIQUE', 'SVT', 'TIC', 'EPS', 'ART', 'MUS', 'CONDUITE'];
/* groupe du bulletin d'une matière : choix de l'établissement, sinon groupe habituel du code */
function bilanDe(m) { const c = codeSig(m); if (c === 'CONDUITE') return 'AUTRES'; return m.bilan || BIL_DEF[c] || 'AUTRES'; }
const perCourt = p => (p == 1 ? '1er' : p + 'e') + ' ' + (conf().periodeType === 'Semestre' ? 'sem.' : 'trim.');
function mentionsConseil(mg, cond) {
  const d = mg == null ? '' : mg >= 16 ? 'fel' : mg >= 14 ? 'enc' : mg >= 12 ? 'th' : '';
  const sw = mg != null && mg < 8.5 ? (mg < 7 ? 'blt' : 'avt') : '';
  const sc = cond != null && cond < 10 ? (cond < 8 ? 'blc' : 'avc') : '';
  return { d, sw, sc };
}
function bulletinRangs(cid, p) { const els = elevesDe(cid); const l = els.map(e => ({ id: e.id, v: moyGen(cid, e.id, p) })); return { rg: rangs(l), mg: Object.fromEntries(l.map(x => [x.id, x.v])) }; }
function printBulletins(cid, per, only) {
  const d = bulletinData(cid, per); const c = classe(cid); const cf = conf(); const et = etab();
  const els = only ? d.els.filter(e => e.id === only) : d.els;
  const prevR = {}; for (let p = 1; p < per; p++) prevR[p] = bulletinRangs(cid, p);
  const finAnnee = +per === +cf.nbPeriodes;
  let annR = null; if (finAnnee) { const l = d.els.map(e => { const v = [...Object.values(prevR).map(r => r.mg[e.id]), d.mg[e.id]].filter(x => x != null); return { id: e.id, v: v.length ? avg(v) : null }; }); annR = { rg: rangs(l), v: Object.fromEntries(l.map(x => [x.id, x.v])) }; }
  const nb = d.stats.n || d.els.length;
  const parts = d.affs.filter(a => FR_PARTS.includes(codeSig(matiere(a.matiereId))));
  const grpFr = parts.length > 1;
  const rgFr = grpFr ? rangs(d.els.map(e => ({ id: e.id, v: d.det[e.id] && d.det[e.id].fr }))) : {};
  const pages = els.map(e => {
    const det = d.det[e.id]; const abs = absStats(e.id, d.aps);
    const ligne = (lab, a, opt = {}) => { const m = opt.m !== undefined ? opt.m : d.mm[a.id][e.id]; const k = opt.k !== undefined ? opt.k : (+a.coef || 1); const pr = a && a.profId ? user(a.profId) : null; return `<tr class="${opt.cls || ''}"><td class="dis">${esc(lab)}</td><td class="c b">${m == null ? '' : nfDoc(m)}</td><td class="c">${opt.nocoef ? '' : k}</td><td class="c">${m == null || opt.nocoef ? '' : nfDoc(m * k)}</td><td class="c">${opt.norang || m == null ? '' : rangNum(opt.rang || (a ? d.rgM[a.id][e.id] : ''))}</td><td class="c">${opt.noappr ? '' : appr(m)}</td><td class="pr">${pr ? esc((pr.civ ? pr.civ + ' ' : '') + pr.nom) : ''}</td><td></td></tr>`; };
    let rows = ''; const used = new Set();
    const ord = a => { const i = ORDRE.indexOf(codeSig(matiere(a.matiereId))); return i < 0 ? 99 : i; };
    const frGid = grpFr ? bilanDe(matiere((parts.find(a => codeSig(matiere(a.matiereId)) === 'FRANCAIS') || parts[0]).matiereId)) : null;
    BILANS.forEach(([gid, glab]) => {
      let gs = 0, gk = 0, any = false; let block = '';
      const affsG = d.affs.filter(a => codeSig(matiere(a.matiereId)) !== 'BONUS' && bilanDe(matiere(a.matiereId)) === gid).sort((x, y) => ord(x) - ord(y) || String(matiere(x.matiereId).nom).localeCompare(matiere(y.matiereId).nom, 'fr'));
      if (grpFr && gid === frGid) {
        const fa = parts.find(a => codeSig(matiere(a.matiereId)) === 'FRANCAIS') || parts[0];
        block += ligne('Français (FR)', fa, { m: det.fr, k: det.frCoef, rang: rgFr[e.id], cls: 'frt' });
        const LIB = { FRANCAIS: 'Composition française (CF)', ORTHO: 'Orthographe (OG)', ORAL: 'Expression écrite (EO)' };
        const nbP = parts.filter(a => d.mm[a.id][e.id] != null).length; // une seule note de Français (ex. moyenne SIGFNE) : elle reste sur la ligne Français, pas sur la Composition française
        parts.slice().sort((x, y) => FR_PARTS.indexOf(codeSig(matiere(x.matiereId))) - FR_PARTS.indexOf(codeSig(matiere(y.matiereId)))).forEach(a => { used.add(a.id); block += ligne(LIB[codeSig(matiere(a.matiereId))] || matiere(a.matiereId).nom, a, nbP > 1 ? { nocoef: true, noappr: true, cls: 'sub' } : { m: null, rang: '', nocoef: true, noappr: true, cls: 'sub' }); });
        if (det.fr != null) { gs += det.fr * det.frCoef; gk += det.frCoef; } any = true;
      }
      affsG.forEach(a => { if (used.has(a.id)) return; used.add(a.id); if (OPTION_SIG.includes(codeSig(matiere(a.matiereId))) && d.mm[a.id][e.id] == null) return; block += ligne(matiere(a.matiereId).nom, a); const m = d.mm[a.id][e.id]; if (m != null) { gs += m * (+a.coef || 1); gk += +a.coef || 1; } any = true; });
      if (gid === 'AUTRES' && !d.affs.some(a => codeSig(matiere(a.matiereId)) === 'CONDUITE')) { block += `<tr><td class="dis">Conduite</td><td class="c b"></td><td class="c">1</td><td class="c"></td><td class="c"></td><td class="c"></td><td class="pr"></td><td></td></tr>`; any = true; }
      if (gid === 'AUTRES') d.affs.forEach(a => { const code = codeSig(matiere(a.matiereId)); if (used.has(a.id) || code === 'BONUS') return; used.add(a.id); block += ligne(matiere(a.matiereId).nom, a); const m = d.mm[a.id][e.id]; if (m != null) { gs += m * (+a.coef || 1); gk += +a.coef || 1; } any = true; });
      if (any) rows += `<tr class="bil"><td class="dis">${glab}</td><td class="c">${gk ? nfDoc(gs / gk) : ''}</td><td class="c">${gk || ''}</td><td class="c">${gk ? nfDoc(gs) : ''}</td><td colspan="4"></td></tr>` + block;
    });
    const bon = d.affs.find(a => codeSig(matiere(a.matiereId)) === 'BONUS');
    if (bon) rows += `<tr><td class="dis">Bonus (points)</td><td class="c b">${d.mm[bon.id][e.id] == null ? '' : nfDoc(d.mm[bon.id][e.id])}</td><td colspan="6" class="muted small">Ajouté au total</td></tr>`;
    const mg = d.mg[e.id];
    const cond = (() => { const a = d.affs.find(x => codeSig(matiere(x.matiereId)) === 'CONDUITE'); return a ? d.mm[a.id][e.id] : null; })();
    const mc = mentionsConseil(mg, cond); const ck = b => `<span class="ck">${b ? '✕' : ''}</span>`;
    const pp = c.ppId ? user(c.ppId) : null;
    const dn = e.naissance ? fmtDs(e.naissance) : '';
    return `<div class="bul">
     <div class="bh"><div class="bl">${esc((et.ministere || MINISTERE_DEF).toUpperCase())}<br><span class="dots">……………</span><br>DIRECTION RÉGIONALE DE ${esc(sansAcc(et.drena || '').toUpperCase() || '……………')}<br><b>${esc(String(et.nom || '').toUpperCase())}</b><br><small>${esc(et.adresse || et.ville || '')}${et.tel ? ' · Tél. ' + esc(et.tel) : ''}<br>${et.codeEtab ? 'Code : ' + esc(et.codeEtab) + ' · ' : ''}Statut : ${esc(et.statut || 'Privé')}</small></div>
      <div class="bm">${et.logo ? `<img src="${et.logo}">` : ''}</div>
      <div class="br">RÉPUBLIQUE DE CÔTE D'IVOIRE<br><i>Union – Discipline – Travail</i><br><span class="dots">……………</span><br>Année scolaire <b>${esc(anDoc())}</b></div></div>
     <div class="btitre">BULLETIN ${esc(cf.periodeType === 'Semestre' ? 'SEMESTRIEL' : 'TRIMESTRIEL')} DE NOTES — ${esc(perDoc(per).toUpperCase())}</div>
     <div class="belw"><table class="bel"><tr><td colspan="4" class="nm">${esc(nomDoc(e))}</td></tr>
      <tr><td><span>Matricule</span>${esc(e.matricule || '')}</td><td><span>Classe</span>${esc(c.nom)}</td><td><span>Effectif</span>${d.els.length}</td><td><span>Sexe</span>${e.sexe === 'F' ? 'Féminin' : e.sexe === 'M' ? 'Masculin' : ''}</td></tr>
      <tr><td><span>Né(e) le</span>${esc(dn)}</td><td><span>Lieu de naissance</span>${esc(e.lieuNaissance || '')}</td><td><span>Nationalité</span>${esc(e.nationalite || 'IV')}</td><td><span>Redoublant(e)</span>${e.redoublant === 'Red' ? 'Oui' : 'Non'}</td></tr>
      <tr><td><span>Affecté(e)</span>${e.statut === 'AFF' ? 'Oui' : 'Non'}</td><td><span>LV2</span>${esc(e.lv2 === 'ALL' ? 'Allemand' : e.lv2 === 'ESP' ? 'Espagnol' : '—')}</td><td colspan="2"><span>Professeur principal</span>${pp ? esc(nomU(pp)) : ''}</td></tr></table><div class="phb">${e.photo ? `<img src="${e.photo}">` : '<span>PHOTO</span>'}</div></div>
     <table class="bnt">${colsDoc([27, 8, 6, 9, 7, 13, 18], 1)}<thead><tr><th>DISCIPLINES</th><th>Moy.</th><th>Coef.</th><th>Total</th><th>Rang</th><th>Appréciations</th><th>Professeurs</th><th>Signature</th></tr></thead><tbody>${rows}
      <tr class="tot"><td class="dis">TOTAUX</td><td></td><td class="c">${det.tcf || ''}</td><td class="c">${det.tot ? nfDoc(det.tot) : ''}</td><td colspan="4"></td></tr></tbody></table>
     <div class="bres">
      <table class="bx"><tr><th colspan="2">Résultats de l'élève</th></tr>
       ${Object.entries(prevR).map(([p, r]) => `<tr><td>Moy. ${esc(perCourt(p))}</td><td class="c">${nfDoc(r.mg[e.id])} · ${rangNum(r.rg[e.id])}</td></tr>`).join('')}
       <tr><td>Moy. ${esc(perCourt(per))}</td><td class="c big">${nfDoc(mg)} <small>/20</small></td></tr>
       <tr><td>Rang</td><td class="c big">${mg == null ? '' : rangNum(d.rg[e.id])} <small>sur ${nb}</small></td></tr>
       ${annR ? `<tr class="ann"><td>Moy. annuelle</td><td class="c big">${nfDoc(annR.v[e.id])} <small>· ${rangNum(annR.rg[e.id])} sur ${nb}</small></td></tr>` : ''}</table>
      <table class="bx"><tr><th colspan="3">Résultats de la classe</th></tr><tr><td class="c"><span>Moyenne</span>${nfDoc(d.stats.moy)}</td><td class="c"><span>Mini</span>${nfDoc(d.stats.min)}</td><td class="c"><span>Maxi</span>${nfDoc(d.stats.max)}</td></tr>
       <tr><th colspan="3">Assiduité</th></tr><tr><td class="c"><span>Absences</span>${fmtH(abs.T)}</td><td class="c"><span>Justifiées</span>${fmtH(abs.AJ)}</td><td class="c"><span>Retards</span>${abs.R}</td></tr></table>
      <table class="bx"><tr><th colspan="2">Mentions du conseil de classe</th></tr>
       <tr><td class="lst"><b>DISTINCTIONS</b><div class="mi">${ck(mc.d === 'fel')}T. d'honneur + Félicitations</div><div class="mi">${ck(mc.d === 'enc')}T. d'honneur + Encouragements</div><div class="mi">${ck(mc.d === 'th')}Tableau d'honneur</div></td>
       <td class="lst"><b>SANCTIONS</b><div class="mi">${ck(mc.sw === 'avt')}Avertissement travail</div><div class="mi">${ck(mc.sc === 'avc')}Avertissement conduite</div><div class="mi">${ck(mc.sw === 'blt')}Blâme travail</div><div class="mi">${ck(mc.sc === 'blc')}Blâme conduite</div></td></tr></table></div>
     <div class="bapp"><b>Appréciation du conseil de classe :</b> ${esc(appr(mg))}${mg != null ? (mg >= 10 ? '. Bon travail, continuez ainsi.' : '. Des efforts sont nécessaires.') : ''}${finAnnee ? `<br><b>Décision de fin d'année :</b> <span class="dots">……………………………………………………</span>` : ''}</div>
     <div class="bsig"><div>Le Professeur principal<br><small>${pp ? esc(nomU(pp)) : ''}</small></div><div>Le Directeur des Études</div><div>Fait à ${esc(et.ville ? String(et.ville).split(/[–-]/)[0].trim() : '……………')}, le ${new Date().toLocaleDateString('fr-FR')}<br>Le Chef d'Établissement</div></div>
     <div class="bpied">Ce bulletin est à conserver soigneusement. Il n'en sera délivré aucun duplicata.</div></div>`;
  });
  printDoc('Bulletin scolaire', pages, false, true, true);
}
function xlsReleve(cid, per) {
  const d = bulletinData(cid, per);
  exportXLS('Releve ' + classe(cid).nom + ' ' + perLabel(per), [{ name: 'Relevé', rows: [['Matricule', 'Nom et prénoms', ...d.affs.map(a => matiere(a.matiereId).nom + ' (coef ' + (a.coef || 1) + ')'), 'Moyenne générale', 'Rang', 'Appréciation'], ...d.els.map(e => [e.matricule || '', nomE(e), ...d.affs.map(a => d.mm[a.id][e.id] == null ? '' : +d.mm[a.id][e.id].toFixed(2)), d.mg[e.id] == null ? '' : +d.mg[e.id].toFixed(2), d.rg[e.id] || '', appr(d.mg[e.id])])] }]);
}
/* rapports */
P.rapports = () => {
  const per = curPer(); const cls = classesE(); const ps = profsE();
  const cRows = cls.map(c => { const v = elevesDe(c.id).map(e => moyGen(c.id, e.id, per)).filter(x => x != null); const aps = all('appels').filter(p => p.classeId === c.id && +p.periode === +per); const h = elevesDe(c.id).reduce((n, e) => n + absStats(e.id, aps).T, 0); const tx = affsClasse(c.id).map(a => taux(a.id)).filter(x => x != null); return { c, n: elevesDe(c.id).length, moy: avg(v), reu: v.length ? Math.round(v.filter(x => x >= 10).length * 100 / v.length) : null, h, tx: tx.length ? Math.round(avg(tx)) : null }; });
  const pRows = ps.map(p => { const affs = all('affs').filter(a => a.profId === p.id); const ids = new Set(affs.map(a => a.id)); const tx = affs.map(a => taux(a.id)).filter(x => x != null); return { p, cl: affs.length, ev: all('envois').filter(e => ids.has(e.affId) && +e.periode === +per).length, ap: all('appels').filter(e => ids.has(e.affId) && +e.periode === +per).length, ca: all('cahier').filter(e => ids.has(e.affId)).length, tx: tx.length ? Math.round(avg(tx)) : null, la: lastActivity(p.id) }; });
  ST._rap = { cRows, pRows, per };
  return `<div class="bar-tools">${perSel(per)}<span class="sp"></span><button class="btn ghost sm" onclick="printRapport()"><i class=ic-print></i> PDF</button><button class="btn ghost sm" onclick="xlsRapport()"><i class=ic-xls></i> Excel</button></div>
   <div class="card" style="margin-bottom:12px"><h3>Statistiques par classe</h3>${tbl(['Classe', ['Effectif', 'c'], ['Moyenne', 'c'], ['Réussite ≥ 10', 'c'], ['Heures d’absence', 'c'], 'Exécution des programmes'], cRows.map(r => `<tr><td><b>${esc(r.c.nom)}</b></td><td class="c">${r.n}</td><td class="c">${moyPill(r.moy)}</td><td class="c">${r.reu == null ? '–' : r.reu + '%'}</td><td class="c">${fmtH(r.h)}</td><td style="min-width:130px">${r.tx == null ? '–' : `<div class="small">${r.tx}%</div>${barH(r.tx)}`}</td></tr>`))}</div>
   <div class="card"><h3>Activité des enseignants</h3>${tbl(['Enseignant', ['Classes', 'c'], ['Mises en ligne', 'c'], ['Appels', 'c'], ['Séances cahier', 'c'], ['Exécution', 'c'], 'Dernière activité'], pRows.map(r => `<tr><td><b>${esc(nomU(r.p))}</b></td><td class="c">${r.cl}</td><td class="c">${r.ev}</td><td class="c">${r.ap}</td><td class="c">${r.ca}</td><td class="c">${r.tx == null ? '–' : r.tx + '%'}</td><td class="small">${r.la ? fmtDT(r.la) : '<span class="pill rd">Jamais</span>'}</td></tr>`))}</div>`;
};
function printRapport() { const { cRows, pRows, per } = ST._rap; printDoc('Rapport pédagogique — ' + perLabel(per), `<h4>Statistiques par classe</h4><table class="pt2"><tr><th>Classe</th><th>Effectif</th><th>Moyenne</th><th>Réussite</th><th>H. absence</th><th>Exécution programmes</th></tr>${cRows.map(r => `<tr><td>${esc(r.c.nom)}</td><td class="c">${r.n}</td><td class="c">${fmtN(r.moy)}</td><td class="c">${r.reu ?? '–'}%</td><td class="c">${r.h}</td><td class="c">${r.tx ?? '–'}%</td></tr>`).join('')}</table><h4>Activité des enseignants</h4><table class="pt2"><tr><th>Enseignant</th><th>Classes</th><th>Mises en ligne</th><th>Appels</th><th>Séances cahier</th><th>Exécution</th><th>Dernière activité</th></tr>${pRows.map(r => `<tr><td>${esc(nomU(r.p))}</td><td class="c">${r.cl}</td><td class="c">${r.ev}</td><td class="c">${r.ap}</td><td class="c">${r.ca}</td><td class="c">${r.tx ?? '–'}%</td><td>${r.la ? fmtDT(r.la) : 'Jamais'}</td></tr>`).join('')}</table>`); }
function xlsRapport() { const { cRows, pRows, per } = ST._rap; exportXLS('Rapport ' + perLabel(per), [{ name: 'Classes', rows: [['Classe', 'Effectif', 'Moyenne', 'Réussite %', 'Heures absence', 'Exécution %'], ...cRows.map(r => [r.c.nom, r.n, r.moy == null ? '' : +r.moy.toFixed(2), r.reu ?? '', r.h, r.tx ?? ''])] }, { name: 'Enseignants', rows: [['Enseignant', 'Classes', 'Mises en ligne', 'Appels', 'Séances cahier', 'Exécution %', 'Dernière activité'], ...pRows.map(r => [nomU(r.p), r.cl, r.ev, r.ap, r.ca, r.tx ?? '', r.la ? fmtDT(r.la) : 'Jamais'])] }]); }
/* notifications (admin) */
P.anotifs = () => {
  const ns = E('notifs').sort((a, b) => b.at - a.at).slice(0, 80);
  return `<div class="card" style="margin-bottom:12px"><h3>Envoyer une information</h3><div class="form"><label>Destinataire<select id="n_to"><option value="profs">Tous les enseignants</option>${selOpts(profsE().map(p => [p.id, nomU(p)]))}</select></label><label>Titre<input id="n_t" placeholder="ex. Conseil de classe"></label><label>Message<textarea id="n_m"></textarea></label><button class="btn" style="margin-top:10px" onclick="sendNotif()"><i class=ic-send></i> Envoyer</button></div></div>
   <div class="card"><h3>Historique des envois</h3>${ns.map(n => `<div class="notif"><i class=ic-${n.kind === 'edt' ? 'calendar' : n.kind === 'aff' ? 'school' : 'bell'}></i><div><b>${esc(n.titre)} → ${n.to === 'profs' ? 'Tous les enseignants' : esc(nomU(user(n.to)))}</b><small>${esc(n.msg)} · ${fmtDT(n.at)}</small></div></div>`).join('') || '<p class="muted small">Aucune notification envoyée.</p>'}</div>`;
};
function sendNotif() { const t = $('#n_t').value.trim(), m = $('#n_m').value.trim(); if (!t || !m) return toast('Titre et message obligatoires'); notify($('#n_to').value, t, m, 'info'); logJ('Création', 'notifs', { id: uid(), etabId: etabId() }, 'Information envoyée : ' + t); save(); toast('Information envoyée'); render(); }
/* journal */
P.journal = () => {
  const fu = ST.jfu || ''; const users = E('users');
  const j = all('journal').filter(x => x.etabId === etabId() && (!fu || x.userId === fu) && okQ(x.userNom, x.resume, x.action)).sort((a, b) => b.at - a.at).slice(0, 300);
  return `<div class="bar-tools">${qBox('Rechercher dans le journal')}<select onchange="setS('jfu',this.value)"><option value="">Tous les utilisateurs</option>${selOpts(users.map(u => [u.id, nomU(u)]), fu)}</select><span class="sp"></span><span class="small muted">Les 300 dernières opérations</span></div>` +
    tbl(['Date', 'Utilisateur', 'Action', 'Détail'], j.map(x => `<tr><td class="small" style="white-space:nowrap">${fmtDT(x.at)}</td><td>${esc(x.userNom || nomU(user(x.userId)))}</td><td><span class="pill ${x.action === 'Création' ? 'gr' : x.action === 'Suppression' ? 'rd' : 'or'}">${esc(x.action)}</span></td><td class="small">${esc(x.resume)}</td></tr>`));
};
/* paramètres */
P.params = () => {
  const e = etab(), c = conf();
  return `<div class="grid gcol2"><div class="card"><h3>Établissement</h3><div class="form">
    <label>Nom<input id="p_nom" value="${esc(e.nom || '')}"></label>
    <div class="row2"><label>Ville / commune<input id="p_ville" value="${esc(e.ville || '')}"></label><label>DRENA<input id="p_drena" value="${esc(e.drena || '')}"></label></div>
    <div class="row2"><label>Téléphone<input id="p_tel" value="${esc(e.tel || '')}"></label><label>Année scolaire<input id="p_annee" value="${esc(c.annee)}"></label></div>
    <div class="row2"><label>Code établissement (DESPS / SIGFNE)<input id="p_code" value="${esc(e.codeEtab || '')}" placeholder="ex. 240208"></label><label>Nom officiel (tel qu’écrit sur SIGFNE)<input id="p_nomoff" value="${esc(e.nomOfficiel || '')}" placeholder="${esc(nomOfficiel(e))}"></label></div>
    <p class="small muted" style="margin:4px 0 0">Ces deux informations apparaissent dans les fichiers de moyennes SIGFNE. Elles se remplissent toutes seules au premier fichier téléchargé sur la plateforme et importé dans « Dépôt SIGFNE ».</p>
    <label>Ministère de tutelle<input id="p_min" value="${esc(e.ministere || MINISTERE_DEF)}"></label>
    <div class="row2"><label>Adresse postale<input id="p_adr" value="${esc(e.adresse || '')}" placeholder="BP 123 Abidjan"></label><label>Statut<select id="p_stat">${selOpts([['Privé', 'Privé'], ['Public', 'Public'], ['Confessionnel', 'Confessionnel']], e.statut || 'Privé')}</select></label></div>
    <label>Logo (affiché sur les documents)<input type="file" accept="image/*" onchange="setLogo(this)"></label>${e.logo ? `<div style="margin-top:8px;display:flex;align-items:center;gap:10px"><img src="${e.logo}" style="height:56px;border-radius:8px;border:1px solid var(--b)"><a href="#" onclick="event.preventDefault();put('etabs',{id:'${e.id}',logo:''},'Logo retiré');render()">Retirer</a></div>` : ''}
   </div></div>
   <div class="card"><h3>Règles de notation</h3><div class="form">
    <div class="row2"><label>Découpage<select id="p_pt">${selOpts([['Trimestre', 'Trimestres'], ['Semestre', 'Semestres']], c.periodeType)}</select></label><label>Nombre de périodes<input id="p_np" type="number" min="1" max="4" value="${c.nbPeriodes}"></label></div>
    <label>Période en cours<select id="p_per">${selOpts(perOpts(), c.periode)}</select></label>
    <label>Mode de calcul de la moyenne par matière<select id="p_calc" onchange="document.getElementById('poids').style.display=this.value==='pondere'?'':'none'">${selOpts([['pondere', 'Moyenne pondérée par type d’évaluation'], ['ci', '(Moyenne des interros et devoirs + composition) ÷ 2']], c.calcul)}</select></label>
    <div id="poids" style="${c.calcul === 'pondere' ? '' : 'display:none'}"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"><label>Poids interro<input id="p_wi" type="number" step="0.5" value="${c.poids.interro}"></label><label>Poids devoir<input id="p_wd" type="number" step="0.5" value="${c.poids.devoir}"></label><label>Poids compo.<input id="p_wc" type="number" step="0.5" value="${c.poids.compo}"></label></div></div>
    <label>Déconnexion automatique après inactivité (minutes)<input id="p_ina" type="number" min="2" value="${c.inactivite}"></label>
   </div></div></div>
   <div class="sticky-save"><button class="btn gr" onclick="saveParams()"><i class=ic-save></i> Enregistrer les paramètres</button></div>
   <div class="card" style="margin-top:12px"><h3>Abonnement Coach Examen</h3>${(() => { const e = etab(); const p = (e.paiements || []).slice(-1)[0]; return `<p class="small">Formule : <b>${esc(e.formule === 'Annuelle' ? 'Annuelle – ' + fmtF(TARIF_ANNUEL) + ' / an' : e.formule || '—')}</b>${e.finAbonnement ? ` · actif jusqu’au <b>${fmtDs(e.finAbonnement)}</b>` : ''}${p ? `<br>Dernier paiement : ${fmtF(p.montant)} le ${fmtDs(p.date)} (${esc(p.mode)})` : ''}</p><p class="small muted">Renouvellement : Coach Examen CI – Service Informatique · TCHEA MARES · 07 48 88 46 37 (appel et WhatsApp). L’abonnement est validé par l’administration de Coach Examen dès réception du paiement.</p>`; })()}</div>
   <div class="card" style="margin-top:12px"><h3>Sauvegarde des données</h3><p class="small muted">Téléchargez une copie complète des données de l’établissement (format JSON). Le serveur effectue aussi ses propres sauvegardes.</p><button class="btn ghost" onclick="backupEtab()"><i class=ic-download></i> Télécharger la sauvegarde</button>${window.mpDesktop ? ` <button class="btn ghost" onclick="mpDesktop.openDataDir()">Ouvrir le dossier des données</button><p class="small muted" style="margin-top:10px">Les données sont dans Documents\\Coach Examen. Une copie automatique est faite chaque jour dans le sous-dossier Sauvegardes (30 derniers jours). Copiez régulièrement ce dossier sur une clé USB.</p>` : ''}</div>`;
};
function setLogo(inp) {
  const f = inp.files[0]; if (!f) return; const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 240 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); put('etabs', { id: etabId(), logo: cv.toDataURL('image/png') }, 'Logo mis à jour'); render(); }; img.src = r.result; };
  r.readAsDataURL(f);
}
function saveParams() {
  const v = k => $('#p_' + k).value.trim();
  const np = Math.max(1, Math.min(4, +v('np') || 3));
  put('etabs', { id: etabId(), ministere: v('min'), adresse: v('adr'), statut: v('stat'), codeEtab: v('code'), nomOfficiel: v('nomoff').toUpperCase(), nom: v('nom'), ville: v('ville'), drena: v('drena'), tel: v('tel'), annee: v('annee'), periodeType: v('pt'), nbPeriodes: np, periode: Math.min(np, +v('per') || 1), calcul: v('calc'), poids: { interro: +v('wi') || 1, devoir: +v('wd') || 1, compo: +v('wc') || 1 }, inactivite: Math.max(2, +v('ina') || 15) }, 'Paramètres de l’établissement modifiés');
  ST.per = null; toast('Paramètres enregistrés'); render();
}
function backupEtab() { const id = etabId(); const out = { app: 'MOYENPLUS', version: APP_VERSION, date: new Date().toISOString(), etabId: id, data: {} }; COLS.forEach(c => out.data[c] = DB[c].filter(r => c === 'etabs' ? r.id === id : r.etabId === id).map(r => { const x = { ...r }; delete x.pwd; return x; })); dl(fname('Sauvegarde Coach Examen ' + (etab().nom || '') + ' ' + today()) + '.json', JSON.stringify(out, null, 1), 'application/json'); }

/* =========================================================
   SUPER ADMIN
   ========================================================= */
P.sdash = () => {
  const es = all('etabs'); const act = es.filter(e => e.actif !== false && !(e.finAbonnement && e.finAbonnement < today()));
  const soon = es.filter(e => e.finAbonnement && e.finAbonnement >= today() && e.finAbonnement <= isoD(new Date(Date.now() + 45 * 864e5)));
  const profs = all('users').filter(u => u.role === 'prof').length; const els = all('eleves').length;
  return `<div class="phead"><h2>Administration de la plateforme</h2><div>${es.length} établissement(s) inscrit(s)</div></div>
   <div class="grid g2 g4"><div class="card stat"><span class="v">${es.length}</span><span class="l">Établissements</span></div><div class="card stat"><span class="v">${act.length}</span><span class="l">Licences actives</span></div><div class="card stat"><span class="v">${fmtF(es.flatMap(e => e.paiements || []).filter(p => String(p.date).startsWith(String(new Date().getFullYear()))).reduce((n, p) => n + p.montant, 0))}</span><span class="l">Encaissé cette année</span></div><div class="card stat"><span class="v">${els}</span><span class="l">Élèves · ${profs} enseignants</span></div></div>
   <div class="grid gcol2" style="margin-top:12px"><div class="card"><h3>Abonnements bientôt expirés (45 jours)</h3>${soon.map(e => `<div class="li"><div class="tx"><b>${esc(e.nom)}</b><small>${esc(e.ville || '')}</small></div><span class="pill or">${fmtDs(e.finAbonnement)}</span></div>`).join('') || '<p class="muted small">Aucun.</p>'}</div>
   <div class="card"><h3>Activité par établissement</h3>${es.map(e => { const n = all('journal').filter(j => j.etabId === e.id && j.at > Date.now() - 7 * 864e5).length; return `<div class="li"><div class="tx"><b>${esc(e.nom)}</b><small>${n} opération(s) sur 7 jours</small></div>${e.actif === false ? '<span class="pill rd">Suspendu</span>' : '<span class="pill gr">Actif</span>'}</div>`; }).join('')}</div></div>`;
};
P.etabs = () => {
  const es = all('etabs').filter(e => okQ(e.nom, e.ville, e.contact, e.formule)).sort((a, b) => String(a.nom).localeCompare(b.nom, 'fr'));
  return `<div class="bar-tools">${qBox('Rechercher un établissement')}<span class="small muted">${es.length} établissement(s)</span><span class="sp"></span><button class="btn or" onclick="editEtab()"><i class=ic-plus></i> Nouvel établissement</button></div>` +
    tbl(['Établissement', 'Ville', 'Formule', 'Fin d’abonnement', 'Dernier paiement', ['Ens.', 'c'], ['Élèves', 'c'], 'Statut', ''], es.map(e => { const exp = e.finAbonnement && e.finAbonnement < today(); return `<tr><td><b>${esc(e.nom)}</b><br><small class="muted">${esc(e.contact || '')}</small></td><td>${esc(e.ville || '')}</td><td>${esc(e.formule || '')}</td><td>${e.finAbonnement ? `<span class="pill ${exp ? 'rd' : 'bl'}">${fmtDs(e.finAbonnement)}</span>` : '–'}</td><td class="small">${(e => { const p = (e.paiements || []).slice(-1)[0]; return p ? fmtF(p.montant) + '<br><span class="muted">' + fmtDs(p.date) + ' · ' + esc(p.mode) + '</span>' : '<span class="muted">Aucun</span>'; })(e)}</td><td class="c">${all('users').filter(u => u.etabId === e.id && u.role === 'prof').length}</td><td class="c">${all('eleves').filter(x => x.etabId === e.id).length}</td><td>${e.actif === false ? '<span class="pill rd">Suspendu</span>' : exp ? '<span class="pill rd">Expiré</span>' : '<span class="pill gr">Actif</span>'}</td><td><div class="btns"><button class="btn gr sm" onclick="validerPaiement('${e.id}')">Valider un paiement</button><button class="btn sm" onclick="ST.etabView='${e.id}';ST.page='adash';ST.stack=[];render()">Ouvrir</button><button class="btn ghost sm" onclick="editEtab('${e.id}')"><i class=ic-edit></i> </button><button class="btn ghost sm" onclick="toggleEtab('${e.id}')">${e.actif === false ? 'Activer' : 'Suspendre'}</button></div></td></tr>`; }));
};
function editEtab(id) {
  const e = id ? get('etabs', id) : { actif: true, formule: 'Essai', finAbonnement: isoD(new Date(Date.now() + 7 * 864e5)) };
  const f = [{ k: 'nom', label: 'Nom de l’établissement', req: true }, { row: [{ k: 'ville', label: 'Ville / commune' }, { k: 'drena', label: 'DRENA' }] }, { row: [{ k: 'contact', label: 'Contact (nom, téléphone)' }, { k: 'tel', label: 'Téléphone' }] }, { row: [{ k: 'formule', label: 'Formule', type: 'select', opts: [['Essai', 'Essai gratuit (7 jours)'], ['Annuelle', 'Annuelle – ' + fmtF(TARIF_ANNUEL) + ' / an']] }, { k: 'finAbonnement', label: 'Fin d’abonnement', type: 'date' }] }, { k: 'actif', label: 'Établissement actif', type: 'check' }];
  if (!id) f.push({ type: 'html', html: '<h4 style="margin:16px 0 0">Compte administrateur de l’établissement</h4>' }, { row: [{ k: 'anom', label: 'Nom de l’administrateur' }, { k: 'alogin', label: 'Identifiant' }] }, { k: 'apw', label: 'Mot de passe (6 caractères min.)', type: 'password' });
  formModal(id ? 'Modifier l’établissement' : 'Nouvel établissement', f, e, async o => {
    if (!id && o.alogin) { if (loginPris(o.alogin, null)) { toast('Identifiant déjà utilisé'); return false; } if ((o.apw || '').length < 6) { toast('Mot de passe administrateur : 6 caractères min.'); return false; } }
    const { anom, alogin, apw, ...rest } = o;
    const rec = put('etabs', { id, ...(id ? {} : ETAB_DEF), ...rest }, (id ? 'Établissement modifié : ' : 'Établissement créé : ') + o.nom);
    if (!id && alogin) { const l = alogin.toLowerCase(); put('users', { role: 'admin', etabId: rec.id, nom: (anom || 'ADMIN').toUpperCase(), prenoms: '', login: l, pwd: await pwHash(l, apw), actif: true }, 'Administrateur créé pour ' + o.nom); toast('Établissement et compte administrateur créés', 4000); }
  }, '', true);
}
function validerPaiement(id) {
  const e = get('etabs', id); const base = e.finAbonnement && e.finAbonnement >= today() ? e.finAbonnement : today();
  const d = new Date(base + 'T00:00'); d.setFullYear(d.getFullYear() + 1); const fin = isoD(d);
  formModal('Valider un paiement — ' + e.nom, [
    { type: 'html', html: `<p class="small">Formule annuelle : <b>${fmtF(TARIF_ANNUEL)}</b> par an. Après validation, l’abonnement sera actif jusqu’au <b>${fmtDs(fin)}</b>${e.finAbonnement && e.finAbonnement >= today() ? ' (une année ajoutée à la date actuelle de fin)' : ''}.</p>` },
    { row: [{ k: 'montant', label: 'Montant reçu (FCFA)', type: 'number', def: TARIF_ANNUEL, req: true }, { k: 'date', label: 'Date du paiement', type: 'date', def: today(), req: true }] },
    { row: [{ k: 'mode', label: 'Moyen de paiement', type: 'select', opts: ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Espèces', 'Virement / chèque'].map(x => [x, x]) }, { k: 'ref', label: 'Référence de la transaction' }] },
    { k: 'note', label: 'Remarque' }
  ], {}, o => {
    if (!(o.montant > 0)) { toast('Montant invalide'); return false; }
    const p = { id: uid(), montant: +o.montant, date: o.date, mode: o.mode, ref: o.ref, note: o.note, debut: base, fin, validePar: nomU(me()), valideLe: Date.now() };
    put('etabs', { id, formule: 'Annuelle', finAbonnement: fin, actif: true, paiements: [...(e.paiements || []), p] }, `Paiement validé : ${e.nom} — ${fmtF(o.montant)} (${o.mode}) — abonnement jusqu’au ${fmtDs(fin)}`);
    toast(`Abonnement de ${e.nom} actif jusqu’au ${fmtDs(fin)}`, 4000);
  });
}
P.paiements = () => {
  const l = all('etabs').flatMap(e => (e.paiements || []).map(p => ({ ...p, e }))).sort((a, b) => String(b.date).localeCompare(a.date));
  const an = String(new Date().getFullYear()); const tot = l.filter(p => String(p.date).startsWith(an)).reduce((n, p) => n + p.montant, 0);
  ST._pay = l;
  return `<div class="grid g2 g4" style="margin-bottom:12px"><div class="card stat"><span class="v">${fmtF(tot)}</span><span class="l">Encaissé en ${an}</span></div><div class="card stat"><span class="v">${l.length}</span><span class="l">Paiements enregistrés</span></div><div class="card stat"><span class="v">${fmtF(TARIF_ANNUEL)}</span><span class="l">Tarif annuel par établissement</span></div></div>
   <div class="bar-tools"><span class="sp"></span><button class="btn ghost sm" onclick="exportXLS('Paiements Coach Examen',[{name:'Paiements',rows:[['Date','Établissement','Montant','Moyen','Référence','Période','Validé par'],...ST._pay.map(p=>[fmtDs(p.date),p.e.nom,p.montant,p.mode,p.ref||'',fmtDs(p.debut)+' → '+fmtDs(p.fin),p.validePar||''])]}])"><i class=ic-xls></i> Excel</button></div>` +
    tbl(['Date', 'Établissement', ['Montant', 'n'], 'Moyen', 'Référence', 'Période couverte', 'Validé par'], l.map(p => `<tr><td>${fmtDs(p.date)}</td><td><b>${esc(p.e.nom)}</b></td><td class="n">${fmtF(p.montant)}</td><td>${esc(p.mode)}</td><td class="small">${esc(p.ref || '')}</td><td class="small">${fmtDs(p.debut)} → ${fmtDs(p.fin)}</td><td class="small">${esc(p.validePar || '')}</td></tr>`));
};
function toggleEtab(id) { const e = get('etabs', id); confirmBox(`${e.actif === false ? 'Réactiver' : 'Suspendre'} « ${esc(e.nom)} » ?${e.actif === false ? '' : ' Ses utilisateurs ne pourront plus se connecter.'}`, () => { put('etabs', { id, actif: e.actif === false }, (e.actif === false ? 'Établissement réactivé : ' : 'Établissement suspendu : ') + e.nom); render(); }, e.actif === false ? 'Réactiver' : 'Suspendre', e.actif !== false); }
P.admins = () => {
  const ad = all('users').filter(u => u.role === 'admin').sort((a, b) => nomU(a).localeCompare(nomU(b)));
  return `<div class="bar-tools"><span class="sp"></span><button class="btn or" onclick="editUser(null,'admin')"><i class=ic-plus></i> Nouvel administrateur</button></div>` +
    tbl(['Nom', 'Fonction', 'Établissement', 'Identifiant', 'Statut', ''], ad.map(u => `<tr><td><b>${esc(nomU(u))}</b></td><td>${esc(u.fonction || '')}</td><td>${esc(get('etabs', u.etabId)?.nom || '–')}</td><td>${esc(u.login)}</td><td>${u.actif === false ? '<span class="pill rd">Désactivé</span>' : '<span class="pill gr">Actif</span>'}</td><td><button class="btn ghost sm" onclick="editUser('${u.id}','admin')"><i class=ic-edit></i> </button></td></tr>`));
};
P.splat = () => `<div class="card"><h3>Plateforme</h3><p class="small">Mode : <b>${CFG.mode === 'server' ? 'Serveur central (' + esc(CFG.server) + ')' : 'Démonstration locale'}</b><br>Version de l’application : <b>${APP_VERSION}</b></p>
  <div class="btns"><button class="btn ghost" onclick="backupAll()"><i class=ic-download></i> Sauvegarde complète (JSON)</button>${CFG.mode === 'demo' ? `<button class="btn ghost" onclick="document.getElementById('rest').click()"><i class=ic-upload></i> Restaurer une sauvegarde</button><input type="file" id="rest" accept=".json" style="display:none" onchange="restoreAll(this)">` : ''}</div>
  ${CFG.mode === 'server' ? '<p class="small muted" style="margin-top:10px">Sur le serveur, une sauvegarde complète est aussi disponible à l’adresse /api/backup (compte super administrateur).</p>' : ''}</div>
  <div class="card" style="margin-top:12px"><h3>Licences</h3><p class="small muted">Chaque établissement a une formule et une date de fin d’abonnement. À expiration ou en cas de suspension, ses administrateurs et enseignants ne peuvent plus se connecter ; leurs données sont conservées.</p></div>`;
function backupAll() { const out = { app: 'MOYENPLUS', version: APP_VERSION, date: new Date().toISOString(), data: {} }; COLS.forEach(c => out.data[c] = DB[c]); dl('Sauvegarde_Coach Examen_complete_' + today() + '.json', JSON.stringify(out), 'application/json'); }
function restoreAll(inp) { const f = inp.files[0]; if (!f) return; f.text().then(t => { const j = JSON.parse(t); if (!j.data) throw new Error('fichier invalide'); confirmBox('Remplacer toutes les données de cet appareil par cette sauvegarde ?', () => { COLS.forEach(c => DB[c] = j.data[c] || []); save(); toast('Sauvegarde restaurée'); render(); }, 'Restaurer', true); }).catch(e => toast('Erreur : ' + e.message)); }

/* =========================================================
   LOGICIEL INSTALLÉ : LICENCE ET RÉSEAU
   ========================================================= */
function licBlocked() { return !!(DESK && CFG.licence && !['active', 'essai'].includes(CFG.licence.state)); }
function licPill() {
  if (!DESK || !CFG.licence || role() !== 'admin') return '';
  const L = CFG.licence;
  if (L.state === 'active') return `<span class="lic ${L.daysLeft <= 15 ? 'warn' : ''}" onclick="go('licence')">Licence active jusqu’au ${fmtDs(L.until)}</span>`;
  if (L.state === 'essai') return `<span class="lic warn" onclick="go('licence')">Essai gratuit : ${L.daysLeft} jour${L.daysLeft > 1 ? 's' : ''} restant${L.daysLeft > 1 ? 's' : ''}</span>`;
  return `<span class="lic bad" onclick="go('licence')">Licence expirée</span>`;
}
P.licence = () => {
  const L = CFG.licence || {};
  const msg = encodeURIComponent(`Bonjour, je souhaite activer Coach Examen.\nÉtablissement : ${etab().nom || ''}\nRéférence : ${L.ref || ''}`);
  const st = L.state === 'active' ? `<span class="pill gr">Active</span> jusqu’au <b>${fmtDs(L.until)}</b> (${L.daysLeft} jours)` : L.state === 'essai' ? `<span class="pill or">Période d’essai</span> — <b>${L.daysLeft} jour(s)</b> restant(s), jusqu’au ${fmtDs(L.until)}` : `<span class="pill rd">${L.state === 'horloge' ? 'Date de l’ordinateur incorrecte' : 'Expirée'}</span>`;
  return `${licBlocked() ? `<div class="notif warn" style="margin-bottom:12px"><i class=ic-alert></i><div><b>${esc(L.message || 'Licence expirée')}</b><small>Les enseignants ne peuvent plus se connecter et les données ne peuvent plus être modifiées. Elles sont conservées : saisissez un code d’activation pour continuer.</small></div></div>` : ''}
   <div class="grid gcol2"><div class="card"><h3>État de la licence</h3><p>${st}</p>
     <p class="small muted" style="margin-bottom:4px">Référence de cet ordinateur (à communiquer pour obtenir un code)</p><div class="code">${esc(L.ref || '–')}</div>
     <div class="btns" style="margin-top:12px"><button class="btn ghost sm" onclick="copyTxt('${esc(L.ref || '')}')">Copier la référence</button><a class="btn gr sm" href="https://wa.me/2250748884637?text=${msg}" target="_blank" rel="noopener">Demander un code sur WhatsApp</a></div>
     <p class="small muted" style="margin-top:12px">Assistance : <b>TCHEA MARES</b> — 07 48 88 46 37 (appel et WhatsApp)<br>Coach Examen CI – Service Informatique</p></div>
    <div class="card"><h3>Activer Coach Examen</h3><label>Code d’activation<input id="lic_code" class="code" placeholder="12-XXXX-XXXXXXXX" style="text-transform:uppercase"></label><button class="btn block" onclick="activer()"><i class=ic-key></i> Activer</button>
     <p class="small muted" style="margin-top:12px">Le code est valable pour cet ordinateur uniquement. Une nouvelle activation s’ajoute à la durée restante.</p></div></div>`;
};
function copyTxt(t) { try { navigator.clipboard.writeText(t).then(() => toast('Copié')); } catch (e) { toast(t); } }
async function activer() {
  const code = $('#lic_code').value.trim(); if (!code) return toast('Saisissez le code reçu');
  try { const r = await api('/api/licence', { code }); CFG.licence = r.licence; save(); toast(`Coach Examen activé pour ${r.months} mois`, 4000); ST.page = 'adash'; render(); }
  catch (e) { toast(e.message, 4500); }
}
P.reseau = () => {
  if (!ST.net) { api('/api/netinfo').then(r => { ST.net = r; render(); }).catch(e => { ST.net = { addresses: [], err: e.message }; render(); }); return '<div class="card">Recherche des adresses réseau…</div>'; }
  const n = ST.net; ST.net = null;
  return `<div class="card" style="margin-bottom:12px"><h3>Connecter les téléphones des enseignants</h3>
   <ol class="small" style="line-height:1.9;margin:0;padding-left:18px"><li>Le téléphone doit être connecté au <b>même Wi-Fi</b> que cet ordinateur (pas besoin d’Internet).</li><li>Scannez le code ci-dessous avec l’appareil photo, ou tapez l’adresse dans Chrome.</li><li>L’enseignant se connecte avec son identifiant, puis Chrome ⋮ → <b>« Ajouter à l’écran d’accueil »</b> pour avoir l’icône Coach Examen.</li><li>Laissez Coach Examen ouvert sur cet ordinateur pendant les heures de cours : c’est lui qui reçoit les saisies.</li></ol></div>
   ${n.addresses.length ? `<div class="qrs">${n.addresses.map(a => `<div class="q">${a.qr ? `<img src="${a.qr}" alt="">` : ''}<div class="code" style="font-size:16px">${esc(a.url)}</div><div class="small muted">${esc(a.name)}</div></div>`).join('')}</div>` : `<div class="notif warn"><i class=ic-alert></i><div><b>Aucun réseau détecté</b><small>Connectez cet ordinateur au Wi-Fi ou au routeur de l’établissement, puis revenez sur cette page.${n.err ? ' (' + esc(n.err) + ')' : ''}</small></div></div>`}
   <div class="card" style="margin-top:12px"><h3>Autres ordinateurs de l’établissement</h3><p class="small muted">Le secrétariat ou la censure peuvent aussi travailler depuis un autre ordinateur du même réseau : ouvrir l’adresse ci-dessus dans Google Chrome ou Edge. Au premier lancement, si Windows demande l’autorisation du pare-feu, cliquez sur « Autoriser l’accès ».</p><button class="btn ghost sm" onclick="render()"><i class=ic-refresh></i> Actualiser</button></div>`;
};

/* =========================================================
   DONNÉES DE DÉMONSTRATION
   ========================================================= */
async function seedDemo() {
  const D = {}; COLS.forEach(c => D[c] = []); const t = Date.now() - 864e5;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = (c, o) => { o.id = o.id || uid(); o.updatedAt = t; o.createdAt = t; D[c].push(o); return o; };
  const E1 = R('etabs', { periodesOuvertes: [1], nom: 'Lycée Moderne Les Lauriers', ville: 'Abidjan – Cocody', drena: 'Abidjan 1', tel: '27 22 00 00 00', contact: 'M. KONAN – 07 00 00 00 00', codeEtab: '123456', formule: 'Annuelle', finAbonnement: '2027-09-30', actif: true, paiements: [{ id: uid(), montant: 50000, date: '2026-09-30', mode: 'Wave', ref: 'DEMO-001', debut: '2026-09-30', fin: '2027-09-30', validePar: 'Administrateur Général', valideLe: Date.now() }], ...ETAB_DEF });
  R('etabs', { nom: 'Collège Saint-Michel', ville: 'Bouaké', drena: 'Bouaké 1', formule: 'Essai', finAbonnement: '2026-12-27', actif: true, ...ETAB_DEF });
  const eid = E1.id;
  R('users', { role: 'super', nom: 'ADMINISTRATEUR', prenoms: 'Général', login: 'superadmin', pwd: await pwHash('superadmin', 'demo123'), actif: true });
  const adm = R('users', { role: 'admin', etabId: eid, civ: 'M.', nom: 'KONAN', prenoms: 'Jean-Baptiste', fonction: 'Directeur des études', login: 'admin', pwd: await pwHash('admin', 'demo123'), actif: true });
  const PROFS = [['prof', 'M.', 'KOUAMÉ', 'Serge', 'Physique-Chimie'], ['maths', 'Mme', 'BAMBA', 'Aïcha', 'Mathématiques'], ['francais', 'M.', 'YAO', 'Arsène', 'Français'], ['anglais', 'Mme', 'DIABATÉ', 'Mariam', 'Anglais'], ['svt', 'M.', 'OUATTARA', 'Ibrahim', 'SVT'], ['hg', 'Mme', 'AKA', 'Prisca', 'Histoire-Géographie'], ['philo', 'M.', 'GNAHORÉ', 'Hervé', 'Philosophie'], ['eps', 'M.', 'DOSSO', 'Moussa', 'EPS']];
  const MATS = [['Conduite', 'COND', 1], ['Orthographe', 'ORTH', 1], ['Expression écrite', 'EXPR', 1], ['Français', 'FR', 3], ['Mathématiques', 'MATH', 3], ['Anglais', 'ANG', 2], ['Histoire-Géographie', 'HG', 2], ['Physique-Chimie', 'PC', 2], ['SVT', 'SVT', 2], ['EDHC', 'EDHC', 1], ['EPS', 'EPS', 1], ['Philosophie', 'PHILO', 2]];
  const mat = {}; MATS.forEach(([n, c, k]) => mat[n] = R('matieres', { etabId: eid, nom: n, code: c, coef: k }));
  const prof = {}; for (const [l, civ, nom, pre, m] of PROFS) prof[m] = R('users', { role: 'prof', etabId: eid, civ, nom, prenoms: pre, login: l, tel: '07 ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89), pwd: await pwHash(l, 'demo123'), actif: true });
  const CL = [['4ème 1', '4ème', '', '4'], ['3ème 2', '3ème', '', '7'], ['2nde C', '2nde', 'C', '12'], ['Tle D', 'Tle', 'D', '15']];
  const COEF = { '4ème': { 'Orthographe': 1, 'Expression écrite': 1, 'Français': 3, 'Mathématiques': 3, 'Anglais': 2, 'Histoire-Géographie': 2, 'Physique-Chimie': 2, 'SVT': 2, 'EDHC': 1, 'EPS': 1, 'Conduite': 1 }, '3ème': { 'Orthographe': 1, 'Expression écrite': 1, 'Français': 3, 'Mathématiques': 3, 'Anglais': 2, 'Histoire-Géographie': 2, 'Physique-Chimie': 2, 'SVT': 2, 'EDHC': 1, 'EPS': 1, 'Conduite': 1 }, '2nde': { 'Français': 3, 'Mathématiques': 5, 'Anglais': 2, 'Histoire-Géographie': 2, 'Physique-Chimie': 4, 'SVT': 2, 'EDHC': 1, 'EPS': 1, 'Conduite': 1 }, 'Tle': { 'Français': 3, 'Mathématiques': 4, 'Anglais': 2, 'Histoire-Géographie': 2, 'Physique-Chimie': 4, 'SVT': 4, 'Philosophie': 2, 'EPS': 1, 'Conduite': 1 } };
  const NOMS = ['KOUASSI', 'KOFFI', 'YAO', 'KONAN', 'KOUADIO', "N'GUESSAN", 'TRAORÉ', 'COULIBALY', 'OUATTARA', 'BAMBA', 'KONÉ', 'DIABATÉ', 'TOURÉ', 'AKA', 'ASSI', 'BROU', 'KACOU', 'TANOH', 'EHUI', 'FOFANA', 'SILUÉ', 'ZADI', 'DOUMBIA', 'SANOGO', 'KRA', 'AMANI', 'GBANÉ', 'LOBA', 'ADOU', 'BOKA'];
  const PG = ['Yves', 'Serge', 'Arsène', 'Junior', 'Ismaël', 'Moussa', 'Ange', 'Fabrice', 'Hervé', 'Jean-Marc', 'Ibrahim', 'Christian', 'Kader', 'Wilfried', 'Désiré', 'Franck'];
  const PF = ['Aya', 'Adjoua', 'Akissi', 'Mariam', 'Fatou', 'Grâce', 'Esther', 'Prisca', 'Laurette', 'Awa', 'Nadège', 'Ruth', 'Ama', 'Bintou', 'Christelle', 'Inès'];
  const classes = {}, eleves = {}, lvl = {};
  CL.forEach(([n, niv, serie, salle], ci) => {
    const c = classes[n] = R('classes', { etabId: eid, nom: n, niveau: niv, serie, salle, ppId: '' }); eleves[n] = [];
    const nb = 16 + Math.floor(rnd() * 5);
    for (let i = 0; i < nb; i++) { const f = rnd() < 0.48; const y = 2026 - ({ '4ème': 14, '3ème': 15, '2nde': 16, 'Tle': 18 }[niv]) - Math.floor(rnd() * 2); const e = R('eleves', { etabId: eid, classeId: c.id, matricule: (20 + Math.floor(rnd() * 5)) + String(Math.floor(100000 + rnd() * 899999)) + 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(rnd() * 23)], nom: NOMS[Math.floor(rnd() * NOMS.length)], prenoms: (f ? PF : PG)[Math.floor(rnd() * 16)] + (rnd() < 0.4 ? ' ' + (f ? PF : PG)[Math.floor(rnd() * 16)] : ''), sexe: f ? 'F' : 'M', naissance: y + '-' + pad(1 + Math.floor(rnd() * 12)) + '-' + pad(1 + Math.floor(rnd() * 28)), contact: '07 ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89) + ' ' + Math.floor(10 + rnd() * 89) }); eleves[n].push(e); lvl[e.id] = 6 + rnd() * 9; }
  });
  classes['3ème 2'].ppId = prof['Physique-Chimie'].id; classes['Tle D'].ppId = prof['Mathématiques'].id; classes['4ème 1'].ppId = prof['Français'].id; classes['2nde C'].ppId = prof['Anglais'].id;
  const affs = {};
  CL.forEach(([n, niv]) => Object.entries(COEF[niv]).forEach(([m, k]) => { let p = prof[m]; if (m === 'EDHC') p = prof['Histoire-Géographie']; if (m === 'Orthographe' || m === 'Expression écrite') p = prof['Français']; if (m === 'Physique-Chimie' && n === '4ème 1') p = null; affs[n + '|' + m] = R('affs', { etabId: eid, classeId: classes[n].id, matiereId: mat[m].id, coef: k, profId: p ? p.id : '' }); }));
  // dates passées (jours ouvrés)
  const pastDays = (n) => { const out = []; const d = new Date(); while (out.length < n) { d.setDate(d.getDate() - 1); if (d.getDay() > 0 && d.getDay() < 6) out.push(isoD(d)); } return out.reverse(); };
  const days = pastDays(45);
  // notes
  Object.entries(affs).forEach(([key, a]) => {
    if (!a.profId) return; const [cn, m] = key.split('|'); const els = eleves[cn];
    const plan = m === 'EPS' ? [['devoir', 'Évaluation pratique', 20]] : [['interro', 'Interrogation n°1', 10], ['devoir', 'Devoir n°1', 20], ['interro', 'Interrogation n°2', 10], ['compo', 'Composition du 1er trimestre', 20]];
    plan.forEach(([type, titre, bar], i) => { const notes = {}; els.forEach(e => { if (rnd() < 0.04) return; let v = (lvl[e.id] + (rnd() - 0.5) * 6 + (m === 'EPS' ? 3 : 0)) * bar / 20; v = Math.max(0, Math.min(bar, Math.round(v * 4) / 4)); notes[e.id] = v; }); R('evals', { etabId: eid, affId: a.id, type, titre, date: days[Math.min(days.length - 1, 4 + i * 11 + Math.floor(rnd() * 3))], bareme: bar, periode: 1, notes }); });
  });
  // emploi du temps
  const SL = [['07:30', '09:30'], ['09:45', '11:45'], ['12:00', '13:00'], ['14:30', '16:30'], ['16:30', '17:30']];
  const busy = {};
  const place = (a, nb, salle) => { const p = a.profId || 'x' + a.id; let tries = 0, done = 0; while (done < nb && tries < 200) { tries++; const j = Math.floor(rnd() * 5), s = Math.floor(rnd() * 5); const kc = a.classeId + j + s, kp = p + j + s; if (busy[kc] || busy[kp]) continue; busy[kc] = busy[kp] = 1; R('edt', { etabId: eid, affId: a.id, jour: j, hd: SL[s][0], hf: SL[s][1], salle }); done++; } };
  const pcSlots = [['Tle D', 0, 0], ['2nde C', 1, 1], ['3ème 2', 2, 0], ['Tle D', 3, 3], ['2nde C', 4, 0], ['3ème 2', 4, 1]];
  pcSlots.forEach(([cn, j, s]) => { const a = affs[cn + '|Physique-Chimie']; busy[a.classeId + j + s] = busy[a.profId + j + s] = 1; R('edt', { etabId: eid, affId: a.id, jour: j, hd: SL[s][0], hf: SL[s][1], salle: cn === 'Tle D' ? 'Labo PC' : classes[cn].salle }); });
  Object.entries(affs).forEach(([key, a]) => { const [cn, m] = key.split('|'); if (m === 'Physique-Chimie' && cn !== '4ème 1') return; const k = +a.coef; place(a, k >= 4 ? 3 : k >= 2 ? 2 : 1, classes[cn].salle); });
  // appels du prof PC
  const pcAffs = ['3ème 2', '2nde C', 'Tle D'].map(cn => affs[cn + '|Physique-Chimie']);
  const edtPc = D.edt.filter(s => pcAffs.some(a => a.id === s.affId));
  days.slice(-20).forEach(ds => { const j = (new Date(ds + 'T00:00').getDay() + 6) % 7; edtPc.filter(s => +s.jour === j).forEach(s => { const a = pcAffs.find(x => x.id === s.affId); const cn = classe ? Object.keys(classes).find(k => classes[k].id === a.classeId) : ''; const st = {}; eleves[cn].forEach(e => { const r = rnd(); if (r < 0.05) st[e.id] = { s: 'A', motif: '' }; else if (r < 0.07) st[e.id] = { s: 'AJ', motif: rnd() < 0.5 ? 'Maladie' : 'Raison familiale' }; else if (r < 0.1) st[e.id] = { s: 'R', motif: '' }; }); R('appels', { etabId: eid, affId: a.id, classeId: a.classeId, date: ds, hd: s.hd, hf: s.hf, periode: 1, statuts: st }); }); });
  // progressions PC
  const PROG = {
    'Tle D': [['Mécanique', ['Cinématique du point', 'Mouvement du centre d’inertie d’un solide', 'Mouvements dans les champs de pesanteur et électrostatique', 'Oscillations mécaniques libres']], ['Électromagnétisme', ['Champ magnétique', 'Loi de Laplace', 'Induction électromagnétique', 'Oscillations électriques libres', 'Circuit RLC série en régime sinusoïdal forcé']], ['Chimie', ['Les alcools', 'Les amines', 'Acides carboxyliques et dérivés', 'Solutions aqueuses et pH', 'Acides et bases faibles', 'Dosages acido-basiques']]],
    '2nde C': [['Mécanique', ['Le mouvement', 'Les forces', 'Équilibre d’un solide soumis à deux forces', 'Équilibre d’un solide soumis à trois forces']], ['Électricité', ['Le courant électrique', 'La tension électrique', 'Dipôles passifs', 'Dipôles actifs']], ['Chimie', ['L’atome', 'Les ions', 'Classification périodique des éléments', 'La mole', 'Les réactions chimiques']]],
    '3ème 2': [['Physique', ['Les lentilles', 'Le poids et la masse', 'Travail et puissance mécaniques', 'Énergie électrique', 'L’électrolyse']], ['Chimie', ['Les hydrocarbures', 'Oxydation des métaux', 'Solutions acides et basiques']]]
  };
  const doneN = { 'Tle D': 6, '2nde C': 5, '3ème 2': 4 };
  Object.entries(PROG).forEach(([cn, chs]) => { const a = affs[cn + '|Physique-Chimie']; let o = 0; chs.forEach(([ch, ls]) => ls.forEach(l => { o++; const etat = o <= doneN[cn] ? 'fait' : o === doneN[cn] + 1 ? 'cours' : 'todo'; R('lecons', { etabId: eid, affId: a.id, chapitre: ch, titre: l, etat, ordre: o, faitLe: etat === 'fait' ? days[Math.min(days.length - 1, o * 6)] : '' }); })); });
  // cahier de textes PC (séances passées, sauf la dernière pour déclencher un rappel)
  const apsPc = D.appels.slice(0, -2);
  apsPc.slice(-9).forEach((p, i) => { const l = D.lecons.filter(x => x.affId === p.affId); const le = l[Math.min(l.length - 1, i % 6)]; R('cahier', { etabId: eid, affId: p.affId, classeId: p.classeId, date: p.date, hd: p.hd, hf: p.hf, chapitre: le.chapitre, lecon: le.titre, contenu: 'Rappels du cours précédent.\nIntroduction et activité de découverte.\nDéfinitions et propriétés essentielles, schémas au tableau.', exercices: 'Exercices d’application n°' + (1 + i % 4) + ' et ' + (2 + i % 4) + ' du manuel.', travail: 'Apprendre le cours et faire les exercices ' + (5 + i % 3) + ' et ' + (6 + i % 3) + '.', obs: '', visa: i < 4 ? { by: nomU(adm), at: t, remarque: '' } : null }); });
  R('notifs', { etabId: eid, to: 'profs', titre: 'Bienvenue sur Coach Examen', msg: 'Les registres papier sont remplacés par Coach Examen pour cette année. Pensez à faire l’appel à chaque cours et à remplir votre cahier de textes.', kind: 'info', at: t, auteur: nomU(adm) });
  R('notifs', { etabId: eid, to: 'profs', titre: 'Saisie des notes du 1er trimestre', msg: 'Les notes de composition doivent être saisies avant le conseil de classe.', kind: 'info', at: t + 3600e3, auteur: nomU(adm) });
  D.eleves.forEach((e, i) => { e.nationalite = rnd() < 0.9 ? 'IV' : 'BF'; e.redoublant = rnd() < 0.12 ? 'Red' : 'NRed'; e.statut = rnd() < 0.35 ? 'AFF' : 'NAFF'; const c = D.classes.find(x => x.id === e.classeId); e.lv2 = c && ['4ème', '3ème', '2nde', '1ère', 'Tle'].includes(c.niveau) ? (rnd() < 0.6 ? 'ESP' : 'ALL') : ''; });
  DB = D; PEND = {}; CFG.mode = 'demo';
  // mises en ligne de démonstration : la plupart récupérées, une à récupérer, une correction en attente
  const RE = (c, o) => { o.id = o.id || uid(); o.updatedAt = t; o.createdAt = t; DB[c].push(o); return o; };
  Object.entries(affs).forEach(([key, a]) => {
    const [cn0, m0] = key.split('|');
    if (m0 === 'Conduite') { const notes = {}; eleves[cn0].forEach(e => notes[e.id] = Math.round((13 + rnd() * 5) * 4) / 4); RE('officiel', { id: offId(a.id, 1), etabId: eid, affId: a.id, periode: 1, notes, source: 'administration', recupereLe: t, recuperePar: nomU(adm) }); return; }
    if (!a.profId) return; const [cn, m] = key.split('|');
    const data = {}; eleves[cn].forEach(e => { const v = moyCalc(a.id, e.id, 1); if (v != null) data[e.id] = Math.round(v * 100) / 100; });
    const pc = m === 'Physique-Chimie';
    const base = { etabId: eid, affId: a.id, classeId: a.classeId, matiereId: a.matiereId, periode: 1, profId: a.profId, data, nb: Object.keys(data).length, total: eleves[cn].length, at: t - 2 * 864e5 };
    if (pc && cn === '3ème 2') { RE('envois', { ...base, version: 1, statut: 'envoye' }); return; }
    const env = RE('envois', { ...base, version: 1, statut: 'recupere', traitePar: nomU(adm), traiteLe: t - 864e5 });
    RE('officiel', { id: offId(a.id, 1), etabId: eid, affId: a.id, periode: 1, notes: data, envoiId: env.id, version: 1, recupereLe: t - 864e5, recuperePar: nomU(adm) });
    if (pc && cn === 'Tle D') { const d2 = { ...data }; const k = Object.keys(d2)[0]; d2[k] = Math.min(20, d2[k] + 2); RE('envois', { ...base, data: d2, version: 2, statut: 'en_attente', at: t - 3600e3 }); }
  });
  save();
}

/* ---------- Démarrage ---------- */
async function boot() {
  load();
  if (location.protocol.startsWith('http')) {
    try { const r = await fetch(location.origin + '/api/ping', { method: 'POST' }); const j = await r.json(); if (j && j.app === 'MOYENPLUS') { CFG.server = location.origin; LOGIN_MODE = 'server'; if (j.desktop) { DESK = j; if (j.licence) CFG.licence = j.licence; } } } catch (e) { }
  }
  if (window.mpDesktop && !CFG.server) { CFG.server = DEFAULT_SERVER; if (!CFG.mode) LOGIN_MODE = 'server'; }
  if (DESK && DESK.setup) { CFG.mode = 'server'; save(); return pageSetup(); }
  if (!LOGIN_MODE) LOGIN_MODE = CFG.mode || 'demo';
  if (CFG.mode === 'demo' && !all('users').length) await seedDemo();
  render();
  if (SES && CFG.mode === 'server') sync();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/claude|anthropic|claudeusercontent/.test(location.host)) { try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { } }
}
boot();

/* Bouton « œil » sur toutes les cases de mot de passe (afficher / masquer) */
function oeilMdp(root) {
  (root || document).querySelectorAll('input[type=password]:not([data-oeil])').forEach(inp => {
    inp.setAttribute('data-oeil', '1');
    const w = document.createElement('span'); w.className = 'pwwrap';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pweye'; b.tabIndex = -1;
    b.title = 'Afficher le mot de passe'; b.setAttribute('aria-label', 'Afficher le mot de passe'); b.innerHTML = '<i class=ic-eye></i>';
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { const vis = inp.type === 'password'; inp.type = vis ? 'text' : 'password'; b.classList.toggle('on', vis); b.innerHTML = vis ? '<i class=ic-eyeoff></i>' : '<i class=ic-eye></i>'; b.title = vis ? 'Masquer le mot de passe' : 'Afficher le mot de passe'; b.setAttribute('aria-label', b.title); inp.focus(); };
    w.appendChild(b);
  });
}
if (typeof MutationObserver !== 'undefined') new MutationObserver(() => oeilMdp()).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', () => oeilMdp());
