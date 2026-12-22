/* Coach Examen — Logiciel Windows (gestion pédagogique et scolaire)
   L'interface et les données sont sur l'ordinateur : on travaille sans Internet,
   et tout est envoyé au serveur en ligne dès que la connexion revient. */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
app.setPath('userData', path.join(app.getPath('appData'), 'MOYENPLUS')); // dossier de données inchangé depuis MOYENPLUS
const fs = require('fs');

if (!app.requestSingleInstanceLock()) app.quit();
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1320, height: 840, minWidth: 980, minHeight: 640, show: false,
    title: 'Coach Examen', backgroundColor: '#ffffff', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'public', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.session.on('will-download', (e, item) => { item.setSaveDialogOptions({ title: 'Enregistrer', defaultPath: path.join(app.getPath('documents'), item.getFilename()) }); });
  win.on('close', async e => {
    // prévenir si des saisies ne sont pas encore parties en ligne
    if (win.__ok) return;
    e.preventDefault();
    let n = 0; try { n = await win.webContents.executeJavaScript('typeof pendCount==="function"?pendCount():0'); } catch (x) { }
    if (n > 0) {
      const r = dialog.showMessageBoxSync(win, { type: 'info', buttons: ['Fermer quand même', 'Annuler'], defaultId: 1, cancelId: 1, title: 'Coach Examen', message: n + ' saisie(s) pas encore envoyée(s) en ligne', detail: 'Elles restent enregistrées sur cet ordinateur et seront envoyées automatiquement à la prochaine ouverture avec Internet.' });
      if (r !== 0) return;
    }
    win.__ok = true; win.close();
  });
}
ipcMain.handle('save-pdf', async (e, o = {}) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const { canceled, filePath } = await dialog.showSaveDialog(w, { title: 'Enregistrer en PDF', defaultPath: path.join(app.getPath('documents'), (o.name || 'document') + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (canceled || !filePath) return null;
  const data = await e.sender.printToPDF({ pageSize: 'A4', landscape: !!o.landscape, printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(filePath, data); shell.openPath(filePath);
  return filePath;
});
ipcMain.handle('open-data-dir', () => shell.openPath(app.getPath('userData')));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
