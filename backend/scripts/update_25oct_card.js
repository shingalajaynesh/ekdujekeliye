import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';

async function update25OctCard() {
  await connectDatabase();

  const dbs = ['ekdujekeliye', 'ekdujekeliye_test'];

  const card25Oct = {
    slug: '25oct',
    title: 'Ek Duje Ke Liye - Surat Guinness World Record',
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
    shareMessage: 'અમે એક દૂજે કે લિએ સુરત ગિનીસ વર્લ્ડ રેકોર્ડ સેમિનાર (25 ઓક્ટોબર 2026, પંડિત દીનદયાળ ઉપાધ્યાય ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/25oct',
    isActive: true,
    isDefault: false,
    order: 2,
    updatedAt: new Date()
  };

  for (const dbName of dbs) {
    const db = mongoose.connection.useDb(dbName).db;
    
    // Update both eventcards and event_cards collections to ensure consistency
    const colNames = ['eventcards', 'event_cards'];
    for (const col of colNames) {
      await db.collection(col).updateOne(
        { slug: '25oct' },
        { 
          $set: card25Oct,
          $setOnInsert: {
            viewsCount: 0,
            downloadsCount: 0,
            sharesCount: 0,
            createdAt: new Date()
          }
        },
        { upsert: true }
      );
      console.log(`✅ [${dbName}.${col}] Successfully updated 25oct card with Surat Guinness World Record & Couple invite frame`);
    }
  }

  console.log('🎉 25oct card updated in production & test databases!');
  process.exit(0);
}

update25OctCard().catch(err => {
  console.error('❌ Failed to update 25oct card:', err);
  process.exit(1);
});
