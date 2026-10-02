import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';

async function seed() {
  await connectDatabase();
  const mainDb = mongoose.connection.useDb('ekdujekeliye').db;

  const defaultArch = {
    centerX: 423.5,
    centerY: 630,
    radius: 231.5,
    leftX: 192,
    rightX: 655,
    bottomY: 1000,
    contentCenterY: 699,
    width: 463,
    height: 601.5
  };

  const cards = [
    {
      slug: '3oct',
      title: 'Ek Dooje Ke Liye - Ahmedabad Couple Seminar',
      subtitle: 'Live Life-Transforming Couple Seminar by Manish Vaghasiya',
      eventDate: '03 October 2026',
      city: 'Ahmedabad',
      venue: 'Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad',
      coachName: 'Manish Vaghasiya',
      badgeText: 'Ahmedabad Special • 03 Oct',
      frameImageUrl: '/images/ek-dooje-ke-liye-frame-cutout.png',
      frameWidth: 847,
      frameHeight: 1505,
      archGeometry: defaultArch,
      shareMessage: 'મારું એક દૂજે કે લિયે અમદાવાદ કપલ સેમિનારનું આમંત્રણ કાર્ડ તૈયાર છે! તારીખ: 03 ઓક્ટોબર 2026. તમારું કાર્ડ પણ બનાવો:',
      isActive: true,
      isDefault: true,
      order: 1,
      viewsCount: 0,
      downloadsCount: 0,
      sharesCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      slug: '25oct',
      title: 'Ek Duje Ke Liye - Surat Grand Finale Mega Seminar',
      subtitle: 'Grand Finale 2026 Couple Seminar with Guinness Record Attempt',
      eventDate: '25 October 2026',
      city: 'Surat',
      venue: 'Surat, Gujarat',
      coachName: 'Manish Vaghasiya',
      badgeText: 'Surat Grand Finale • 25 Oct',
      frameImageUrl: '/images/ek-dooje-ke-liye-frame-cutout.png',
      frameWidth: 847,
      frameHeight: 1505,
      archGeometry: defaultArch,
      shareMessage: 'મારું એક દૂજે કે લિયે સુરત ગ્રાન્ડ ફિનાલેનું આમંત્રણ કાર્ડ તૈયાર છે! તારીખ: 25 ઓક્ટોબર 2026. તમારું કાર્ડ પણ બનાવો:',
      isActive: true,
      isDefault: false,
      order: 2,
      viewsCount: 0,
      downloadsCount: 0,
      sharesCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  for (const c of cards) {
    await mainDb.collection('event_cards').updateOne(
      { slug: c.slug },
      { $set: c },
      { upsert: true }
    );
    console.log('✅ Seeded event card:', c.slug, '-', c.title);
  }

  const count = await mainDb.collection('event_cards').countDocuments({});
  console.log(`🎉 Total event_cards in database: ${count}`);
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
