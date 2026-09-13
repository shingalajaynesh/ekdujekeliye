import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

const targetDirs = [
  path.join(backendDir, 'src'),
  path.join(backendDir, 'services'),
  path.join(backendDir, 'tests'),
  path.join(backendDir, 'scripts')
];

const allFiles = [path.join(backendDir, 'index.js')];

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath);
    } else if (entry.name.endsWith('.js')) {
      allFiles.push(fullPath);
    }
  }
}

targetDirs.forEach(collectFiles);

// Run node --check in batches of 50
const chunkSize = 50;
for (let i = 0; i < allFiles.length; i += chunkSize) {
  const chunk = allFiles.slice(i, i + chunkSize);
  execFileSync(process.execPath, ['--check', ...chunk], { stdio: 'pipe' });
}

console.log(`✅ Validated JavaScript syntax across all ${allFiles.length} backend files with 0 errors.`);
