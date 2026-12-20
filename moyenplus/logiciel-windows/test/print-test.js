const { app, BrowserWindow } = require('electron'); const path = require('path'); const fs = require('fs');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1300, height: 800, backgroundColor: '#ffffff' });
  await w.loadFile(path.join(__dirname, '..', 'src', 'public', 'index.html'));
  const jobs = [
    ['/tmp/b_classe.pdf', `const c=classesE().find(c=>c.nom==='3ème 2'); put('etabs',{id:etabId(),adresse:'BP 125 Abidjan 08',statut:'Privé'}); printBulletins(c.id,1)`],
    ['/tmp/b_t3.pdf', `const c=classesE().find(c=>c.nom==='Tle D'); all('officiel').filter(o=>o.periode==1&&get('affs',o.affId).classeId===c.id).forEach(o=>{[2,3].forEach(p=>put('officiel',{...o,id:offId(o.affId,p),periode:p}))}); printBulletins(c.id,3,elevesDe(c.id)[0].id)`]
  ]; put('eleves',{id:e0.id,lieuNaissance:'Daloa'}); put('etabs',{id:etabId(),adresse:'BP 125 Abidjan 08',statut:'Privé'}); printBulletins(c.id,1,e0.id)`],
    ['/tmp/b_tle.pdf', `const c=classesE().find(c=>c.nom==='Tle D'); printBulletins(c.id,1,elevesDe(c.id)[2].id)`]
  ];
  await w.webContents.executeJavaScript(`(async()=>{ CFG.mode='demo'; resetLocal(); await seedDemo(); const u=all('users').find(x=>x.login==='admin'); SES={userId:u.id}; save(); render(); window.print=()=>{}; return 1 })()`);
  for (const [out, js] of jobs) {
    try { await w.webContents.executeJavaScript(`(()=>{ ${js}; closeModal(); return 1 })()`); } catch (er) { console.log("ERREUR", out, er.message); continue; }
    const land = /landscape/.test(await w.webContents.executeJavaScript(`document.querySelector('#print style').textContent`));
    await new Promise(r => setTimeout(r, 300));
    fs.writeFileSync(out, await w.webContents.printToPDF({ pageSize: 'A4', landscape: land, printBackground: true, preferCSSPageSize: true }));
    console.log(out, land ? 'paysage' : 'portrait');
  }
  app.quit();
});
