const WHEEL_PREFIX = 'TENNIS_';
const WHEEL_EXPIRY = 30 * 24 * 60 * 60 * 1000;

function doGet(e) {
  const page = HtmlService.createTemplateFromFile('Index');
  const q = (e && e.parameter) || {};
  page.session = token_(q.r);
  page.pair = token_(q.p);
  page.admin = token_(q.a);
  return page.evaluate().setTitle('Kalėdinis teniso ratas')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function token_(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value) ? value : '';
}
function makeToken_() { return Utilities.getUuid().replace(/-/g, ''); }
function store_() { return PropertiesService.getScriptProperties(); }

function locked_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) throw new Error('Dabar sukama daugiau ratų. Pabandykite dar kartą.');
  try { return work(); } finally { lock.releaseLock(); }
}

function requestOrganizerCode(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 200 || !/^[a-z0-9._%+!-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)) {
    throw new Error('Įrašykite galiojantį el. pašto adresą.');
  }
  return locked_(() => {
    const cache = CacheService.getScriptCache();
    const hour = 'wheel-rate-' + Math.floor(Date.now() / 3600000);
    const total = Number(cache.get(hour) || 0);
    const [local, domain] = email.split('@');
    const mailbox = /^(gmail|googlemail)\.com$/.test(domain)
      ? local.split('+')[0].replace(/\./g, '') + '@gmail.com' : email;
    const cooldown = 'wheel-cooldown-' + mailbox;
    if (total >= 8 || cache.get(cooldown) || MailApp.getRemainingDailyQuota() < 5) {
      throw new Error('Kodo dabar išsiųsti negalime. Palaukite ir pabandykite dar kartą.');
    }
    const challenge = makeToken_();
    const code = String(parseInt(makeToken_().slice(0, 8), 16) % 1000000).padStart(6, '0');
    const expires = Date.now() + 600000;
    cache.put(hour, String(total + 1), 3600);
    cache.put(cooldown, '1', 90);
    cache.put('wheel-code-' + challenge, JSON.stringify({
      email, code, tries: 0, expires
    }), 600);
    MailApp.sendEmail({ to: email, name: 'Andrej Spilevoj', subject: 'Teniso turnyras: patvirtinimo kodas',
      body: 'Jūsų vienkartinis kodas: ' + code + '\n\nKodas galioja 10 minučių. Jei jo neprašėte, šį laišką galite ignoruoti.' });
    return { challenge };
  });
}
function verifyOrganizerCode(challenge, code) {
  if (!token_(challenge) || typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new Error('Įrašykite 6 skaitmenų kodą.');
  return locked_(() => {
    const cache = CacheService.getScriptCache();
    const key = 'wheel-code-' + challenge;
    const raw = cache.get(key);
    if (!raw) throw new Error('Kodas negalioja. Paprašykite naujo.');
    const data = JSON.parse(raw);
    if (data.expires <= Date.now()) {
      cache.remove(key); throw new Error('Kodas nebegalioja. Paprašykite naujo.');
    }
    if (data.code !== code) {
      data.tries++;
      if (data.tries >= 5) cache.remove(key);
      else cache.put(key, JSON.stringify(data), Math.max(1, Math.ceil((data.expires - Date.now()) / 1000)));
      throw new Error('Kodas neteisingas arba nebegalioja.');
    }
    cache.remove(key);
    const access = makeToken_();
    cache.put('wheel-verified-' + access, data.email, 1800);
    return { access };
  });
}
function createTournament(rows, access) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 32) {
    throw new Error('Įrašykite nuo 2 iki 32 porų.');
  }
  const normalized = new Set();
  const teams = rows.map(row => {
    if (!Array.isArray(row) || row.length !== 2) throw new Error('Porai reikia dviejų žaidėjų.');
    const names = row.map(v => typeof v === 'string' ? v.trim().replace(/\s+/g,' ').normalize('NFC') : '');
    if (names.some(v => !v || v.length > 40 || /[@<>]/.test(v))) {
      throw new Error('Įrašykite abu vardus (iki 40 simbolių), be el. pašto adresų.');
    }
    const identity = names.map(v => v.toLocaleLowerCase('lt')).sort().join('\u0000');
    if (normalized.has(identity)) throw new Error('Ta pati pora įrašyta daugiau nei kartą.');
    normalized.add(identity);
    return { names, key: makeToken_(), number: null };
  });
  const session = makeToken_();
  return locked_(() => {
    const cache = CacheService.getScriptCache();
    const email = token_(access) && cache.get('wheel-verified-' + access);
    if (!email) throw new Error('Pirma patvirtinkite savo el. paštą.');
    const state = { created: Date.now(), admin: makeToken_(), email, teams, notified: 0 };
    const raw = JSON.stringify(state);
    if (Utilities.newBlob(raw).getBytes().length > 7900) throw new Error('Sutrumpinkite žaidėjų vardus.');
    const store = store_();
    const props = store.getProperties();
    for (const key of Object.keys(props)) {
      if (!key.startsWith(WHEEL_PREFIX)) continue;
      const past = JSON.parse(props[key]);
      if (Date.now() - past.created >= WHEEL_EXPIRY) store.deleteProperty(key);
    }
    store.setProperty(WHEEL_PREFIX + session, raw);
    cache.remove('wheel-verified-' + access);
    sendOrganizerLink_(session, state);
    return organizerView_(session, state);
  });
}

function load_(session) {
  if (!token_(session)) throw new Error('Neteisinga arba pasibaigusi nuoroda.');
  const raw = store_().getProperty(WHEEL_PREFIX + session);
  if (!raw) throw new Error('Neteisinga arba pasibaigusi nuoroda.');
  const state = JSON.parse(raw);
  if (Date.now() - state.created >= WHEEL_EXPIRY) throw new Error('Nuoroda nebegalioja.');
  return state;
}
function findPair_(state, pair) {
  const team = token_(pair) && state.teams.find(t => t.key === pair);
  if (!team) throw new Error('Neteisinga poros nuoroda.');
  return team;
}
function pairView_(state, team) {
  return { names: team.names, count: state.teams.length, number: team.number };
}
function openPair(session, pair) {
  const state = load_(session);
  return pairView_(state, findPair_(state, pair));
}
function spinPair(session, pair) {
  return locked_(() => {
    const state = load_(session);
    const team = findPair_(state, pair);
    if (team.number === null) {
      const used = new Set(state.teams.map(t => t.number));
      const available = Array.from({length: state.teams.length}, (_, i) => i + 1).filter(n => !used.has(n));
      team.number = available[Math.floor(Math.random() * available.length)];
      team.turn = 1 + state.teams.filter(t => t.turn).length;
      store_().setProperty(WHEEL_PREFIX + session, JSON.stringify(state));
    }
    notifyPending_(session, state);
    return pairView_(state, team);
  });
}
function openOrganizer(session, admin) {
  return locked_(() => {
    const state = load_(session);
    if (!token_(admin) || admin !== state.admin) throw new Error('Neteisinga organizatoriaus nuoroda.');
    sendOrganizerLink_(session, state);
    notifyPending_(session, state);
    return organizerView_(session, state);
  });
}
function organizerUrl_(session, state) {
  return ScriptApp.getService().getUrl() + '?r=' + session + '&a=' + state.admin;
}
function organizerView_(session, state) {
  const url = ScriptApp.getService().getUrl();
  return {
    organizerUrl: organizerUrl_(session, state),
    organizerEmailSent: Boolean(state.organizerEmailSent),
    teams: state.teams.map(t => ({
      names: t.names, number: t.number, url: url + '?r=' + session + '&p=' + t.key
    }))
  };
}
function sendOrganizerLink_(session, state) {
  if (state.organizerEmailSent) return;
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return;
    const url = organizerUrl_(session, state);
    const instructions = 'Šią organizatoriaus nuorodą pasilikite sau. Poroms persiųskite tik joms skirtas nuorodas per „Messenger“. Kai visos poros ištrauks numerius, el. paštu gausite galutinę rezultatų lentelę.';
    MailApp.sendEmail({to: state.email, name:'Andrej Spilevoj', subject:'Teniso turnyras: organizatoriaus nuoroda',
      body:'Atidaryti organizatoriaus puslapį: ' + url + '\n\n' + instructions,
      htmlBody:'<div style="font:16px Arial,sans-serif;color:#14253b"><p>Čia rasite visų porų nuorodas ir jų rezultatus.</p><p><a style="color:#15476e;font-weight:bold" href="' + escapeHtml_(url) + '">Atidaryti organizatoriaus puslapį</a></p><p>' + escapeHtml_(instructions) + '</p></div>'});
    state.organizerEmailSent = true;
    store_().setProperty(WHEEL_PREFIX + session, JSON.stringify(state));
  } catch (error) {
    console.warn('Organizatoriaus nuorodos el. paštu išsiųsti nepavyko.');
  }
}
function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function notifyPending_(session, state) {
  const count = state.teams.length;
  if (state.notified >= count || !state.teams.every(t => Number.isInteger(t.number) && t.number > 0)) return;
  const results = [...state.teams].sort((a,b) => a.number-b.number);
  const textTable = 'Nr. | Pora\n' + results.map(t => t.number + ' | ' + t.names.join(' ir ')).join('\n');
  const htmlRows = results.map((t,i) => '<tr style="background:'+(i%2?'#f1f5f9':'#fff')+'"><td style="padding:10px 14px;border:1px solid #d5dee8;text-align:center;font-weight:bold;">'
    + t.number + '</td><td style="padding:10px 14px;border:1px solid #d5dee8;">' + escapeHtml_(t.names.join(' ir ')) + '</td></tr>').join('');
  const heading = 'Visos poros ištraukė numerius. Štai galutinė žaidimo eilė:';
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return;
    MailApp.sendEmail({to:state.email,name:'Andrej Spilevoj',subject:'Teniso turnyras: galutinė žaidimo eilė',
      body:heading + '\n\n' + textTable,
      htmlBody:'<div style="font:16px Arial,sans-serif;color:#14253b;"><p>'+heading+'</p><table style="border-collapse:collapse;font:16px Arial,sans-serif;"><thead><tr style="background:#14253b;color:white;"><th scope="col" style="padding:10px 14px">Nr.</th><th scope="col" style="padding:10px 14px;text-align:left">Pora</th></tr></thead><tbody>'+htmlRows+'</tbody></table></div>'});
    state.notified = count;
    store_().setProperty(WHEEL_PREFIX + session, JSON.stringify(state));
  } catch(error) {
    console.warn('Galutinė el. pašto suvestinė dar neišsiųsta.');
  }
}
function retryNotifications_() {
  locked_(() => {
    const store = store_();
    const props = store.getProperties();
    for (const key of Object.keys(props)) {
      if (!key.startsWith(WHEEL_PREFIX)) continue;
      const state = JSON.parse(props[key]);
      if (Date.now() - state.created >= WHEEL_EXPIRY) store.deleteProperty(key);
      else if (state.teams.some(t => t.turn > state.notified)) notifyPending_(key.slice(WHEEL_PREFIX.length), state);
    }
  });
}

function installNotificationRetry_() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'retryNotifications_')) {
    ScriptApp.newTrigger('retryNotifications_').timeBased().everyHours(1).create();
  }
}
