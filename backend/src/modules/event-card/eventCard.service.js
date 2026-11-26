import fs from 'fs';
import path from 'path';
import { EventCard } from '../../models/EventCard.js';
import { r2Provider } from '../../integrations/r2/r2.provider.js';

export const DEFAULT_ARCH_GEOMETRY = {
  centerX: 423.5,
  centerY: 630,
  radius: 231.5,
  leftX: 192,
  rightX: 655,
  bottomY: 1000,
  topApexY: 398.5,
  contentCenterY: 699,
  width: 463,
  height: 601.5
};

export const DEFAULT_SEEDED_CARD = {
  slug: '3oct',
  title: 'Ek Dooje Ke Liye - Couple Seminar',
  subtitle: 'અમદાવાદ - ખાસ કપલ્સ માટે લાઈફ ચેન્જિંગ સેમિનાર',
  eventDate: '03 October 2026',
  city: 'Ahmedabad',
  venue: 'Ahmedabad Management Association (AMA), ATIRA Campus, Dr. Vikram Sarabhai Marg, Ahmedabad',
  coachName: 'Manish Vaghasiya',
  frameImageUrl: '/frame_template.png',
  frameWidth: 847,
  frameHeight: 1505,
  archGeometry: DEFAULT_ARCH_GEOMETRY,
  shareMessage: 'તમારું Ek Dooje Ke Liye પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ તૈયાર છે! અમદાવાદ કપલ સેમિનાર - 3 ઓક્ટોબર 2026. તમે પણ તમારો ફોટો મૂકીને ફ્રી કાર્ડ બનાવો: https://www.ekdujekeliye.in/event-card/3oct',
  badgeText: '03 Oct 2026 • Ahmedabad',
  isActive: true,
  isDefault: true,
  order: 1
};

export const DEFAULT_SURAT_CARD = {
  slug: '25oct',
  title: 'Ek Duje Ke Liye - Surat World Record',
  subtitle: 'Pro Edition • 3500 Couples • 25 October 2026',
  eventDate: '25 October 2026',
  city: 'Surat',
  venue: 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
  coachName: 'Manish Vaghasiya',
  badgeText: 'Surat World Record • 25 Oct',
  frameImageUrl: '/images/frames/couple_invite_25oct.png',
  frameWidth: 1200,
  frameHeight: 1499,
  archGeometry: {
    shape: 'ellipse',
    centerX: 917.5,
    centerY: 235,
    radius: 226.5,
    radiusX: 226.5,
    radiusY: 197,
    leftX: 691,
    rightX: 1144,
    bottomY: 432,
    contentCenterY: 235,
    width: 453,
    height: 394
  },
  namingConfig: {
    enabled: true,
    label: 'તમારું / કપલનું નામ (Couple Name)',
    placeholder: 'દા.ત. શૈલેષ & રેશ્મા (Shailesh & Reshma)',
    x: 910,
    y: 470,
    boxX: 750,
    boxY: 452,
    boxWidth: 320,
    boxHeight: 36,
    maxWidth: 310,
    fontSize: 22,
    color: '#FFFFFF',
    align: 'center'
  },
  shareMessage: 'અમે એક દૂજે કે લિએ સુરત વિશ્વ રેકોર્ડ સેમિનાર (25 ઓક્ટોબર 2026, પંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/25oct',
  isActive: true,
  isDefault: false,
  order: 2
};

export const DEFAULT_28OCT_CARD = {
  slug: '28oct',
  title: 'Ek Duje Ke Liye - Apno Ke Liye',
  subtitle: 'શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ • 28 & 29 November',
  eventDate: '28 & 29 November 2026',
  city: 'Ahmedabad',
  venue: 'Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad',
  coachName: 'Manish Vaghasiya',
  badgeText: 'Ahmedabad • 28-29 Nov',
  frameImageUrl: '/images/frames/couple_invite_28oct.png',
  frameWidth: 2520,
  frameHeight: 4480,
  archGeometry: {
    shape: 'rectangle',
    centerX: 1259.5,
    centerY: 2070.0,
    radius: 0,
    radiusX: 0,
    radiusY: 0,
    leftX: 568,
    rightX: 1951,
    bottomY: 2945,
    contentCenterY: 2070.0,
    width: 1384,
    height: 1751
  },
  namingConfig: {
    enabled: false,
    label: 'તમારું / કપલનું નામ (Couple Name)',
    placeholder: 'દા.ત. શૈલેષ & રેશ્મા (Shailesh & Reshma)',
    x: 1260,
    y: 3000,
    fontSize: 34,
    color: '#FFFFFF',
    align: 'center'
  },
  shareMessage: 'અમે એક દૂજે કે લિએ - આપનો કે લિએ સેમિનાર (28 & 29 નવેમ્બર 2026, શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/28oct',
  isActive: true,
  isDefault: false,
  order: 3
};

export const DEFAULT_28NOV_CARD = {
  ...DEFAULT_28OCT_CARD,
  slug: '28nov',
  shareMessage: 'અમે એક દૂજે કે લિએ - આપનો કે લિએ સેમિનાર (28 & 29 નવેમ્બર 2026, શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/28nov',
  order: 4
};

/**
 * Save an uploaded frame overlay image to Cloudflare R2 or local uploads/frames
 */
export async function saveUploadedFrame(fileBuffer, originalName = 'event-frame.png') {
  const safeName = String(originalName || 'event-frame.png').replace(/[^a-zA-Z0-9.-]/g, '_');
  const filename = `frame_${Date.now()}_${safeName}`;

  // Try Cloudflare R2 Public Bucket first if enabled
  if (r2Provider.enabled) {
    try {
      const publicUrl = await r2Provider.upload({
        data: fileBuffer,
        folder: 'frames',
        filename,
        bucket: r2Provider.publicBucket,
        contentType: 'image/png'
      });
      if (publicUrl) {
        return publicUrl;
      }
    } catch (r2Err) {
      console.warn('[EventCard] R2 upload failed, falling back to local filesystem:', r2Err.message);
    }
  }

  // Local filesystem storage
  const uploadsFramesDir = path.resolve(process.cwd(), 'uploads', 'frames');
  if (!fs.existsSync(uploadsFramesDir)) {
    fs.mkdirSync(uploadsFramesDir, { recursive: true });
  }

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
 * Get public card by slug strictly from MongoDB.
 * Atomically increments viewsCount if trackView is true.
 * Returns null if the card has been deleted or is inactive.
 */
export async function getCardBySlug(rawSlug, trackView = false) {
  const slug = String(rawSlug || '').trim().toLowerCase();
  if (!slug) return null;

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

  // If slug is '3oct' and not found in database, seed it on-the-fly
  if (!card && slug === '3oct') {
    try {
      const created = await EventCard.create(DEFAULT_SEEDED_CARD);
      return created.toObject ? created.toObject() : created;
    } catch (_) {
      return DEFAULT_SEEDED_CARD;
    }
  }

  // If slug is '25oct' and not found in database, seed it on-the-fly
  if (!card && slug === '25oct') {
    try {
      const created = await EventCard.create(DEFAULT_SURAT_CARD);
      return created.toObject ? created.toObject() : created;
    } catch (_) {
      return DEFAULT_SURAT_CARD;
    }
  }

  // If slug is '28oct' and not found in database, seed it on-the-fly
  if (!card && slug === '28oct') {
    try {
      const created = await EventCard.create(DEFAULT_28OCT_CARD);
      return created.toObject ? created.toObject() : created;
    } catch (_) {
      return DEFAULT_28OCT_CARD;
    }
  }

  // If slug is '28nov' or legacy '28no' and not found in database, seed it or link to 28oct
  if (!card && (slug === '28nov' || slug === '28no')) {
    const existingOct = await EventCard.findOne({ slug: '28oct', isActive: true }).lean();
    if (existingOct) return existingOct;
    try {
      const created = await EventCard.create(DEFAULT_28NOV_CARD);
      return created.toObject ? created.toObject() : created;
    } catch (_) {
      return DEFAULT_28NOV_CARD;
    }
  }

  return card;
}

/**
 * Get active default card for redirection strictly from MongoDB.
 * Falls back to seeding 3oct default if no active card exists.
 */
export async function getDefaultCard() {
  let card = await EventCard.findOne({ isDefault: true, isActive: true }).lean();
  if (!card) {
    card = await EventCard.findOne({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
  }

  if (!card) {
    try {
      const created = await EventCard.create(DEFAULT_SEEDED_CARD);
      return created.toObject ? created.toObject() : created;
    } catch (_) {
      return DEFAULT_SEEDED_CARD;
    }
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
 * Admin: Get all cards from MongoDB + real-time consolidated analytics
 */
export async function getAllCardsAdmin() {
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
 * Admin: Create new event card dynamically in MongoDB
 */
export async function createCard(data) {
  let slug = String(data.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  if (!slug) {
    const base = String(data.title || data.eventDate || data.city || 'card')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30);
    slug = base || `card-${Date.now().toString(36)}`;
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
    frameImageUrl: String(data.frameImageUrl || '/frame_template.png').trim(),
    frameWidth: Number(data.frameWidth) || 847,
    frameHeight: Number(data.frameHeight) || 1505,
    archGeometry: data.archGeometry || DEFAULT_ARCH_GEOMETRY,
    namingConfig: data.namingConfig || { enabled: false },
    shareMessage: String(data.shareMessage || '').trim(),
    badgeText: String(data.badgeText || 'Special Event Card').trim(),
    isActive: data.isActive !== false,
    isDefault: !!data.isDefault,
    order: Number(data.order) || 0
  });

  return card;
}

/**
 * Admin: Update existing event card in MongoDB (modify slug, title, image, etc.)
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
    
    if (slug && slug !== existing.slug) {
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
  if (data.frameWidth !== undefined) existing.frameWidth = Number(data.frameWidth) || 847;
  if (data.frameHeight !== undefined) existing.frameHeight = Number(data.frameHeight) || 1505;
  if (data.badgeText !== undefined) existing.badgeText = String(data.badgeText).trim();
  if (data.shareMessage !== undefined) existing.shareMessage = String(data.shareMessage).trim();
  if (data.isActive !== undefined) existing.isActive = !!data.isActive;
  if (data.order !== undefined) existing.order = Number(data.order);
  if (data.archGeometry) existing.archGeometry = { ...existing.archGeometry, ...data.archGeometry };
  if (data.namingConfig) existing.namingConfig = { ...existing.namingConfig, ...data.namingConfig };

  await existing.save();
  return existing;
}

/**
 * Admin: Delete any event card permanently from MongoDB
 */
export async function deleteCard(id) {
  const card = await EventCard.findById(id);
  if (!card) {
    throw new Error('Event card not found.');
  }

  const wasDefault = card.isDefault;
  await EventCard.findByIdAndDelete(id);

  // If the deleted card was default, make the next active card default
  if (wasDefault) {
    const nextCard = await EventCard.findOne({ isActive: true }).sort({ order: 1 });
    if (nextCard) {
      nextCard.isDefault = true;
      await nextCard.save();
    }
  }

  return { success: true, deletedSlug: card.slug, message: `Card "${card.title}" (${card.slug}) deleted successfully.` };
}
