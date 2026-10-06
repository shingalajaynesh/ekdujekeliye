import mongoose from 'mongoose';

const uris = [
  'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority',
  'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye_test?retryWrites=true&w=majority'
];

async function updateBoth() {
  for (const uri of uris) {
    const conn = await mongoose.createConnection(uri).asPromise();
    const dbName = conn.name;
    const col = conn.collection('bio_links');
    const doc = await col.findOne({ slug: 'default' });
    if (!doc) {
      console.log('No doc in', dbName);
      await conn.close();
      continue;
    }

    let links = doc.links || [];

    // Ensure 6 Oct Rajkot is deactivated
    for (const l of links) {
      if ((l.url && (l.url.includes('3399') || l.url.includes('06ᵗʰ-october-rajkot'))) || l.id === 'link_rajkot_event' || l.id === 'link_seminar_rajkot') {
        l.isActive = false;
      }
    }

    // Ensure linktr.ee/parivarotsav is completely removed
    links = links.filter(l => !(l.url && l.url.includes('linktr.ee/parivarotsav')));

    // Ensure 27 Oct Rajkot is active and in Gujarat Seminars group
    const rk27 = links.find(l => (l.url && l.url.includes('3546')) || l.id === 'link_rajkot_27oct_event');
    if (rk27) {
      rk27.group = 'Gujarat Seminars';
      rk27.isActive = true;
      rk27.badge = 'Rajkot • 27 Oct';
      rk27.thumbnailUrl = '/images/linktree/d81b7198c.jpg';
    } else {
      links.push({
        id: 'link_rajkot_27oct_event',
        title: 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by SHREE AKSHAR EVENT',
        subtitle: 'Pramukh Swami Auditorium, Raiya Road, Rajkot • 27 October',
        url: 'https://wowsly.com/events/ek-duje-ke-liye-manish-vaghasiya/3546',
        badge: 'Rajkot • 27 Oct',
        icon: 'Calendar',
        thumbnailUrl: '/images/linktree/d81b7198c.jpg',
        group: 'Gujarat Seminars',
        city: 'Rajkot',
        isActive: true,
        isHighlighted: false,
        order: 3,
        clickCount: 0
      });
    }

    // Ensure Parivarotsav 7 Oct has new poster
    const pariv = links.find(l => (l.url && l.url.includes('3401')) || l.id === 'link_parivarotsav_7oct' || l.id === 'link_parivarotsav');
    if (pariv) {
      pariv.title = 'Parivarotsav Rajkot - 7 Oct 2026';
      pariv.subtitle = 'Hemugadhvi Hall, Tagore Road, Rajkot • 07 October';
      pariv.thumbnailUrl = '/images/linktree/parivarotsav_rajkot.jpeg';
      pariv.badge = 'Rajkot • 7 Oct';
      pariv.group = 'Family Programs';
      pariv.isActive = true;
    }

    // Ensure no duplicate 3401 links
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

    await col.updateOne({ slug: 'default' }, { $set: { links } });
    console.log(`Updated DB [${dbName}], Total links: ${links.length}`);
    const refreshed = await col.findOne({ slug: 'default' });
    console.log(`Active links in [${dbName}]:`);
    refreshed.links.filter(l => l.isActive).forEach(l => {
      console.log(`  -> ${l.title} [${l.url}] (${l.group}) thumb: ${l.thumbnailUrl}`);
    });
    await conn.close();
  }
}

updateBoth().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
