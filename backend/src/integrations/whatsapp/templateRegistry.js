import { formatToDDMMYYYY } from '../../utils/dateFormat.js';

export const CORE_TEMPLATES = {
  // 1. Payment Confirmed + Digital Pass (Primary Pass Delivery)
  edkl_payment_confirmed_pass_v1: {
    key: 'edkl_payment_confirmed_pass_v1',
    metaName: 'edkl_payment_confirmed_pass_v1',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: 'Sent immediately after payment is captured/verified to deliver registration confirmation & digital pass',
    trigger: 'payment_verified',
    bodyVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'Hello {{1}},\n\nYour payment and registration for {{2}} have been confirmed.\n\nDate: {{3}}\nTime: {{4}}\nVenue: {{5}}\nRegistration ID: {{6}}\n\nPlease keep your digital QR pass ready at the event entrance.\n\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh',
              'Ek Duje Ke Liye Seminar',
              '15-09-2026',
              '8:30 PM',
              'Sardar Smruti Bhavan, Surat',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // 2. Polite Bilingual Gujarati + English Registration Received & Payment Pending (with Direct Pay Now Button)
  edkl_polite_payment_pending_v1: {
    key: 'edkl_polite_payment_pending_v1',
    metaName: 'edkl_polite_payment_pending_v1',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: 'Polite bilingual Gujarati and English registration confirmation with direct payment link',
    trigger: 'registration_created',
    bodyVariables: ['customerName', 'eventName', 'registrationId', 'eventDate', 'eventTime', 'venue', 'feeAmount'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'registrationId', 'eventDate', 'eventTime', 'venue', 'feeAmount', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\nએક દુજે કે લિયે સેમિનારમાં આપનું હાર્દિક સ્વાગત છે. આપનું {{2}} માટેનું રજીસ્ટ્રેશન સફળતાપૂર્વક સ્વીકારવામાં આવ્યું છે.\n(Welcome to Ek Duje Ke Liye. Your registration for {{2}} has been received.)\n\n📌 રજીસ્ટ્રેશન વિગત (Details):\n• Registration ID: {{3}}\n• Date (તારીખ): {{4}}\n• Time (સમય): {{5}}\n• Venue (સ્થળ): {{6}}\n• Fee (ફી): {{7}}\n\nઆપનો કપલ પાસ કન્ફર્મ કરવા માટે કૃપા કરીને નીચે આપેલ બટન પર ક્લિક કરીને પેમેન્ટ પૂર્ણ કરવા નમ્ર વિનંતી છે.\n(Kindly complete your payment using the button below to confirm your couple pass.)\n\nઆભાર (Thank You),\nએક દુજે કે લિયે (Ek Duje Ke Liye)',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye Seminar',
              'EK01-02',
              '15-09-2026',
              '8:30 PM',
              'Sardar Smruti Bhavan, Surat',
              '₹1500'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Complete Payment',
            url: 'https://www.ekdujekeliye.in/payment/{{1}}',
            example: ['EK01-02']
          }
        ]
      }
    ]
  },

  // 2b. Registration Received (Standard)
  edkl_registration_received_v1: {
    key: 'edkl_registration_received_v1',
    metaName: 'edkl_registration_received_v1',
    category: 'UTILITY',
    section: 'OPERATIONS',
    language: 'en_US',
    purpose: 'Sent immediately after a user submits an EDKL registration form',
    trigger: 'registration_submitted',
    bodyVariables: ['customerName', 'eventName', 'registrationId', 'eventDate', 'eventTime', 'venue', 'statusText'],
    buttonVariables: [],
    requiredVariables: ['customerName', 'eventName', 'registrationId', 'eventDate', 'eventTime', 'venue', 'statusText'],
    components: [
      {
        type: 'BODY',
        text: 'Hello {{1}},\n\nWe have received your registration for {{2}}.\n\nRegistration ID: {{3}}\nEvent Date: {{4}}\nEvent Time: {{5}}\nVenue: {{6}}\n\nYour registration status is currently {{7}}.\n\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh',
              'Ek Duje Ke Liye Seminar',
              'EK06-02',
              '15-09-2026',
              '8:30 PM',
              'Sardar Smruti Bhavan, Surat',
              'Pending Payment'
            ]
          ]
        }
      }
    ]
  },



  // 5. Event Update (Date/Time/Venue change for confirmed attendees)
  edkl_event_update_v1: {
    key: 'edkl_event_update_v1',
    metaName: 'edkl_event_update_v1',
    category: 'UTILITY',
    section: 'OPERATIONS',
    language: 'en_US',
    purpose: 'Notification when event schedule or venue details are updated for existing registrations',
    trigger: 'event_details_updated',
    bodyVariables: ['customerName', 'eventName', 'updatedDate', 'updatedTime', 'updatedVenue', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'updatedDate', 'updatedTime', 'updatedVenue', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'Hello {{1}},\n\nThere has been an update to your registered event {{2}}.\n\nUpdated Date: {{3}}\nUpdated Time: {{4}}\nUpdated Venue: {{5}}\nRegistration ID: {{6}}\n\nPlease refer to your digital pass for the latest event information.\n\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh',
              'Ek Duje Ke Liye Seminar',
              '16-09-2026',
              '8:30 PM',
              'Sardar Smruti Bhavan, Surat',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Updated Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // 6. Event Cancelled
  edkl_event_cancelled_v1: {
    key: 'edkl_event_cancelled_v1',
    metaName: 'edkl_event_cancelled_v1',
    category: 'UTILITY',
    section: 'OPERATIONS',
    language: 'en_US',
    purpose: 'Notification when an event batch is cancelled with factual instructions',
    trigger: 'event_cancelled',
    bodyVariables: ['customerName', 'eventName', 'registrationId', 'eventDate'],
    buttonVariables: [],
    requiredVariables: ['customerName', 'eventName', 'registrationId', 'eventDate'],
    components: [
      {
        type: 'BODY',
        text: 'Hello {{1}},\n\nWe are informing you that {{2}}, associated with registration {{3}}, has been cancelled.\n\nEvent Date: {{4}}\n\nFor information regarding your registration or applicable refund/cancellation process, please use the support details available on the Ek Duje Ke Liye website.\n\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh',
              'Ek Duje Ke Liye Seminar',
              'EK06-02',
              '15-09-2026'
            ]
          ]
        }
      }
    ]
  },

  // 7. Pass Reissued
  edkl_pass_reissued_v1: {
    key: 'edkl_pass_reissued_v1',
    metaName: 'edkl_pass_reissued_v1',
    category: 'UTILITY',
    section: 'OPERATIONS',
    language: 'en_US',
    purpose: 'Notification when a pass or token is re-issued for security or attendee correction',
    trigger: 'pass_reissued',
    bodyVariables: ['customerName', 'eventName', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'Hello {{1}},\n\nA new digital entry pass has been issued for your registration for {{2}}.\n\nRegistration ID: {{3}}\n\nYour previous pass should no longer be used. Please use the new digital QR pass at entry.\n\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh',
              'Ek Duje Ke Liye Seminar',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View New Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // =========================================================================
  // CORE LIFECYCLE V2 TEMPLATES (Mixed Gujarati + English & Evergreen Invitation)
  // =========================================================================

  // Core 3a: 24-Hour Pass / Event Reminder (Mixed Gujarati + English)
  edkl_event_pass_reminder_24h_v1: {
    key: 'edkl_event_pass_reminder_24h_v1',
    metaName: 'edkl_event_pass_reminder_24h_v1',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: '24-hour event reminder with digital pass check-in link (Mixed Gujarati + English)',
    trigger: 'scheduled_24h_pass_reminder',
    bodyVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\n{{2}} માટે હવે માત્ર 24 કલાક બાકી છે.\n(Your Ek Duje Ke Liye event is coming up in 24 hours.)\n\nતારીખ (Date): {{3}}\nસમય (Time): {{4}}\nસ્થળ (Venue): {{5}}\nRegistration ID: {{6}}\n\nકૃપા કરીને તમારો Digital QR Pass તૈયાર રાખશો.\n(Please keep your Digital QR Pass ready for entry.)\n\nઆભાર,\nએક દુજે કે લિયે\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye Seminar',
              '07-09-2026',
              '8:30 PM',
              'Sardar Patel Smruti Bhavan, Surat',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // Core 3b: Legacy 48-Hour Pass / Event Reminder (Mixed Gujarati + English)
  edkl_event_pass_reminder_v2: {
    key: 'edkl_event_pass_reminder_v2',
    metaName: 'edkl_event_pass_reminder_v2',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: '48-hour event reminder with digital pass check-in link (Mixed Gujarati + English)',
    trigger: 'scheduled_48h_pass_reminder',
    bodyVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\n{{2}} માટે હવે માત્ર 48 કલાક બાકી છે.\n(Your Ek Duje Ke Liye event is coming up in 48 hours.)\n\nતારીખ (Date): {{3}}\nસમય (Time): {{4}}\nસ્થળ (Venue): {{5}}\nRegistration ID: {{6}}\n\nકૃપા કરીને તમારો Digital QR Pass તૈયાર રાખશો.\n(Please keep your Digital QR Pass ready for entry.)\n\nઆભાર,\nએક દુજે કે લિયે\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye Seminar',
              '07-09-2026',
              '8:30 PM',
              'Sardar Patel Smruti Bhavan, Surat',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // Core 3b: 48-Hour Pass Reminder with Circular Invitation Header & Gate Number
  edkl_48h_pass_reminder_v3: {
    key: 'edkl_48h_pass_reminder_v3',
    metaName: 'edkl_48h_pass_reminder_v3',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: '48-hour event reminder with circular invitation photo header, venue map link, gate number and digital pass link',
    trigger: 'scheduled_48h_pass_reminder',
    headerType: 'IMAGE',
    bodyVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'gateNo', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'gateNo', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'HEADER',
        format: 'IMAGE',
        example: {
          header_handle: ['https://www.ekdujekeliye.in/sample_couple.png']
        }
      },
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\n{{2}} માટે હવે માત્ર 48 કલાક બાકી છે!\n(Your Ek Duje Ke Liye event is in 48 hours!)\n\n🗓️ તારીખ (Date): {{3}}\n⏰ સમય (Time): {{4}}\n📍 સ્થળ (Venue): {{5}}\n🗺️ લોકેશન (Location Map): https://maps.google.com/?q=Pandit+Dindayal+Upadhyay+Indoor+Stadium+Surat\n🚪 પ્રવેશ ગેટ (Gate No): {{6}}\n🎫 Registration ID: {{7}}\n\nકૃપા કરીને પ્રવેશ સમયે તમારો Digital QR Pass તૈયાર રાખશો.\n(Please keep your Digital QR Pass ready at entry.)\n\nઆભાર,\nએક દુજે કે લિયે (Ek Duje Ke Liye)',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye - World Record Couple Seminar',
              '25-10-2026',
              '1:30 PM',
              'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
              'Gate C / Gate D',
              'EKDL-WH-0979'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EKDL-WH-0979']
          }
        ]
      }
    ]
  },
  edkl_personal_invitation_24h_v2: {
    key: 'edkl_personal_invitation_24h_v2',
    metaName: 'edkl_personal_invitation_24h_v2',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: '48-hour & late-registration catch-up invitation with rendered IMAGE header card',
    trigger: 'scheduled_48h_invitation',
    headerType: 'IMAGE',
    bodyVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'eventName', 'eventDate', 'eventTime', 'venue', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'HEADER',
        format: 'IMAGE',
        example: {
          header_handle: ['https://www.ekdujekeliye.in/sample_couple.png']
        }
      },
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\n{{2}} કાર્યક્રમમાં આપનું હાર્દિક સ્વાગત છે.\n(We look forward to welcoming you to your Ek Duje Ke Liye event.)\n\nતારીખ (Date): {{3}}\nસમય (Time): {{4}}\nસ્થળ (Venue): {{5}}\nRegistration ID: {{6}}\n\nતમારા માટે ખાસ તૈયાર કરેલું Personalized Invitation ઉપર આપેલ છે.\n(Your personalized invitation is attached above.)\n\nકૃપા કરીને પ્રવેશ સમયે તમારો Digital QR Pass તૈયાર રાખશો.\n(Please keep your Digital QR Pass ready at entry.)\n\nઆભાર,\nએક દુજે કે લિયે\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye Seminar',
              '07-09-2026',
              '8:30 PM',
              'Sardar Patel Smruti Bhavan, Surat',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EK06-02']
          }
        ]
      }
    ]
  },

  // Core 5: Combined Post-Event Memories + Feedback (Sent ONLY to PRESENT Attendees)
  edkl_post_event_memories_feedback_v1: {
    key: 'edkl_post_event_memories_feedback_v1',
    metaName: 'edkl_post_event_memories_feedback_v1',
    category: 'UTILITY',
    section: 'CORE',
    language: 'en_US',
    purpose: 'Single post-event message sent to present attendees combining thank you, photo gallery, and feedback',
    trigger: 'post_event_memories_feedback',
    bodyVariables: ['customerName', 'eventName', 'registrationId'],
    buttonVariables: ['galleryToken', 'feedbackToken'],
    requiredVariables: ['customerName', 'eventName', 'registrationId', 'galleryToken', 'feedbackToken'],
    components: [
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\n{{2}} કાર્યક્રમમાં જોડાવા બદલ આપનો દિલથી આભાર.\n(Thank you for being part of the event.)\n\nતમારી સાથે વિતાવેલી સુંદર પળોની યાદો હવે તૈયાર છે.\n(Your event memories are now available.)\n\nRegistration ID: {{3}}\n\nતમારા ફોટા જોવા માટે નીચેના "View Event Photos" બટનનો ઉપયોગ કરો. તમારો અનુભવ અમારે માટે મહત્વનો છે. કૃપા કરીને "Give Feedback" દ્વારા તમારો પ્રતિભાવ આપશો.\n(Your feedback is valuable to us.)\n\nઆભાર,\nએક દુજે કે લિયે\nEk Duje Ke Liye',
        example: {
          body_text: [
            [
              'Jaynesh & Pooja',
              'Ek Duje Ke Liye Seminar',
              'EK06-02'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Event Photos',
            url: 'https://www.ekdujekeliye.in/gallery/{{1}}',
            example: ['EK06-02']
          },
          {
            type: 'URL',
            text: 'Give Feedback',
            url: 'https://www.ekdujekeliye.in/feedback/{{1}}',
            example: ['fb-789a6b12']
          }
        ]
      }
    ]
  },

  // 11. All Couples Seminar Invitation & Gift Broadcast (Married, Engaged & Committed)
  edkl_all_couples_invite_v1: {
    key: 'edkl_all_couples_invite_v1',
    metaName: 'edkl_all_couples_invite_v1',
    category: 'MARKETING',
    section: 'CORE',
    language: 'en_US',
    purpose: 'Marketing broadcast to invite all couples (Married, Engaged & Committed), gift to family, or share with friends',
    trigger: 'marketing_broadcast',
    bodyVariables: ['customerName'],
    buttonVariables: [],
    requiredVariables: ['customerName'],
    components: [
      {
        type: 'BODY',
        text: "નમસ્તે {{1}},\n\nસંબંધોમાં નવો પ્રેમ, પરસ્પર સમજણ અને ખુશી લાવતો 'એક દુજે કે લિયે' સ્પેશિયલ કપલ સેમિનાર દરેક કપલ (લગ્ન થયેલ, સગાઈ થયેલ કે કમિટેડ) માટે એક યાદગાર અનુભવ છે.\n\nઆ સેમિનારમાં તમે તમારા પાર્ટનર સાથે જોડાઈ શકો છો. સાથે સાથે તમે તમારા પરિવારમાં માતા-પિતા, ભાઈ-ભાભી, બહેન કે નજીકના મિત્રોને પણ આ ખાસ કપલ પાસ ગિફ્ટ કરી શકો છો અથવા તેમની સાથે શેર કરી શકો છો.\n\nઆવનારા સેમિનાર્સની તમામ વિગતો અને સીટ બુકિંગ માટે અમારી ઓફિશિયલ વેબસાઇટની મુલાકાત લો.\n\nNamaste {{1}},\n'Ek Duje Ke Liye' is a special seminar for all couples (Married, Engaged & Committed) to celebrate love, understanding, and lifelong bonding.\nAttend with your partner, or gift this couple pass to your parents, siblings, family members, or friends.\n\nતમામ વિગત અને બુકિંગ માટે નીચે આપેલ બટન પર ક્લિક કરો:\n(For upcoming seminars and pass booking):\n\nઆભાર,\nમનીષ વઘાસીયા અને એક દુજે કે લિયે ટીમ",
        example: {
          body_text: [
            ['Kamlesh & Parul']
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Visit Website',
            url: 'https://www.ekdujekeliye.in/'
          }
        ]
      }
    ]
  },

  // 12. September 7 & 11 Couple Seminar Gift & Share Campaign (Personalized, No Buttons - v3 Updated)
  edkl_september_gift_share_v3: {
    key: 'edkl_september_gift_share_v3',
    metaName: 'edkl_september_gift_share_v3',
    category: 'MARKETING',
    section: 'CORE',
    language: 'en_US',
    purpose: 'Marketing broadcast to invite past attendees to share or gift 7 and 11 September seminar to friends/couples',
    trigger: 'marketing_broadcast',
    bodyVariables: ['customerName'],
    buttonVariables: [],
    requiredVariables: ['customerName'],
    components: [
      {
        type: 'BODY',
        text: `નમસ્તે {{1}}, કેમ છો દોસ્તો?\n\nતમે “એક દુજે કે લિયે” કાર્યક્રમ માણ્યો, તેનો અનુભવ અને આ કાર્યક્રમ તમારા સંબંધ માટે કેટલો ખાસ બની શકે છે એ તમે સારી રીતે જાણો છો!\n\nહવે જો તમને લાગે કે તમારા કોઈ near and dear વ્યક્તિ, Family Member, Mom Dad, Bhai Bhabhi, Friend ,Brother કે Sister અથવા કોઈ ખાસ Couple ને પણ આ અનુભવ મળવો જોઈએ, તો તમે તેમને એક દુજે કે લિયે Gift કરી શકો છો અથવા તો આ પ્રોગમ ની માહિતી Share કરી શકો છો.\n\nક્યારેક આપણે આપણા પોતાના માટે કંઈક કરીએ છીએ, પણ ક્યારેક આપણા પ્રિય વ્યક્તિના સંબંધમાં પ્રેમ, સમજણ અને ખુશી વધે એ માટે આપેલી નાની Gift પણ જીવનભર યાદ રહી જાય છે.\n\nજો તમારા મનમાં કોઈ એવું Couple આવે કે જેમણે આ એક સુંદર સાંજ સાથે વિતાવવી જોઈએ, તો તેમને જરૂર કહેજો.\n\n7 અને 11 સપ્ટેમ્બર, 2026\nસાંજે 8:30 વાગ્યે\nસરદાર પટેલ સ્મૃતિ ભવન, મીની બજાર, સુરત\n\nRegistration Fee: ₹1,500 Per Couple\n\nRegistration માટે:\nhttps://www.ekdujekeliye.in/\n\nમાહિતી માટે:  \n9213532835\n\nકદાચ તમારું એક Share અથવા એક Gift કોઈના સંબંધ માટે ખૂબ સુંદર યાદ બની શકે.\n\nપ્રેમથી,\nમનીષ વાઘાસિયા \nManas Life Coach`,
        example: {
          body_text: [
            ['દિપક & હેતલ']
          ]
        }
      }
    ]
  },

  // 13. Jamnagar Couple Show Invitation & Rajkot Thanks Broadcast
  edkl_jamnagar_couples_show_v1: {
    key: 'edkl_jamnagar_couples_show_v1',
    metaName: 'edkl_jamnagar_couples_show_v1',
    category: 'MARKETING',
    section: 'CORE',
    language: 'gu',
    purpose: 'Marketing broadcast thanking Rajkot and inviting / gifting tickets for Jamnagar Couples Show',
    trigger: 'marketing_broadcast',
    bodyVariables: [],
    buttonVariables: [],
    requiredVariables: [],
    components: [
      {
        type: 'BODY',
        text: `🙏🏻 રાજકોટવાસીઓનો હૃદયપૂર્વક આભાર!\nરાજકોટમાં યોજાયેલ “એક દૂજે કે લિયે” કાર્યક્રમને મળેલા સુંદર પ્રતિસાદ અને પ્રેમ બદલ આપ સૌનો ખૂબ ખૂબ આભાર. ❤️\n\nહવે આવતીકાલે જામનગરમાં “એક દૂજે કે લિયે”નો ખાસ Couples Show યોજાઈ રહ્યો છે.\nજો તમારા પરિવાર, મિત્રો અથવા ઓળખીતાઓ જામનગરમાં રહેતા હોય, તો આ માહિતી તેમની સાથે જરૂર શેર કરજો. તમે તમારા પ્રિય Coupleને આ કાર્યક્રમની Ticket Gift પણ કરી શકો છો. 🎁\n\n📍 સ્થળ: M. P. Shah Town Hall, Jamnagar\n📅 તારીખ: 10 September 2026\n⏰ સમય: રાત્રે 8:30 વાગ્યે\n\n🎟️ Ticket Booking:\nhttps://app.wowsly.com/e/3196/ek-duje-ke-liye\n\n📞 વધુ માહિતી માટે:\n8320208784 / 8866033383\n\nઆવતીકાલે જામનગરમાં મળીએ. ❤️\nEk Duje Ke Liye Team`
      }
    ]
  },

  // 17. Jamnagar Couples Show Pass & Arrival Alert
  edkl_jamnagar_hall_pass_v1: {
    key: 'edkl_jamnagar_hall_pass_v1',
    metaName: 'edkl_jamnagar_hall_pass_v1',
    category: 'UTILITY',
    section: 'BROADCAST',
    language: 'gu',
    purpose: 'Jamnagar Show Couple Pass & Hall Arrival Notification',
    trigger: 'jamnagar_hall_pass_broadcast',
    bodyVariables: ['customerName'],
    buttonVariables: [],
    requiredVariables: ['customerName'],
    components: [
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}},\n\nતમારું *“એક દૂજે કે લિયે – જામનગર”* કાર્યક્રમ માટેનું રજિસ્ટ્રેશન પૂર્ણ થઈ ગયું છે.\n\nતમારો *Couple Pass હોલ પર જ આપવામાં આવશે*, એટલે અલગથી પાસ લેવા ક્યાંય જવાની જરૂર નથી.\n\n📍 એમ. પી. શાહ ટાઉન હોલ, જામનગર\n📅 આજે, 10 સપ્ટેમ્બર 2026\n⏰ રાત્રે 8:30 વાગ્યે\n\nબસ જોજો હો, ભૂલાય નહીં 😊\n*આજે જ કાર્યક્રમ છે અને હવે આવવાનો સમય થઈ ગયો છે.*\n\nસમયસર હોલ પર આવી જજો.\n\nકોઈ માહિતીની જરૂર હોય તો સંપર્ક કરો:\n8320208784 / 9904225313\n\nEk Duje Ke Liye Team'
      }
    ]
  },


  // 19. 13 September Special Evening Advisory & Guidelines Broadcast (Marketing)
  edkl_13sep_special_evening_mkt_v1: {
    key: 'edkl_13sep_special_evening_mkt_v1',
    metaName: 'edkl_13sep_special_evening_mkt_v1',
    category: 'MARKETING',
    section: 'BROADCAST',
    language: 'gu',
    purpose: '13 September Special Evening Advisory & Guidelines Broadcast (Marketing)',
    trigger: 'broadcast_13sep_advisory',
    bodyVariables: [],
    buttonVariables: [],
    requiredVariables: [],
    components: [
      {
        type: 'BODY',
        text: `❤️ એક ખાસ સાંજ… તમારા ખાસ વ્યક્તિ સાથે ❤️\n\nકેટલીક પળો એવી હોય છે, જે માત્ર પસાર થતી નથી…\nએ યાદ બનીને હંમેશા આપણી સાથે રહે છે. ❤️\n\n“એક બીજાને માટે” એવી જ એક સુંદર સાંજ છે, જ્યાં તમે તમારા જીવનના સૌથી ખાસ વ્યક્તિ સાથે પ્રેમ, લાગણી અને સંબંધની સુંદર પળોને ફરીથી જીવી શકશો. ✨\n\n📌 કૃપા કરીને નીચેની મહત્વપૂર્ણ બાબતોનું ખાસ ધ્યાન રાખશો:\n\n🪑 બેઠક વ્યવસ્થા — વહેલા તે પહેલાના ધોરણે રહેશે.\n\n👑 આગળની 3 લાઈનો ખાસ મહેમાનો માટે આરક્ષિત રહેશે.\n\n🚫 આ કાર્યક્રમ માત્ર Couples માટે છે — Single Entry અને Children માટે Entry નથી.\n\n🎁 તમારા માટે એક નાનું Surprise Gift પણ છે!\nઅમારા Instagram Handle @brotherseventofficial ને Follow કરો અને Show દરમિયાન તમારું Surprise Gift મેળવો. ❤️🎁\n\n🔗 Instagram Link:\nhttps://www.instagram.com/brotherseventofficial/\n\n🕗 Entry: રાત્રે 8:00 વાગ્યાથી શરૂ થશે.\n\nઅને પછી…\nમળીએ 13 સપ્ટેમ્બર , એક એવી સાંજે જ્યાં બે દિલની વાતો અને એક સુંદર સંબંધની લાગણીઓ સાથે ઉજવાશે. ❤️\n\n❤️ મળીએ 13 September…\n\n“એક બીજાને માટે” — એક યાદગાર સાંજ માટે. ✨\n\nઆયોજક:\nસોહમ ગોંડલિયા\nBrothers Event\n\nઆપનો આભાર. 🙏❤️`
      }
    ]
  },

  // 20. Vadodara Post-Event Photo Gallery Broadcast (Utility)
  edkl_vadodara_photos_utility_v1: {
    key: 'edkl_vadodara_photos_utility_v1',
    metaName: 'edkl_vadodara_photos_utility_v1',
    category: 'UTILITY',
    section: 'BROADCAST',
    language: 'gu',
    purpose: 'Vadodara 13-Sep post-event photo gallery link notification',
    trigger: 'post_event_photos_utility',
    bodyVariables: ['customerName'],
    buttonVariables: [],
    requiredVariables: ['customerName'],
    components: [
      {
        type: 'BODY',
        text: `નમસ્તે {{1}},\n\n13 સપ્ટેમ્બરના 'એક દુજે કે લિયે' વડોદરા કાર્યક્રમમાં ઉપસ્થિત રહેવા બદલ આપનો ખૂબ ખૂબ આભાર.\n\nકાર્યક્રમ દરમિયાન લેવાયેલા સુંદર ફોટોગ્રાફ્સ હવે તૈયાર છે. આપ નીચે આપેલ લિંક પર ક્લિક કરીને ફોટા જોઈ અને ડાઉનલોડ કરી શકો છો:\n\n🔗 https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media\n\nThank you for attending Ek Duje Ke Liye Vadodara. Your event photo gallery is ready to view at the link above.\n\nઆભાર,\nએક દુજે કે લિયે ટીમ`,
        example: {
          body_text: [
            ['Jayneshbhai']
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Photos',
            url: 'https://events.samaro.ai/ek-dujhe-ke-liye-sep-2026/gallery/media'
          }
        ]
      }
    ]
  },

  // 21. Bhavnagar 19 September Special Couple Evening Invitation Broadcast (Marketing)
  edkl_bhavnagar_19sep_invite_v1: {
    key: 'edkl_bhavnagar_19sep_invite_v1',
    metaName: 'edkl_bhavnagar_19sep_invite_v1',
    category: 'MARKETING',
    section: 'BROADCAST',
    language: 'gu',
    purpose: 'Bhavnagar 19-Sep special couple evening personal invitation broadcast with image header',
    trigger: 'bhavnagar_marketing_broadcast',
    headerType: 'IMAGE',
    bodyVariables: ['customerName'],
    buttonVariables: [],
    requiredVariables: ['customerName'],
    components: [
      {
        type: 'HEADER',
        format: 'IMAGE'
      },
      {
        type: 'BODY',
        text: `❤️ કેમ છો {{1}}, તમારો દોસ્ત Manish Vaghasiya વાત કરું છું.

Bhavnagarના મારા વ્હાલા દોસ્તો, હું આવી રહ્યો છું તમારા શહેર Bhavnagarમાં, એક ખૂબ જ ખાસ સાંજ સાથે — “Ek Duje Ke Liye” ❤️

આ કાર્યક્રમ માત્ર એક seminar નથી. આપણે સાથે બેસીને relationship, understanding, communication અને જીવનસાથી સાથેનો સંબંધ વધુ સુંદર કેવી રીતે બનાવી શકાય તેની દિલથી વાત કરીશું.

📅 Date: Saturday, 19 September 2026
🕣 Time: 8:30 PM
📍 Venue: Zaverchand Meghani Auditorium, Bhavnagar

💑 Only for Couples
🚫 No Single Entry
🎟️ Couple Pass: ₹1,499/- Only

⚠️ Seats Limited છે, એટલે advance registration જરૂરથી કરાવી લેજો.

🎫 Program Details & Couple Pass Booking:
https://www.ekdujekeliye.in/event/bhavnagar-19-september-2026

📞 Booking & More Details:
Piyush Dhanani – 9374055302

Bhavnagar, 19 સપ્ટેમ્બરે મળીએ… તમારા Life Partner સાથે જરૂર આવજો. ❤️

તમારો દોસ્ત,
Manish Vaghasiya`,
        example: {
          body_text: [
            ['દોસ્ત']
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Couple Pass',
            url: 'https://www.ekdujekeliye.in/event/bhavnagar-19-september-2026'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Booking',
            phone_number: '+919374055302'
          }
        ]
      }
    ]
  },

  // 24. Surat 25 Oct Mega Seminar Marketing Campaign
  edkl_surat_25oct_couple_exp_v1: {
    key: 'edkl_surat_25oct_couple_exp_v1',
    metaName: 'edkl_surat_25oct_couple_exp_v1',
    category: 'MARKETING',
    section: 'MARKETING',
    language: 'gu',
    purpose: 'Promotional broadcast campaign for Surat 25 October 2026 World Record Couple Seminar',
    trigger: 'manual_marketing_broadcast',
    bodyVariables: [],
    buttonVariables: [],
    requiredVariables: [],
    components: [
      {
        type: 'HEADER',
        format: 'VIDEO'
      },
      {
        type: 'BODY',
        text: `❤️💫 એક તક… તમારા સંબંધને ફરી એકવાર ઉજવવાની! 💫❤️

લગ્નજીવનમાં રોજની દોડધામ વચ્ચે ક્યારેક એવું લાગે છે ને…

“પહેલા જેવો સમય હવે ક્યાં મળે છે?” ❤️

એટલે જ આવી રહ્યું છે Suratનું એક ખાસ Couple Experience Event…

✨ EK DUJE KE LIYE – PRO EDITION ✨
🎤 With Transformation Speaker Manish Vaghasiya

👫 3400 Couples | એક જ મંચ | એક યાદગાર અનુભવ

📅 25 October 2026 | Sunday
⏰ 1:30 PM
📍 Indoor Stadium, Surat

🔗 https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

આ માત્ર Event નથી…
આ છે તમારા જીવનસાથી સાથે ફરીથી એકબીજાને અનુભવવાની તક. ❤️

👉 આ વખતે “ક્યાં જવું?” નહીં…
👉 “સાથે ક્યાં જવું?” એ નક્કી કરો! 😍

🎟️ Registration માટે આજે જ સંપર્ક કરો:
📞 99780 78989
📞 92742 36995
📞 99049 36995

⚠️ 3400 Couples માટે જ ખાસ આયોજન — તમારું Couple Registration આજે જ Confirm કરો!

#EkDujeKeLiye #BiggestCouplesExperience #ManishVaghasiya #Surat #3400Couples`
      },
      {
        type: 'FOOTER',
        text: 'Ek Duje Ke Liye • Surat 2026'
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Couple Pass',
            url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Booking',
            phone_number: '+919978078989'
          }
        ]
      }
    ]
  },

  // 25. Surat 25 Oct Pro Edition Couples Share Campaign (Video Header, Footer, Action Buttons)
  edkl_surat_25oct_pro_video_v1: {
    key: 'edkl_surat_25oct_pro_video_v1',
    metaName: 'edkl_surat_25oct_pro_video_v1',
    category: 'MARKETING',
    section: 'MARKETING',
    language: 'gu',
    purpose: 'Marketing broadcast with Full HD video header to invite past attendees to attend and share 25 October Surat Pro Edition Seminar with nears & dears',
    trigger: 'manual_marketing_broadcast',
    bodyVariables: [],
    buttonVariables: [],
    requiredVariables: [],
    components: [
      {
        type: 'HEADER',
        format: 'VIDEO'
      },
      {
        type: 'BODY',
        text: `ચાલો કોઈના સંબંધને સુધારવામાં સહભાગી બનીએ… ❤️
ચાલો દાંપત્ય જીવનને મઘમઘતું કરીએ… 💫

નમસ્કાર, હું *મનીષ વઘાસિયા*. 🙏🏻

તમે અગાઉ *Ek Duje Ke Liye* માં મારી સાથે જોડાયા હતા, એટલે તમે અમારા પરિવારનો ખાસ હિસ્સો છો. ❤️

હવે ફરી મળીએ —

✨ *EK DUJE KE LIYE – PRO EDITION* ✨
📅 25 October 2026 | Sunday
⏰ 1:30 PM
📍 Indoor Stadium, Surat

આ વખતે 3,400 Couples સાથે વિશાળ Couple Experience અને *વિશ્વ રેકોર્ડ પ્રયાસ (World Record Attempt)* માટેનો ખાસ પ્રયત્ન છે. 🌍❤️

તમારું એક Sharing કદાચ કોઈ Coupleના સંબંધમાં સુંદર બદલાવ લાવી શકે. ❤️
તો આજે જ તમારા Nears & Dears ને આજે જ આ લિંક મોકલીને તમે તેના દામપત્ય જીવનને મદદરૂપ બનો.

🔗 Registration:
https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026

📞 99780 78989 | 92742 36995 | 99049 36995

*25 Octoberએ ફરી મળીએ… ❤️*

પ્રેમ સાથે,
*મનીષ વઘાસિયા*`
      },
      {
        type: 'FOOTER',
        text: 'Ek Duje Ke Liye • Surat 2026'
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Book Couple Pass',
            url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026'
          },
          {
            type: 'PHONE_NUMBER',
            text: 'Call for Booking',
            phone_number: '+919978078989'
          }
        ]
      }
    ]
  },

  // 12. Secure Login OTP (Authentication Template)
  edkl_auth_otp: {
    key: 'edkl_auth_otp',
    metaName: 'edkl_auth_otp',
    category: 'AUTHENTICATION',
    section: 'OPERATIONS',
    language: 'en_US',
    purpose: 'Secure 6-digit WhatsApp OTP verification code for attendee pass dashboard and authorized staff access',
    trigger: 'auth_otp_requested',
    bodyVariables: ['otpCode'],
    buttonVariables: ['otpCode'],
    requiredVariables: ['otpCode'],
    components: [
      {
        type: 'BODY',
        text: '{{1}} is your Ek Duje Ke Liye verification code. Valid for 10 minutes. For your security, do not share this code with anyone.',
        example: {
          body_text: [['492817']]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'Verify Code',
            url: 'https://www.ekdujekeliye.in/login?code={{1}}',
            example: ['492817']
          }
        ]
      }
    ]
  },

  // GST Tax Invoice Delivery + 6-Day Pass Reminder (Meta UTILITY)
  edkl_gst_invoice_pass_reminder_v1: {
    key: 'edkl_gst_invoice_pass_reminder_v1',
    metaName: 'edkl_gst_invoice_pass_reminder_v1',
    category: 'UTILITY',
    section: 'CORE',
    language: 'gu',
    purpose: 'Official GST Tax Invoice delivery with Digital QR Pass check-in link and 6-day event reminder',
    trigger: 'gst_invoice_dispatch',
    bodyVariables: ['customerName', 'registrationId'],
    buttonVariables: ['inquiryId'],
    requiredVariables: ['customerName', 'registrationId', 'inquiryId'],
    components: [
      {
        type: 'HEADER',
        format: 'DOCUMENT',
        example: {
          header_handle: [
            'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/invoices/test/EkDujeKeLiye_GST_Invoice_Sample.pdf'
          ]
        }
      },
      {
        type: 'BODY',
        text: 'નમસ્તે {{1}} ({{2}}), 🙏\n\nએક દુજે કે લિયે (Ek Duje Ke Liye) સેમિનારમાં આપનું રજીસ્ટ્રેશન કન્ફર્મ થયેલ છે.\nઆપના પેમેન્ટનું સત્તાવાર GST Tax Invoice (બિલ) આ મેસેજ સાથે જોડેલ છે.\n(Official GST Tax Invoice is attached above.)\n\n⏳ હવે માત્ર 6 દિવસ બાકી છે (Only 6 Days Left):\n📅 તારીખ (Date): 25 ઓક્ટોબર 2026, રવિવાર\n⏰ સમય (Time): બપોરે 1:30 વાગ્યે (1:30 PM)\n📍 સ્થળ (Venue): ઇન્ડોર સ્ટેડિયમ, અઠવાલાઇન્સ, સુરત.\n\n📲 ડિજિટલ પાસ (Digital QR Pass):\nપ્રવેશ માટે તમારો Digital QR Pass નીચે આપેલ બટન પર ક્લિક કરીને હમણાં જ ડાઉનલોડ કરી લેશો.\n(Kindly keep your Digital QR Pass ready for entry.)\n\n👫 મહત્વપૂર્ણ સૂચના:\nજો આપની સાથે આવનાર કોઈ મિત્ર કે પરિવારજનનું રજીસ્ટ્રેશન બાકી હોય, તો તેઓને પણ સમયસર જાણ કરી પાસ બુક કરાવી લેશો.\n\n📞 હેલ્પલાઇન સપોર્ટ (Helpline):\n• 88666 32835\n• 98985 32835\n• 92135 32835\n\nઆપની ઉપસ્થિતિની રાહ જોતા,\nટીમ એક દુજે કે લિયે (MANAS LIFE COACH)',
        example: {
          body_text: [
            [
              'Kaushal & Beena Vaghani',
              'EKDL-HB-0721'
            ]
          ]
        }
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: 'View Digital Pass',
            url: 'https://www.ekdujekeliye.in/pass/{{1}}',
            example: ['EKDL-HB-0721']
          },
          {
            type: 'URL',
            text: 'Event Details',
            url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026'
          }
        ]
      }
    ]
  }
};


export const TEMPLATE_REGISTRY = CORE_TEMPLATES;

/**
 * Validate variables before dispatching
 */
export function validateTemplateVariables(templateKey, providedVariables = {}) {
  const template = TEMPLATE_REGISTRY[templateKey];
  if (!template) {
    return { valid: false, error: `Template '${templateKey}' is not registered.` };
  }

  // Standardize all date variables to DD-MM-YYYY format
  const DATE_KEYS = ['eventDate', 'programDate', 'updatedDate', 'date', 'scheduledDate'];
  for (const dKey of DATE_KEYS) {
    if (providedVariables[dKey]) {
      providedVariables[dKey] = formatToDDMMYYYY(providedVariables[dKey]);
    }
  }

  // Auto-fill smart fallback aliases for edkl_post_event_memories_feedback_v1
  if (templateKey === 'edkl_post_event_memories_feedback_v1') {
    if (!providedVariables.galleryToken) {
      providedVariables.galleryToken = providedVariables.registrationId || providedVariables.inquiryId || 'gallery';
    }
    if (!providedVariables.feedbackToken) {
      providedVariables.feedbackToken = providedVariables.customerToken || providedVariables.registrationId || providedVariables.inquiryId || 'feedback';
    }
  }

  // Auto-fill smart aliases for reminder, pass delivery & invitation
  if (
    templateKey === 'edkl_event_pass_reminder_24h_v1' ||
    templateKey === 'edkl_event_pass_reminder_v2' ||
    templateKey === 'edkl_48h_pass_reminder_v3' ||
    templateKey === 'edkl_personal_invitation_24h_v2' ||
    templateKey === 'edkl_payment_confirmed_pass_v1'
  ) {
    if (!providedVariables.inquiryId && providedVariables.registrationId) {
      providedVariables.inquiryId = providedVariables.registrationId;
    }
    if (!providedVariables.registrationId && providedVariables.inquiryId) {
      providedVariables.registrationId = providedVariables.inquiryId;
    }
  }

  const missing = [];
  for (const varName of template.requiredVariables) {
    const val = providedVariables[varName];
    if (val === undefined || val === null || String(val).trim() === '') {
      missing.push(varName);
    }
  }

  if (missing.length > 0) {
    return {
      valid: false,
      error: `Missing required template variables for '${templateKey}': ${missing.join(', ')}`,
      missing
    };
  }

  return { valid: true };
}

/**
 * Render human-readable template text preview with variables substituted
 */
export function renderTemplatePreview(templateKey, variables = {}) {
  const template = TEMPLATE_REGISTRY[templateKey];
  if (!template) return '';
  const bodyComp = template.components?.find(c => c.type === 'BODY');
  if (!bodyComp || !bodyComp.text) return template.metaName || templateKey;
  let text = bodyComp.text;
  const bodyVars = template.bodyVariables || template.requiredVariables || [];
  bodyVars.forEach((varKey, index) => {
    const placeholder = new RegExp(`\\{\\{${index + 1}\\}\\}`, 'g');
    let val = variables[varKey] !== undefined ? String(variables[varKey]) : `[${varKey}]`;
    if (['eventDate', 'programDate', 'updatedDate', 'date', 'scheduledDate'].includes(varKey) && variables[varKey]) {
      val = formatToDDMMYYYY(val);
    }
    text = text.replace(placeholder, val);
  });
  return text;
}
