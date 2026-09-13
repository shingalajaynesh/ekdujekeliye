import { app } from '../src/app.js';

console.log('--- INSPECTING EXPRESS ROUTER STACK FOR INVALID HANDLERS ---');

const routes = [];
let invalidHandlers = 0;

function printRoute(layer, prefix = '') {
  if (layer.route) {
    const path = prefix + layer.route.path;
    const methods = Object.keys(layer.route.methods).map(m => m.toUpperCase()).join(', ');
    
    // Verify each stack handler is a function
    layer.route.stack.forEach((s, idx) => {
      if (typeof s.handle !== 'function') {
        console.error(`❌ INVALID HANDLER in route ${methods} ${path} at stack index ${idx}!`);
        invalidHandlers++;
      }
    });

    routes.push({ methods, path });
  } else if (layer.name === 'router' && layer.handle.stack) {
    let newPrefix = prefix;
    if (layer.regexp) {
      // Extract prefix from regex if possible
      const str = layer.regexp.source
        .replace('^\\', '')
        .replace('\\/?(?=\\/|$)', '')
        .replace(/\\\//g, '/')
        .replace('(?=\\/|$)', '')
        .replace('^', '')
        .replace('$', '');
      if (str && str !== '/') {
        newPrefix = prefix + (str.startsWith('/') ? str : '/' + str);
      }
    }
    layer.handle.stack.forEach(subLayer => printRoute(subLayer, newPrefix));
  }
}

app._router.stack.forEach(layer => printRoute(layer));

console.log(`Total registered routes discovered: ${routes.length}`);

// Verify key critical production endpoints are in the discovered routes
const criticalPaths = [
  '/api/health',
  '/api/config/public',
  '/api/system/environment',
  '/api/auth/verify',
  '/api/public/home',
  '/api/public/events/:slug',
  '/api/submit',
  '/api/vip/request',
  '/api/payments/create-order',
  '/api/payments/verify',
  '/api/webhooks/razorpay',
  '/webhook',
  '/api/webhook',
  '/api/whatsapp-templates/active',
  '/api/admin/dashboard',
  '/api/super-admin/dashboard',
  '/api/settings',
  '/api/db-status',
  '/api/notifications'
];

let missingCritical = 0;
for (const cp of criticalPaths) {
  const found = routes.some(r => r.path === cp || r.path.endsWith(cp));
  if (!found) {
    console.error(`❌ Missing critical endpoint: ${cp}`);
    missingCritical++;
  }
}

if (invalidHandlers > 0 || missingCritical > 0) {
  console.error(`FAILED: ${invalidHandlers} invalid handlers, ${missingCritical} missing critical routes.`);
  process.exit(1);
} else {
  console.log(`✅ All ${routes.length} routes have valid function handlers and all ${criticalPaths.length} critical paths are verified!`);
  process.exit(0);
}
