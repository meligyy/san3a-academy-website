// Site-wide settings. Editable by the team (also exposed in Pages CMS as "Site settings").
// Numbers: San3a Academy Profile, July 2026 (canonical per Brand Manual v1.2).

// Where we are (name, address, phone). The footer, the contact page and the organisation's structured
// data all read these, so write them once and keep them identical to the Google Business Profile.
const venue = {
  name: { en: 'San3a Tech HQ', ar: 'مقر صنعة' },
  street: { en: 'Villa 35, 100 St.', ar: 'فيلا ٣٥، شارع ١٠٠' },
  locality: { en: 'Maadi', ar: 'المعادي' },
  region: { en: 'Cairo', ar: 'القاهرة' },
  country: 'EG',
};

export const site = {
  name: { en: 'San3a Academy', ar: 'صنعة أكاديمي' },
  // one line about the academy for search engines and link previews (structured data)
  description: {
    en: 'San3a Academy is a maker-centred learning academy in Maadi, Cairo: hands-on programs in digital fabrication, electronics and code for students, professionals, teachers and organisations.',
    ar: 'صنعة أكاديمي أكاديمية تعلّم بالتصنيع في المعادي بالقاهرة: برامج عملية في التصنيع الرقمي والإلكترونيات والبرمجة للطلاب والمهنيين والمدرسين والمؤسسات.',
  },
  domain: 'san3aacademy.com',
  email: 'academy@san3atech.com',
  // When set, WhatsApp links appear automatically (floating button, footer, contact page, program pages,
  // partner enquiry). The academy's public number, as listed on its Linktree and the Maker Diploma admission page.
  whatsapp: '201099198786', // international format without +; leave empty to hide every WhatsApp button
  whatsappDisplay: '+20 109 919 8786',
  whatsappHours: { en: 'We reply Sun–Thu, 10am–6pm', ar: 'بنرد من الأحد للخميس، ١٠ص–٦م' },
  // empty until the team decides to publish a call number; when set, call links and schema telephone appear
  phone: '', // e.g. '+20 2 1234 5678' — as it should be dialled from abroad; leave empty to hide
  venue,
  address: {
    en: `${venue.name.en} · ${venue.street.en}, ${venue.locality.en}, ${venue.region.en}`,
    ar: `${venue.name.ar} · ${venue.street.ar}، ${venue.locality.ar}، ${venue.region.ar}`,
  },
  mapUrl: 'https://maps.google.com/?q=Fab+Lab+Egypt+Villa+35+Street+100+Maadi+Cairo', // replace with the Business Profile share link once it exists
  socials: {
    facebook: 'https://www.facebook.com/san3aacademy',
    instagram: 'https://www.instagram.com/san3aacademy',
    linkedin: 'https://www.linkedin.com/company/san3a-academy',
    youtube: '',
    tiktok: '',
  },
  linktree: 'https://linktr.ee/san3a_academy',
  parent: { name: 'San3a Tech', url: 'https://san3a.san3atech.workers.dev/' },
  verifyCertificateUrl: 'https://www.makerdiploma.com/alumni-list',

  // Analytics (leave empty to disable). Funnel events sent: apply_click, form_view, form_start, generate_lead (Tally submit).
  ga4Id: '',          // e.g. 'G-XXXXXXXXXX'
  metaPixelId: '',    // e.g. '1234567890'
  // Learning platform (Softobia / Odoo LMS): its home, for links once it opens.
  lmsUrl: '',

  // Accounts: the Sign in page (/login/, header "Sign in"). See README → "Accounts and sign-in".
  //  mode 'soon'     every option is there, and signing in says accounts open with the LMS (waitlist form)
  //  mode 'lms'      each option goes to the LMS's own sign-in (one account everywhere; recommended with Odoo)
  //  mode 'firebase' people sign in on this site with Firebase Authentication (Google, Apple, Facebook, email)
  auth: {
    mode: 'soon',
    methods: ['google', 'apple', 'facebook', 'email'], // the order of the buttons; remove one to hide it
    lms: { signin: '', signup: '', google: '', apple: '', facebook: '' }, // full LMS URLs (mode 'lms'); empty ones use signin
    firebase: null, // mode 'firebase': the web app config, { apiKey, authDomain, projectId, appId } (public values)
    afterSignIn: '', // where people go once signed in (e.g. the LMS dashboard); empty: stay on the page
  },

  // Live stats feed (Google Apps Script web app — see /apps-script/README.md).
  // Leave empty until deployed; the site then shows the hourly snapshot written by GitHub Actions.
  liveApi: '',
  liveRefreshSeconds: 600, // open pages re-check the Live API this often (only when liveApi is set; 10 minutes at least)
  liveMinCount: 3, // hide a live number below this (avoids weak "1 person" social proof)
  liveMaxAgeHours: 6, // newer than this: shown as LIVE (pulsing dot)
  liveMaxStaleDays: 7, // older than LIVE but newer than this: shown as "Updated <date>"; older: hidden

  // Tally forms (application flow). Embedded on program pages.
  tally: {
    bootcamps: 'jaQ1O4',      // Employability & Upskilling Bootcamps (commercial)
    makerDiploma: 'obyQ8e',   // Maker Diploma Application Form
    girlsMake: 'VL2xLJ',      // Girls Make scholarship application
    eduMakers: '7XqaE2',      // EduMakers diploma application (teachers)
    studios: 'WObLzk',        // Learning Studios (kids, parents register)
    partner: { en: '9NQPkQ', ar: 'BE7qyQ' }, // Partner enquiry (organisations): opens as a popup from /partners/#enquire
    online: 'xVdl4v',         // Online bootcamps registration (owner, 13 Dec 2026; Arabic): the announcement bar and the online view of
                              // Physical AI and IoT Explorers. A program's online.product (exact option text) pre-selects it.
    virtual: { en: 'bZxLd2', ar: 'zEDZY8' }, // Virtual learning waitlist, one form per language: now only the sign-in page's "notify me when accounts open"
    newsletter: { en: 'OQGVe7', ar: 'peOZXb' }, // Newsletter sign-up (footer), one form per language; the footer email pre-fills it via the `email` hidden field
  },

  // Headline program figures: the ONE place to change them. StatsBand (About, Impact), the Impact page,
  // the Stories strip, the Partners page, the Girls Make case study and program page all read these
  // (content JSON uses {{girlsMake}}, {{girlsMakePeriod}}, {{makerDiploma}}, {{eduMakers}}; see src/lib/figures.js).
  // Write digits in Western form; Arabic prose gets Arabic-Indic digits automatically.
  // Girls Make, PENDING OWNER CONFIRMATION: 372 = 47 + 81 + 80 + 81 + 83 graduates of the five cycles 2022–2026
  // (Girls Make 2026 graduation report). The San3a Academy Profile (July 2026, before the 2026 graduation)
  // gives 289 graduates of 300 participants for 2022–2025. If the owner picks the Profile figure, set
  // n: '289', period: '2022–2025' and review the case study's "five summers" wording.
  figures: {
    makerDiploma: { n: '509', since: '2015' },
    girlsMake: { n: '372', period: '2022–2026' },
    eduMakers: { n: '51' },
  },

  impact: [
    { n: '1,000+', en: 'alumni from our programs', ar: 'خريج وخريجة من برامجنا' },
    { n: '5,000+', en: 'people reached, directly and indirectly', ar: 'شخص وصلنا لهم بشكل مباشر وغير مباشر' },
    { n: '{{makerDiploma}}', en: 'Maker Diploma graduates since 2015 — 44% women', ar: 'خريج من دبلومة الميكر منذ ٢٠١٥ — ٤٤٪ سيدات' },
    { n: '{{girlsMake}}', en: 'Girls Make graduates in 7 governorates, {{girlsMakePeriod}}', ar: 'خريجة من Girls Make في ٧ محافظات ({{girlsMakePeriod}})' },
  ],
  // the Girls Make total comes from the September 2026 graduation (see figures above); back to the Profile alone if 289 is chosen
  impactSource: { en: 'Sources: San3a Academy Profile, July 2026; Girls Make graduation, September 2026.', ar: 'المصادر: ملف صنعة أكاديمي، يوليو ٢٠٢٦؛ تخرّج Girls Make، سبتمبر ٢٠٢٦.' },
  jobStat: { n: '42%', en: 'of graduates said the Maker Diploma helped them find a better job.', ar: 'من الخريجين قالوا إن دبلومة الميكر ساعدتهم يلاقوا شغل أفضل.', source: { en: 'San3a Academy graduate survey', ar: 'استبيان خريجي صنعة أكاديمي' } },

  pillars: [
    { icon: 'level', en: 'Employability & Upskilling', ar: 'التوظيف وتطوير المهارات', den: 'Skills that get people hired — proven by the projects they build.', dar: 'مهارات بتفتح أبواب الشغل — وبيثبتها المشروع اللي بتبنيه.' },
    { icon: 'spark', en: 'Innovation in Education', ar: 'الابتكار في التعليم', den: 'New ways to teach and learn, tested in our own studios first.', dar: 'طرق جديدة للتعليم والتعلّم، بنجربها في ستوديوهاتنا الأول.' },
    { icon: 'tool', en: 'STEAM & Creative Learning', ar: 'STEAM والتعلّم الإبداعي', den: 'Science, technology, engineering, art and maths, learned by making.', dar: 'العلوم والتكنولوجيا والهندسة والفنون والرياضيات، بنتعلمها بالتصنيع.' },
    { icon: 'users', en: 'Community & Sustainability', ar: 'المجتمع والاستدامة', den: 'Makers who repair, reuse and build for their own communities.', dar: 'صُنّاع بيصلّحوا ويعيدوا الاستخدام ويبنوا لمجتمعاتهم.' },
    { icon: 'heart', en: 'Access & Inclusion', ar: 'الإتاحة والشمول', den: 'Scholarships, women in tech and programs beyond Cairo.', dar: 'منح، ودعم للبنات في التكنولوجيا، وبرامج خارج القاهرة.' },
  ],
};
