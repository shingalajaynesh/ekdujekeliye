export type SupportedLanguage = 'en' | 'gu' | 'hi';

export interface TranslationDictionary {
  localeName: string;
  nativeName: string;
  sections: {
    home: string;
    passes: string;
    activities: string;
    memories: string;
    history: string;
    payments: string;
    profile: string;
    support: string;
    more: string;
  };
  badges: {
    active: string;
    used: string;
    awaitingPass: string;
    pending: string;
    approved: string;
    attended: string;
    awaitingEntry: string;
    cancelled: string;
    notRecorded: string;
  };
  common: {
    welcome: string;
    welcomeSubtitle: string;
    madeForTwo: string;
    viewPasses: string;
    exploreActivities: string;
    nextExperience: string;
    nextChapter: string;
    openEventDetails: string;
    exploreEvents: string;
    timeTogether: string;
    yourStory: string;
    keepMomentsClose: string;
    keepMomentsDesc: string;
    openMemories: string;
    pastRecords: string;
    viewHistory: string;
    paymentsAndBookings: string;
    viewPayments: string;
    signOut: string;
    sessionActive: string;
    changeLanguage: string;
    downloadPass: string;
    downloadInvitation: string;
    gate: string;
    zone: string;
    admitCount: string;
    venue: string;
    date: string;
    time: string;
    qrNotice: string;
    searchPlaceholder: string;
    searchLabel: string;
    tryAgain: string;
    search: string;
    retry: string;
    loading: string;
    noPassesFound: string;
    noActivitiesFound: string;
    noTransactionsFound: string;
    noMemoriesFound: string;
    loadMore: string;
    showingOf: (count: number, total: number) => string;
    receiptId: string;
    utrNumber: string;
    amountPaid: string;
    downloadReceipt: string;
    partner1: string;
    partner2: string;
    registeredPhone: string;
    registeredEmail: string;
    anniversary: string;
    coupleSanctuaryTitle: string;
    coupleSanctuarySubtitle: string;
    startActivity: string;
    continueActivity: string;
    completedBadge: string;
    inProgressBadge: string;
    // Memories
    memoriesEyebrow: string;
    memoriesDesc: string;
    memoriesEmptyTitle: string;
    memoriesEmptyBody: string;
    openPortrait: string;
    openGallery: string;
    viewPublishedAlbum: string;
    albumNotPublished: string;
    addCouplePortrait: string;
    // History
    historyEyebrow: string;
    historyDesc: string;
    historyEmptyTitle: string;
    historyEmptyBody: string;
    previousPass: string;
    shareFeedback: string;
    // Support
    supportEyebrow: string;
    supportDesc: string;
    contactEventTeam: string;
    contactEventTeamDesc: string;
    whatsappSupport: string;
    callSupport: (phone: string) => string;
    emailSupport: string;
    contactDetails: string;
    getVenueDirections: string;
    beforeYouArrive: string;
    beforeYouArriveDesc: string;
    bookingReference: string;
  };
}

export const translations: Record<SupportedLanguage, TranslationDictionary> = {
  en: {
    localeName: 'English',
    nativeName: 'English',
    sections: {
      home: 'Home',
      passes: 'Passes',
      activities: 'Activities & Quizzes',
      memories: 'Memories',
      history: 'Event History',
      payments: 'Payments & Receipts',
      profile: 'Our Profile',
      support: 'Help & Support',
      more: 'More'
    },
    badges: {
      active: 'Active Pass',
      used: 'Pass Scanned',
      awaitingPass: 'Pass Being Issued',
      pending: 'Verification Pending',
      approved: 'Registration Confirmed',
      attended: 'Attended',
      awaitingEntry: 'Awaiting Entry',
      cancelled: 'Event Cancelled',
      notRecorded: 'Not Recorded'
    },
    common: {
      welcome: 'Welcome to your couple space',
      welcomeSubtitle: 'Your shared experiences, meaningful moments and everything you need for your next event.',
      madeForTwo: 'Made for the two of you',
      viewPasses: 'View our passes',
      exploreActivities: 'Explore activities',
      nextExperience: 'Your next experience',
      nextChapter: 'Your next chapter',
      openEventDetails: 'Open event details',
      exploreEvents: 'Explore events',
      timeTogether: 'Time together',
      yourStory: 'Our story',
      keepMomentsClose: 'Keep the moments close',
      keepMomentsDesc: 'Revisit your event photographs, couple portraits and the experiences you have shared.',
      openMemories: 'Open our memories',
      pastRecords: 'Past event records',
      viewHistory: 'View history',
      paymentsAndBookings: 'Payments and booking references',
      viewPayments: 'View payments',
      signOut: 'Sign out',
      sessionActive: '21-day secure device session active',
      changeLanguage: 'Language',
      downloadPass: 'Download Official Pass',
      downloadInvitation: 'Download Invitation Card',
      gate: 'Gate',
      zone: 'Zone',
      admitCount: 'Admit 2 Persons (Couple)',
      venue: 'Venue',
      date: 'Date',
      time: 'Time',
      qrNotice: 'Present this QR code at the entrance gate for quick verification',
      searchPlaceholder: 'Search event, city, or booking ID...',
      searchLabel: 'Search',
      tryAgain: 'Try again',
      search: 'Search',
      retry: 'Retry',
      loading: 'Opening your couple space...',
      noPassesFound: 'No passes found for this filter.',
      noActivitiesFound: 'No published activities available yet.',
      noTransactionsFound: 'No transaction records found.',
      noMemoriesFound: 'Photographs will appear here after event processing.',
      loadMore: 'Load more registrations',
      showingOf: (count, total) => `Showing ${count} of ${total} registrations.`,
      receiptId: 'Receipt ID',
      utrNumber: 'Bank UTR / Transaction Reference',
      amountPaid: 'Amount Paid',
      downloadReceipt: 'Download Receipt',
      partner1: 'Husband / Partner 1',
      partner2: 'Wife / Partner 2',
      registeredPhone: 'Registered WhatsApp Phone',
      registeredEmail: 'Registered Email',
      anniversary: 'Anniversary Date',
      coupleSanctuaryTitle: 'Couple Space & Relationship Quizzes',
      coupleSanctuarySubtitle: 'Meaningful couple questions, blind-reveal choices, and heartfelt reflections.',
      startActivity: 'Start activity',
      continueActivity: 'Continue activity',
      completedBadge: 'Completed together',
      inProgressBadge: 'In progress',
      memoriesEyebrow: 'The moments that stay',
      memoriesDesc: 'Couple portraits and published albums from your events.',
      memoriesEmptyTitle: 'Memories begin with an experience',
      memoriesEmptyBody: 'Your event albums will appear here when they are published.',
      openPortrait: 'Open portrait',
      openGallery: 'Open gallery & keepsakes',
      viewPublishedAlbum: 'View published event album',
      albumNotPublished: 'The event album has not been published yet. It will appear here when available.',
      addCouplePortrait: 'Add your couple portrait',
      historyEyebrow: 'Your shared story',
      historyDesc: 'Your past registrations, attendance and memories, kept in one place.',
      historyEmptyTitle: 'Your story is still unfolding',
      historyEmptyBody: 'Past registrations will appear here. A registration is shown as attended only when attendance has been recorded.',
      previousPass: 'Previous pass',
      shareFeedback: 'Share feedback',
      supportEyebrow: 'Here to help',
      supportDesc: 'Get assistance with your booking, payment, photographs or arrival.',
      contactEventTeam: 'Contact the event team',
      contactEventTeamDesc: 'Include your event name and booking reference when asking for help.',
      whatsappSupport: 'WhatsApp support',
      callSupport: (phone: string) => `Call ${phone}`,
      emailSupport: 'Email support',
      contactDetails: 'Contact details',
      getVenueDirections: 'Get venue directions',
      beforeYouArrive: 'Before you arrive',
      beforeYouArriveDesc: 'Open your current pass and check the date, venue and entry status. Keep your booking reference available if you need assistance.',
      bookingReference: 'Booking reference'
    }
  },

  gu: {
    localeName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    sections: {
      home: 'હોમ',
      passes: 'પ્રવેશ પાસ',
      activities: 'દંપતી પ્રવૃત્તિઓ અને ક્વિઝ',
      memories: 'યાદો',
      history: 'કાર્યક્રમ ઇતિહાસ',
      payments: 'ચુકવણી અને રસીદ',
      profile: 'અમારી પ્રોફાઇલ',
      support: 'સહાય અને સંપર્ક',
      more: 'વધુ'
    },
    badges: {
      active: 'સક્રિય પાસ',
      used: 'પાસ સ્કેન થયેલ',
      awaitingPass: 'પાસ જારી થઈ રહ્યો છે',
      pending: 'ચકાસણી બાકી',
      approved: 'નોંધણી મંજૂર',
      attended: 'હાજર રહેલ',
      awaitingEntry: 'પ્રવેશ પ્રતીક્ષા',
      cancelled: 'કાર્યક્રમ રદ થયેલ',
      notRecorded: 'નોંધાયેલ નથી'
    },
    common: {
      welcome: 'તમારા દંપતી સ્પેસમાં સ્વાગત છે',
      welcomeSubtitle: 'તમારા સહિયારા અનુભવો, સાર્થક ક્ષણો અને તમારા આગામી કાર્યક્રમ માટે જરૂરી બધું જ.',
      madeForTwo: 'ફક્ત તમારા બે માટે બનાવેલ',
      viewPasses: 'અમારા પાસ જુઓ',
      exploreActivities: 'પ્રવૃત્તિઓ જુઓ',
      nextExperience: 'તમારો આગામી અનુભવ',
      nextChapter: 'તમારો આગામી અધ્યાય',
      openEventDetails: 'કાર્યક્રમની વિગત જુઓ',
      exploreEvents: 'કાર્યક્રમો શોધો',
      timeTogether: 'સાથે વિતાવેલો સમય',
      yourStory: 'આપણી પ્રેમકથા',
      keepMomentsClose: 'યાદગાર ક્ષણો સાચવી રાખો',
      keepMomentsDesc: 'કાર્યક્રમના ફોટોગ્રાફ્સ, કપલ પોટ્રેટ્સ અને સાથે વિતાવેલી અમૂલ્ય પળો ફરી માણો.',
      openMemories: 'અમારી યાદો ખોલો',
      pastRecords: 'પાછલા કાર્યક્રમોના રેકોર્ડ',
      viewHistory: 'ઇતિહાસ જુઓ',
      paymentsAndBookings: 'ચુકવણી અને બુકિંગ વિગતો',
      viewPayments: 'ચુકવણી જુઓ',
      signOut: 'સાઇન આઉટ',
      sessionActive: '૨૧ દિવસનું સુરક્ષિત ડિવાઇસ સત્ર સક્રિય છે',
      changeLanguage: 'ભાષા',
      downloadPass: 'ઓફિશિયલ પાસ ડાઉનલોડ કરો',
      downloadInvitation: 'આમંત્રણ કાર્ડ ડાઉનલોડ કરો',
      gate: 'ગેટ',
      zone: 'ઝોન / શ્રેણી',
      admitCount: '૨ વ્યક્તિઓનો પ્રવેશ (કપલ)',
      venue: 'સ્થળ',
      date: 'તારીખ',
      time: 'સમય',
      qrNotice: 'પ્રવેશદ્વાર પર ઝડપી ચકાસણી માટે આ QR કોડ બતાવો',
      searchPlaceholder: 'કાર્યક્રમ, શહેર અથવા બુકિંગ નંબરથી શોધો...',
      searchLabel: 'શોધો',
      tryAgain: 'ફરી પ્રયાસ કરો',
      search: 'શોધો',
      retry: 'ફરી પ્રયાસ કરો',
      loading: 'તમારું દંપતી સ્પેસ ખુલી રહ્યું છે...',
      noPassesFound: 'આ ફિલ્ટર માટે કોઈ પાસ મળ્યા નથી.',
      noActivitiesFound: 'હજુ સુધી કોઈ નવી પ્રવૃત્તિ પ્રકાશિત થઈ નથી.',
      noTransactionsFound: 'કોઈ ચુકવણી રેકોર્ડ મળ્યો નથી.',
      noMemoriesFound: 'કાર્યક્રમ પૂર્ણ થયા બાદ ફોટા અહીં દેખાશે.',
      loadMore: 'વધુ નોંધણીઓ જુઓ',
      showingOf: (count, total) => `${total} માંથી ${count} નોંધણીઓ દર્શાવવામાં આવી રહી છે.`,
      receiptId: 'રસીદ નંબર',
      utrNumber: 'બેંક UTR / ટ્રાન્ઝેક્શન સંદર્ભ',
      amountPaid: 'ચૂકવેલ રકમ',
      downloadReceipt: 'રસીદ ડાઉનલોડ કરો',
      partner1: 'પતિ / પાર્ટનર ૧',
      partner2: 'પત્ની / પાર્ટનર ૨',
      registeredPhone: 'નોંધાયેલ વોટ્સએપ નંબર',
      registeredEmail: 'નોંધાયેલ ઈમેઇલ',
      anniversary: 'લગ્ન તિથિ / એનિવર્સરી',
      coupleSanctuaryTitle: 'દંપતી સ્પેસ અને રિલેશનશિપ ક્વિઝ',
      coupleSanctuarySubtitle: 'સાર્થક પ્રશ્નો, દંપતી ક્વિઝ અને હૃદયપૂર્વક જોડાયેલા રહેવાની સુંદર ક્ષણો.',
      startActivity: 'પ્રવૃત્તિ શરૂ કરો',
      continueActivity: 'પ્રવૃત્તિ આગળ ધપાવો',
      completedBadge: 'સાથે પૂર્ણ કરેલ',
      inProgressBadge: 'ચાલુ છે',
      memoriesEyebrow: 'અમૂલ્ય પળો જે સદા સાથે રહે',
      memoriesDesc: 'તમારા કાર્યક્રમોના કપલ પોટ્રેટ્સ અને પ્રકાશિત આલ્બમ્સ.',
      memoriesEmptyTitle: 'યાદો એક સુંદર અનુભવથી શરૂ થાય છે',
      memoriesEmptyBody: 'કાર્યક્રમ આલ્બમ પ્રકાશિત થતાં જ અહીં ઉપલબ્ધ થશે.',
      openPortrait: 'પોટ્રેટ ખોલો',
      openGallery: 'ગેલેરી અને યાદગીરીઓ જુઓ',
      viewPublishedAlbum: 'કાર્યક્રમનું પ્રકાશિત આલ્બમ જુઓ',
      albumNotPublished: 'કાર્યક્રમનું આલ્બમ હજી પ્રકાશિત થયું નથી. ઉપલબ્ધ થતાં જ અહીં દેખાશે.',
      addCouplePortrait: 'તમારો કપલ ફોટો ઉમેરો',
      historyEyebrow: 'તમારી સહિયારી પ્રેમયાત્રા',
      historyDesc: 'તમારી પાછલી નોંધણીઓ, હાજરી અને યાદો, બધું એક જ સ્થાને.',
      historyEmptyTitle: 'તમારી વાર્તા આગળ વધી રહી છે',
      historyEmptyBody: 'પાછલી નોંધણીઓ અહીં દેખાશે. હાજરી નોંધાયા પછી જ તે હાજર તરીકે દર્શાવવામાં આવશે.',
      previousPass: 'ગત પાસ',
      shareFeedback: 'પ્રતિભાવ આપો',
      supportEyebrow: 'તમારી સહાય માટે',
      supportDesc: 'બુકિંગ, ચુકવણી, ફોટોગ્રાફ્સ કે આગમન સંબંધિત કોઈપણ સહાય મેળવો.',
      contactEventTeam: 'ઇવેન્ટ ટીમનો સંપર્ક કરો',
      contactEventTeamDesc: 'સહાય મેળવતી વખતે તમારો કાર્યક્રમ અને બુકિંગ રેફરન્સ સાથે રાખો.',
      whatsappSupport: 'વોટ્સએપ સહાય',
      callSupport: (phone: string) => `કોલ કરો: ${phone}`,
      emailSupport: 'ઈમેઇલ સહાય',
      contactDetails: 'સંપર્ક વિગતો',
      getVenueDirections: 'સ્થળના રસ્તાના દિશાનિર્દેશ',
      beforeYouArrive: 'આગમન પહેલાં અગત્યનું',
      beforeYouArriveDesc: 'તમારો વર્તમાન પાસ ખોલી તારીખ, સ્થળ અને એન્ટ્રી સ્ટેટસ ચકાસી લો. સહાય માટે બુકિંગ રેફરન્સ તૈયાર રાખો.',
      bookingReference: 'બુકિંગ રેફરન્સ'
    }
  },

  hi: {
    localeName: 'Hindi',
    nativeName: 'हिन्दी',
    sections: {
      home: 'होम',
      passes: 'प्रवेश पास',
      activities: 'दंपति गतिविधियाँ एवं क्विज़',
      memories: 'यादें',
      history: 'कार्यक्रम इतिहास',
      payments: 'भुगतान एवं रसीदें',
      profile: 'हमारी प्रोफ़ाइल',
      support: 'सहायता एवं संपर्क',
      more: 'अन्य'
    },
    badges: {
      active: 'सक्रिय पास',
      used: 'पास स्कैन किया गया',
      awaitingPass: 'पास जारी हो रहा है',
      pending: 'सत्यापन लंबित',
      approved: 'पंजीकरण स्वीकृत',
      attended: 'उपस्थित रहे',
      awaitingEntry: 'प्रवेश प्रतीक्षा',
      cancelled: 'कार्यक्रम रद्द',
      notRecorded: 'दर्ज नहीं'
    },
    common: {
      welcome: 'आपके दंपति स्पेस में स्वागत है',
      welcomeSubtitle: 'आपके साझा अनुभव, सार्थक क्षण और आपके आगामी कार्यक्रम के लिए आवश्यक सब कुछ।',
      madeForTwo: 'विशेष रूप से आप दोनों के लिए',
      viewPasses: 'हमारे पास देखें',
      exploreActivities: 'गतिविधियाँ देखें',
      nextExperience: 'आपका अगला अनुभव',
      nextChapter: 'आपका अगला अध्याय',
      openEventDetails: 'कार्यक्रम विवरण देखें',
      exploreEvents: 'कार्यक्रम देखें',
      timeTogether: 'साथ बिताया समय',
      yourStory: 'हमारी प्रेम कहानी',
      keepMomentsClose: 'यादगार पलों को सहेजें',
      keepMomentsDesc: 'कार्यक्रम के फ़ोटोग्राफ़, दंपति पोर्ट्रेट और साझा किए गए अनुभवों को पुनः जीएं।',
      openMemories: 'हमारी यादें खोलें',
      pastRecords: 'पिछले कार्यक्रमों का विवरण',
      viewHistory: 'इतिहास देखें',
      paymentsAndBookings: 'भुगतान और बुकिंग विवरण',
      viewPayments: 'भुगतान देखें',
      signOut: 'साइन आउट',
      sessionActive: '२१ दिनों का सुरक्षित डिवाइस सत्र सक्रिय है',
      changeLanguage: 'भाषा',
      downloadPass: 'आधिकारिक पास डाउनलोड करें',
      downloadInvitation: 'निमंत्रण पत्र डाउनलोड करें',
      gate: 'गेट',
      zone: 'ज़ोन / श्रेणी',
      admitCount: '२ व्यक्तियों का प्रवेश (दंपति)',
      venue: 'स्थान',
      date: 'तारीख',
      time: 'समय',
      qrNotice: 'प्रवेश द्वार पर त्वरित सत्यापन के लिए यह QR कोड दिखाएं',
      searchPlaceholder: 'कार्यक्रम, शहर या बुकिंग नंबर से खोजें...',
      searchLabel: 'खोजें',
      tryAgain: 'पुनः प्रयास करें',
      search: 'खोजें',
      retry: 'पुनः प्रयास करें',
      loading: 'आपका दंपति स्पेस खुल रहा है...',
      noPassesFound: 'इस फ़िल्टर के लिए कोई पास नहीं मिला।',
      noActivitiesFound: 'अभी तक कोई नई गतिविधि उपलब्ध नहीं है।',
      noTransactionsFound: 'कोई लेन-देन रिकॉर्ड नहीं मिला।',
      noMemoriesFound: 'कार्यक्रम समाप्त होने के बाद तस्वीरें यहाँ दिखाई देंगी।',
      loadMore: 'और पंजीकरण लोड करें',
      showingOf: (count, total) => `${total} में से ${count} पंजीकरण प्रदर्शित हो रहे हैं।`,
      receiptId: 'रसीद संख्या',
      utrNumber: 'बैंक UTR / संदर्भ संख्या',
      amountPaid: 'भुगतान की गई राशि',
      downloadReceipt: 'रसीद डाउनलोड करें',
      partner1: 'पति / पार्टनर १',
      partner2: 'पत्नी / पार्टनर २',
      registeredPhone: 'पंजीकृत व्हाट्सएप नंबर',
      registeredEmail: 'पंजीकृत ईमेल',
      anniversary: 'विवाह वर्षगांठ',
      coupleSanctuaryTitle: 'दंपति स्पेस और संबंध क्विज़',
      coupleSanctuarySubtitle: 'सार्थक प्रश्न, दंपति क्विज़ और दिल से जुड़े रहने के खूबसूरत पल।',
      startActivity: 'गतिविधि शुरू करें',
      continueActivity: 'गतिविधि जारी रखें',
      completedBadge: 'साथ में पूर्ण',
      inProgressBadge: 'प्रगति पर',
      memoriesEyebrow: 'अनमोल पल जो हमेशा साथ रहें',
      memoriesDesc: 'आपके कार्यक्रमों के युगल चित्र और प्रकाशित एल्बम।',
      memoriesEmptyTitle: 'यादें एक सुंदर अनुभव से शुरू होती हैं',
      memoriesEmptyBody: 'कार्यक्रम एल्बम प्रकाशित होते ही यहाँ उपलब्ध हो जाएंगे।',
      openPortrait: 'पोर्ट्रेट खोलें',
      openGallery: 'गैलरी और यादें देखें',
      viewPublishedAlbum: 'प्रकाशित कार्यक्रम एल्बम देखें',
      albumNotPublished: 'कार्यक्रम का एल्बम अभी प्रकाशित नहीं हुआ है। उपलब्ध होने पर यहाँ दिखाई देगा।',
      addCouplePortrait: 'अपना युगल चित्र जोड़ें',
      historyEyebrow: 'आपकी साझा प्रेम यात्रा',
      historyDesc: 'आपके पिछले पंजीकरण, उपस्थिति और स्मृतियाँ, सब एक स्थान पर।',
      historyEmptyTitle: 'आपकी कहानी आगे बढ़ रही है',
      historyEmptyBody: 'पिछले पंजीकरण यहाँ दिखाई देंगे। उपस्थिति दर्ज होने पर ही उपस्थित के रूप में दिखाया जाएगा।',
      previousPass: 'पिछला पास',
      shareFeedback: 'प्रतिक्रिया दें',
      supportEyebrow: 'आपकी सहायता के लिए',
      supportDesc: 'बुकिंग, भुगतान, फ़ोटोग्राफ़ या आगमन से संबंधित सहायता प्राप्त करें।',
      contactEventTeam: 'इवेंट टीम से संपर्क करें',
      contactEventTeamDesc: 'सहायता लेते समय अपने कार्यक्रम का नाम और बुकिंग संदर्भ साथ रखें।',
      whatsappSupport: 'व्हाट्सएप सहायता',
      callSupport: (phone: string) => `कॉल करें: ${phone}`,
      emailSupport: 'ईमेल सहायता',
      contactDetails: 'संपर्क विवरण',
      getVenueDirections: 'स्थान के दिशा-निर्देश प्राप्त करें',
      beforeYouArrive: 'पहुंचने से पहले आवश्यक',
      beforeYouArriveDesc: 'अपना वर्तमान पास खोलें और तारीख, स्थान और प्रवेश स्थिति जांचें। सहायता के लिए बुकिंग संदर्भ साथ रखें।',
      bookingReference: 'बुकिंग संदर्भ'
    }
  }
};

export const defaultSectionLabels = translations.en.sections;
