/**
 * Purpose: Seed high-quality couple bonding activities and quizzes in 3 languages (English, Gujarati, Hindi).
 * Collections: activities
 * Environments: test, production (explicit flag required)
 * Rollback: Re-run with --rollback to remove seeded activities by title and eventId.
 *
 * Usage:
 *   node backend/scripts/seed/seed_activities.mjs                      # Dry run on test DB
 *   node backend/scripts/seed/seed_activities.mjs --execute            # Execute on test DB
 *   node backend/scripts/seed/seed_activities.mjs --execute --prod     # Execute on production DB
 *   node backend/scripts/seed/seed_activities.mjs --execute --both     # Execute on both test & production DBs
 *   node backend/scripts/seed/seed_activities.mjs --verify             # Verify seeded activities
 */

import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';
import { Activity } from '../../src/models/Activity.js';
import { validateActivity, validatePublication } from '../../src/modules/activity/activity.policy.js';

const isExecute = process.argv.includes('--execute');
const isProd = process.argv.includes('--prod');
const isBoth = process.argv.includes('--both');
const isVerify = process.argv.includes('--verify');
const isRollback = process.argv.includes('--rollback');

// Candidate events to seed activities for:
// 1. prog-2026-09-19 (Zaverchand Meghani Auditorium, Bhavnagar - EK08-355's event)
// 2. prog-25oct-mega-seminar-2026 (World Record Couple Seminar, Surat - 25 Oct 2026)
const TARGET_EVENT_IDS = ['prog-2026-09-19', 'prog-25oct-mega-seminar-2026'];

// Trilingual activity templates (Strictly plain text, no emojis, full validation)
const ACTIVITIES_BLUEPRINT = [
  {
    title: 'Our Dream Couple Getaway Style',
    description: "Both of you pick the weekend retreat style that best recharges your connection without looking at each other's screen, then reveal and compare!",
    targetAudience: 'COUPLE',
    category: 'DAILY_BONDING',
    type: 'CHOICE',
    estimatedMinutes: 5,
    sortOrder: 1,
    options: [
      'Peaceful nature cabin with hot tea, rain, and no mobile phones',
      'Vibrant coastal resort with beach walks and candlelight dinners',
      'Cultural heritage stay with local food walks and quiet sunsets',
      'Cozy staycation at home with favourite movies and home-cooked meals'
    ],
    mentorNote: 'Aligning on how you both unwind prevents subtle burnout and keeps romance intentional. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'આપણી પસંદગીની વેકેશન શૈલી',
        description: 'એકબીજાની સ્ક્રીન જોયા વગર પસંદ કરો કે કઈ રીતનો વીકેન્ડ તમારા સંબંધને સૌથી વધુ તાજગી આપશે, પછી સાથે પરિણામ જુઓ!',
        mentorNote: 'બંનેને કઈ બાબતથી શાંતિ મળે છે તે સમજવાથી સંબંધમાં અજાણતા થતો થાક દૂર થાય છે અને પ્રેમ જીવંત રહે છે. - શ્રી મનીષ વઘાસિયા',
        options: [
          'શાંત કુદરતી વાતાવરણમાં ગરમ ચા, વરસાદ અને ફોન વગરનો સમય',
          'સમુદ્ર કિનારે રિસોર્ટ, સાંજની સહેલ અને કેન્ડલલાઈટ ડિનર',
          'ઐતિહાસિક હેરિટેજ સ્થળ, સ્થાનિક વાનગીઓ અને શાંત સૂર્યાસ્ત',
          'ઘરમાં આરામદાયક સ્ટેકેશન, મનપસંદ ફિલ્મો અને ઘરનું સ્વાદિષ્ટ ભોજન'
        ]
      },
      hi: {
        title: 'हमारे सपनों का वेकेशन स्टाइल',
        description: 'एक-दूसरे की स्क्रीन देखे बिना चुनें कि किस तरह का वीकेंड आपके रिश्ते में सबसे ज्यादा नई ताजगी लाएगा, फिर साथ में देखें!',
        mentorNote: 'दोनों को किस बात से सुकून मिलता है यह समझने से रिश्ते में ताजगी और सहज मिठास बनी रहती है। - श्री मनीष वघासिया',
        options: [
          'शांत प्राकृतिक माहौल, गरम चाय, बारिश और मोबाइल से पूरी तरह दूर समय',
          'समुद्र तट का रिसॉर्ट, शाम की वॉक और कैंडललाइट डिनर',
          'ऐतिहासिक हेरिटेज स्थल, स्वादिष्ट स्थानीय व्यंजन और शांत सूर्यास्त',
          'घर पर आरामदायक स्टेकेशन, मनपसंद फिल्में और घर का स्वादिष्ट खाना'
        ]
      }
    }
  },
  {
    title: 'Gratitude, Growth and Unspoken Words',
    description: 'Take a quiet moment together. Reflect on these three questions and share your authentic feelings with each other.',
    targetAudience: 'COUPLE',
    category: 'DAILY_BONDING',
    type: 'REFLECTION',
    estimatedMinutes: 15,
    sortOrder: 2,
    promptQuestions: [
      'What is one small effort of yours that I noticed this week and felt truly grateful for?',
      'When during our daily routine do you feel most loved and understood by me?',
      'What is one shared dream we want to work towards together in the coming months?'
    ],
    mentorNote: 'Expressing gratitude openly transforms an ordinary routine into a deeply fulfilling relationship. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'કૃતજ્ઞતા, વિશ્વાસ અને દિલની વાત',
        description: 'થોડીવાર શાંતિથી સાથે બેસો. આ ત્રણ પ્રશ્નો પર વિચાર કરો અને એકબીજા સાથે દિલથી પોતાના વિચારો વહેંચો.',
        mentorNote: 'નાનામાં નાની વાત માટે કૃતજ્ઞતા વ્યક્ત કરવાથી સામાન્ય સંસાર પણ અદ્ભુત પ્રેમયાત્રા બની જાય છે. - શ્રી મનીષ વઘાસિયા',
        promptQuestions: [
          'આ અઠવાડિયે તમારો એવો કયો નાનો પ્રયાસ હતો જે મેં જોયો અને મને તમારા માટે ખૂબ આદર થયો?',
          'આપણી દિનચર્યામાં એવો કયો સમય છે જ્યારે તમને મારા તરફથી સૌથી વધુ પ્રેમ અને સાથ અનુભવાય છે?',
          'આવનારા મહિનાઓમાં આપણે બંને સાથે મળીને કયું એક સપનું સાકાર કરવા માંગીએ છીએ?'
        ]
      },
      hi: {
        title: 'आभार, विश्वास और दिल की बात',
        description: 'कुछ पल शांति से साथ बैठें। इन तीन प्रश्नों पर विचार करें और एक-दूसरे के साथ पूरी सच्चाई से अपने भाव साझा करें।',
        mentorNote: 'छोटी-छोटी बातों के लिए आभार व्यक्त करने से रोजमर्रा का जीवन भी गहरे प्रेम का अनुभव बन जाता है। - श्री मनीष वघासिया',
        promptQuestions: [
          'इस सप्ताह आपका ऐसा कौन सा प्रयास था जिस पर मेरा ध्यान गया और मुझे दिल से खुशी हुई?',
          'हमारी दिनचर्या में ऐसा कौन सा समय है जब आपको मेरे प्यार और साथ का सबसे गहरा अहसास होता है?',
          'आने वाले महीनों में हम दोनों मिलकर अपने किस एक साझे सपने को पूरा करना चाहते हैं?'
        ]
      }
    }
  },
  {
    title: 'Five Minutes of Undivided Presence',
    description: "Put all phones aside. Hold each other's hands and look gently into each other's eyes for five minutes. First partner speaks for 2.5 minutes while the other listens without interrupting, then switch.",
    targetAudience: 'COUPLE',
    category: 'DAILY_BONDING',
    type: 'TIMER',
    estimatedMinutes: 5,
    sortOrder: 3,
    mentorNote: 'Listening without rushing to fix or defend is the highest form of marital respect. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'પાંચ મિનિટનું સંપૂર્ણ સમર્પણ અને મૌન સંવાદ',
        description: 'ફોન બાજુ પર મૂકી દો. એકબીજાના હાથ પકડો અને પાંચ મિનિટ શાંતિથી આંખોમાં આંખો પરોવો. પહેલી અઢી મિનિટ એક સાથી બોલે અને બીજો ધ્યાનથી સાંભળે, પછી વારો બદલો.',
        mentorNote: 'સામા પક્ષને સુધારવા કે દલીલ કરવાને બદલે ફક્ત સમજવા માટે સાંભળવું એ જ લગ્નજીવનનું સૌથી મોટું સન્માન છે. - શ્રી મનીષ વઘાસિયા'
      },
      hi: {
        title: 'पांच मिनट का एकाग्र जुड़ाव और मौन संवाद',
        description: 'मोबाइल फोन अलग रख दें। एक-दूसरे के हाथ थामें और पांच मिनट शांति से एक-दूसरे की आंखों में देखें। पहले ढाई मिनट एक साथी बोले और दूसरा बिना टोके सुने, फिर क्रम बदलें।',
        mentorNote: 'जवाब देने या बहस करने के बजाय केवल समझने के लिए सुनना ही दांपत्य जीवन का सबसे बड़ा आदर है। - श्री मनीष वघासिया'
      }
    }
  },
  {
    title: 'Weekly Couple Check-in Checklist',
    description: 'Complete this simple 4-step ritual once a week over evening tea or a quiet walk to keep emotional connection strong.',
    targetAudience: 'COUPLE',
    category: 'WORKSHOP_STAGE',
    type: 'TASK',
    estimatedMinutes: 10,
    sortOrder: 4,
    steps: [
      'Acknowledge one challenge each of us faced this week with empathy and patience.',
      'Appreciate one specific support the other partner gave during busy hours.',
      'Plan one fun micro-date or special meal for the upcoming weekend.',
      'Forgive any small misunderstandings and start the new week with a fresh heart.'
    ],
    mentorNote: 'Great marriages are built on small, regular conversations, not rare grand gestures. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'સાપ્તાહિક દંપતી સંવાદ ચેકલિસ્ટ',
        description: 'સાંજે ચા પીતી વખતે અથવા શાંત વોક દરમિયાન અઠવાડિયે એકવાર આ 4-પગલાંની પ્રક્રિયા પૂર્ણ કરો.',
        mentorNote: 'સફળ લગ્નજીવન કોઈ અચાનક ચમત્કાર નથી, પણ દર અઠવાડિયે થતી નાની-નાની પ્રેમાળ વાતચીતનું પરિણામ છે. - શ્રી મનીષ વઘાસિયા',
        steps: [
          'આ અઠવાડિયે જે પણ તણાવ કે મુશ્કેલી આવી હોય તે એકબીજા સામે શાંતિથી રજૂ કરવી.',
          'વ્યસ્ત સમયમાં સાથી તરફથી મળેલા કોઈ ખાસ સાથની દિલથી સરાહના કરવી.',
          'આવનારા વીકેન્ડ માટે કોઈ નાની આઉટિંગ અથવા ખાસ ભોજનનું સાથે આયોજન કરવું.',
          'નાની-મોટી ગેરસમજણ ભૂલીને નવા અઠવાડિયાની નવી શરૂઆત કરવી.'
        ]
      },
      hi: {
        title: 'साप्ताहिक युगल संवाद चेकलिस्ट',
        description: 'शाम की चाय या शांत वॉक के दौरान सप्ताह में एक बार यह 4-चरणीय संवाद पूरा करें ताकि भावनात्मक निकटता बनी रहे।',
        mentorNote: 'सफल दांपत्य जीवन किसी बड़े दिखावे से नहीं, बल्कि हर सप्ताह होने वाली छोटी और आत्मीय बातचीत से मजबूत होता है। - श्री मनीष वघासिया',
        steps: [
          'इस सप्ताह आई किसी भी परेशानी या तनाव को धैर्य और समझदारी के साथ साझा करना।',
          'व्यस्त समय में साथी से मिले किसी खास सहयोग की खुलकर सराहना करना।',
          'आने वाले सप्ताहांत के लिए किसी छोटी आउटिंग या पसंदीदा भोजन की योजना बनाना।',
          'छोटी-मोटी गलतफहमियों को भुलाकर नए सप्ताह की नई उमंग से शुरुआत करना।'
        ]
      }
    }
  },
  {
    title: 'Our Meaningful Date Night Plan',
    description: 'Take turns planning a thoughtful evening just for the two of you. Write down what you wish to experience together and choose a date.',
    targetAudience: 'COUPLE',
    category: 'POST_SEMINAR_7DAY',
    type: 'DATE',
    estimatedMinutes: 10,
    sortOrder: 5,
    mentorNote: 'When you date your spouse with the same excitement as before marriage, romance never fades. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'આપણી યાદગાર ડેટ નાઈટનું આયોજન',
        description: 'ફક્ત તમારા બંને માટે એક સુંદર સાંજનું આયોજન કરો. તમે સાથે શું માણવા માંગો છો તે લખો અને તારીખ નક્કી કરો.',
        mentorNote: 'લગ્ન પછી પણ જ્યારે તમે એકબીજાને એટલા જ ઉત્સાહથી સમય આપો છો, ત્યારે પ્રેમ ક્યારેય જૂનો થતો નથી. - શ્રી મનીષ વઘાસિયા'
      },
      hi: {
        title: 'हमारी यादगार डेट नाइट की योजना',
        description: 'केवल आप दोनों के लिए एक खूबसूरत शाम की योजना बनाएं। आप साथ मिलकर क्या खास अनुभव करना चाहते हैं, उसे लिखें और तारीख तय करें।',
        mentorNote: 'शादी के बाद भी जब आप एक-दूसरे को उसी उत्साह से समय देते हैं, तो प्यार कभी पुराना नहीं पड़ता। - श्री मनीष वघासिया'
      }
    }
  },
  {
    title: "Husband's Thoughtful Reflection",
    description: 'A dedicated reflection for husbands to pause, appreciate, and understand the emotional world of their partner.',
    targetAudience: 'HUSBAND',
    category: 'WORKSHOP_STAGE',
    type: 'REFLECTION',
    estimatedMinutes: 10,
    sortOrder: 6,
    promptQuestions: [
      'What is one unexpressed burden she often carries silently that I can lighten this week?',
      'When did I last make her laugh wholeheartedly, and how can I bring more joy into her day?',
      'What is one quality in her that inspires me to be a better person?'
    ],
    mentorNote: 'Emotional safety in a home begins when a husband pays attention to the unspoken feelings of his wife. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'પતિનું મનોમંથન: તેના મુખ પરનું સ્મિત',
        description: 'પતિઓ માટે પોતાના જીવનસાથીના ભાવનાત્મક વિશ્વને સમજવા અને તેમની કદર કરવા માટેનો ખાસ ચિંતન સમય.',
        mentorNote: 'પરિવારમાં સાચી શાંતિ અને સુરક્ષા ત્યારે આવે છે જ્યારે પતિ પત્નીના વણકહ્યા ભાવોને પણ સમજે છે. - શ્રી મનીષ વઘાસિયા',
        promptQuestions: [
          'એવી કઈ જવાબદારી છે જે તે મોટે ભાગે મૌન રહીને સંભાળે છે અને આ અઠવાડિયે હું તેમાં મદદ કરી શકું?',
          'છેલ્લે ક્યારે મેં તેને ખરા દિલથી હસાવી હતી, અને તેના ચહેરા પર રોજ ખુશી લાવવા હું શું કરી શકું?',
          'તેના સ્વભાવની એવી કઈ ખૂબી છે જે મને એક સારો વ્યક્તિ બનવાની પ્રેરણા આપે છે?'
        ]
      },
      hi: {
        title: 'पति का आत्मीय चिंतन: उसकी मुस्कान',
        description: 'पतियों के लिए अपनी जीवनसंगिनी के भावनात्मक संसार को समझने और उनकी सराहना करने का एक विशेष चिंतन समय।',
        mentorNote: 'परिवार में सच्चा सुख और शांति तब आती है जब पति अपनी पत्नी के अनकहे भावों को भी समझता है। - श्री मनीष वघासिया',
        promptQuestions: [
          'ऐसी कौन सी जिम्मेदारी है जिसे वह अक्सर बिना कहे संभालती है और इस हफ्ते मैं उसका हाथ बंटा सकता हूँ?',
          'पिछली बार मैंने उसे दिल खोलकर कब हंसाया था, और उसके चेहरे पर खुशी लाने के लिए मैं क्या कर सकता हूँ?',
          'उसके स्वभाव का ऐसा कौन सा गुण है जो मुझे एक बेहतर इंसान बनने की प्रेरणा देता है?'
        ]
      }
    }
  },
  {
    title: "Wife's Thoughtful Reflection",
    description: 'A dedicated reflection for wives to pause, acknowledge, and appreciate the silent sacrifices of their partner.',
    targetAudience: 'WIFE',
    category: 'WORKSHOP_STAGE',
    type: 'REFLECTION',
    estimatedMinutes: 10,
    sortOrder: 7,
    promptQuestions: [
      'What is one effort he makes for our family that I rarely thank him for?',
      'How can I create a peaceful, welcoming atmosphere when he returns after a long day?',
      'What words of encouragement would mean the most to him right now?'
    ],
    mentorNote: 'Sincere respect and appreciation give a partner the confidence to face the world. - Mr. Manish Vaghasiya',
    translations: {
      gu: {
        title: 'પત્નીનું મનોમંથન: તેના પરિશ્રમની કદર',
        description: 'પત્નીઓ માટે પતિના પરિશ્રમ અને તેમના પ્રયાસોને સમજીને આદર આપવા માટેનો વિશેષ સમય.',
        mentorNote: 'સાથી પ્રત્યેનો સાચો આદર અને સ્નેહપૂર્ણ શબ્દો તેમને દુનિયા સામે લડવાની નવી શક્તિ આપે છે. - શ્રી મનીષ વઘાસિયા',
        promptQuestions: [
          'આપણા પરિવાર માટે તેમનો એવો કયો પ્રયાસ છે જેના માટે હું કદાચ ભાગ્યે જ આભાર માનું છું?',
          'દિવસભરના પરિશ્રમ પછી જ્યારે તેઓ ઘરે આવે ત્યારે હું ઘરનું વાતાવરણ કેવી રીતે શાંત અને સુખદ બનાવી શકું?',
          'અત્યારે એવા કયા પ્રોત્સાહક શબ્દો છે જે તેમના મનને નવી તાકાત આપી શકે?'
        ]
      },
      hi: {
        title: 'पत्नी का आत्मीय चिंतन: उसके परिश्रम का सम्मान',
        description: 'पत्नियों के लिए पति के परिश्रम और उनके निरंतर प्रयासों को समझकर सम्मान देने का एक विशेष चिंतन समय।',
        mentorNote: 'साथी के प्रति सच्चा सम्मान और आत्मीय शब्द उन्हें जीवन की हर चुनौती का सामना करने का नया संबल देते हैं। - श्री मनीष वघासिया',
        promptQuestions: [
          'हमारे परिवार के लिए उनका ऐसा कौन सा प्रयास है जिसके लिए मैं शायद ही कभी धन्यवाद कहती हूँ?',
          'दिनभर की भागदौड़ के बाद जब वे घर लौटें, तो मैं घर का माहौल कैसे अधिक सुखद और सुकून भरा बना सकती हूँ?',
          'इस समय ऐसे कौन से प्रोत्साहन भरे शब्द हैं जो उनके मन को नई ऊर्जा दे सकते हैं?'
        ]
      }
    }
  }
];

// Helper to mask URI for logs
function maskUri(uri) {
  return (uri || '').replace(/:([^:@]+)@/, ':****@');
}

async function processDatabase(dbName, uri) {
  console.log(`\n====================================================`);
  console.log(`DATABASE TARGET: ${dbName}`);
  console.log(`URI: ${maskUri(uri)}`);
  console.log(`MODE: ${isExecute ? 'EXECUTION (LIVE WRITES)' : 'DRY RUN (READ ONLY)'}`);
  console.log(`====================================================`);

  const conn = await mongoose.createConnection(uri).asPromise();
  const ActivityModel = conn.model('Activity', Activity.schema);

  const existingCount = await ActivityModel.countDocuments({});
  console.log(`Current activities in [${dbName}]: ${existingCount}`);

  if (isVerify) {
    const list = await ActivityModel.find({}).sort({ sortOrder: 1 }).lean();
    console.log(`\nFound ${list.length} total activities:`);
    for (const a of list) {
      console.log(` - [${a.eventId}] (${a.type}/${a.targetAudience}) "${a.title}" [status: ${a.publicationStatus}, active: ${a.isActive}]`);
      if (a.translations?.gu?.title) console.log(`     GU: "${a.translations.gu.title}"`);
      if (a.translations?.hi?.title) console.log(`     HI: "${a.translations.hi.title}"`);
    }
    await conn.close();
    return;
  }

  if (isRollback) {
    if (!isExecute) {
      console.log(`[DRY RUN] Would remove blueprint activities from [${dbName}]. Pass --execute to run.`);
      await conn.close();
      return;
    }
    const titles = ACTIVITIES_BLUEPRINT.map(b => b.title);
    const result = await ActivityModel.deleteMany({ title: { $in: titles } });
    console.log(`[ROLLBACK] Deleted ${result.deletedCount} blueprint activities from [${dbName}].`);
    await conn.close();
    return;
  }

  let totalUpserted = 0;

  for (const eventId of TARGET_EVENT_IDS) {
    console.log(`\n--- Seeding activities for eventId: "${eventId}" ---`);

    for (const blueprint of ACTIVITIES_BLUEPRINT) {
      const payload = {
        ...blueprint,
        eventId,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        version: 1
      };

      const { isActive, ...activityData } = payload;

      // Strict validation against domain policies
      try {
        const validated = validateActivity(activityData);
        validatePublication({ ...validated, eventId: payload.eventId, publicationStatus: payload.publicationStatus });
      } catch (valErr) {
        console.error(`[VALIDATION FAILED] Activity "${blueprint.title}":`, valErr.message);
        throw valErr;
      }

      if (isExecute) {
        const res = await ActivityModel.findOneAndUpdate(
          { eventId, title: payload.title },
          { $set: payload },
          { upsert: true, new: true, runValidators: true }
        );
        console.log(`  ✓ Seeded [${eventId}] (${payload.type}) "${payload.title}" (ID: ${res._id})`);
        totalUpserted++;
      } else {
        console.log(`  [DRY RUN] Would seed [${eventId}] (${payload.type}) "${payload.title}" (GU: "${payload.translations.gu.title}")`);
      }
    }
  }

  const finalCount = await ActivityModel.countDocuments({});
  console.log(`\nFinished [${dbName}]: before=${existingCount}, upserted=${totalUpserted}, final=${finalCount}`);
  await conn.close();
}

async function main() {
  const testUri = env.MONGO_URI;
  const prodUri = process.env.PROD_MONGO_URI ||
    'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

  if (isBoth) {
    await processDatabase('ekdujekeliye_test', testUri);
    await processDatabase('ekdujekeliye', prodUri);
  } else if (isProd) {
    await processDatabase('ekdujekeliye', prodUri);
  } else {
    // Default to test DB
    await processDatabase('ekdujekeliye_test', testUri);
  }

  console.log('\n✅ Activity seeding process complete.');
}

main().catch(err => {
  console.error('\n❌ Fatal error during activity seeding:', err);
  process.exit(1);
});
