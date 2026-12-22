/* =========================================================
   Coach Examen (ex-MOYENPLUS) — Serveur intégré au logiciel (réseau local de l'établissement)
   Utilisable aussi seul :  node src/server.js
   - Sert l'application (dossier public/)
   - Authentification, rôles et permissions
   - Synchronisation hors connexion (sans doublons, conflits gérés)
   - Base de données : PostgreSQL (DATABASE_URL) ou fichier JSON local
   ========================================================= */
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const os = require('os');
let SECRET = process.env.SECRET || crypto.randomBytes(32).toString('hex');
let OPTS = {};
const COLS = ['etabs', 'users', 'classes', 'matieres', 'affs', 'eleves', 'evals', 'appels', 'cahier', 'lecons', 'edt', 'notifs', 'journal', 'envois', 'officiel', 'pvs'];
const TOKEN_DAYS = 30;

/* ---------- Stockage ---------- */
class FileStore {
  constructor(file) { this.file = file; this.d = {}; this.dirty = false; }
  async init() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    try { this.d = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { this.d = {}; }
    COLS.forEach(c => this.d[c] = this.d[c] || {});
    setInterval(() => this.flush(), 2000);
    // sauvegarde quotidienne
    const backup = () => { try { if (!fs.existsSync(this.file)) return; const dir = path.join(path.dirname(this.file), 'Sauvegardes'); fs.mkdirSync(dir, { recursive: true }); const b = path.join(dir, 'moyenplus-' + new Date().toISOString().slice(0, 10) + '.json'); if (!fs.existsSync(b)) fs.copyFileSync(this.file, b); const old = fs.readdirSync(dir).filter(f => /^moyenplus-.*\.json$/.test(f)).sort(); old.slice(0, Math.max(0, old.length - 30)).forEach(f => fs.unlinkSync(path.join(dir, f))); } catch (e) { } };
    setTimeout(backup, 5000); setInterval(backup, 3600e3);
  }
  all(c) { return Object.values(this.d[c]); }
  get(c, id) { return this.d[c][id]; }
  async put(c, r) { this.d[c][r.id] = r; this.dirty = true; }
  flush() { if (!this.dirty) return; this.dirty = false; const t = this.file + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.d)); fs.renameSync(t, this.file); }
}
class PgStore {
  constructor(url) { const { Pool } = require('pg'); this.pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } }); this.d = {}; }
  async init() {
    await this.pool.query('create table if not exists mp_records (col text not null, id text not null, data jsonb not null, srv bigint not null, primary key (col, id))');
    const r = await this.pool.query('select col, data from mp_records');
    COLS.forEach(c => this.d[c] = {});
    r.rows.forEach(x => { if (this.d[x.col]) this.d[x.col][x.data.id] = x.data; });
  }
  all(c) { return Object.values(this.d[c]); }
  get(c, id) { return this.d[c][id]; }
  async put(c, r) { this.d[c][r.id] = r; await this.pool.query('insert into mp_records (col, id, data, srv) values ($1,$2,$3,$4) on conflict (col, id) do update set data = excluded.data, srv = excluded.srv', [c, r.id, r, r._srv]); }
  flush() { }
}
let store = null;

/* ---------- Sécurité ---------- */
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function hashPw(clientHash) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(String(clientHash), salt, 32).toString('hex'); }
function checkPw(clientHash, stored) {
  if (!stored || !clientHash) return false;
  const [salt, h] = stored.split(':'); const x = crypto.scryptSync(String(clientHash), salt, 32).toString('hex');
  return x.length === h.length && crypto.timingSafeEqual(Buffer.from(x), Buffer.from(h));
}
function sign(o) { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return b + '.' + crypto.createHmac('sha256', SECRET).update(b).digest('base64url'); }
function verify(t) {
  try {
    const [b, s] = String(t || '').split('.'); if (!b || !s) return null;
    const e = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
    if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
    const o = JSON.parse(Buffer.from(b, 'base64url').toString()); return o.exp > Date.now() ? o : null;
  } catch (e) { return null; }
}
let clock = Date.now();
const srvNow = () => (clock = Math.max(clock + 1, Date.now()));
const today = () => new Date().toISOString().slice(0, 10);
const clean = u => { if (!u) return u; const x = { ...u }; delete x.pwdServer; delete x.pwd; return x; };
function etabBloque(eid) {
  const e = store.get('etabs', eid); if (!e || e.deleted) return 'Établissement introuvable.';
  if (e.actif === false) return 'Votre établissement est suspendu. Contactez Coach Examen.';
  if (e.finAbonnement && e.finAbonnement < today()) return 'L’abonnement de votre établissement a expiré. Contactez Coach Examen pour le renouveler.';
  return null;
}
const lic = () => OPTS.licence;
const licPublic = () => lic() ? lic().status() : null;
const attempts = new Map();
function tooMany(key) { const now = Date.now(); const a = (attempts.get(key) || []).filter(t => now - t < 15 * 60e3); attempts.set(key, a); return a.length >= 10; }

/* ---------- Permissions ---------- */
function ctxFor(u) {
  if (u.role !== 'prof') return {};
  const affs = store.all('affs').filter(a => !a.deleted && a.profId === u.id);
  return { affIds: new Set(affs.map(a => a.id)), classIds: new Set(affs.map(a => a.classeId)) };
}
function canRead(u, c, r, ctx) {
  if (u.role === 'super') return true;
  if (c === 'etabs') return r.id === u.etabId;
  if (r.etabId !== u.etabId) return false;
  if (u.role === 'admin') { if (c === 'evals') return false; return c !== 'users' || r.role !== 'super'; } // brouillons des enseignants : invisibles tant qu'ils ne sont pas mis en ligne
  switch (c) {
    case 'classes': case 'matieres': return true;
    case 'users': return r.id === u.id || r.role === 'admin';
    case 'affs': return r.profId === u.id;
    case 'eleves': return ctx.classIds.has(r.classeId);
    case 'evals': case 'appels': case 'cahier': case 'lecons': case 'edt': return ctx.affIds.has(r.affId);
    case 'notifs': return r.to === 'profs' || r.to === u.id;
    case 'journal': return r.userId === u.id;
    case 'envois': return r.profId === u.id;
  }
  return false;
}
function periodeOuverte(etabId, per) { const e = store.get('etabs', etabId); return !!(e && Array.isArray(e.periodesOuvertes) && e.periodesOuvertes.map(Number).includes(+per)); }
function canWrite(u, c, rec, cur, ctx) {
  if (u.role === 'super') return true;
  if (c === 'etabs') return u.role === 'admin' && rec.id === u.etabId;
  if (rec.etabId !== u.etabId || (cur && cur.etabId !== u.etabId)) return false;
  if (u.role === 'admin') { if (c === 'users') return ['prof', 'admin'].includes(rec.role) && (!cur || cur.role !== 'super'); return true; }
  if ((c === 'evals' || c === 'envois') && !periodeOuverte(u.etabId, rec.periode != null ? rec.periode : cur && cur.periode)) return false; // trimestre non ouvert par l'administration
  switch (c) {
    case 'evals': case 'appels': case 'cahier': case 'lecons': return ctx.affIds.has(rec.affId) && (!cur || ctx.affIds.has(cur.affId));
    case 'journal': return rec.userId === u.id;
    case 'users': return rec.id === u.id;
    case 'envois': return !cur && rec.profId === u.id && ctx.affIds.has(rec.affId); // une mise en ligne ne se modifie pas : on en refait une
  }
  return false;
}

/* ---------- Application ---------- */
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '15mb' }));
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Referrer-Policy', 'same-origin'); if (req.path.startsWith('/api/')) { res.set('Access-Control-Allow-Origin', '*'); res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); res.set('Cache-Control', 'no-store'); if (req.method === 'OPTIONS') return res.sendStatus(204); } next(); });

function adminOnly(req, res, next) { if (!['admin', 'super'].includes(req.user.role)) return res.status(403).json({ error: 'Réservé à l’administrateur' }); next(); }
function auth(req, res, next) {
  const t = verify((req.get('Authorization') || '').replace(/^Bearer\s+/, ''));
  if (!t) return res.status(401).json({ error: 'Session expirée' });
  const u = store.get('users', t.uid);
  if (!u || u.deleted || u.actif === false) return res.status(401).json({ error: 'Compte désactivé' });
  if (u.role !== 'super') { const b = etabBloque(u.etabId); if (b) return res.status(403).json({ error: b }); }
  req.user = u; next();
}

app.post('/api/ping', (req, res) => res.json({ app: 'MOYENPLUS', time: Date.now(), desktop: !!OPTS.desktop, version: OPTS.version, setup: !store.all('users').some(u => !u.deleted), licence: licPublic(), etab: OPTS.desktop ? (e => e ? { nom: e.nom, logo: e.logo || '' } : null)(store.all('etabs').find(x => !x.deleted)) : null }));

/* Première installation : création de l'établissement et du compte administrateur */
app.post('/api/setup', async (req, res) => {
  if (store.all('users').some(u => !u.deleted)) return res.status(403).json({ error: 'Le logiciel est déjà configuré.' });
  const e = req.body.etab || {}, a = req.body.admin || {};
  const login = String(a.login || '').trim().toLowerCase();
  if (!String(e.nom || '').trim() || !login || !a.hash || !String(a.nom || '').trim()) return res.status(400).json({ error: 'Informations incomplètes.' });
  const now = Date.now(); const eid = crypto.randomUUID();
  await store.put('etabs', { id: eid, nom: String(e.nom).trim(), ville: e.ville || '', drena: e.drena || '', tel: e.tel || '', annee: e.annee || '', logo: e.logo || '', actif: true, periodeType: 'Trimestre', nbPeriodes: 3, periode: 1, calcul: 'pondere', poids: { interro: 1, devoir: 2, compo: 3 }, inactivite: 15, createdAt: now, updatedAt: now, _srv: srvNow() });
  await store.put('users', { id: crypto.randomUUID(), role: 'admin', etabId: eid, civ: a.civ || 'M.', nom: String(a.nom).trim().toUpperCase(), prenoms: a.prenoms || '', fonction: a.fonction || '', login, tel: a.tel || '', actif: true, pwdServer: hashPw(a.hash), createdAt: now, updatedAt: now, _srv: srvNow() });
  store.flush();
  res.json({ ok: true });
});

app.post('/api/licence', auth, adminOnly, (req, res) => {
  if (!lic()) return res.json({ licence: null });
  if (req.body.code) { try { const r = lic().activate(req.body.code); return res.json({ licence: r, months: r.months }); } catch (e) { return res.status(400).json({ error: e.message }); } }
  res.json({ licence: licPublic() });
});

app.post('/api/netinfo', auth, adminOnly, async (req, res) => {
  const port = OPTS.port; const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const n of list || []) {
    if (n.family !== 'IPv4' && n.family !== 4) continue; if (n.internal) continue;
    const url = 'http://' + n.address + ':' + port; let qr = '';
    try { qr = await require('qrcode').toDataURL(url, { margin: 1, width: 220 }); } catch (e) { }
    out.push({ name, address: n.address, url, qr });
  }
  res.json({ port, addresses: out });
});

app.post('/api/login', (req, res) => {
  const login = String(req.body.login || '').trim().toLowerCase(); const hash = String(req.body.hash || '');
  const key = req.ip + '|' + login;
  if (tooMany(key)) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' });
  const u = store.all('users').find(x => !x.deleted && String(x.login || '').toLowerCase() === login);
  if (!u || !checkPw(hash, u.pwdServer)) { attempts.get(key).push(Date.now()); return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' }); }
  if (u.actif === false) return res.status(403).json({ error: 'Ce compte est désactivé.' });
  if (u.role !== 'super') { const b = etabBloque(u.etabId); if (b) return res.status(403).json({ error: b }); }
  attempts.delete(key);
  if (lic() && !lic().ok() && !['admin', 'super'].includes(u.role)) return res.status(403).json({ error: (licPublic().message || 'Licence expirée.') + ' Contactez l’administration de l’établissement.' });
  res.json({ token: sign({ uid: u.id, exp: Date.now() + TOKEN_DAYS * 864e5 }), user: clean(u), serverTime: clock, licence: licPublic() });
});

app.post('/api/sync', auth, async (req, res) => {
  try {
    const u = req.user; const since = +req.body.since || 0; let changes = req.body.changes || {};
    if (lic() && !lic().ok()) { if (!['admin', 'super'].includes(u.role)) return res.status(403).json({ error: licPublic().message || 'Licence expirée.' }); changes = {}; }
    let ctx = ctxFor(u); const rejected = []; const force = {};
    const addForce = (c, id) => { (force[c] = force[c] || new Set()).add(id); };
    for (const c of COLS) {
      const arr = Array.isArray(changes[c]) ? changes[c] : [];
      for (const raw of arr) {
        if (!raw || typeof raw.id !== 'string' || raw.id.length > 64) continue;
        const cur = store.get(c, raw.id);
        if (!canWrite(u, c, raw, cur, ctx)) { rejected.push({ c, id: raw.id }); if (cur) addForce(c, raw.id); continue; }
        if (cur && (+cur.updatedAt || 0) > (+raw.updatedAt || 0)) { addForce(c, raw.id); continue; } // le serveur a plus récent : on renvoie sa version
        let r = { ...raw };
        delete r._srv;
        if (c === 'users') {
          if (r.login) {
            const l = String(r.login).toLowerCase();
            if (store.all('users').some(x => x.id !== r.id && !x.deleted && String(x.login || '').toLowerCase() === l)) { rejected.push({ c, id: r.id }); if (cur) addForce(c, r.id); continue; }
          }
          const newPw = r.pwd ? hashPw(r.pwd) : null; delete r.pwd;
          if (u.role === 'prof') r = { ...cur, updatedAt: r.updatedAt, updatedBy: u.id }; // un enseignant ne peut changer que son mot de passe
          r.pwdServer = newPw || (cur && cur.pwdServer) || null;
          if (u.role !== 'super' && cur && cur.role === 'super') { rejected.push({ c, id: r.id }); continue; }
        }
        if (c === 'etabs' && u.role === 'admin' && cur) { r.actif = cur.actif; r.finAbonnement = cur.finAbonnement; r.formule = cur.formule; r.paiements = cur.paiements || []; }
        if (c === 'cahier' && u.role === 'prof') r.visa = cur ? cur.visa || null : null;
        if (c === 'envois' && !cur && u.role === 'prof') {
          // règle de réception : après récupération par l'administration, tout nouvel envoi reste en attente
          const prev = store.all('envois').filter(x => !x.deleted && x.affId === r.affId && +x.periode === +r.periode && x.id !== r.id);
          if (prev.some(x => x.statut === 'recupere')) r.statut = 'en_attente';
          else { r.statut = 'envoye'; for (const x of prev.filter(x => x.statut === 'envoye')) { await store.put('envois', { ...x, statut: 'remplace', updatedAt: Date.now(), _srv: srvNow() }); addForce('envois', x.id); } }
          r.version = Math.max(+r.version || 1, ...prev.map(x => +x.version || 0).map(v => v + 1));
          r.recuLe = Date.now(); delete r.traitePar; delete r.traiteLe; delete r.motif;
        }
        r._srv = srvNow();
        await store.put(c, r);
      }
      if (c === 'affs') ctx = ctxFor(u);
    }
    const records = {};
    for (const c of COLS) {
      const f = force[c] || new Set();
      const list = store.all(c).filter(r => ((r._srv || 0) > since || f.has(r.id)) && canRead(u, c, r, ctx));
      if (list.length) records[c] = c === 'users' ? list.map(clean) : list;
    }
    res.json({ serverTime: clock, records, rejected, licence: licPublic() });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erreur serveur' }); }
});

app.get('/api/backup', (req, res) => {
  const t = verify(String(req.query.token || '').trim() || (req.get('Authorization') || '').replace(/^Bearer\s+/, ''));
  const u = t && store.get('users', t.uid);
  if (!u || u.role !== 'super') return res.status(401).json({ error: 'Réservé au super administrateur' });
  const out = { app: 'MOYENPLUS', date: new Date().toISOString(), data: {} };
  COLS.forEach(c => out.data[c] = store.all(c).map(r => c === 'users' ? clean(r) : r));
  res.set('Content-Disposition', 'attachment; filename="moyenplus-backup-' + today() + '.json"');
  res.json(out);
});

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'], setHeaders: (res, p) => { if (/sw\.js$|index\.html$/.test(p)) res.set('Cache-Control', 'no-cache'); } }));

/* ---------- Démarrage ---------- */
function listen(port, host, tries) {
  return new Promise((ok, ko) => {
    const srv = app.listen(port, host, () => ok({ srv, port }));
    srv.on('error', e => { if (e.code === 'EADDRINUSE' && tries > 0) ok(listen(port + 1, host, tries - 1)); else ko(e); });
  });
}
async function start(opts = {}) {
  OPTS = opts; if (opts.secret) SECRET = opts.secret;
  store = opts.databaseUrl ? new PgStore(opts.databaseUrl) : new FileStore(opts.dataFile || path.join(__dirname, 'data', 'moyenplus.json'));
  await store.init();
  if (!opts.desktop && !store.all('users').some(u => u.role === 'super' && !u.deleted)) {
    const login = (process.env.SUPERADMIN_LOGIN || 'superadmin').toLowerCase();
    const pw = process.env.SUPERADMIN_PASSWORD || 'ChangezMoi2026';
    const now = Date.now();
    await store.put('users', { id: crypto.randomUUID(), role: 'super', nom: 'ADMINISTRATEUR', prenoms: 'Général', login, actif: true, pwdServer: hashPw(sha(login + '|' + pw)), createdAt: now, updatedAt: now, _srv: srvNow() });
    console.log(`Super administrateur créé : identifiant « ${login} »`);
  }
  clock = Math.max(clock, ...COLS.flatMap(c => store.all(c).map(r => r._srv || 0)));
  const r = await listen(+opts.port || 3210, opts.host || '0.0.0.0', 10);
  OPTS.port = r.port;
  return { port: r.port, server: r.srv, flush: () => store.flush() };
}
module.exports = { start };
if (require.main === module) {
  start({ port: process.env.PORT || 3210, dataFile: process.env.DATA_FILE, databaseUrl: process.env.DATABASE_URL, secret: process.env.SECRET, desktop: !!process.env.DESKTOP }).then(r => {
    console.log('Coach Examen en ligne sur le port ' + r.port);
    const stop = () => { try { r.flush(); } catch (e) { } process.exit(0); };
    process.on('SIGTERM', stop); process.on('SIGINT', stop);
  });
}
