import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

let prodUri = '';
const envPath = path.resolve(process.cwd(), '.env.production');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('MONGO_URI=')) {
      prodUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '');
      break;
    }
  }
}
const testUri = prodUri ? prodUri.replace('/ekdujekeliye?', '/ekdujekeliye_test?') : null;
const uris = [prodUri, testUri].filter(Boolean);

async function runMigration() {
  for (const uri of uris) {
    const conn = await mongoose.createConnection(uri).asPromise();
    const dbName = conn.name;
    console.log(`\nConnected to: ${dbName}`);
    const col = conn.collection('bio_links');

    let doc = await col.findOne({ slug: 'default' });
    if (!doc) {
      console.log(`No bio_links document found in ${dbName}`);
      await conn.close();
      continue;
    }

    let links = doc.links || [];

    // Filter out old passed events:
    // - Parivarotsav (7 Oct)
    // - Bhavnagar (8 Oct)
    // - Rajkot 6 Oct (3399)
    // - Jamnagar (2 Oct)
    // - Ahmedabad (3 Oct)
    links = links.filter(l => {
      const url = (l.url || '').toLowerCase();
      const id = (l.id || '').toLowerCase();
      const title = (l.title || '').toLowerCase();

      if (id.includes('parivarotsav') || url.includes('3401') || url.includes('parivarotsav') || title.includes('parivarotsav')) {
        return false;
      }
      if (id.includes('bhavnagar') || url.includes('3413') || title.includes('bhavnagar')) {
        return false;
      }
      if (url.includes('3399') || url.includes('06ᵗʰ-october')) {
        return false;
      }
      if (id.includes('jamnagar') || url.includes('jamnagar') || title.includes('jamnagar')) {
        return false;
      }
      if (id.includes('ahmedabad') || url.includes('/3oct') || title.includes('ahmedabad')) {
        return false;
      }
      if (url.includes('3546') || title.includes('shree akshar') || (id === 'link_rajkot_27oct_event' && !url.includes('3568'))) {
        return false;
      }
      return true;
    });

    // Surat Grand Finale (order 0)
    const surat = links.find(l => l.id === 'link_grand_finale_2026' || l.id === 'link_surat_world_record' || (l.url && l.url.includes('25-october')));
    if (surat) {
      surat.order = 0;
      surat.isActive = true;
      surat.group = 'Grand Finale 2026';
    }

    // Vadodara Event (order 1)
    const vadodara = links.find(l => l.id === 'link_seminar_vadodara' || l.id === 'link_vadodara_event' || (l.url && l.url.includes('ekaaevent')));
    if (vadodara) {
      vadodara.group = 'Vadodara Event';
      vadodara.isActive = true;
      vadodara.order = 1;
      vadodara.thumbnailUrl = '/images/linktree/vadodara.jpg';
    }

    // 1. Rajkot 27 Oct by Sapphire Events (3568, order 2)
    let sapphireRajkot = links.find(l => (l.url && l.url.includes('3568')) || l.id === 'link_rajkot_sapphire_event');
    if (sapphireRajkot) {
      sapphireRajkot.id = 'link_rajkot_sapphire_event';
      sapphireRajkot.url = 'https://wowsly.com/events/ek-duje-ke-liye---27th-october,-rajkot/3568';
      sapphireRajkot.title = 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by 𝐒𝐀𝐏𝐏𝐇𝐈𝐑𝐄 𝐄𝐕𝐄𝐍𝐓𝐒';
      sapphireRajkot.subtitle = 'Hemu Gadhvi Hall, Rajkot • 27 October';
      sapphireRajkot.badge = 'Rajkot • 27 Oct';
      sapphireRajkot.thumbnailUrl = '/images/linktree/rajkot_27oct.jpg';
      sapphireRajkot.group = 'Rajkot Event';
      sapphireRajkot.city = 'Rajkot';
      sapphireRajkot.isActive = true;
      sapphireRajkot.order = 2;
    } else {
      links.push({
        id: 'link_rajkot_sapphire_event',
        title: 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by 𝐒𝐀𝐏𝐏𝐇𝐈𝐑𝐄 𝐄𝐕𝐄𝐍𝐓𝐒',
        subtitle: 'Hemu Gadhvi Hall, Rajkot • 27 October',
        url: 'https://wowsly.com/events/ek-duje-ke-liye---27th-october,-rajkot/3568',
        badge: 'Rajkot • 27 Oct',
        icon: 'Calendar',
        thumbnailUrl: '/images/linktree/rajkot_27oct.jpg',
        group: 'Rajkot Event',
        city: 'Rajkot',
        isActive: true,
        isHighlighted: false,
        order: 2,
        clickCount: 0
      });
    }

    // Event Cards (order 3)
    const cards = links.find(l => l.id === 'link_event_cards');
    if (cards) {
      cards.order = 3;
      cards.isActive = true;
      cards.group = 'Special Initiatives';
    }

    // Quiz (order 4)
    const quiz = links.find(l => l.id === 'link_relationship_quiz');
    if (quiz) {
      quiz.order = 4;
      quiz.isActive = true;
      quiz.group = 'Couple Assessment';
    }

    await col.updateOne({ slug: 'default' }, { $set: { links } });
    console.log(`Successfully updated ${dbName}`);

    const refreshed = await col.findOne({ slug: 'default' });
    const active = (refreshed.links || []).filter(l => l.isActive).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    console.log(`Active links in [${dbName}] (${active.length}):`);
    active.forEach((l, i) => {
      console.log(`  [${i}] (order:${l.order}) "${l.title}"`);
      console.log(`      Group: "${l.group}" | URL: ${l.url} | Thumb: ${l.thumbnailUrl}`);
    });

    await conn.close();
  }
}

runMigration().catch(console.error);
