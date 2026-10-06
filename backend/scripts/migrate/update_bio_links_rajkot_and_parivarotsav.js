import '../../src/config/env.js';
import mongoose from 'mongoose';
import { BioLink } from '../../src/models/BioLink.js';

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB:', mongoose.connection.name);

  let doc = await BioLink.findOne({ slug: 'default' });
  if (!doc) {
    console.error('No BioLink doc found with slug default');
    process.exit(1);
  }

  let links = doc.links || [];

  // 1. Deactivate 6-10-26 Rajkot link
  for (const l of links) {
    if ((l.url && (l.url.includes('3399') || l.url.includes('06ᵗʰ-october-rajkot'))) || l.id === 'link_rajkot_event') {
      l.isActive = false;
      console.log('Deactivated 6 Oct Rajkot link:', l.id, l.title);
    }
  }

  // 2. Remove partsavitav linktree link (https://linktr.ee/parivarotsav)
  const countBefore = links.length;
  links = links.filter(l => !(l.url && l.url.includes('linktr.ee/parivarotsav')));
  console.log(`Filtered out linktr.ee/parivarotsav. Total links: ${countBefore} -> ${links.length}`);

  // 3. Ensure 7 Oct Parivarotsav in Rajkot exists with new poster
  let pariv = links.find(l => (l.url && l.url.includes('3401')) || l.id === 'link_parivarotsav_7oct' || l.id === 'link_parivarotsav');
  if (pariv) {
    pariv.id = 'link_parivarotsav_7oct';
    pariv.title = 'Parivarotsav Rajkot - 7 Oct 2026';
    pariv.subtitle = 'Hemugadhvi Hall, Tagore Road, Rajkot • 07 October';
    pariv.url = 'https://wowsly.com/events/parivarotsav-in-rajkot/3401';
    pariv.badge = 'Rajkot • 7 Oct';
    pariv.icon = 'Users';
    pariv.thumbnailUrl = '/images/linktree/parivarotsav_rajkot.jpeg';
    pariv.group = 'Family Programs';
    pariv.city = 'Rajkot';
    pariv.isActive = true;
    console.log('Updated Parivarotsav link:', pariv.id, pariv.title);
  } else {
    links.push({
      id: 'link_parivarotsav_7oct',
      title: 'Parivarotsav Rajkot - 7 Oct 2026',
      subtitle: 'Hemugadhvi Hall, Tagore Road, Rajkot • 07 October',
      url: 'https://wowsly.com/events/parivarotsav-in-rajkot/3401',
      badge: 'Rajkot • 7 Oct',
      icon: 'Users',
      thumbnailUrl: '/images/linktree/parivarotsav_rajkot.jpeg',
      group: 'Family Programs',
      city: 'Rajkot',
      isActive: true,
      isHighlighted: false,
      order: 1,
      clickCount: 0
    });
    console.log('Added Parivarotsav 7 Oct link');
  }

  // Deduplicate any other link pointing to 3401
  let found3401 = false;
  links = links.filter(l => {
    if (l.url && l.url.includes('3401')) {
      if (!found3401) {
        found3401 = true;
        return true;
      }
      return false;
    }
    return true;
  });

  // 4. Add or update 27 Oct Rajkot event
  let rk27 = links.find(l => (l.url && l.url.includes('3546')) || l.id === 'link_rajkot_27oct_event');
  if (rk27) {
    rk27.id = 'link_rajkot_27oct_event';
    rk27.title = 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by SHREE AKSHAR EVENT';
    rk27.subtitle = 'Pramukh Swami Auditorium, Raiya Road, Rajkot • 27 October';
    rk27.url = 'https://wowsly.com/events/ek-duje-ke-liye-manish-vaghasiya/3546';
    rk27.badge = 'Rajkot • 27 Oct';
    rk27.icon = 'Calendar';
    rk27.thumbnailUrl = '/images/linktree/d81b7198c.jpg';
    rk27.group = 'RAJKOT EVENT';
    rk27.city = 'Rajkot';
    rk27.isActive = true;
    console.log('Updated 27 Oct Rajkot event:', rk27.id, rk27.title);
  } else {
    links.push({
      id: 'link_rajkot_27oct_event',
      title: 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by SHREE AKSHAR EVENT',
      subtitle: 'Pramukh Swami Auditorium, Raiya Road, Rajkot • 27 October',
      url: 'https://wowsly.com/events/ek-duje-ke-liye-manish-vaghasiya/3546',
      badge: 'Rajkot • 27 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/d81b7198c.jpg',
      group: 'RAJKOT EVENT',
      city: 'Rajkot',
      isActive: true,
      isHighlighted: false,
      order: 3,
      clickCount: 0
    });
    console.log('Added 27 Oct Rajkot event');
  }

  doc.links = links;
  doc.markModified('links');
  await doc.save();
  console.log('Successfully saved BioLink document!');

  const check = await BioLink.findOne({ slug: 'default' });
  console.log('\n--- ACTIVE BIO LINKS NOW IN DATABASE ---');
  check.links.filter(l => l.isActive).forEach(l => {
    console.log(`- [${l.id}] ${l.title} (${l.badge}) -> ${l.url} [thumb: ${l.thumbnailUrl}]`);
  });

  console.log('\n--- INACTIVE BIO LINKS NOW IN DATABASE ---');
  check.links.filter(l => !l.isActive).forEach(l => {
    console.log(`- [${l.id}] ${l.title} (${l.badge}) -> ${l.url}`);
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
