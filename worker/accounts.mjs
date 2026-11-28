const textBytes = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
const randomHex = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const sha256 = text => crypto.subtle.digest('SHA-256',textBytes.encode(text)).then(hex);
const q = (db,sql,...args) => db.prepare(sql).bind(...args);
const json = (data,status=200,extra={}) => Response.json(data,{status,headers:{'Cache-Control':'no-store',...extra}});
function problem(status,message) { throw Object.assign(new Error(message),{status}); }
async function verifier(password,salt) {
  const key=await crypto.subtle.importKey('raw',textBytes.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:textBytes.encode(salt),iterations:100000},key,256));
}
const schema=[
  'CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS attempts(bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, ratio INTEGER NOT NULL DEFAULT 0, rate INTEGER NOT NULL DEFAULT 0, mid INTEGER NOT NULL DEFAULT 0, channel TEXT NOT NULL DEFAULT \'alipay\')',
  'INSERT OR IGNORE INTO settings(id) VALUES(1)',
  'CREATE TABLE IF NOT EXISTS registration_settings(id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)))',
  'INSERT OR IGNORE INTO registration_settings VALUES(1,1)',
  'CREATE TABLE IF NOT EXISTS merchants(id INTEGER PRIMARY KEY, pid TEXT NOT NULL, secret TEXT NOT NULL, gateway TEXT NOT NULL DEFAULT \'\')',
  'CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, mid INTEGER NOT NULL, channel TEXT NOT NULL, cents INTEGER NOT NULL, points INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT(unixepoch()))',
  'CREATE INDEX IF NOT EXISTS user_orders ON orders(uid,created)',
  'CREATE TABLE IF NOT EXISTS charges(id TEXT PRIMARY KEY, uid INTEGER NOT NULL, points INTEGER NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()))',
  'CREATE INDEX IF NOT EXISTS user_charges ON charges(uid,state)'
];
export function accountName(value) {
  if (typeof value !== 'string') return null;
  const name = value.normalize('NFKC').trim().toLowerCase();
  return /^[\p{L}\d_-]{2,32}$/u.test(name) ? name : null;
}

async function setupDB(db, env) {
  await db.batch(schema.map(statement => db.prepare(statement)));
  const columns = (await db.prepare('PRAGMA table_info(merchants)').all()).results;
  if (!columns.some(column => column.name === 'gateway')) {
    await db.prepare("ALTER TABLE merchants ADD COLUMN gateway TEXT NOT NULL DEFAULT ''").run();
  }
  // The bootstrap credential is used exactly once. Database restores and
  // restarts retain the active administrator, even after a password change.
  if (await db.prepare('SELECT 1 FROM users WHERE admin=1 LIMIT 1').first()) return;
  const name = accountName(env.ADMIN_USERNAME);
  const seed = env.ADMIN_VERIFIER;
  if (!name || !/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(seed ?? '')) {
    throw Error('请先完成管理员初始化，配置 ADMIN_USERNAME 和 ADMIN_VERIFIER。');
  }
  const [salt, hash] = seed.split(':');
  await q(db, 'INSERT INTO users(name,salt,hash,admin) SELECT ?,?,?,1 WHERE NOT EXISTS(SELECT 1 FROM users WHERE admin=1)', name, salt, hash).run();
}
function sessionCookie(request) {
  // Plain HTTP is accepted only for loopback origins by the Node server.
  return new URL(request.url).protocol === 'https:'
    ? {name:'__Host-srtvoice', flags:'; Secure; Path=/; HttpOnly; SameSite=Lax'}
    : {name:'srtvoice-local', flags:'; Path=/; HttpOnly; SameSite=Lax'};
}
function sessionToken(request) {
  const prefix = sessionCookie(request).name + '=';
  const match = (request.headers.get('Cookie') || '').split(';').map(item => item.trim())
    .find(item => item.startsWith(prefix));
  const token = match?.slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(token ?? '') ? token : undefined;
}
export function sessionHeader(request, token) {
  const {name, flags} = sessionCookie(request);
  return name + '=' + token + flags + '; Max-Age=' + (token ? '604800' : '0');
}
async function sessionUser(db,request) {
  const token=sessionToken(request);
  return token && q(db,'SELECT u.id,u.name,u.admin FROM sessions s JOIN users u ON u.id=s.uid WHERE token=? AND expires>unixepoch()',await sha256(token)).first();
}
async function registrationEnabled(db){
  return !!(await q(db,'SELECT enabled FROM registration_settings WHERE id=1').first()).enabled;
}
function requireAdmin(user){
  if(!user?.admin) problem(403,'需要管理员权限。');
}
async function adminAccounts(db,user,before){
  requireAdmin(user);
  const cursor=before===null || before===undefined ? Number.MAX_SAFE_INTEGER : Number(before);
  if(!Number.isSafeInteger(cursor) || cursor<1) problem(400,'分页参数无效。');
  const [count,enabled,page]=await Promise.all([
    q(db,'SELECT count(*) AS total FROM users WHERE admin=0').first(),
    registrationEnabled(db),
    q(db,'SELECT id,name FROM users WHERE admin=0 AND id<? ORDER BY id DESC LIMIT 31',cursor).all()
  ]);
  const customers=page.results.slice(0,30);
  return json({total:count.total,enabled,customers,next:page.results.length>30 ? customers.at(-1).id : null});
}
async function setRegistration(db,user,{enabled}){
  requireAdmin(user);
  if(typeof enabled!=='boolean') problem(400,'请选择是否开放注册。');
  await q(db,'UPDATE registration_settings SET enabled=? WHERE id=1',Number(enabled)).run();
  return json({enabled});
}
async function checkAttempts(db,bucket,limit){
  const now=Math.floor(Date.now()/1000);
  const attempts=await q(db,'INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=CASE WHEN until<=? THEN 1 ELSE n+1 END, until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING n',bucket,now+600,now,now).first();
  if(attempts.n>limit) problem(429,'尝试次数过多，请稍后重试。');
}
function signedIn(request,token){
  return json({ok:true},200,{'Set-Cookie':sessionHeader(request,token)});
}
async function changeAdminPassword(db,user,request,{current,password}){
  requireAdmin(user);
  if(typeof current!=='string' || current.length>128 || typeof password!=='string' || password.length<12 || password.length>128)
    problem(400,'请填写当前密码及 12–128 位的新密码。');
  const bucket='change-password-'+user.id;
  await checkAttempts(db,bucket,10);
  const account=await q(db,'SELECT salt,hash FROM users WHERE id=? AND admin=1',user.id).first();
  if(!account || await verifier(current,account.salt)!==account.hash) problem(400,'当前密码不正确。');
  if(current===password) problem(400,'新密码与当前密码相同。');
  const oldToken=sessionToken(request);
  if(!oldToken) problem(401,'请重新登录。');
  const salt=randomHex(16), hash=await verifier(password,salt);
  const token=randomHex(32), digest=await sha256(token);
  // A competing change or sign-out invalidates the old session before this transaction.
  await db.batch([
    q(db,'UPDATE users SET salt=?, hash=? WHERE id=? AND hash=? AND EXISTS(SELECT 1 FROM sessions WHERE uid=? AND token=? AND expires>unixepoch())',
      salt,hash,user.id,account.hash,user.id,await sha256(oldToken)),
    q(db,'INSERT INTO sessions SELECT ?,id,unixepoch()+604800 FROM users WHERE id=? AND hash=?',digest,user.id,hash),
    q(db,'DELETE FROM sessions WHERE uid=? AND token<>? AND EXISTS(SELECT 1 FROM sessions WHERE token=?)',user.id,digest,digest),
    q(db,'DELETE FROM attempts WHERE bucket=? AND EXISTS(SELECT 1 FROM sessions WHERE token=?)',bucket,digest)
  ]);
  if(!await q(db,'SELECT 1 FROM sessions WHERE token=?',digest).first()) problem(409,'登录状态已改变，请重新登录。');
  return signedIn(request,token);
}
async function login(db,request,data,register) {
  const name=accountName(data.name);
  const password=data.password;
  if(!name || typeof password!=='string' || password.length<8 || password.length>128)
    problem(400,'用户名限 2–32 个字母、汉字、数字、下划线或短横线，密码限 8–128 位。');
  const now=Math.floor(Date.now()/1000), ip=request.headers.get('CF-Connecting-IP')||'local';
  const bucket=await sha256((register?'register:':'login:')+ip);
  await checkAttempts(db,bucket,register?10:40);
  if(register && !await registrationEnabled(db)) problem(403,'当前暂未开放注册。');
  let user=await q(db,'SELECT * FROM users WHERE name=?',name).first();
  if(register){
    if(user) problem(409,'用户名已被使用。');
    const salt=randomHex(16), hash=await verifier(password,salt);
    user=await q(db,'INSERT INTO users(name,salt,hash) SELECT ?,?,? WHERE (SELECT enabled FROM registration_settings WHERE id=1)=1 ON CONFLICT(name) DO NOTHING RETURNING id,hash',name,salt,hash).first();
    if(!user){
      if(!await registrationEnabled(db)) problem(403,'当前暂未开放注册。');
      problem(409,'用户名已被使用。');
    }
  } else {
    const hash=await verifier(password,user?.salt || 'unregistered-account');
    if(!user || hash!==user.hash) problem(401,'用户名或密码不正确。');
  }
  const token=randomHex(32);
  const digest=await sha256(token);
  await db.batch([q(db,'DELETE FROM sessions WHERE expires<=?',now),q(db,'DELETE FROM attempts WHERE until<=?',now),
    q(db,'INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=? AND hash=?',digest,now+604800,user.id,user.hash)]);
  if(!await q(db,'SELECT 1 FROM sessions WHERE token=?',digest).first()) problem(401,'凭据已更新，请重新登录。');
  return signedIn(request,token);
}
const balanceSQL="(SELECT COALESCE(sum(points),0) FROM orders WHERE uid=? AND paid=1) - (SELECT COALESCE(sum(points),0) FROM charges WHERE uid=? AND (state='done' OR (state='held' AND created>unixepoch()-600)))";
async function getBalance(db,uid){return (await q(db,'SELECT '+balanceSQL+' AS n',uid,uid).first()).n}
export {setupDB,sessionUser,login,registrationEnabled,adminAccounts,setRegistration,changeAdminPassword,json,problem,q,getBalance,sessionToken,sha256,textBytes,hex};
