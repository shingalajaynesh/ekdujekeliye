import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const scanRoots = [
  path.join(rootDir, 'frontend', 'src'),
  path.join(rootDir, 'backend', 'src')
];

const extensions = ['.ts', '.tsx', '.js', '.jsx', '.json', '/index.ts', '/index.tsx', '/index.js'];

let totalFilesChecked = 0;
let totalImportsChecked = 0;
const errors = [];

function resolveImportPath(importingFile, importSpecifier) {
  if (!importSpecifier.startsWith('.')) {
    // node_modules or alias
    if (importSpecifier.startsWith('@/')) {
      const subPath = importSpecifier.replace('@/', '');
      const basePath = path.join(rootDir, 'frontend', 'src', subPath);
      for (const ext of extensions) {
        if (fs.existsSync(basePath + ext) && fs.statSync(basePath + ext).isFile()) {
          return basePath + ext;
        }
        if (fs.existsSync(path.join(basePath, 'index' + ext)) && fs.statSync(path.join(basePath, 'index' + ext)).isFile()) {
          return path.join(basePath, 'index' + ext);
        }
      }
      if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
        return basePath;
      }
      return null;
    }
    return 'EXTERNAL';
  }

  const dir = path.dirname(importingFile);
  const target = path.resolve(dir, importSpecifier);

  // Exact match
  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    return target;
  }

  // Try with extensions
  for (const ext of extensions) {
    const candidate = target + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  // Try directory index
  for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
    const candidate = path.join(target, 'index' + ext);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  return null;
}

function checkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  totalFilesChecked++;

  // Match import statements: import ... from '...';
  const importRegex = /import\s+(?:(?:(\{[^}]+\})|([a-zA-Z0-9_$]+)|\*\s+as\s+([a-zA-Z0-9_$]+))\s*,?\s*(?:(\{[^}]+\})|([a-zA-Z0-9_$]+))?\s*from\s*)?['"]([^'"]+)['"]/g;

  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const specifier = match[6];
    totalImportsChecked++;

    const resolved = resolveImportPath(filePath, specifier);
    if (resolved === null) {
      errors.push({
        file: path.relative(rootDir, filePath),
        specifier,
        error: 'Target file not found'
      });
    }
  }

  // Also check export ... from '...'
  const exportFromRegex = /export\s+(?:\{[^}]+\}|\*)\s+from\s+['"]([^'"]+)['"]/g;
  while ((match = exportFromRegex.exec(content)) !== null) {
    const specifier = match[1];
    totalImportsChecked++;

    const resolved = resolveImportPath(filePath, specifier);
    if (resolved === null) {
      errors.push({
        file: path.relative(rootDir, filePath),
        specifier,
        error: 'Export target file not found'
      });
    }
  }
}

function scanDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(full);
    } else if (/\.(js|jsx|ts|tsx)$/.test(entry.name) && !entry.name.includes('.d.ts')) {
      checkFile(full);
    }
  }
}

console.log('--- SCANNING ALL IMPORTS IN FRONTEND & BACKEND ---');
scanRoots.forEach(scanDir);
console.log(`Scanned ${totalFilesChecked} files and ${totalImportsChecked} import/export statements.`);

if (errors.length > 0) {
  console.error(`❌ FOUND ${errors.length} BROKEN IMPORT(S):`);
  errors.forEach(e => console.error(`  ${e.file} -> cannot resolve "${e.specifier}"`));
  process.exit(1);
} else {
  console.log('✅ ALL relative and aliased imports resolve successfully! 0 broken imports.');
  process.exit(0);
}
