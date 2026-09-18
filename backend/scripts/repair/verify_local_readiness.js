import { EventService } from '../../src/modules/events/event.service.js';
import { TransactionReadinessPolicy } from '../../src/policies/transactionReadiness.policy.js';
import mongoose from 'mongoose';
import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    envVars[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const mongoUri = envVars.MONGO_URI || process.env.MONGO_URI;

async function run() {
  await mongoose.connect(mongoUri);
  console.log('Connected to Mongoose.');

  const eventService = new EventService();
  eventService.invalidateCache();

  const slugsToTest = [
    'couple-seminar-25-october-2026',
    'prog-25oct-mega-seminar-2026',
    '2026-10-25'
  ];

  for (const slug of slugsToTest) {
    console.log(`\nTesting slug: ${slug}`);
    const event = await eventService.getEventBySlug(slug);
    if (!event) {
      console.error(`❌ Event not found for slug: ${slug}`);
      continue;
    }
    console.log(`Found event: [${event.id}] "${event.name}"`);
    console.log(`Status: ${event.status}, isRegistrationOpen: ${event.isRegistrationOpen}, isHousefull: ${event.isHousefull}`);

    try {
      TransactionReadinessPolicy.assertRegistrationReady(event);
      console.log(`✅ TransactionReadinessPolicy.assertRegistrationReady PASSED!`);
    } catch (err) {
      console.error(`❌ TransactionReadinessPolicy FAILED:`, err.message);
    }
  }

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
