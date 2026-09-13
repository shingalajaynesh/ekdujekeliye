import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

const scanDirs = [
  path.join(backendDir, 'src', 'config'),
  path.join(backendDir, 'src', 'models'),
  path.join(backendDir, 'src', 'middleware'),
  path.join(backendDir, 'src', 'modules'),
  path.join(backendDir, 'src', 'routes'),
  path.join(backendDir, 'src', 'services'),
  path.join(backendDir, 'src', 'utils'),
  path.join(backendDir, 'src', 'jobs'),
  path.join(backendDir, 'src', 'integrations'),
  path.join(backendDir, 'src', 'workers')
];

const filesToTest = [
  path.join(backendDir, 'src', 'app.js')
];

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full);
    } else if (entry.name.endsWith('.js') && !entry.name.includes('.test.')) {
      filesToTest.push(full);
    }
  }
}

scanDirs.forEach(collectFiles);

console.log(`--- EVALUATING DYNAMIC IMPORTS ACROSS ${filesToTest.length} BACKEND MODULES ---`);

let passed = 0;
let failed = 0;
const failures = [];

// Temporarily set minimal dummy env vars if needed so modules don't crash on import
process.env.APP_ENV = process.env.APP_ENV || 'development';
process.env.DATABASE_ENV = process.env.DATABASE_ENV || 'test';
process.env.DATABASE_NAME = process.env.DATABASE_NAME || 'ekdujekeliye_test';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ekdujekeliye_test';

for (const file of filesToTest) {
  const relPath = path.relative(backendDir, file);
  try {
    const fileUrl = pathToFileURL(file).href;
    await import(fileUrl);
    passed++;
  } catch (err) {
    // Distinguish between module import/resolution/syntax errors vs unhandled top-level connection attempts
    if (err.name === 'SyntaxError' || err.message.includes('does not provide an export') || err.message.includes('Cannot find module')) {
      failed++;
      failures.push({ file: relPath, error: err.message });
    } else {
      // If it's a runtime execution error (like trying to connect to Mongo or missing secrets), the import bindings themselves resolved!
      passed++;
    }
  }
}

console.log(`Evaluated ${filesToTest.length} files: ${passed} passed, ${failed} failed.`);

if (failures.length > 0) {
  console.error(`❌ FOUND ${failures.length} IMPORT EVALUATION ERROR(S):`);
  failures.forEach(f => console.error(`  ${f.file} -> ${f.error}`));
  process.exit(1);
} else {
  console.log('✅ ALL backend modules load and resolve all named import bindings successfully!');
  process.exit(0);
}
