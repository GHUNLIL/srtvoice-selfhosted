import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('public/', root);
await mkdir(output, { recursive: true });

let studio = await readFile(new URL('index.html', root), 'utf8');
const css = await readFile(new URL('studio.css', root), 'utf8');
studio = studio.replace('<link rel="stylesheet" href="./studio.css">', () => '<style>' + css + '</style>');
for (const match of [...studio.matchAll(/<script src="\.\/([\w-]+\.js)"><\/script>/g)]) {
  const script = await readFile(new URL(match[1], root), 'utf8');
  studio = studio.replace(match[0], () => '<script>' + script + '</script>');
}
await writeFile(new URL('index.html', output), studio);
for (const page of ['login.html', 'account.html']) {
  await copyFile(new URL(page, root), new URL(page, output));
}
