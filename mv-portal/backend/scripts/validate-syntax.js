import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function walkJs(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      walkJs(full, acc);
    } else if (/\.(js|mjs|cjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

const files = [
  ...walkJs(path.join(rootDir, 'src')),
  ...walkJs(path.join(rootDir, 'scripts')),
  ...walkJs(path.join(rootDir, 'tests'))
];

let failed = 0;
for (const file of files) {
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
  } catch (err) {
    failed += 1;
    console.error(`[SYNTAX ERROR] ${path.relative(rootDir, file)}\n${err.stderr?.toString() || err.message}`);
  }
}

if (failed > 0) {
  console.error(`Syntax check failed on ${failed} file(s).`);
  process.exit(1);
}
console.log(`Syntax check passed across ${files.length} file(s).`);
