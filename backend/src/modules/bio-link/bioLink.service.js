import { BioLink } from '../../models/BioLink.js';
import { Event } from '../../models/Event.js';
import crypto from 'crypto';

const DEFAULT_LINKS = [
  {
    id: 'link_ahmedabad_28_29nov_event',
    title: 'Ek Duje Ke Liye - Apno Ke Liye - 28/29 Nov - Ahmedabad',
    subtitle: 'Sardar Patel Auditorium, Nikol • 28 & 29 Nov (Afternoon & Night Seminars)',
    url: 'https://wowsly.com/events/apno-ke-liye/3748',
    badge: 'Ahmedabad • 28-29 Nov',
    icon: 'Calendar',
    thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793655984/linktree/ahmedabad_apno_ke_liye_28_29.jpg',
    group: 'Ahmedabad Event',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: true,
    order: 0,
    clickCount: 0
  },
  {
    id: 'link_ahmedabad_19dec_event',
    title: 'Ek Duje Ke Liye - Fornex - 19 Dec - Ahmedabad - Pandit Deendayal',
    subtitle: 'Pandit Deendayal Auditorium • 19 December',
    url: 'https://wowsly.com/events/ak-duje-ke-liye-by-manish-vaghasiya/3780',
    badge: 'Fornex • 19 Dec',
    icon: 'Calendar',
    thumbnailUrl: 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/ahmedabad_19dec_pandit_dindayal.jpg',
    group: 'Ahmedabad Event',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: true,
    order: 1,
    clickCount: 0
  },
  {
    id: 'link_jamnagar_04dec_event',
    title: 'Ek Duje Ke Liye - 04 December - Jamnagar',
    subtitle: 'M.P. Shah Municipal Town Hall, Jamnagar • 04 December',
    url: 'https://wowsly.com/events/ek-duje-ke-liye---04-december---jamnagar/3601',
    badge: 'Jamnagar • 04 Dec',
    icon: 'Calendar',
    thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793271844/linktree/jamnagar_04dec_poster.jpg',
    group: 'Jamnagar Event',
    city: 'Jamnagar',
    isActive: true,
    isHighlighted: true,
    order: 2,
    clickCount: 0
  },
  {
    id: 'link_event_cards',
    title: 'Personalized Couple Event Cards',
    subtitle: 'Generate your free custom couple invitation card',
    url: '/event-card',
    badge: 'Free Card',
    icon: 'Sparkles',
    thumbnailUrl: '/logo.png',
    group: 'Special Initiatives',
    city: 'All',
    isActive: true,
    isHighlighted: false,
    order: 3,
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
    order: 4,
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
    order: 5,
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
    order: 6,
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
  }
  return doc;
}

export async function getPublicBioLinks() {
  const doc = await getOrCreateBioLinkDoc();

  // Return active links ordered by order field (excluding book links)
  const activeLinks = (doc.links || [])
    .filter(link => link.isActive && link.id !== 'link_ekdujekeliye_book' && link.url !== '/book')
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
      const isGrandFinale = event.isMegaEvent || event.isRecordAttempt || event.isGuinnessAttempt || (event.slug || '').includes('25-october');
      doc.links.push({
        id: `link_event_${event._id}`,
        title: `${event.name || 'Couple Seminar'} (${event.city || 'Gujarat'})`,
        subtitle: `₹${event.price?.toLocaleString('en-IN') || '1,500'} / Couple • ${event.venue || event.city || 'Gujarat'}`,
        url: eventUrl,
        badge: isGrandFinale ? 'Grand Finale' : 'Book Pass',
        icon: 'Ticket',
        thumbnailUrl: event.bannerImage || event.heroImage || '/logo.png',
        group: isGrandFinale ? 'Grand Finale 2026' : (event.city ? `${event.city} Event` : 'Upcoming Events'),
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
