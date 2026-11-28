import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { constants } from 'node:fs';
import { link, mkdtemp, open, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { accountName } from '../../worker/accounts.mjs';

const usage = '用法：设置 ADMIN_USERNAME 后运行 node deploy/vps/init-site.mjs 配置文件 [--password-stdin | --password-file 密码文件]。';
const passwordError = '密码须为一行，长度 12–128 位。';

async function readPassword(stream) {
  const chunks = [];
  let length = 0;
  for await (const chunk of stream) {
    length += chunk.length;
    if (length > 514) throw Error(passwordError);
    chunks.push(chunk);
  }
  const value = Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
  if (value.length < 12 || value.length > 128 || /[\r\n]/.test(value)) throw Error(passwordError);
  return value;
}

async function setup() {
  const [destination, option, passwordFile, ...extra] = process.argv.slice(2);
  if (!destination || extra.length || (option === '--password-file' ? !passwordFile :
    passwordFile || (option && option !== '--password-stdin'))) throw Error(usage);
  const username = accountName(process.env.ADMIN_USERNAME);
  if (!username) throw Error('ADMIN_USERNAME 须含 2–32 个字母、汉字、数字、下划线或短横线。');
  let password;
  if (option === '--password-file') {
    const file = await open(passwordFile, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = await file.stat();
      if (!stat.isFile() || (stat.mode & 0o077)) throw Error('密码文件需为仅所有者可读的普通文件。');
      if (stat.size > 514) throw Error(passwordError);
      password = await readPassword([await file.readFile()]);
    } finally { await file.close(); }
  } else if (option === '--password-stdin') {
    if (process.stdin.isTTY) throw Error('请通过管道传入密码，避免在终端显示。');
    password = await readPassword(process.stdin);
  } else {
    if (!process.stdout.isTTY) throw Error('请在私人终端运行，或使用 --password-stdin 或 --password-file。');
    password = randomBytes(24).toString('base64url');
  }

  const salt = randomBytes(16).toString('hex');
  const hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  const wrappingKey = randomBytes(32).toString('hex');
  const env = 'ADMIN_USERNAME=' + username + '\nADMIN_VERIFIER=' + salt + ':' + hash +
    '\nPAY_WRAPPING_KEY=' + wrappingKey + '\n';
  const out = resolve(destination);
  const stage = await mkdtemp(join(dirname(out), '.srtvoice-init-'));
  try {
    const staged = join(stage, 'env');
    await writeFile(staged, env, { mode:0o600, flag:'wx', flush:true });
    await link(staged, out);
  } finally {
    await rm(stage, { recursive:true, force:true });
  }
  console.log('站点配置已创建，管理员用户名为 ' + username + '。');
  if (!option) console.log('请保存初始密码：' + password);
}
setup().catch(error => {
  console.error(error.code === 'EEXIST' ? '配置文件已存在，请使用已有配置。' : error.message);
  process.exitCode = 1;
});
