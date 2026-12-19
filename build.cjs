// Run node build.cjs to refresh the portable offline preview.
const fs = require('node:fs');
const path = require('node:path');
const read = (file, encoding = 'utf8') => fs.readFileSync(path.join(__dirname, file), encoding);
const files = new Map();
const embed = file => {
  if (!files.has(file)) files.set(file, 'data:image/png;base64,' + read(file, 'base64'));
  return files.get(file);
};
const scripts = [];
const html = read('index.html')
  .replace(/assets\/[\w-]+\.m4a/g, file => 'data:audio/mp4;base64,' + read(file, 'base64'))
  .replace(/assets\/[\w-]+\.mp3/g, file => 'data:audio/mpeg;base64,' + read(file, 'base64'))
  .replace(/ *<link rel="preload".*?>\r?\n/g, '')
  .replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, file) => '<style>\n' + read(file) + '\n</style>')
  .replace(/ *<script defer src="((?:vendor\/)?[\w.-]+\.js)"><\/script>\r?\n/g, (_, file) => {
    scripts.push('<script>\n' + read(file) + '\n</script>');
    return '';
  })
  .replace('</body>', () => scripts.join('\n') + '\n</body>')
  .replace(/assets\/[\w-]+\.png/g, embed);
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, '夜上海.html'), html);
