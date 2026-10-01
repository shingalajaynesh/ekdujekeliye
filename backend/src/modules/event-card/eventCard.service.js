import { EventCard } from '../../models/EventCard.js';

export const DEFAULT_EVENT_CARDS = [
  {
    slug: '3oct',
    title: 'Ek Dooje Ke Liye - Ahmedabad Mega Seminar',
    subtitle: 'Live Life-Transforming Couple Seminar by Manish Vaghasiya',
    eventDate: '03 October 2026',
    city: 'Ahmedabad',
    venue: 'Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad',
    coachName: 'Manish Vaghasiya',
    badgeText: 'Ahmedabad Special • 03 Oct',
    frameImageUrl: '/images/ek-dooje-ke-liye-frame-cutout.png',
    frameWidth: 847,
    frameHeight: 1505,
    archGeometry: {
      centerX: 423.5,
      centerY: 630,
      radius: 231.5,
      leftX: 192,
      rightX: 655,
      bottomY: 1000,
      contentCenterY: 699,
      width: 463,
      height: 601.5
    },
    shareMessage: 'તમારું એક દુજે કે લિયે પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ તૈયાર છે!\n\nતારીખ: 03 ઓક્ટોબર, શનિવાર | રાત્રે 8:00 કલાકે\nસ્થળ: શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ\nટ્રાન્સફોર્મેશન કોચ: મનીષ વઘાસીયા\n\nતમે પણ તમારો ફોટો મૂકીને ફ્રી કાર્ડ બનાવો:\nhttps://www.ekdujekeliye.in/event-card/3oct',
    isActive: true,
    isDefault: true,
    order: 0,
    viewsCount: 0,
    downloadsCount: 0,
    sharesCount: 0
  },
  {
    slug: '23oct',
    title: 'Ek Duje Ke Liye - Vadodara Seminar',
    subtitle: 'Exclusive Couples Transformational Seminar by Manish Vaghasiya',
    eventDate: '23 October 2026',
    city: 'Vadodara',
    venue: 'Ekaa Event Center, Vadodara',
    coachName: 'Manish Vaghasiya',
    badgeText: 'Vadodara Special • 23 Oct',
    frameImageUrl: '/images/ek-dooje-ke-liye-frame-cutout.png',
    frameWidth: 847,
    frameHeight: 1505,
    archGeometry: {
      centerX: 423.5,
      centerY: 630,
      radius: 231.5,
      leftX: 192,
      rightX: 655,
      bottomY: 1000,
      contentCenterY: 699,
      width: 463,
      height: 601.5
    },
    shareMessage: 'તમારું એક દુજે કે લિયે વડોદરા સેમિનાર પર્સનલાઇઝ્ડ કાર્ડ તૈયાર છે!\n\nતારીખ: 23 ઓક્ટોબર 2026\nસ્થળ: વડોદરા (Ekaa Event)\nટ્રાન્સફોર્મેશન કોચ: મનીષ વઘાસીયા\n\nતમારો ફોટો મૂકીને ફ્રી કાર્ડ બનાવો:\nhttps://www.ekdujekeliye.in/event-card/23oct',
    isActive: true,
    isDefault: false,
    order: 1,
    viewsCount: 0,
    downloadsCount: 0,
    sharesCount: 0
  },
  {
    slug: '25oct',
    title: 'Ek Duje Ke Liye - Surat Guinness World Record',
    subtitle: 'Historical World Record Gathering of 3,350+ Couples',
    eventDate: '25 October 2026',
    city: 'Surat',
    venue: 'Surat International Exhibition & Convention Centre (SIECC), Sarsana, Surat',
    coachName: 'Manish Vaghasiya',
    badgeText: 'Surat World Record • 25 Oct',
    frameImageUrl: '/images/ek-dooje-ke-liye-frame-cutout.png',
    frameWidth: 847,
    frameHeight: 1505,
    archGeometry: {
      centerX: 423.5,
      centerY: 630,
      radius: 231.5,
      leftX: 192,
      rightX: 655,
      bottomY: 1000,
      contentCenterY: 699,
      width: 463,
      height: 601.5
    },
    shareMessage: 'તમારું એક દુજે કે લિયે સુરત ગિનીસ બુક વર્લ્ડ રેકોર્ડ ઇવેન્ટ પર્સનલાઇઝ્ડ કાર્ડ તૈયાર છે!\n\nતારીખ: 25 ઓક્ટોબર 2026\nસ્થળ: SIECC, સરસાણા, સુરત\nઐતિહાસિક 3,350+ દંપતીઓનો મહાસંગમ!\nટ્રાન્સફોર્મેશન કોચ: મનીષ વઘાસીયા\n\nતમારો ફોટો મૂકીને ફ્રી કાર્ડ બનાવો:\nhttps://www.ekdujekeliye.in/event-card/25oct',
    isActive: true,
    isDefault: false,
    order: 2,
    viewsCount: 0,
    downloadsCount: 0,
    sharesCount: 0
  }
];

import fs from 'fs';
import path from 'path';

/**
 * Seed default event cards if database collection is empty
 * Deduplicates any duplicate slugs
 */
export async function seedDefaultCardsIfNeeded() {
  try {
    // 1. Ensure all default cards exist
    for (const def of DEFAULT_EVENT_CARDS) {
      const existing = await EventCard.findOne({ slug: def.slug });
      if (!existing) {
        await EventCard.create(def);
      }
    }

    // 2. Remove any duplicate cards with identical slugs
    const allCards = await EventCard.find().sort({ viewsCount: -1, createdAt: 1 });
    const seenSlugs = new Set();
    for (const card of allCards) {
      if (seenSlugs.has(card.slug)) {
        await EventCard.findByIdAndDelete(card._id);
      } else {
        seenSlugs.add(card.slug);
      }
    }
  } catch (error) {
    console.error('[EventCard Service] Seed error:', error);
  }
}

/**
 * Save an uploaded frame overlay image to uploads/frames and sync to frontend
 */
export async function saveUploadedFrame(fileBuffer, originalName = 'event-frame.png') {
  const uploadsFramesDir = path.resolve(process.cwd(), 'uploads', 'frames');
  if (!fs.existsSync(uploadsFramesDir)) {
    fs.mkdirSync(uploadsFramesDir, { recursive: true });
  }

  const safeName = String(originalName || 'event-frame.png').replace(/[^a-zA-Z0-9.-]/g, '_');
  const filename = `frame_${Date.now()}_${safeName}`;
  const targetPath = path.join(uploadsFramesDir, filename);

  fs.writeFileSync(targetPath, fileBuffer);

  // Sync to frontend/public/images/frames if running in mono-repo
  try {
    const frontendFramesDir = path.resolve(process.cwd(), '..', 'frontend', 'public', 'images', 'frames');
    if (!fs.existsSync(frontendFramesDir)) {
      fs.mkdirSync(frontendFramesDir, { recursive: true });
    }
    fs.copyFileSync(targetPath, path.join(frontendFramesDir, filename));
  } catch (_) {}

  return `/uploads/frames/${filename}`;
}

/**
 * Get public card by slug
 * Atomically increments viewsCount if trackView is true
 */
export async function getCardBySlug(rawSlug, trackView = false) {
  await seedDefaultCardsIfNeeded();
  const slug = String(rawSlug || '').trim().toLowerCase();

  let card = null;
  if (trackView) {
    card = await EventCard.findOneAndUpdate(
      { slug, isActive: true },
      { $inc: { viewsCount: 1 } },
      { new: true, lean: true }
    );
  } else {
    card = await EventCard.findOne({ slug, isActive: true }).lean();
  }

  // If not found in DB, check fallback defaults
  if (!card) {
    const fallback = DEFAULT_EVENT_CARDS.find((c) => c.slug === slug);
    if (fallback) return fallback;
  }

  return card;
}

/**
 * Get active default card for redirection
 */
export async function getDefaultCard() {
  await seedDefaultCardsIfNeeded();

  let card = await EventCard.findOne({ isDefault: true, isActive: true }).lean();
  if (!card) {
    card = await EventCard.findOne({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
  }
  if (!card) {
    return DEFAULT_EVENT_CARDS[0];
  }
  return card;
}

/**
 * Atomically record download count
 */
export async function recordCardDownload(rawSlug) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  const updated = await EventCard.findOneAndUpdate(
    { slug },
    { $inc: { downloadsCount: 1 } },
    { new: true, lean: true }
  );
  return updated;
}

/**
 * Atomically record share count
 */
export async function recordCardShare(rawSlug) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  const updated = await EventCard.findOneAndUpdate(
    { slug },
    { $inc: { sharesCount: 1 } },
    { new: true, lean: true }
  );
  return updated;
}

/**
 * Super Admin: Get all cards + consolidated analytics
 */
export async function getAllCardsAdmin() {
  await seedDefaultCardsIfNeeded();

  const cards = await EventCard.find().sort({ order: 1, createdAt: -1 }).lean();

  const totalCards = cards.length;
  let totalViews = 0;
  let totalDownloads = 0;
  let totalShares = 0;

  for (const c of cards) {
    totalViews += Number(c.viewsCount || 0);
    totalDownloads += Number(c.downloadsCount || 0);
    totalShares += Number(c.sharesCount || 0);
  }

  const overallConversion = totalViews > 0 
    ? ((totalDownloads / totalViews) * 100).toFixed(1) 
    : '0.0';

  return {
    cards,
    analytics: {
      totalCards,
      totalViews,
      totalDownloads,
      totalShares,
      overallConversionRate: `${overallConversion}%`
    }
  };
}

/**
 * Super Admin: Create new event card
 */
export async function createCard(data) {
  const slug = String(data.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  if (!slug) {
    throw new Error('A valid alphanumeric slug is required (e.g. 3oct, 25oct).');
  }

  const existing = await EventCard.findOne({ slug });
  if (existing) {
    throw new Error(`An event card with slug "${slug}" already exists.`);
  }

  // If isDefault is true, unset default on other cards
  if (data.isDefault) {
    await EventCard.updateMany({}, { $set: { isDefault: false } });
  }

  const card = await EventCard.create({
    slug,
    title: String(data.title || '').trim(),
    subtitle: String(data.subtitle || '').trim(),
    eventDate: String(data.eventDate || '').trim(),
    city: String(data.city || 'Ahmedabad').trim(),
    venue: String(data.venue || '').trim(),
    coachName: String(data.coachName || 'Manish Vaghasiya').trim(),
    frameImageUrl: String(data.frameImageUrl || '/images/ek-dooje-ke-liye-frame-cutout.png').trim(),
    frameWidth: Number(data.frameWidth) || 847,
    frameHeight: Number(data.frameHeight) || 1505,
    archGeometry: data.archGeometry || DEFAULT_EVENT_CARDS[0].archGeometry,
    shareMessage: String(data.shareMessage || '').trim(),
    badgeText: String(data.badgeText || 'Special Event Card').trim(),
    isActive: data.isActive !== false,
    isDefault: !!data.isDefault,
    order: Number(data.order) || 0
  });

  return card;
}

/**
 * Super Admin: Update existing event card
 */
export async function updateCard(id, data) {
  const existing = await EventCard.findById(id);
  if (!existing) {
    throw new Error('Event card not found.');
  }

  if (data.slug) {
    const slug = String(data.slug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    
    if (slug !== existing.slug) {
      const duplicate = await EventCard.findOne({ slug, _id: { $ne: id } });
      if (duplicate) {
        throw new Error(`Slug "${slug}" is already in use by another card.`);
      }
      existing.slug = slug;
    }
  }

  if (data.isDefault && !existing.isDefault) {
    await EventCard.updateMany({ _id: { $ne: id } }, { $set: { isDefault: false } });
    existing.isDefault = true;
  } else if (data.isDefault !== undefined) {
    existing.isDefault = !!data.isDefault;
  }

  if (data.title !== undefined) existing.title = String(data.title).trim();
  if (data.subtitle !== undefined) existing.subtitle = String(data.subtitle).trim();
  if (data.eventDate !== undefined) existing.eventDate = String(data.eventDate).trim();
  if (data.city !== undefined) existing.city = String(data.city).trim();
  if (data.venue !== undefined) existing.venue = String(data.venue).trim();
  if (data.coachName !== undefined) existing.coachName = String(data.coachName).trim();
  if (data.frameImageUrl !== undefined) existing.frameImageUrl = String(data.frameImageUrl).trim();
  if (data.badgeText !== undefined) existing.badgeText = String(data.badgeText).trim();
  if (data.shareMessage !== undefined) existing.shareMessage = String(data.shareMessage).trim();
  if (data.isActive !== undefined) existing.isActive = !!data.isActive;
  if (data.order !== undefined) existing.order = Number(data.order);
  if (data.archGeometry) existing.archGeometry = { ...existing.archGeometry, ...data.archGeometry };

  await existing.save();
  return existing;
}

/**
 * Super Admin: Delete event card
 */
export async function deleteCard(id) {
  const card = await EventCard.findById(id);
  if (!card) {
    throw new Error('Event card not found.');
  }

  const wasDefault = card.isDefault;
  await EventCard.findByIdAndDelete(id);

  // If deleted card was default, set another card as default
  if (wasDefault) {
    const nextCard = await EventCard.findOne({ isActive: true }).sort({ order: 1 });
    if (nextCard) {
      nextCard.isDefault = true;
      await nextCard.save();
    }
  }

  return { success: true, deletedSlug: card.slug };
}
