/**
 * Brigade Hub backend: Google Sheet + Apps Script.
 * Paste into Extensions > Apps Script of the sheet that will hold your data. See SETUP-GOOGLE.md.
 * Data lives in a "Data" tab. PINs are checked here, on the server, and only hashes are stored.
 */
var CH = 6, CHUNK = 45000, TTL = 21600, MAXFAIL = 5, LOCKSEC = 900;
var PERMS = { config: 'admin', checklists: 'admin', checks: 'member', defects: 'member', events: 'member', attendance: 'member' }; // minimum role to write
var RANK = { member: 1, admin: 2 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Brigade Hub')
    .addItem('Set admin PIN', 'setAdminPin').addItem('Set member PIN', 'setMemberPin')
    .addItem('Unlock logins', 'unlock').addItem('Install daily reminders', 'installTriggers')
    .addItem('Show web app address', 'showUrl').addToUi();
}
function props_() { return PropertiesService.getScriptProperties(); }
function hashPin_(pin) {
  var salt = props_().getProperty('salt');
  if (!salt) { salt = Utilities.getUuid(); props_().setProperty('salt', salt); }
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin));
}
function setPin_(role) {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Set ' + role + ' PIN', 'Use 6 or more characters. Numbers are fine; a passphrase is stronger.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var p = r.getResponseText().trim();
  if (p.length < 6) { ui.alert('Too short. Use at least 6 characters.'); return; }
  props_().setProperty('pin_' + role, hashPin_(p));
  ui.alert('The ' + role + ' PIN is saved.');
}
function setAdminPin() { setPin_('admin'); }
function setMemberPin() { setPin_('member'); }
function unlock() { var c = CacheService.getScriptCache(); c.remove('fails'); c.remove('lock'); SpreadsheetApp.getUi().alert('Logins unlocked.'); }
function showUrl() {
  var u = ScriptApp.getService().getUrl();
  SpreadsheetApp.getUi().alert(u ? 'Web app address:\n' + u : 'Not deployed yet. Use Deploy > New deployment > Web app.');
}
function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyDigest') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyDigest').timeBased().everyDays(1).atHour(7).create();
  SpreadsheetApp.getUi().alert('Daily reminders installed (about 7am, in this project\'s time zone).');
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return out_(pub_()); }
function doPost(e) {
  var q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return out_({ error: 'Bad request' }); }
  try { return out_(handle_(q)); } catch (err) { return out_({ error: String(err.message || err) }); }
}
function pub_() {
  var p = props_().getProperty('pub');
  return Object.assign({ ok: true, setup: !!props_().getProperty('pin_admin') }, p ? JSON.parse(p) : {});
}
function handle_(q) {
  if (q.action === 'ping') return pub_();
  if (q.action === 'login') return login_(q.pin);
  if (q.action === 'logout') { CacheService.getScriptCache().remove('tok:' + q.token); return { ok: true }; }
  var role = CacheService.getScriptCache().get('tok:' + q.token);
  if (!role) return { error: 'auth' };
  var c = String(q.c || ''), id = String(q.id || '');
  if (!/^[a-z_]{1,30}$/.test(c) || (q.action !== 'list' && q.action !== 'putmany' && !/^[\w.\-]{1,60}$/.test(id))) return { error: 'Bad request' };
  switch (q.action) {
    case 'get': return { doc: get_(c, id) };
    case 'list': return { docs: list_(c, q.slim) };
    case 'put': need_(role, PERMS[c] || 'admin'); return put_(c, id, q.doc);
    case 'putmany': need_(role, PERMS[c] || 'admin'); return putMany_(c, q.docs);
    case 'delete': need_(role, 'admin'); del_(c, id); return { ok: true };
  }
  return { error: 'Unknown action' };
}
function need_(role, min) { if (RANK[role] < RANK[min]) throw new Error('You do not have permission to do that.'); }

function login_(pin) {
  var ch = CacheService.getScriptCache(), p = props_();
  if (ch.get('lock')) return { error: 'Too many wrong attempts. Try again in 15 minutes.' };
  if (!p.getProperty('pin_admin')) return { error: 'Setup is not finished. The sheet owner needs to set the admin PIN from the Brigade Hub menu.' };
  var h = hashPin_(String(pin || '').trim());
  var role = h === p.getProperty('pin_admin') ? 'admin' : (p.getProperty('pin_member') && h === p.getProperty('pin_member')) ? 'member' : '';
  if (!role) {
    var n = +(ch.get('fails') || 0) + 1;
    ch.put('fails', String(n), LOCKSEC);
    if (n >= MAXFAIL) ch.put('lock', '1', LOCKSEC);
    return { error: 'That PIN is not right.' };
  }
  ch.remove('fails');
  var t = Utilities.getUuid() + Utilities.getUuid();
  ch.put('tok:' + t, role, TTL);
  return { role: role, token: t };
}

// Records are JSON split across up to CH cells (a cell holds 50,000 characters). The sheet is plain text so nothing is read as a formula.
function sh_() {
  var ss = SpreadsheetApp.getActive(), s = ss.getSheetByName('Data');
  if (!s) {
    s = ss.insertSheet('Data');
    s.getRange(1, 1, 1, 3 + CH).setValues([['collection', 'id', 'updated'].concat(Array.apply(null, Array(CH)).map(function (_, i) { return 'json' + (i + 1); }))]);
    s.getRange(1, 1, s.getMaxRows(), 3 + CH).setNumberFormat('@');
    s.setFrozenRows(1);
  }
  return s;
}
function all_() { var s = sh_(), n = s.getLastRow(); return n < 2 ? [] : s.getRange(2, 1, n - 1, 3 + CH).getValues(); }
function parse_(r) { return JSON.parse(r.slice(3).join('')); }
function get_(c, id) { var r = all_().filter(function (x) { return x[0] === c && x[1] === id; })[0]; return r ? parse_(r) : null; }
function list_(c, slim) {
  return all_().filter(function (x) { return x[0] === c; }).map(function (r) {
    var d = parse_(r); if (slim && c === 'checks') { delete d.snapshot; delete d.results; } return d;
  });
}
function put_(c, id, doc) {
  var js = JSON.stringify(doc);
  if (js.length > CH * CHUNK) throw new Error('That record is too large to save.');
  var parts = []; for (var k = 0; k < CH; k++) parts.push(js.slice(k * CHUNK, (k + 1) * CHUNK));
  var isNew;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var s = sh_(), v = all_(), i = v.findIndex(function (x) { return x[0] === c && x[1] === id; });
    var row = [c, id, new Date().toISOString()].concat(parts);
    isNew = i < 0;
    if (isNew) { var nr = s.getLastRow() + 1; if (nr > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 50); s.getRange(nr, 1, 1, 3 + CH).setNumberFormat('@').setValues([row]); } else s.getRange(i + 2, 1, 1, 3 + CH).setValues([row]);
  } finally { lock.releaseLock(); }
  if (c === 'config' && id === 'brigade') props_().setProperty('pub', JSON.stringify({ name: doc.name, primary: doc.brand && doc.brand.primary, accent: doc.brand && doc.brand.accent }));
  if (c === 'defects' && isNew && doc.status === 'open') { try { notify_(doc); } catch (e) {} }
  return { ok: true };
}
function putMany_(c, docs) {
  if (!Array.isArray(docs) || docs.length > 60) throw new Error('Too many records in one request.');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var s = sh_(), v = all_(), idx = {}, add = [];
    v.forEach(function (r, i) { if (r[0] === c) idx[r[1]] = i; });
    docs.forEach(function (d) {
      if (!d || !/^[\w.\-]{1,60}$/.test(String(d.id))) throw new Error('Bad record id.');
      var js = JSON.stringify(d); if (js.length > CH * CHUNK) throw new Error('A record is too large to save.');
      var parts = []; for (var k = 0; k < CH; k++) parts.push(js.slice(k * CHUNK, (k + 1) * CHUNK));
      var row = [c, String(d.id), new Date().toISOString()].concat(parts);
      if (idx[d.id] >= 0) v[idx[d.id]] = row; else if (idx[d.id] === undefined) { idx[d.id] = -1; add.push(row); }
    });
    if (v.length) s.getRange(2, 1, v.length, 3 + CH).setValues(v);
    if (add.length) {
      var start = v.length + 2, need = start + add.length - 1;
      if (need > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), need - s.getMaxRows() + 50);
      s.getRange(start, 1, add.length, 3 + CH).setNumberFormat('@').setValues(add);
    }
  } finally { lock.releaseLock(); }
  return { ok: true, n: docs.length };
}
function del_(c, id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var v = all_(), i = v.findIndex(function (x) { return x[0] === c && x[1] === id; }); if (i >= 0) sh_().deleteRow(i + 2); } finally { lock.releaseLock(); }
}

function emailsFor_(cfg, ids) {
  var o = {}; (cfg.roles || []).forEach(function (r) { if (ids.indexOf(r.id) >= 0) (r.emails || []).forEach(function (e) { o[e] = 1; }); });
  return Object.keys(o);
}
function notify_(d) {
  var cfg = get_('config', 'brigade'); if (!cfg) return;
  var to = emailsFor_(cfg, d.notify || []); if (!to.length) return;
  MailApp.sendEmail({ to: to.join(','), subject: '[' + cfg.name + '] Defect: ' + d.callsign + ' - ' + d.item,
    body: d.callsign + ': ' + d.item + '\n' + d.reason + '\nPage: ' + d.p + (d.s ? ', ' + d.s : '') + '\nChecklist: ' + d.checklist + '\nReported by ' + (d.openedBy || 'unknown') + '\n\nOpen the Brigade Hub to acknowledge or resolve it.' });
}
function dailyDigest() {
  var cfg = get_('config', 'brigade'); if (!cfg) return;
  var open = list_('defects').filter(function (d) { return d.status !== 'resolved'; }); if (!open.length) return;
  var ids = []; open.forEach(function (d) { ids = ids.concat(d.notify || []); });
  var to = emailsFor_(cfg, ids); if (!to.length) return;
  MailApp.sendEmail({ to: to.join(','), subject: '[' + cfg.name + '] ' + open.length + ' open defect(s)',
    body: open.map(function (d) { return '- ' + d.callsign + ': ' + d.item + ' (' + d.status + ', opened ' + String(d.openedAt).slice(0, 10) + ')'; }).join('\n') + '\n\nOpen the Brigade Hub to update them.' });
}

// Fallback if the sheet menu will not appear: type a PIN below, choose this function in the editor, press Run, then delete the PIN text again.
function setAdminPinFromEditor() {
  var pin = 'TYPE-YOUR-PIN-HERE';
  if (pin === 'TYPE-YOUR-PIN-HERE' || pin.length < 6) throw new Error('Type your PIN into the code first (6 or more characters).');
  props_().setProperty('pin_admin', hashPin_(pin));
  Logger.log('Admin PIN saved.');
}
// Run this to see what is saved and where the web app lives.
function checkSetup() {
  var k = props_().getKeys();
  Logger.log('Saved settings: ' + (k.join(', ') || 'none'));
  Logger.log('Admin PIN set: ' + (k.indexOf('pin_admin') >= 0));
  Logger.log('Web app address: ' + (ScriptApp.getService().getUrl() || 'not deployed'));
}
