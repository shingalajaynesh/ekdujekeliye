import { BioLink } from '../../models/BioLink.js';
import { Event } from '../../models/Event.js';
import crypto from 'crypto';

const DEFAULT_LINKS = [
  {
    id: 'link_parivarotsav',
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
    order: 0,
    clickCount: 0
  },
  {
    id: 'link_surat_world_record',
    title: 'Ek Duje Ke Liye - World Record Couple Seminar',
    subtitle: 'Surat • 25 October 2026 • 3,350 Couples Grand Finale',
    url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026',
    badge: 'World Record',
    icon: 'Ticket',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Grand Finale 2026',
    city: 'Surat',
    isActive: true,
    isHighlighted: true,
    order: 1,
    clickCount: 0
  },
  {
    id: 'link_jamnagar_event',
    title: 'Ek Duje Ke Liye Jamnagar - 2 Oct 2026',
    subtitle: 'Town Hall Jamnagar by Manish Vaghasiya',
    url: 'https://heyjoin.me/e/ek-duje-ke-liye-jamnagar-by-manish-vaghasiya-02-oct-town-hall?source=direct',
    badge: 'Jamnagar • 2 Oct',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Gujarat Seminars',
    city: 'Jamnagar',
    isActive: true,
    isHighlighted: false,
    order: 2,
    clickCount: 0
  },
  {
    id: 'link_ahmedabad_event',
    title: 'Ek Dooje Ke Liye - Ahmedabad 03 Oct Seminar',
    subtitle: 'Sardar Patel Auditorium, Nikol • 03 October',
    url: 'https://www.ekdujekeliye.in/event-card/3oct',
    badge: 'Ahmedabad • 3 Oct',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Gujarat Seminars',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: false,
    order: 3,
    clickCount: 0
  },
  {
    id: 'link_rajkot_event',
    title: 'Ek Duje Ke Liye ( RAJKOT 6-10-26 ) by 𝐒𝐀𝐏𝐏𝐇𝐈𝐑𝐄 𝐄𝐕𝐄𝐍𝐓𝐒',
    subtitle: 'Rajkot • 06th October by Sapphire Events',
    url: 'https://wowsly.com/events/ek-duje-ke-liye---06ᵗʰ-october-rajkot/3399',
    badge: 'Rajkot • 6 Oct',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/rajkot.png',
    group: 'Gujarat Seminars',
    city: 'Rajkot',
    isActive: false,
    isHighlighted: false,
    order: 4,
    clickCount: 0
  },
  {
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
    order: 5,
    clickCount: 0
  },
  {
    id: 'link_bhavnagar_event',
    title: 'Ek Duje Ke Liye | Bhavnagar 8-10-2026',
    subtitle: 'Bhavnagar • 08th October',
    url: 'https://wowsly.com/events/ek-duje-ke-liye/3413',
    badge: 'Bhavnagar • 8 Oct',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/bhavnagar.png',
    group: 'Gujarat Seminars',
    city: 'Bhavnagar',
    isActive: true,
    isHighlighted: false,
    order: 6,
    clickCount: 0
  },
  {
    id: 'link_vadodara_event',
    title: 'Ek Duje Ke Liye - 23 oct Ekaa Event | Ekaa Events',
    subtitle: 'Vadodara • 23rd October by Ekaa Events',
    url: 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event',
    badge: 'Vadodara • 23 Oct',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/vadodara.jpg',
    group: 'Gujarat Seminars',
    city: 'Vadodara',
    isActive: true,
    isHighlighted: false,
    order: 7,
    clickCount: 0
  },
  {
    id: 'link_event_cards',
    title: 'Personalized Couple Event Cards',
    subtitle: 'Generate your free custom couple invitation card',
    url: 'https://www.ekdujekeliye.in/event-card',
    badge: 'Free Card',
    icon: 'Sparkles',
    thumbnailUrl: '/logo.png',
    group: 'Special Initiatives',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 8,
    clickCount: 0
  },
  {
    id: 'link_relationship_quiz',
    title: '60-Second Relationship Harmony Quiz',
    subtitle: 'Discover your couple bond score & guidance from Mr. Manish Vaghasiya',
    url: '/#quiz',
    badge: 'Free Quiz',
    icon: 'Sparkles',
    thumbnailUrl: '/logo.png',
    group: 'Couple Assessment',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 9,
    clickCount: 0
  },
  {
    id: 'link_whatsapp_inquiry',
    title: 'Official WhatsApp Helpline & Inquiries',
    subtitle: 'Direct WhatsApp assistance for passes and registrations',
    url: 'https://wa.me/918320594829?text=Hello%20Ek%20Duje%20Ke%20Liye%20Team',
    badge: 'WhatsApp',
    icon: 'MessageCircle',
    thumbnailUrl: '/logo.png',
    group: 'Direct Support',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 10,
    clickCount: 0
  },
  {
    id: 'link_official_website',
    title: 'Ek Duje Ke Liye Official Website',
    subtitle: 'Explore full gallery, stories and seminars',
    url: 'https://www.ekdujekeliye.in',
    badge: 'Website',
    icon: 'Globe',
    thumbnailUrl: '/logo.png',
    group: 'Official',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 11,
    clickCount: 0
  }
];

export async function getOrCreateBioLinkDoc() {
  let doc = await BioLink.findOne({ slug: 'default' });
  if (!doc) {
    doc = await BioLink.create({
      slug: 'default',
      profileTitle: 'Ek Duje Ke Liye',
      profileTagline: 'by MANISH VAGHASIYA',
      profileBio: 'एक दूજે કે लिए ❤️ by \nMANISH VAGHASIYA\nપતિ-પત્ની કે બીચ પ્યાર, વિશ્વાસ ઔર\nમજબૂત રિશ્તે કી ગહરી સમજ।',
      avatarUrl: '/logo.png',
      socialLinks: {
        instagram: 'https://instagram.com/ekdujekeliye01',
        whatsapp: '918320594829',
        youtube: '',
        website: 'https://www.ekdujekeliye.in'
      },
      links: DEFAULT_LINKS,
      autoIncludeLiveEvents: true
    });
  } else {
    // Auto-migrate any legacy placeholder '/#events' links to active seminar booking URLs
    let modified = false;
    for (const link of doc.links || []) {
      if (link.url === '/#events' || link.url === '#events') {
        const id = (link.id || '').toLowerCase();
        const title = (link.title || '').toLowerCase();
        if (id.includes('jamnagar') || title.includes('jamnagar')) {
          link.url = 'https://heyjoin.me/e/ek-duje-ke-liye-jamnagar-by-manish-vaghasiya-02-oct-town-hall?source=direct';
          link.title = 'Ek Duje Ke Liye Jamnagar - 2 Oct 2026';
          link.badge = 'Jamnagar • 2 Oct';
          link.thumbnailUrl = '/images/linktree/surat.jpg';
          link.subtitle = 'Town Hall Jamnagar by Manish Vaghasiya';
          link.group = 'Gujarat Seminars';
          modified = true;
        } else if (id.includes('bhavnagar') || title.includes('bhavnagar')) {
          link.url = 'https://wowsly.com/events/ek-duje-ke-liye/3413';
          link.title = 'Ek Duje Ke Liye | Bhavnagar 8-10-2026';
          link.badge = 'Bhavnagar • 8 Oct';
          link.thumbnailUrl = '/images/linktree/bhavnagar.png';
          link.subtitle = 'Bhavnagar • 08th October';
          link.group = 'Gujarat Seminars';
          modified = true;
        } else if (id.includes('vadodara') || title.includes('vadodara')) {
          link.url = 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event';
          link.title = 'Ek Duje Ke Liye - 23 oct Ekaa Event | Ekaa Events';
          link.badge = 'Vadodara • 23 Oct';
          link.thumbnailUrl = '/images/linktree/vadodara.jpg';
          link.subtitle = 'Vadodara • 23rd October by Ekaa Events';
          link.group = 'Gujarat Seminars';
          modified = true;
        } else if (id.includes('ahmedabad') || title.includes('ahmedabad')) {
          link.url = 'https://www.ekdujekeliye.in/event-card/3oct';
          link.title = 'Ek Dooje Ke Liye - Ahmedabad 03 Oct Seminar';
          link.badge = 'Ahmedabad • 3 Oct';
          link.thumbnailUrl = '/images/linktree/surat.jpg';
          link.subtitle = 'Sardar Patel Auditorium, Nikol • 03 October';
          link.group = 'Gujarat Seminars';
          modified = true;
        }
      }

      // Deactivate outdated 6 Oct Rajkot seminar link
      if ((link.url && (link.url.includes('3399') || link.url.includes('06ᵗʰ-october-rajkot'))) || link.id === 'link_rajkot_event') {
        if (link.isActive) {
          link.isActive = false;
          modified = true;
        }
      }

      // Migrate / upgrade Parivarotsav link
      if (link.url === 'https://linktr.ee/parivarotsav' || link.id === 'link_parivarotsav') {
        link.url = 'https://wowsly.com/events/parivarotsav-in-rajkot/3401';
        link.title = 'Parivarotsav Rajkot - 7 Oct 2026';
        link.subtitle = 'Hemugadhvi Hall, Tagore Road, Rajkot • 07 October';
        link.badge = 'Rajkot • 7 Oct';
        link.thumbnailUrl = '/images/linktree/parivarotsav_rajkot.jpeg';
        link.icon = 'Users';
        link.group = 'Family Programs';
        link.city = 'Rajkot';
        link.isActive = true;
        modified = true;
      }
      if (link.id === 'link_parivarotsav_7oct' || (link.url && link.url.includes('3401'))) {
        if (link.thumbnailUrl !== '/images/linktree/parivarotsav_rajkot.jpeg') {
          link.thumbnailUrl = '/images/linktree/parivarotsav_rajkot.jpeg';
          modified = true;
        }
        if (!link.isActive) {
          link.isActive = true;
          modified = true;
        }
      }

      // Upgrade missing thumbnails or outdated labels for core links
      if ((link.id === 'link_grand_finale_2026' || link.id === 'link_surat_world_record') && (!link.thumbnailUrl || link.thumbnailUrl === '/logo.png')) {
        link.thumbnailUrl = '/images/linktree/surat.jpg';
        modified = true;
      }
    }

    // Deduplicate any redundant 3401 links
    const parivLinks = (doc.links || []).filter(l => (l.url || '').includes('3401'));
    if (parivLinks.length > 1) {
      let keepOne = false;
      doc.links = doc.links.filter(l => {
        if ((l.url || '').includes('3401')) {
          if (!keepOne) {
            keepOne = true;
            return true;
          }
          return false;
        }
        return true;
      });
      modified = true;
    }

    // Ensure 27 Oct Rajkot event is present
    const hasRajkot27Oct = (doc.links || []).some(l => (l.url || '').includes('3546') || l.id === 'link_rajkot_27oct_event');
    if (!hasRajkot27Oct) {
      doc.links.push({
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
      modified = true;
    } else {
      const rk27 = doc.links.find(l => (l.url || '').includes('3546') || l.id === 'link_rajkot_27oct_event');
      if (rk27) {
        if (rk27.thumbnailUrl !== '/images/linktree/d81b7198c.jpg') {
          rk27.thumbnailUrl = '/images/linktree/d81b7198c.jpg';
          modified = true;
        }
        if (!rk27.isActive) {
          rk27.isActive = true;
          modified = true;
        }
      }
    }

    // If doc doesn't have Event Card maker link yet, add it
    const hasEventCardLink = (doc.links || []).some(l => (l.url || '').includes('/event-card') && !(l.url || '').includes('/3oct'));
    if (!hasEventCardLink) {
      doc.links.push({
        id: 'link_event_cards',
        title: 'Personalized Couple Event Cards',
        subtitle: 'Generate your free custom couple invitation card',
        url: 'https://www.ekdujekeliye.in/event-card',
        badge: 'Free Card',
        icon: 'Sparkles',
        thumbnailUrl: '/logo.png',
        group: 'Special Initiatives',
        isActive: true,
        isHighlighted: false,
        order: (doc.links.length || 7),
        clickCount: 0
      });
      modified = true;
    }

    if (modified) {
      doc.markModified('links');
      await doc.save();
    }
  }
  return doc;
}

export async function getPublicBioLinks() {
  const doc = await getOrCreateBioLinkDoc();

  // Return active links ordered by order field
  const activeLinks = (doc.links || [])
    .filter(link => link.isActive)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return {
    profileTitle: doc.profileTitle,
    profileTagline: doc.profileTagline,
    profileBio: doc.profileBio,
    avatarUrl: doc.avatarUrl,
    socialLinks: doc.socialLinks,
    links: activeLinks
  };
}

export async function getAdminBioLinkConfig() {
  const doc = await getOrCreateBioLinkDoc();
  return doc;
}

export async function updateAdminBioLinkConfig(payload = {}) {
  const doc = await getOrCreateBioLinkDoc();

  if (payload.profileTitle !== undefined) doc.profileTitle = String(payload.profileTitle).trim();
  if (payload.profileTagline !== undefined) doc.profileTagline = String(payload.profileTagline).trim();
  if (payload.profileBio !== undefined) doc.profileBio = String(payload.profileBio).trim();
  if (payload.avatarUrl !== undefined) doc.avatarUrl = String(payload.avatarUrl).trim();
  if (payload.socialLinks !== undefined && typeof payload.socialLinks === 'object') {
    doc.socialLinks = {
      instagram: payload.socialLinks.instagram !== undefined ? String(payload.socialLinks.instagram).trim() : doc.socialLinks.instagram,
      whatsapp: payload.socialLinks.whatsapp !== undefined ? String(payload.socialLinks.whatsapp).trim() : doc.socialLinks.whatsapp,
      youtube: payload.socialLinks.youtube !== undefined ? String(payload.socialLinks.youtube).trim() : doc.socialLinks.youtube,
      website: payload.socialLinks.website !== undefined ? String(payload.socialLinks.website).trim() : doc.socialLinks.website
    };
  }
  if (payload.autoIncludeLiveEvents !== undefined) {
    doc.autoIncludeLiveEvents = Boolean(payload.autoIncludeLiveEvents);
  }

  if (Array.isArray(payload.links)) {
    doc.links = payload.links.map((link, index) => ({
      id: link.id || `link_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      title: String(link.title || '').trim(),
      subtitle: String(link.subtitle || '').trim(),
      url: String(link.url || '').trim(),
      badge: String(link.badge || '').trim(),
      icon: link.icon || 'Ticket',
      thumbnailUrl: String(link.thumbnailUrl || '').trim(),
      group: String(link.group || 'Events').trim(),
      isActive: link.isActive !== undefined ? Boolean(link.isActive) : true,
      isHighlighted: Boolean(link.isHighlighted),
      order: link.order !== undefined ? Number(link.order) : index,
      clickCount: Number(link.clickCount || 0)
    }));
  }

  await doc.save();
  return doc;
}

export async function syncLiveEventsToBioLinks() {
  const doc = await getOrCreateBioLinkDoc();
  const existingUrls = new Set((doc.links || []).map(l => l.url.toLowerCase()));

  // Fetch all non-test active upcoming events
  const events = await Event.find({
    status: { $in: ['upcoming', 'few_seats'] }
  }).sort({ date: 1 }).lean();

  const realEvents = events.filter(e => {
    const slug = (e.slug || '').toLowerCase();
    const name = (e.name || '').toLowerCase();
    return !slug.includes('test') && !slug.includes('isolation') && !name.includes('test');
  });

  let addedCount = 0;
  let currentMaxOrder = doc.links.reduce((max, l) => Math.max(max, l.order || 0), 0);

  for (const event of realEvents) {
    const eventUrl = event.externalRegistrationUrl || `/event/${event.slug || event._id}`;
    if (!existingUrls.has(eventUrl.toLowerCase())) {
      currentMaxOrder += 1;
      const isGrandFinale = event.isMegaEvent || event.isGuinnessAttempt || (event.slug || '').includes('25-october');
      doc.links.push({
        id: `link_event_${event._id}`,
        title: `${event.name || 'Couple Seminar'} (${event.city || 'Gujarat'})`,
        subtitle: `₹${event.price?.toLocaleString('en-IN') || '1,500'} / Couple • ${event.venue || event.city || 'Gujarat'}`,
        url: eventUrl,
        badge: isGrandFinale ? 'Grand Finale' : 'Book Pass',
        icon: 'Ticket',
        thumbnailUrl: event.bannerImage || event.heroImage || '/logo.png',
        group: isGrandFinale ? 'Grand Finale 2026' : 'Gujarat Seminars',
        isActive: true,
        isHighlighted: isGrandFinale,
        order: currentMaxOrder,
        clickCount: 0
      });
      existingUrls.add(eventUrl.toLowerCase());
      addedCount += 1;
    }
  }

  if (addedCount > 0) {
    await doc.save();
  }

  return {
    addedCount,
    totalLinks: doc.links.length,
    doc
  };
}

export async function incrementBioLinkClick(linkId) {
  if (!linkId) return;
  await BioLink.updateOne(
    { slug: 'default', 'links.id': linkId },
    { $inc: { 'links.$.clickCount': 1 } }
  );
}
