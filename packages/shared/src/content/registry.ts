// ============================================================================
// Daily Sadaqah — Editable Site Content Registry
// Single source of truth for every text an admin can change from the panel.
// Each entry: key -> default Bengali text + a plain-language label & hint that
// non-technical admins can understand (no technical terms in label/help).
// ============================================================================

export interface ContentFieldDef {
  key: string;
  section: string;
  label: string;
  help: string;
  defaultValue: string;
  multiline?: boolean;
  /** Longer marketing paragraphs use a textarea; short labels use an input. */
  maxLength: number;
}

export interface ContentSectionDef {
  id: string;
  label: string;
  description: string;
  icon: string;
}

export const CONTENT_SECTIONS: ContentSectionDef[] = [
  {
    id: 'site',
    label: 'সাইটের নাম ও পরিচিতি',
    description: 'ওয়েবসাইটের নাম, লোগোর লেখা এবং ব্রাউজার ট্যাবে যে লেখা দেখা যায়।',
    icon: '🏷️',
  },
  {
    id: 'menu',
    label: 'উপরের মেনু ও বোতাম',
    description: 'প্রতিটি পাতার উপরের মেনু, লগইন ও দান বোতামের লেখা।',
    icon: '🧭',
  },
  {
    id: 'home',
    label: 'হোমপেজের প্রথম অংশ',
    description: 'সাইট খোলার সাথে সাথে যে বড় লেখা ও ছবি দেখা যায়।',
    icon: '🏠',
  },
  {
    id: 'transparency',
    label: 'স্বচ্ছ হিসাবের অংশ',
    description: 'টাকার হিসাব দেখানোর শিরোনাম ও ব্যাখ্যা।',
    icon: '📊',
  },
  {
    id: 'projects',
    label: 'প্রকল্পের অংশ',
    description: 'প্রকল্প তালিকার শিরোনাম ও বর্ণনা।',
    icon: '🤝',
  },
  {
    id: 'donate',
    label: 'দান করার অংশ',
    description: 'বিকাশ/নগদ নম্বর এবং দান করার নির্দেশনা।',
    icon: '💳',
  },
  {
    id: 'bloodDonors',
    label: 'রক্তদাতা অংশ',
    description: 'রক্তদাতা পাতার শিরোনাম ও বর্ণনা।',
    icon: '🩸',
  },
  {
    id: 'helpRequests',
    label: 'সাহায্যের আবেদন অংশ',
    description: 'সাহায্যের আবেদন পাতার শিরোনাম ও বর্ণনা।',
    icon: '🫱',
  },
  {
    id: 'footer',
    label: 'পাতার নিচের অংশ',
    description: 'ওয়েবসাইটের একেবারে নিচে থাকা লেখা ও লিংক।',
    icon: '📄',
  },
];

export const CONTENT_FIELDS: ContentFieldDef[] = [
  // ---------------------------------------------------------------- সাইট
  {
    key: 'site.name',
    section: 'site',
    label: 'ওয়েবসাইটের নাম',
    help: 'উপরের বাম কোণে ও নিচে যে নাম দেখানো হয়।',
    defaultValue: 'ডেইলি সাদাকা',
    maxLength: 40,
  },
  {
    key: 'site.tagline',
    section: 'site',
    label: 'নামের নিচের ছোট লেখা',
    help: 'নামের ঠিক নিচে এক লাইনের স্লোগান।',
    defaultValue: 'প্রতিদিনের ছোট্ট দান, কারও জীবনে বড় পরিবর্তন',
    maxLength: 90,
  },
  {
    key: 'site.metaTitle',
    section: 'site',
    label: 'ব্রাউজার ট্যাবে দেখানো নাম',
    help: 'ব্রাউজারের ট্যাবে ও Google-এ যে নাম দেখা যায়।',
    defaultValue: 'ডেইলি সাদাকা (Daily Sadaqah) — প্রতিদিনের ছোট্ট দান, কারও জীবনে বড় পরিবর্তন',
    maxLength: 120,
  },
  {
    key: 'site.metaDescription',
    section: 'site',
    label: 'সাইটের এক লাইনের পরিচয়',
    help: 'Google-এ সাইটের নিচে যে বর্ণনা দেখা যায়।',
    defaultValue:
      'বাংলাদেশের সাধারণ মানুষের জন্য সহজ, স্বচ্ছ ও নিরাপদ ইসলামিক চ্যারিটি এবং মানবিক সহায়তা প্ল্যাটফর্ম।',
    multiline: true,
    maxLength: 300,
  },

  // ---------------------------------------------------------------- মেনু
  {
    key: 'menu.home',
    section: 'menu',
    label: 'মেনু — হোম',
    help: 'প্রথম পাতার লিংকের নাম।',
    defaultValue: 'হোম',
    maxLength: 24,
  },
  {
    key: 'menu.projects',
    section: 'menu',
    label: 'মেনু — প্রকল্পসমূহ',
    help: 'প্রকল্প তালিকার লিংকের নাম।',
    defaultValue: 'প্রকল্পসমূহ',
    maxLength: 24,
  },
  {
    key: 'menu.transparency',
    section: 'menu',
    label: 'মেনু — দানের হিসাব',
    help: 'টাকার হিসাব পাতার লিংকের নাম।',
    defaultValue: 'দানের হিসাব',
    maxLength: 24,
  },
  {
    key: 'menu.bloodDonors',
    section: 'menu',
    label: 'মেনু — রক্তদাতা',
    help: 'রক্তদাতা পাতার লিংকের নাম।',
    defaultValue: 'রক্তদাতা',
    maxLength: 24,
  },
  {
    key: 'menu.helpRequests',
    section: 'menu',
    label: 'মেনু — সাহায্যের আবেদন',
    help: 'সাহায্যের আবেদন পাতার লিংকের নাম।',
    defaultValue: 'সাহায্যের আবেদন',
    maxLength: 24,
  },
  {
    key: 'menu.account',
    section: 'menu',
    label: 'মেনু — আমার অ্যাকাউন্ট',
    help: 'নিজের অ্যাকাউন্ট পাতার লিংকের নাম।',
    defaultValue: 'আমার অ্যাকাউন্ট',
    maxLength: 24,
  },
  {
    key: 'menu.login',
    section: 'menu',
    label: 'মেনু — লগইন বোতাম',
    help: 'লগইন বোতামে যে লেখা থাকে।',
    defaultValue: 'লগইন',
    maxLength: 24,
  },
  {
    key: 'menu.logout',
    section: 'menu',
    label: 'মেনু — লগআউট বোতাম',
    help: 'লগআউট বোতামে যে লেখা থাকে।',
    defaultValue: 'লগআউট',
    maxLength: 24,
  },
  {
    key: 'menu.donateButton',
    section: 'menu',
    label: 'মেনু — দান করুন বোতাম',
    help: 'উপরের ডান কোণের সবুজ দান বোতাম।',
    defaultValue: 'দান করুন',
    maxLength: 24,
  },
  {
    key: 'menu.adminBadge',
    section: 'menu',
    label: 'মেনু — অ্যাডমিন বোতাম',
    help: 'অ্যাডমিন লগইন করলে যে বোতাম দেখা যায়।',
    defaultValue: 'অ্যাডমিন',
    maxLength: 24,
  },
  {
    key: 'menu.adminBadgeMobile',
    section: 'menu',
    label: 'মেনু — অ্যাডমিন বোতাম (মোবাইলে বাড়তি শব্দ)',
    help: 'মোবাইল মেনুতে অ্যাডমিন বোতামের পরে যোগ হয়। খালি রাখলে কিছু যোগ হবে না।',
    defaultValue: 'প্যানেল',
    maxLength: 24,
  },

  // ---------------------------------------------------------------- হোমপেজ
  {
    key: 'home.heroBadge',
    section: 'home',
    label: 'ছোট ব্যাজ লেখা',
    help: 'হোমপেজের সবচেয়ে উপরে ছোট গোল ব্যাজে যে লেখা থাকে।',
    defaultValue: 'Small Daily Giving. Lasting Impact.',
    maxLength: 60,
  },
  {
    key: 'home.heroTitle',
    section: 'home',
    label: 'বড় শিরোনাম',
    help: 'হোমপেজের সবচেয়ে বড় লেখা।',
    defaultValue: 'প্রতিদিনের ছোট্ট দান, কারও জীবনে বড় পরিবর্তন।',
    multiline: true,
    maxLength: 160,
  },
  {
    key: 'home.heroTitleHighlight',
    section: 'home',
    label: 'শিরোনামের যেটুকু রঙিন হবে',
    help: 'উপরের শিরোনাম থেকে ঠিক যেটুকু অংশ সবুজ রঙে আন্ডারলাইন হবে, সেটুকু এখানে হুবহু লিখুন। খালি রাখলে কোনো অংশ রঙিন হবে না।',
    defaultValue: 'বড় পরিবর্তন',
    maxLength: 60,
  },
  {
    key: 'home.heroDescription',
    section: 'home',
    label: 'হোমপেজের বর্ণনা',
    help: 'বড় শিরোনামের নিচের কয়েক লাইনের পরিচিতি।',
    defaultValue:
      'বাংলাদেশের সাধারণ মানুষের জন্য সহজ, সম্পূর্ণ স্বচ্ছ ও ১০০% প্রমাণযোগ্য চ্যারিটি প্ল্যাটফর্ম। প্রতিদিন অল্প অল্প করে সাদাকা করুন এবং প্রতিটি পয়সার প্রকৃত ব্যয় দেখুন।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'home.heroImageCaption',
    section: 'home',
    label: 'ছবির উপরের লেখা',
    help: 'হোমপেজের ডান দিকের ছবির উপরে যে লেখা দেখানো হয়।',
    defaultValue: 'দান মানুষের বিপদ দূর করে এবং অন্তরে প্রশান্তি এনে দেয়।',
    multiline: true,
    maxLength: 160,
  },
  {
    key: 'home.heroImageBadge',
    section: 'home',
    label: 'ছবির ছোট ব্যাজ',
    help: 'ছবির উপরে হলুদ রঙের ছোট লেখা।',
    defaultValue: 'যাচাইকৃত উদ্যোগ',
    maxLength: 40,
  },
  {
    key: 'home.ctaDonate',
    section: 'home',
    label: 'বোতাম — এখনই দান করুন',
    help: 'হোমপেজের প্রধান দান বোতাম।',
    defaultValue: 'এখনই দান করুন',
    maxLength: 32,
  },
  {
    key: 'home.ctaProjects',
    section: 'home',
    label: 'বোতাম — প্রকল্পসমূহ দেখুন',
    help: 'হোমপেজের দ্বিতীয় বোতাম।',
    defaultValue: 'প্রকল্পসমূহ দেখুন',
    maxLength: 32,
  },
  {
    key: 'home.ctaTransparency',
    section: 'home',
    label: 'লিংক — হিসাবের স্বচ্ছতা',
    help: 'হোমপেজে হিসাব পাতায় যাওয়ার ছোট লিংক।',
    defaultValue: 'হিসাবের স্বচ্ছতা',
    maxLength: 32,
  },
  {
    key: 'home.quote',
    section: 'home',
    label: 'কুরআনের আয়াত',
    help: 'হোমপেজের একেবারে নিচে হলুদ বর্ডারের বাক্সে যে আয়াত দেখানো হয়।',
    defaultValue:
      'যারা রাতে ও দিনে, গোপনে ও প্রকাশ্যে আল্লাহর পথে ব্যয় করে, তাদের জন্য তাদের রবের কাছে প্রতিদান রয়েছে; তাদের কোনো ভয় নেই এবং তারা দুঃখিতও হবে না।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'home.quoteSource',
    section: 'home',
    label: 'আয়াতের সূত্র',
    help: 'আয়াতের নিচে ছোট করে সূরা ও আয়াত নম্বর।',
    defaultValue: '— পবিত্র কুরআন, সূরা আল-বাকারা: ২৭৪',
    maxLength: 100,
  },

  // ------------------------------------------------------- স্বচ্ছ হিসাব
  {
    key: 'transparency.badge',
    section: 'transparency',
    label: 'হোমপেজ — ছোট ব্যাজ',
    help: 'হোমপেজে হিসাব অংশের উপরে ছোট লেখা।',
    defaultValue: 'রিয়েল-টাইম অডিট রিপোর্ট',
    maxLength: 60,
  },
  {
    key: 'transparency.title',
    section: 'transparency',
    label: 'হোমপেজ — শিরোনাম',
    help: 'হোমপেজে হিসাব অংশের মূল শিরোনাম।',
    defaultValue: 'দানের সম্পূর্ণ স্বচ্ছ হিসাব (যাচাইকৃত)',
    maxLength: 100,
  },
  {
    key: 'transparency.description',
    section: 'transparency',
    label: 'হোমপেজ — বর্ণনা',
    help: 'হিসাব শিরোনামের নিচের ব্যাখ্যা।',
    defaultValue:
      'কোনো অনুমান বা আনুমানিক তথ্য নয়। শুধুমাত্র অ্যাডমিন কর্তৃক যাচাইকৃত (VERIFIED) অনুদান ও অনুমোদিত ভাউচার খরচ এখানে দেখানো হয়।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'transparency.donationsLabel',
    section: 'transparency',
    label: 'কার্ড — মোট যাচাইকৃত দান',
    help: 'হিসাবের প্রথম কার্ডের নাম।',
    defaultValue: 'মোট যাচাইকৃত দান',
    maxLength: 60,
  },
  {
    key: 'transparency.donationsNote',
    section: 'transparency',
    label: 'কার্ডের নিচের ছোট লেখা',
    help: 'প্রথম কার্ডের নিচে যে লেখা থাকে।',
    defaultValue: 'সকল যাচাইকৃত দাতার মোট অনুদান',
    maxLength: 80,
  },
  {
    key: 'transparency.expensesLabel',
    section: 'transparency',
    label: 'কার্ড — মোট অনুমোদিত খরচ',
    help: 'হিসাবের দ্বিতীয় কার্ডের নাম।',
    defaultValue: 'মোট অনুমোদিত খরচ',
    maxLength: 60,
  },
  {
    key: 'transparency.expensesNote',
    section: 'transparency',
    label: 'কার্ডের নিচের ছোট লেখা',
    help: 'দ্বিতীয় কার্ডের নিচে যে লেখা থাকে।',
    defaultValue: 'রসিদ ও ভাউচারসহ মাঠপর্যায়ে ব্যয়',
    maxLength: 80,
  },
  {
    key: 'transparency.balanceLabel',
    section: 'transparency',
    label: 'কার্ড — বর্তমান অবশিষ্ট তহবিল',
    help: 'হিসাবের তৃতীয় কার্ডের নাম।',
    defaultValue: 'বর্তমান অবশিষ্ট তহবিল',
    maxLength: 60,
  },
  {
    key: 'transparency.balanceNote',
    section: 'transparency',
    label: 'কার্ডের নিচের ছোট লেখা',
    help: 'তৃতীয় কার্ডের নিচে যে লেখা থাকে।',
    defaultValue: 'সংগৃহীত তহবিল − মোট ব্যয়',
    maxLength: 80,
  },
  {
    key: 'transparency.auditLink',
    section: 'transparency',
    label: 'অডিট দেখার বোতাম',
    help: 'হিসাব অংশের নিচের বোতামে যে লেখা থাকে।',
    defaultValue: 'প্রকল্পভিত্তিক ব্যয়ের সম্পূর্ণ ভাউচার ও অডিট দেখুন',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.badge',
    section: 'transparency',
    label: 'হিসাব পাতা — ছোট ব্যাজ',
    help: 'হিসাব পাতার সবচেয়ে উপরে ছোট লেখা।',
    defaultValue: '১০০% উন্মুক্ত অডিট হিসাব',
    maxLength: 60,
  },
  {
    key: 'transparencyPage.title',
    section: 'transparency',
    label: 'হিসাব পাতা — শিরোনাম',
    help: 'হিসাব পাতার মূল শিরোনাম।',
    defaultValue: 'আর্থিক স্বচ্ছতা ও ব্যয়ের হিসাব',
    maxLength: 100,
  },
  {
    key: 'transparencyPage.description',
    section: 'transparency',
    label: 'হিসাব পাতা — বর্ণনা',
    help: 'শিরোনামের নিচের ব্যাখ্যা।',
    defaultValue:
      'ডেইলি সাদাকা প্ল্যাটফর্মের প্রতিটি পাই-পয়সার হিসাব উন্মুক্ত। অবশিষ্ট ফান্ড = মোট যাচাইকৃত দান − মোট অনুমোদিত খরচ।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'transparencyPage.donationsNote',
    section: 'transparency',
    label: 'হিসাব পাতা — প্রথম কার্ডের নিচের লেখা',
    help: 'মোট যাচাইকৃত দান কার্ডের নিচে ছোট লেখা।',
    defaultValue: 'সকল ভেরিফাইড ম্যানুয়াল অনুদান',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.expensesNote',
    section: 'transparency',
    label: 'হিসাব পাতা — দ্বিতীয় কার্ডের নিচের লেখা',
    help: 'মোট অনুমোদিত খরচ কার্ডের নিচে ছোট লেখা।',
    defaultValue: 'প্রমাণ্য ভাউচার সহ মাঠপর্যায়ে ব্যয়',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.balanceNote',
    section: 'transparency',
    label: 'হিসাব পাতা — তৃতীয় কার্ডের নিচের লেখা',
    help: 'অবশিষ্ট ফান্ড কার্ডের নিচে ছোট লেখা।',
    defaultValue: 'সংগৃহীত ফান্ড − অনুমোদিত মোট ব্যয়',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.allocationTitle',
    section: 'transparency',
    label: 'হিসাব পাতা — প্রকল্পভিত্তিক হিসাবের শিরোনাম',
    help: 'যে টেবিলে প্রকল্প অনুযায়ী দান ও খরচ দেখানো হয় তার শিরোনাম।',
    defaultValue: 'প্রকল্পভিত্তিক সংগৃহীত দান ও ব্যয়ের হিসাব',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.allocationBadge',
    section: 'transparency',
    label: 'হিসাব পাতা — প্রকল্পভিত্তিক হিসাবের পাশের লেখা',
    help: 'উপরের টেবিলের ডান দিকে ছোট লেখা।',
    defaultValue: 'রিয়েল-টাইম তথ্য',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.expenseTitle',
    section: 'transparency',
    label: 'হিসাব পাতা — খরচের তালিকার শিরোনাম',
    help: 'যে টেবিলে প্রতিটি খরচ ও ভাউচার দেখানো হয় তার শিরোনাম।',
    defaultValue: 'অনুমোদিত খরচের তালিকা ও ভাউচার বিবরণ',
    maxLength: 90,
  },
  {
    key: 'transparencyPage.expenseCountSuffix',
    section: 'transparency',
    label: 'হিসাব পাতা — খরচের সংখ্যার পরের শব্দ',
    help: 'যেমন “৫টি অনুমোদিত রেকর্ড”—এখানে শুধু “অনুমোদিত রেকর্ড” লিখুন।',
    defaultValue: 'অনুমোদিত রেকর্ড',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.evidenceFallback',
    section: 'transparency',
    label: 'হিসাব পাতা — ভাউচার না থাকলে যে লেখা',
    help: 'কোনো খরচের ভাউচার ফাইল না থাকলে এই লেখাটি দেখা যাবে।',
    defaultValue: 'ভাউচার সংরক্ষিত',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.allocationEmpty',
    section: 'transparency',
    label: 'হিসাব পাতা — কোনো প্রকল্প না থাকলে যে লেখা',
    help: 'প্রকল্পভিত্তিক হিসাব টেবিলে কোনো সারি না থাকলে এই লেখাটি দেখা যাবে।',
    defaultValue: 'এখনো কোনো প্রকল্পে তহবিল বরাদ্দ হয়নি।',
    multiline: false,
    maxLength: 120,
  },
  {
    key: 'transparencyPage.expenseEmpty',
    section: 'transparency',
    label: 'হিসাব পাতা — কোনো খরচ না থাকলে যে লেখা',
    help: 'অনুমোদিত খরচের তালিকা খালি থাকলে এই লেখাটি দেখা যাবে।',
    defaultValue: 'এখনো কোনো অনুমোদিত খরচ যোগ করা হয়নি।',
    multiline: false,
    maxLength: 120,
  },
  {
    key: 'transparencyPage.colProject',
    section: 'transparency',
    label: 'টেবিলের কলাম — প্রকল্পের নাম',
    help: 'প্রকল্পভিত্তিক হিসাব টেবিলের প্রথম কলামের নাম।',
    defaultValue: 'প্রকল্পের নাম',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colCollected',
    section: 'transparency',
    label: 'টেবিলের কলাম — যাচাইকৃত সংগৃহীত দান',
    help: 'প্রকল্পভিত্তিক হিসাব টেবিলের দ্বিতীয় কলামের নাম।',
    defaultValue: 'যাচাইকৃত সংগৃহীত দান',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colExpense',
    section: 'transparency',
    label: 'টেবিলের কলাম — অনুমোদিত খরচ',
    help: 'প্রকল্পভিত্তিক হিসাব টেবিলের তৃতীয় কলামের নাম।',
    defaultValue: 'অনুমোদিত খরচ',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colNet',
    section: 'transparency',
    label: 'টেবিলের কলাম — প্রকল্পের নিট ফান্ড',
    help: 'প্রকল্পভিত্তিক হিসাব টেবিলের চতুর্থ কলামের নাম।',
    defaultValue: 'প্রকল্পের নিট ফান্ড',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colDate',
    section: 'transparency',
    label: 'টেবিলের কলাম — তারিখ',
    help: 'খরচের তালিকা টেবিলের প্রথম কলামের নাম।',
    defaultValue: 'তারিখ',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colCategory',
    section: 'transparency',
    label: 'টেবিলের কলাম — খাত / প্রকল্প',
    help: 'খরচের তালিকা টেবিলের দ্বিতীয় কলামের নাম।',
    defaultValue: 'খাত / প্রকল্প',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colAmount',
    section: 'transparency',
    label: 'টেবিলের কলাম — টাকার পরিমাণ',
    help: 'খরচের তালিকা টেবিলের তৃতীয় কলামের নাম।',
    defaultValue: 'টাকার পরিমাণ',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colPurpose',
    section: 'transparency',
    label: 'টেবিলের কলাম — ব্যয়ের উদ্দেশ্য',
    help: 'খরচের তালিকা টেবিলের চতুর্থ কলামের নাম।',
    defaultValue: 'ব্যয়ের সুনির্দিষ্ট উদ্দেশ্য',
    maxLength: 40,
  },
  {
    key: 'transparencyPage.colEvidence',
    section: 'transparency',
    label: 'টেবিলের কলাম — ভাউচার',
    help: 'খরচের তালিকা টেবিলের পঞ্চম কলামের নাম।',
    defaultValue: 'ভাউচার প্রমাণ',
    maxLength: 40,
  },

  // ---------------------------------------------------------------- প্রকল্প
  {
    key: 'projects.badge',
    section: 'projects',
    label: 'হোমপেজ — ছোট ব্যাজ',
    help: 'হোমপেজের প্রকল্প অংশের উপরে ছোট লেখা।',
    defaultValue: 'আমাদের মূল খাতসমূহ',
    maxLength: 60,
  },
  {
    key: 'projects.title',
    section: 'projects',
    label: 'হোমপেজ — শিরোনাম',
    help: 'হোমপেজের প্রকল্প অংশের মূল শিরোনাম।',
    defaultValue: 'চলমান কল্যাণমূলক প্রকল্পসমূহ',
    maxLength: 100,
  },
  {
    key: 'projects.description',
    section: 'projects',
    label: 'হোমপেজ — বর্ণনা',
    help: 'শিরোনামের নিচের এক লাইনের বর্ণনা।',
    defaultValue: 'আপনার পছন্দের যে কোনো খাতে সরাসরি অনুদান দিয়ে অসহায় মানুষের পাশে দাঁড়ান।',
    multiline: true,
    maxLength: 300,
  },
  {
    key: 'projects.browseAll',
    section: 'projects',
    label: 'সকল প্রকল্প দেখার লিংক',
    help: 'হোমপেজে প্রকল্প অংশের ডান দিকের ছোট লিংক।',
    defaultValue: 'সকল প্রকল্প ব্রাউজ করুন',
    maxLength: 60,
  },
  {
    key: 'projects.detailButton',
    section: 'projects',
    label: 'প্রকল্প কার্ডের বোতাম — বিস্তারিত',
    help: 'প্রতিটি প্রকল্প কার্ডে বাম দিকের বোতাম।',
    defaultValue: 'বিস্তারিত',
    maxLength: 32,
  },
  {
    key: 'projects.donateButton',
    section: 'projects',
    label: 'প্রকল্প কার্ডের বোতাম — দান করুন',
    help: 'প্রতিটি প্রকল্প কার্ডে ডান দিকের সবুজ বোতাম।',
    defaultValue: 'দান করুন',
    maxLength: 32,
  },
  {
    key: 'projects.collectedLabel',
    section: 'projects',
    label: 'প্রকল্প কার্ড — সংগৃহীত',
    help: 'প্রকল্প কার্ডে এখন পর্যন্ত জমা হওয়া টাকার আগে যে শব্দ থাকে।',
    defaultValue: 'সংগৃহীত',
    maxLength: 24,
  },
  {
    key: 'projects.targetLabel',
    section: 'projects',
    label: 'প্রকল্প কার্ড — লক্ষ্য',
    help: 'প্রকল্প কার্ডে লক্ষ্য টাকার আগে যে শব্দ থাকে।',
    defaultValue: 'লক্ষ্য',
    maxLength: 24,
  },
  {
    key: 'projects.progressSuffix',
    section: 'projects',
    label: 'প্রকল্প কার্ড — শতাংশের পরের শব্দ',
    help: 'যেমন ৭৫% এর পরে যে শব্দ দেখানো হয়।',
    defaultValue: 'পূর্ণ',
    maxLength: 24,
  },
  {
    key: 'projectsPage.badge',
    section: 'projects',
    label: 'প্রকল্প পাতা — ছোট ব্যাজ',
    help: 'প্রকল্প তালিকা পাতার উপরে ছোট লেখা।',
    defaultValue: 'সাদাকা ও অনুদান প্রকল্পসমূহ',
    maxLength: 60,
  },
  {
    key: 'projectsPage.title',
    section: 'projects',
    label: 'প্রকল্প পাতা — শিরোনাম',
    help: 'প্রকল্প তালিকা পাতার মূল শিরোনাম।',
    defaultValue: 'আমাদের চলমান প্রকল্পসমূহ',
    maxLength: 100,
  },
  {
    key: 'projectsPage.description',
    section: 'projects',
    label: 'প্রকল্প পাতা — বর্ণনা',
    help: 'শিরোনামের নিচের বর্ণনা।',
    defaultValue:
      'ডেইলি সাদাকা প্ল্যাটফর্মের প্রতিটি খাতের অনুদান সরাসরি মাঠপর্যায়ে অসহায় মানুষদের সেবায় ব্যয় করা হয়। আপনার সামর্থ্য অনুযায়ী যেকোনো খাতে অংশ নিন।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'projectsPage.emptyMessage',
    section: 'projects',
    label: 'প্রকল্প না থাকলে যে লেখা দেখাবে',
    help: 'এখনো কোনো প্রকল্প যোগ করা না হলে এই লেখাটি দেখা যাবে।',
    defaultValue: 'এখনো কোনো প্রকল্প যোগ করা হয়নি। শীঘ্রই নতুন প্রকল্প যুক্ত হবে, ইনশাআল্লাহ।',
    multiline: true,
    maxLength: 200,
  },
  {
    key: 'projectsPage.numberLabel',
    section: 'projects',
    label: 'প্রকল্প পাতা — নম্বরের আগের লেখা',
    help: 'প্রকল্প পাতার উপরে বিকাশ/নগদ নম্বরের আগে যে লেখা থাকে।',
    defaultValue: 'বিকাশ ও নগদ পার্সোনাল নম্বর:',
    maxLength: 60,
  },
  {
    key: 'projectsPage.sendMoneyButton',
    section: 'projects',
    label: 'প্রকল্প পাতা — দান করার বোতাম',
    help: 'প্রকল্প পাতার উপরে ডান দিকের সবুজ বোতাম।',
    defaultValue: 'সরাসরি দান করুন',
    maxLength: 40,
  },
  {
    key: 'projectsPage.detailButton',
    section: 'projects',
    label: 'প্রকল্প পাতা — বিস্তারিত বোতাম',
    help: 'প্রকল্প পাতার প্রতিটি কার্ডে বাম দিকের বোতাম।',
    defaultValue: 'বিস্তারিত দেখুন',
    maxLength: 32,
  },
  {
    key: 'projectsPage.percentSuffix',
    section: 'projects',
    label: 'প্রকল্প পাতা — শতাংশের পরের শব্দ',
    help: 'যেমন ৭৫% এর পরে যে শব্দ দেখানো হয়।',
    defaultValue: 'সংগৃহীত',
    maxLength: 24,
  },

  // ---------------------------------------------------------------- দান
  {
    key: 'donate.bkashNumber',
    section: 'donate',
    label: 'বিকাশ নম্বর',
    help: 'যে বিকাশ নম্বরে Send Money করতে হবে।',
    defaultValue: '01681253714',
    maxLength: 20,
  },
  {
    key: 'donate.nagadNumber',
    section: 'donate',
    label: 'নগদ নম্বর',
    help: 'যে নগদ নম্বরে Send Money করতে হবে।',
    defaultValue: '01681253714',
    maxLength: 20,
  },
  {
    key: 'donate.numberLabel',
    section: 'donate',
    label: 'নম্বরের উপরের লেখা',
    help: 'হোমপেজে নম্বর দেখানোর আগে যে লেখা থাকে।',
    defaultValue: 'বিকাশ ও নগদ পার্সোনাল নম্বর:',
    maxLength: 60,
  },
  {
    key: 'donate.sendMoneyButton',
    section: 'donate',
    label: 'বোতাম — Send Money',
    help: 'নম্বরের পাশের বোতামে যে লেখা থাকে।',
    defaultValue: 'Send Money করুন',
    maxLength: 40,
  },
  {
    key: 'donate.notice',
    section: 'donate',
    label: 'দানের নির্দেশনা',
    help: 'দান করার নিয়ম সম্পর্কে এক লাইনের নির্দেশনা।',
    defaultValue: 'যেকোনো প্রকল্পে অনুদানের জন্য Send Money করে প্রাপ্ত TrxID ফর্মের মাধ্যমে জমা দিন।',
    multiline: true,
    maxLength: 250,
  },
  {
    key: 'donate.habitBadge',
    section: 'donate',
    label: 'দৈনিক সাদাকা — ছোট ব্যাজ',
    help: 'দৈনিক সাদাকা অংশের হলুদ ব্যাজ।',
    defaultValue: 'দৈনিক সাদাকা রিমাইন্ডার',
    maxLength: 60,
  },
  {
    key: 'donate.habitTitle',
    section: 'donate',
    label: 'দৈনিক সাদাকা — শিরোনাম',
    help: 'দৈনিক সাদাকা অংশের মূল শিরোনাম।',
    defaultValue: 'প্রতিদিন এক কাপ চায়ের খরচে কারও মুখে হাসি ফোটান',
    maxLength: 110,
  },
  {
    key: 'donate.habitDescription',
    section: 'donate',
    label: 'দৈনিক সাদাকা — বর্ণনা',
    help: 'দৈনিক সাদাকা অংশের ব্যাখ্যা।',
    defaultValue:
      '৳৫, ৳১০, ৳২০ বা ৳৫০ নির্ধারণ করে প্রতিদিন সাদাকার অভ্যাস গড়ে তুলুন। কোনো ব্যাংক একাউন্ট বা অটোমেটিক টাকা কাটা হয় না — এটি সম্পূর্ণ স্বেচ্ছাসেবী ও সচেতন দানের জন্য।',
    multiline: true,
    maxLength: 400,
  },
  {
    key: 'donate.habitCta',
    section: 'donate',
    label: 'দৈনিক সাদাকা — বোতাম',
    help: 'দৈনিক সাদাকা অংশের বোতামে যে লেখা থাকে।',
    defaultValue: 'দৈনিক সাদাকা সেটিংস সেট করুন',
    maxLength: 60,
  },

  // ---------------------------------------------------------------- রক্তদাতা
  {
    key: 'bloodDonors.teaserTitle',
    section: 'bloodDonors',
    label: 'হোমপেজ — শিরোনাম',
    help: 'হোমপেজে রক্তদাতা কার্ডের শিরোনাম।',
    defaultValue: 'স্বেচ্ছাসেবী রক্তদাতা নেটওয়ার্ক',
    maxLength: 100,
  },
  {
    key: 'bloodDonors.teaserDescription',
    section: 'bloodDonors',
    label: 'হোমপেজ — বর্ণনা',
    help: 'হোমপেজে রক্তদাতা কার্ডের বর্ণনা।',
    defaultValue:
      'ঢাকা, চট্টগ্রাম, সিলেটসহ সারাদেশে রক্তের গ্রুপ ও জেলা অনুযায়ী জরুরি রক্তদাতা খুঁজুন। আপনিও রক্তদাতা হিসেবে নিবন্ধন করতে পারেন।',
    multiline: true,
    maxLength: 350,
  },
  {
    key: 'bloodDonors.teaserLink',
    section: 'bloodDonors',
    label: 'হোমপেজ — লিংকের লেখা',
    help: 'রক্তদাতা কার্ডের নিচের লিংক।',
    defaultValue: 'রক্তদাতা তালিকা দেখুন',
    maxLength: 60,
  },
  {
    key: 'bloodDonors.teaserRegisterLink',
    section: 'bloodDonors',
    label: 'হোমপেজ — নিবন্ধন লিংক',
    help: 'রক্তদাতা কার্ডের নিচে ডান দিকের ছোট লিংক।',
    defaultValue: 'নিবন্ধন করুন',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.badge',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — ছোট ব্যাজ',
    help: 'রক্তদাতা পাতার উপরে লাল ব্যাজ।',
    defaultValue: 'জরুরি সেবা',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.title',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — শিরোনাম',
    help: 'রক্তদাতা পাতার মূল শিরোনাম।',
    defaultValue: 'স্বেচ্ছাসেবী রক্তদাতা নেটওয়ার্ক',
    maxLength: 100,
  },
  {
    key: 'bloodDonorsPage.description',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — বর্ণনা',
    help: 'শিরোনামের নিচের বর্ণনা।',
    defaultValue:
      'জরুরি প্রয়োজনে রক্তের গ্রুপ ও জেলা অনুযায়ী রক্তদাতা খুঁজুন। রক্তদাতার স্পষ্ট অনুমতি ছাড়া ফোন নম্বর প্রকাশ করা হয় না।',
    multiline: true,
    maxLength: 350,
  },
  {
    key: 'bloodDonorsPage.registerButton',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — নিবন্ধন বোতাম',
    help: 'শিরোনামের ডান দিকের বোতাম।',
    defaultValue: 'নিজে রক্তদাতা হিসেবে যুক্ত হন',
    maxLength: 60,
  },
  {
    key: 'bloodDonorsPage.groupFilterLabel',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — গ্রুপ ফিল্টার লেবেল',
    help: 'রক্তের গ্রুপ বাছাইয়ের উপরের ছোট লেখা।',
    defaultValue: 'রক্তের গ্রুপ দিয়ে ফিল্টার করুন:',
    maxLength: 60,
  },
  {
    key: 'bloodDonorsPage.allGroups',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — সকল গ্রুপ বোতাম',
    help: 'সব গ্রুপ দেখানোর বোতাম।',
    defaultValue: 'সকল গ্রুপ',
    maxLength: 30,
  },
  {
    key: 'bloodDonorsPage.districtLabel',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — জেলা লেবেল',
    help: 'জেলা লেখার ঘরের উপরের লেখা।',
    defaultValue: 'জেলা খুঁজুন:',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.districtPlaceholder',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — জেলা উদাহরণ',
    help: 'জেলা লেখার ঘরে হালকা উদাহরণ লেখা।',
    defaultValue: 'যেমন: ঢাকা, টাঙ্গাইল, চট্টগ্রাম, সিলেট',
    maxLength: 80,
  },
  {
    key: 'bloodDonorsPage.areaLabel',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — এলাকা লেবেল',
    help: 'এলাকা লেখার ঘরের উপরের লেখা।',
    defaultValue: 'উপজেলা / এলাকা:',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.areaPlaceholder',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — এলাকা উদাহরণ',
    help: 'এলাকা লেখার ঘরে হালকা উদাহরণ লেখা।',
    defaultValue: 'যেমন: মিরপুর, সদর, আগ্রাবাদ, জিন্দাবাজার',
    maxLength: 80,
  },
  {
    key: 'bloodDonorsPage.loading',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — লোড হচ্ছে',
    help: 'তালিকা আসার আগে দেখানো লেখা।',
    defaultValue: 'তথ্য লোড হচ্ছে...',
    maxLength: 60,
  },
  {
    key: 'bloodDonorsPage.emptyTitle',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — কিছু না পাওয়া গেলে',
    help: 'ফিল্টারে কোনো রক্তদাতা না মিললে দেখানো শিরোনাম।',
    defaultValue: 'এই ফিল্টারে কোনো রক্তদাতা পাওয়া যায়নি',
    maxLength: 80,
  },
  {
    key: 'bloodDonorsPage.emptyDescription',
    section: 'bloodDonors',
    label: 'রক্তদাতা পাতা — কিছু না পাওয়ার পরামর্শ',
    help: 'উপরের লেখার নিচের ছোট পরামর্শ।',
    defaultValue: 'অনুগ্রহ করে ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।',
    multiline: true,
    maxLength: 200,
  },
  {
    key: 'bloodDonorsPage.availableStatus',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — স্ট্যাটাস',
    help: 'রক্তদাতা কার্ডে সবুজ স্ট্যাটাস লেখা।',
    defaultValue: 'রক্তদানে প্রস্তুত',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.statusLabel',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — স্ট্যাটাস লেবেল',
    help: 'স্ট্যাটাসের আগে ছোট লেখা (যেমন "স্ট্যাটাস")।',
    defaultValue: 'স্ট্যাটাস',
    maxLength: 30,
  },
  {
    key: 'bloodDonorsPage.contactLabel',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — যোগাযোগ লেবেল',
    help: 'ফোন নম্বরের পাশের ছোট লেখা।',
    defaultValue: 'যোগাযোগ:',
    maxLength: 30,
  },
  {
    key: 'bloodDonorsPage.hiddenPhoneNote',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — গোপন নম্বর লেখা',
    help: 'নম্বর গোপন থাকলে তার পাশে দেখানো লেখা।',
    defaultValue: 'গোপন',
    maxLength: 30,
  },
  {
    key: 'bloodDonorsPage.callButton',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — কল বোতাম',
    help: 'রক্তদাতা কার্ডের লাল বোতাম।',
    defaultValue: 'সরাসরি কল করুন',
    maxLength: 40,
  },
  {
    key: 'bloodDonorsPage.adminContactNote',
    section: 'bloodDonors',
    label: 'রক্তদাতা কার্ড — অ্যাডমিনে নক',
    help: 'নম্বর গোপন থাকলে বোতামের বদলে দেখানো লেখা।',
    defaultValue: 'জরুরি নম্বরের জন্য অ্যাডমিনে নক দিন',
    maxLength: 60,
  },

  // ------------------------------------------------------- সাহায্যের আবেদন
  {
    key: 'helpRequests.teaserTitle',
    section: 'helpRequests',
    label: 'হোমপেজ — শিরোনাম',
    help: 'হোমপেজে সাহায্যের আবেদন কার্ডের শিরোনাম।',
    defaultValue: 'যাচাইকৃত মানবিক সাহায্য আবেদন',
    maxLength: 100,
  },
  {
    key: 'helpRequests.teaserDescription',
    section: 'helpRequests',
    label: 'হোমপেজ — বর্ণনা',
    help: 'হোমপেজে সাহায্যের আবেদন কার্ডের বর্ণনা।',
    defaultValue:
      'অসহায় পরিবারের জরুরি চিকিৎসা, ঘর মেরামত বা শিক্ষা সহায়তা আবেদনসমূহ সরাসরি মাঠপর্যায়ে যাচাই করে ওয়েবসাইটে প্রকাশ করা হয়।',
    multiline: true,
    maxLength: 350,
  },
  {
    key: 'helpRequests.teaserLink',
    section: 'helpRequests',
    label: 'হোমপেজ — লিংকের লেখা',
    help: 'সাহায্যের আবেদন কার্ডের নিচের লিংক।',
    defaultValue: 'সাহায্যের আবেদনসমূহ দেখুন',
    maxLength: 60,
  },
  {
    key: 'helpRequests.teaserSubmitLink',
    section: 'helpRequests',
    label: 'হোমপেজ — আবেদন জমার লিংক',
    help: 'সাহায্যের আবেদন কার্ডের নিচে ডান দিকের ছোট লিংক।',
    defaultValue: 'আবেদন জমা দিন',
    maxLength: 40,
  },
  {
    key: 'helpRequestsPage.badge',
    section: 'helpRequests',
    label: 'আবেদন পাতা — ছোট ব্যাজ',
    help: 'সাহায্যের আবেদন পাতার উপরে ছোট লেখা।',
    defaultValue: 'যাচাইকৃত আবেদন',
    maxLength: 40,
  },
  {
    key: 'helpRequestsPage.title',
    section: 'helpRequests',
    label: 'আবেদন পাতা — শিরোনাম',
    help: 'সাহায্যের আবেদন পাতার মূল শিরোনাম।',
    defaultValue: 'মানবিক সাহায্যের আবেদনসমূহ',
    maxLength: 100,
  },
  {
    key: 'helpRequestsPage.description',
    section: 'helpRequests',
    label: 'আবেদন পাতা — বর্ণনা',
    help: 'শিরোনামের নিচের বর্ণনা।',
    defaultValue:
      'অসহায় মানুষদের চিকিৎসা, খাদ্য ও ঘর মেরামত সংক্রান্ত আবেদন মাঠপর্যায়ে যাচাই করে এখানে প্রকাশ করা হয়।',
    multiline: true,
    maxLength: 350,
  },
  {
    key: 'helpRequestsPage.submitButton',
    section: 'helpRequests',
    label: 'বোতাম — আবেদন জমা দিন',
    help: 'সাহায্যের আবেদন পাতার বোতাম।',
    defaultValue: 'সাহায্যের আবেদন জমা দিন',
    maxLength: 50,
  },
  {
    key: 'helpRequestsPage.loading',
    section: 'helpRequests',
    label: 'আবেদন পাতা — লোড হচ্ছে',
    help: 'তালিকা আসার আগে দেখানো লেখা।',
    defaultValue: 'আবেদনসমূহ লোড হচ্ছে...',
    maxLength: 60,
  },
  {
    key: 'helpRequestsPage.emptyTitle',
    section: 'helpRequests',
    label: 'আবেদন পাতা — কিছু না থাকলে',
    help: 'কোনো আবেদন না থাকলে দেখানো শিরোনাম।',
    defaultValue: 'বর্তমানে কোনো প্রকাশ্য সাহায্য আবেদন নেই',
    maxLength: 80,
  },
  {
    key: 'helpRequestsPage.emptyDescription',
    section: 'helpRequests',
    label: 'আবেদন পাতা — কিছু না থাকার পরামর্শ',
    help: 'উপরের লেখার নিচের ছোট পরামর্শ।',
    defaultValue: 'নতুন আবেদন যাচাই সম্পন্ন হলে এখানে প্রদর্শিত হবে।',
    multiline: true,
    maxLength: 200,
  },
  {
    key: 'helpRequestsPage.verifiedBadge',
    section: 'helpRequests',
    label: 'আবেদন কার্ড — যাচাইকৃত ব্যাজ',
    help: 'প্রতিটি আবেদন কার্ডের উপরে ছোট ব্যাজ।',
    defaultValue: 'যাচাইকৃত কেস',
    maxLength: 40,
  },
  {
    key: 'helpRequestsPage.applicantLabel',
    section: 'helpRequests',
    label: 'আবেদন কার্ড — আবেদনকারী লেবেল',
    help: 'আবেদনকারীর নামের আগে লেখা।',
    defaultValue: 'আবেদনকারী:',
    maxLength: 30,
  },
  {
    key: 'helpRequestsPage.requiredLabel',
    section: 'helpRequests',
    label: 'আবেদন কার্ড — প্রয়োজনীয় অর্থ',
    help: 'টাকার পরিমাণের আগে লেখা।',
    defaultValue: 'প্রয়োজনীয় অর্থ:',
    maxLength: 40,
  },
  {
    key: 'helpRequestsPage.supportButton',
    section: 'helpRequests',
    label: 'আবেদন কার্ড — সহায়তা বোতাম',
    help: 'প্রতিটি আবেদন কার্ডের নিচের বোতাম।',
    defaultValue: 'এই আবেদনে সরাসরি সহায়তা করুন',
    maxLength: 60,
  },

  // ---------------------------------------------------------------- ফুটার
  {
    key: 'footer.about',
    section: 'footer',
    label: 'সাইটের পরিচিতি',
    help: 'পাতার নিচে সাইট সম্পর্কে এক-দুই লাইন।',
    defaultValue:
      'বাংলাদেশের সাধারণ মানুষের জন্য সহজ, স্বচ্ছ ও নিরাপদ ইসলামিক চ্যারিটি ও মানবিক কল্যাণ প্ল্যাটফর্ম।',
    multiline: true,
    maxLength: 300,
  },
  {
    key: 'footer.quote',
    section: 'footer',
    label: 'ফুটারের উক্তি',
    help: 'পরিচিতির নিচে হলুদ রঙের ছোট উক্তি।',
    defaultValue: 'প্রতিদিনের ছোট্ট দান, কারও জীবনে বড় পরিবর্তন।',
    multiline: true,
    maxLength: 160,
  },
  {
    key: 'footer.quickLinksTitle',
    section: 'footer',
    label: 'দ্রুত লিংক — শিরোনাম',
    help: 'ফুটারের দ্বিতীয় কলামের শিরোনাম।',
    defaultValue: 'দ্রুত লিংক',
    maxLength: 40,
  },
  {
    key: 'footer.quickLink1',
    section: 'footer',
    label: 'দ্রুত লিংক — প্রথম',
    help: 'প্রথম লিংকের লেখা।',
    defaultValue: 'চলমান প্রকল্পসমূহ',
    maxLength: 40,
  },
  {
    key: 'footer.quickLink2',
    section: 'footer',
    label: 'দ্রুত লিংক — দ্বিতীয়',
    help: 'দ্বিতীয় লিংকের লেখা।',
    defaultValue: 'আর্থিক স্বচ্ছতা ও অডিট হিসাব',
    maxLength: 40,
  },
  {
    key: 'footer.quickLink3',
    section: 'footer',
    label: 'দ্রুত লিংক — তৃতীয়',
    help: 'তৃতীয় লিংকের লেখা।',
    defaultValue: 'রক্তদাতা নেটওয়ার্ক',
    maxLength: 40,
  },
  {
    key: 'footer.quickLink4',
    section: 'footer',
    label: 'দ্রুত লিংক — চতুর্থ',
    help: 'চতুর্থ লিংকের লেখা।',
    defaultValue: 'জরুরি সাহায্যের আবেদন',
    maxLength: 40,
  },
  {
    key: 'footer.quickLink5',
    section: 'footer',
    label: 'দ্রুত লিংক — পঞ্চম',
    help: 'পঞ্চম লিংকের লেখা।',
    defaultValue: 'আমার অ্যাকাউন্ট ও দৈনিক সাদাকা',
    maxLength: 40,
  },
  {
    key: 'footer.paymentTitle',
    section: 'footer',
    label: 'নম্বর কলাম — শিরোনাম',
    help: 'ফুটারে বিকাশ/নগদ নম্বর কলামের শিরোনাম।',
    defaultValue: 'অনুদানের অফিসিয়াল নম্বর',
    maxLength: 50,
  },
  {
    key: 'footer.paymentBkashLabel',
    section: 'footer',
    label: 'বিকাশ ঘরের শিরোনাম',
    help: 'ফুটারে বিকাশ নম্বরের ঘরে যে লেখা থাকে।',
    defaultValue: 'বিকাশ পার্সোনাল (Send Money)',
    maxLength: 60,
  },
  {
    key: 'footer.paymentNagadLabel',
    section: 'footer',
    label: 'নগদ ঘরের শিরোনাম',
    help: 'ফুটারে নগদ নম্বরের ঘরে যে লেখা থাকে।',
    defaultValue: 'নগদ পার্সোনাল (Send Money)',
    maxLength: 60,
  },
  {
    key: 'footer.paymentNote',
    section: 'footer',
    label: 'নম্বর কলাম — নিচের নির্দেশনা',
    help: 'নম্বরের নিচে ছোট নির্দেশনা।',
    defaultValue: 'সেন্ড মানি শেষে ফিরতি SMS-এর TrxID জমা দিন।',
    multiline: true,
    maxLength: 200,
  },
  {
    key: 'footer.promiseTitle',
    section: 'footer',
    label: 'অঙ্গীকার কলাম — শিরোনাম',
    help: 'ফুটারের শেষ কলামের শিরোনাম।',
    defaultValue: 'আমাদের অঙ্গীকার',
    maxLength: 50,
  },
  {
    key: 'footer.promise1',
    section: 'footer',
    label: 'অঙ্গীকার — প্রথম',
    help: 'প্রথম অঙ্গীকারের লেখা।',
    defaultValue: '১০০% ম্যানুয়াল ভেরিফিকেশন ও স্বচ্ছ হিসাব',
    maxLength: 90,
  },
  {
    key: 'footer.promise2',
    section: 'footer',
    label: 'অঙ্গীকার — দ্বিতীয়',
    help: 'দ্বিতীয় অঙ্গীকারের লেখা।',
    defaultValue: 'প্রমাণ্য ভাউচার সহ খরচের হিসাব উন্মুক্ত',
    maxLength: 90,
  },
  {
    key: 'footer.promise3',
    section: 'footer',
    label: 'অঙ্গীকার — তৃতীয়',
    help: 'তৃতীয় অঙ্গীকারের লেখা।',
    defaultValue: 'কোনো গোপন বা অটোমেটিক চার্জ নেই',
    maxLength: 90,
  },
  {
    key: 'footer.promise4',
    section: 'footer',
    label: 'অঙ্গীকার — চতুর্থ',
    help: 'চতুর্থ অঙ্গীকারের লেখা।',
    defaultValue: 'দাতা ও গ্রহীতার ব্যক্তিগত তথ্যের সর্বোচ্চ নিরাপত্তা',
    maxLength: 90,
  },
  {
    key: 'footer.copyright',
    section: 'footer',
    label: 'কপিরাইট লেখা',
    help: 'একেবারে নিচে বাম দিকের লেখা।',
    defaultValue: '© ২০২৬ ডেইলি সাদাকা (Daily Sadaqah) — সর্বস্বত্ব সংরক্ষিত।',
    maxLength: 150,
  },
  {
    key: 'footer.guarantee',
    section: 'footer',
    label: 'নিচের ডান দিকের লেখা',
    help: 'কপিরাইটের পাশের ছোট লেখা।',
    defaultValue:
      'স্বচ্ছতা নিশ্চয়তা: সকল আর্থিক হিসাব যাচাইকৃত রেকর্ড ও অনুমোদিত ভাউচারের ভিত্তিতে সরাসরি প্রদর্শিত।',
    multiline: true,
    maxLength: 200,
  },
];

export const CONTENT_KEYS: string[] = CONTENT_FIELDS.map((f) => f.key);

export const DEFAULT_CONTENT: Record<string, string> = Object.fromEntries(
  CONTENT_FIELDS.map((f) => [f.key, f.defaultValue])
);

export type ContentMap = Record<string, string>;

const FIELD_BY_KEY = new Map(CONTENT_FIELDS.map((f) => [f.key, f]));

export function getContentField(key: string): ContentFieldDef | undefined {
  return FIELD_BY_KEY.get(key);
}

export function contentFieldsBySection(sectionId: string): ContentFieldDef[] {
  return CONTENT_FIELDS.filter((f) => f.section === sectionId);
}

/**
 * Merges stored values over the defaults so a missing or blank row never
 * makes the public site render an empty heading.
 */
export function resolveContent(overrides: ContentMap | null | undefined): ContentMap {
  const out: ContentMap = { ...DEFAULT_CONTENT };
  if (!overrides) return out;
  for (const key of CONTENT_KEYS) {
    const value = overrides[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      out[key] = value;
    }
  }
  return out;
}

/** Drops unknown keys and clamps values so the admin form cannot store junk. */
export function sanitizeContentInput(
  input: Record<string, unknown>
): { values: ContentMap; errors: string[] } {
  const values: ContentMap = {};
  const errors: string[] = [];

  for (const [key, raw] of Object.entries(input)) {
    const field = FIELD_BY_KEY.get(key);
    if (!field) continue;
    if (typeof raw !== 'string') {
      errors.push(`${field.label} — শুধু লেখা গ্রহণ করা হয়।`);
      continue;
    }
    const value = raw.replace(/\r\n/g, '\n').trim();
    if (value.length === 0) {
      errors.push(`${field.label} — খালি রাখা যাবে না।`);
      continue;
    }
    if (value.length > field.maxLength) {
      errors.push(`${field.label} — সর্বোচ্চ ${field.maxLength} অক্ষর লেখা যাবে।`);
      continue;
    }
    values[key] = value;
  }

  if (Object.keys(values).length === 0 && errors.length === 0) {
    errors.push('সংরক্ষণ করার জন্য কোনো লেখা পাওয়া যায়নি।');
  }

  return { values, errors };
}
