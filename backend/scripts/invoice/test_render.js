import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const scratch = 'C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\42c442f6-686d-4fdb-8729-22c48497efc0\\scratch';
const html = path.join(scratch, 'test_stamp.html');
const pdf = path.join(scratch, 'test_stamp.pdf');

const cmd = `"${edge}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${pdf}" --no-margins --print-to-pdf-no-header "${html}"`;
console.log('Running cmd...');
execSync(cmd, { stdio: 'inherit' });
console.log('PDF rendered successfully:', fs.existsSync(pdf), fs.statSync(pdf).size);
