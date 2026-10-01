import { BioLink } from '../../models/BioLink.js';
import { Event } from '../../models/Event.js';
import crypto from 'crypto';

const DEFAULT_LINKS = [
  {
    id: 'link_parivarotsav',
    title: 'પરિવારોત્સવ Events Links',
    subtitle: 'Special family transformation & parenting sessions',
    url: 'https://linktr.ee/parivarotsav',
    badge: 'Parivarotsav',
    icon: 'Users',
    thumbnailUrl: '/images/linktree/parivarotsav.jpg',
    group: 'પરિવારોત્સવ',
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
    group: 'SURAT EVENT',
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
    badge: 'Jamnagar',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/jamnagar.jpg',
    group: 'JAMNAGAR EVENT',
    isActive: true,
    isHighlighted: false,
    order: 2,
    clickCount: 0
  },
  {
    id: 'link_rajkot_event',
    title: 'Ek Duje Ke Liye ( RAJOKT 6-10-26 ) by 𝐒𝐀𝐏𝐏𝐇𝐈𝐑𝐄 𝐄𝐕𝐄𝐍𝐓𝐒',
    subtitle: 'Rajkot • 06th October by Sapphire Events',
    url: 'https://wowsly.com/events/ek-duje-ke-liye---06ᵗʰ-october-rajkot/3399',
    badge: 'Rajkot',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/rajkot.png',
    group: 'RAJKOT EVENT',
    isActive: true,
    isHighlighted: false,
    order: 3,
    clickCount: 0
  },
  {
    id: 'link_bhavnagar_event',
    title: 'Ek Duje Ke Liye | Bhavnagar 8-10-2026',
    subtitle: 'Bhavnagar • 08th October',
    url: 'https://wowsly.com/events/ek-duje-ke-liye/3413',
    badge: 'Bhavnagar',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/bhavnagar.png',
    group: 'BHAVANAGAR EVENT',
    isActive: true,
    isHighlighted: false,
    order: 4,
    clickCount: 0
  },
  {
    id: 'link_vadodara_event',
    title: 'Ek Duje Ke Liye - 23 oct Ekaa Event | Ekaa Events',
    subtitle: 'Vadodara • 23rd October by Ekaa Events',
    url: 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event',
    badge: 'Vadodara',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/vadodara.jpg',
    group: 'VADODARA EVENT',
    isActive: true,
    isHighlighted: false,
    order: 5,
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
    group: 'SPECIAL INITIATIVES',
    isActive: true,
    isHighlighted: false,
    order: 6,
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
    group: 'SUPPORT & CONTACT',
    isActive: true,
    isHighlighted: false,
    order: 7,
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
    group: 'OFFICIAL WEBSITE',
    isActive: true,
    isHighlighted: false,
    order: 8,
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
      profileBio: 'एक दूजे के लिए ❤️ by \nMANISH VAGHASIYA\nपति-पत्नी के बीच प्यार, विश्वास और\nमजबूत रिश्ते की गहरी समझ।',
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

  // Fetch all non-test active events
  const events = await Event.find({
    status: { $ne: 'DRAFT' }
  }).sort({ eventDate: 1 }).lean();

  const realEvents = events.filter(e => {
    const slug = (e.slug || '').toLowerCase();
    const name = (e.name || '').toLowerCase();
    return !slug.includes('test') && !slug.includes('isolation') && !name.includes('test');
  });

  let addedCount = 0;
  let currentMaxOrder = doc.links.reduce((max, l) => Math.max(max, l.order || 0), 0);

  for (const event of realEvents) {
    const eventUrl = `/event/${event.slug || event._id}`;
    if (!existingUrls.has(eventUrl.toLowerCase())) {
      currentMaxOrder += 1;
      const isGrandFinale = event.isMegaEvent || event.isGuinnessAttempt || (event.slug || '').includes('25-october');
      doc.links.push({
        id: `link_event_${event._id}`,
        title: `${event.name || 'Couple Seminar'} (${event.city || 'Gujarat'})`,
        subtitle: `₹${event.price?.toLocaleString('en-IN') || '1,500'} / Couple • ${event.venueName || event.city || 'Gujarat'}`,
        url: eventUrl,
        badge: isGrandFinale ? 'Grand Finale' : 'Book Pass',
        icon: 'Ticket',
        thumbnailUrl: event.bannerImage || event.heroImage || '/logo.png',
        group: isGrandFinale ? 'Grand Finale 2026' : 'Upcoming Seminars',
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
