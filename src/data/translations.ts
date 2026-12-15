/**
 * Interface text in two languages (English and Hindi). Service names, prices and long descriptions stay in English for now
 * (the studio can add translated catalogue text later); everything a visitor needs to navigate, sign in, review and enquire is translated.
 * Missing keys fall back to English.
 */
export type Lang = 'en' | 'hi';
export const LANGUAGES: { code: Lang; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
];

type Dict = Record<string, string>;
const en: Dict = {
  'nav.home': 'Home', 'nav.services': 'Products & Services', 'nav.designs': 'Design Templates', 'nav.customize': 'Customize with Canva', 'nav.orders': 'My Orders', 'nav.games': 'Game Zone', 'nav.business': 'Business Solutions', 'nav.work': 'Our Work', 'nav.about': 'About Us', 'nav.pricing': 'Pricing', 'nav.reviews': 'Reviews', 'nav.contact': 'Contact Us', 'nav.account': 'My Account',
  'cta.start': 'Start Your Design', 'cta.work': 'See our work', 'cta.whatsapp': 'WhatsApp us', 'cta.login': 'Log in', 'cta.signup': 'Create account', 'cta.viewAll': 'View all', 'cta.order': 'Order this service', 'cta.enquiry': 'Send an enquiry',
  'gate.title': 'Welcome to Shrishti Creation Point', 'gate.text': 'Please choose your language and sign in to continue. It takes less than a minute, and lets you track your orders, quotations and designs.', 'gate.language': 'Choose your language', 'gate.hint': 'You can change the language any time from the top of the page.',
  'home.eyebrow': 'Creative design and printing · Shujalpur',
  'home.title1': 'Designs for the celebrations', 'home.title2': 'and the businesses', 'home.title3': 'that matter.',
  'home.lead': 'Indian wedding and festival designs, business printing, flex advertising, social media, branding and video, designed around your brief and printed with care.',
  'home.why.eyebrow': 'Why Shrishti Creation Point', 'home.why.title': 'A designer who listens, and a press that delivers.',
  'home.why.text': 'Every brief is read by a person, not a form letter. We design for the way India celebrates and trades: weddings with many ceremonies, festivals with many offers, shops that need to be noticed from across the street. You approve a proof before anything is printed, and the same studio that designs it prepares it for the press.',
  'home.rec.eyebrow': 'Recommended for you', 'home.rec.title': 'Popular designs people order most',
  'home.biz.eyebrow': 'Business solutions', 'home.biz.title': 'Graphics for your kind of business', 'home.biz.text': 'Choose your business and see every graphic it usually needs, from menu cards to shop banners.',
  'home.reviews.title': 'What customers say',
  'reviews.title': 'Customer reviews', 'reviews.rate': 'Rate and review', 'reviews.empty': 'No reviews yet. Be the first to share your experience.', 'reviews.login': 'Log in to write a review', 'reviews.submit': 'Submit review', 'reviews.thanks': 'Thank you. Your review will appear once the studio has checked it.', 'reviews.yourRating': 'Your rating', 'reviews.yourWords': 'Tell us about your experience', 'reviews.nudge': 'How are we doing? Rate Shrishti Creation Point', 'reviews.later': 'Later', 'reviews.rateNow': 'Rate now', 'reviews.avg': 'average from',
  'biz.title': 'Business solutions', 'biz.lead': 'Every kind of business needs its own graphics. Pick yours.', 'biz.graphics': 'Graphics for', 'biz.owner': 'Your designer', 'biz.sample': 'Sample illustration. Your final design is made from your brief.', 'biz.quote': 'Get a quote',
  'footer.rate': 'Rate our service',
  'lang.label': 'Language',
};
const hi: Dict = {
  'nav.home': 'होम', 'nav.services': 'प्रोडक्ट और सेवाएँ', 'nav.designs': 'डिज़ाइन टेम्पलेट', 'nav.customize': 'Canva से कस्टमाइज़ करें', 'nav.orders': 'मेरे ऑर्डर', 'nav.games': 'गेम ज़ोन', 'nav.business': 'बिज़नेस सॉल्यूशन', 'nav.work': 'हमारा काम', 'nav.about': 'हमारे बारे में', 'nav.pricing': 'कीमत', 'nav.reviews': 'समीक्षाएँ', 'nav.contact': 'संपर्क', 'nav.account': 'मेरा खाता',
  'cta.start': 'अपना डिज़ाइन शुरू करें', 'cta.work': 'हमारा काम देखें', 'cta.whatsapp': 'व्हाट्सऐप करें', 'cta.login': 'लॉग इन', 'cta.signup': 'खाता बनाएँ', 'cta.viewAll': 'सभी देखें', 'cta.order': 'यह सेवा ऑर्डर करें', 'cta.enquiry': 'पूछताछ भेजें',
  'gate.title': 'श्रृष्टि क्रिएशन पॉइंट में आपका स्वागत है', 'gate.text': 'जारी रखने के लिए अपनी भाषा चुनें और साइन इन करें। एक मिनट से कम लगता है, और आप अपने ऑर्डर, कोटेशन और डिज़ाइन देख सकते हैं।', 'gate.language': 'अपनी भाषा चुनें', 'gate.hint': 'भाषा आप कभी भी पेज के ऊपर से बदल सकते हैं।',
  'home.eyebrow': 'रचनात्मक डिज़ाइन और प्रिंटिंग · शुजालपुर',
  'home.title1': 'उत्सवों और कारोबार के लिए', 'home.title2': 'ऐसे डिज़ाइन', 'home.title3': 'जो याद रहें।',
  'home.lead': 'भारतीय शादी और त्योहारों के डिज़ाइन, बिज़नेस प्रिंटिंग, फ्लेक्स विज्ञापन, सोशल मीडिया, ब्रांडिंग और वीडियो, आपकी ज़रूरत के अनुसार बनाए और ध्यान से छापे गए।',
  'home.why.eyebrow': 'श्रृष्टि क्रिएशन पॉइंट क्यों', 'home.why.title': 'ऐसा डिज़ाइनर जो सुनता है, और ऐसा प्रेस जो समय पर देता है।',
  'home.why.text': 'हर ज़रूरत को एक इंसान पढ़ता है, कोई टेम्पलेट नहीं। हम उसी तरह डिज़ाइन करते हैं जैसे भारत उत्सव मनाता और व्यापार करता है: कई रस्मों वाली शादियाँ, कई ऑफ़रों वाले त्योहार, और ऐसी दुकानें जो सड़क के पार से दिखनी चाहिए। छपाई से पहले आप प्रूफ़ देखकर मंज़ूरी देते हैं, और जो स्टूडियो डिज़ाइन बनाता है वही उसे प्रेस के लिए तैयार करता है।',
  'home.rec.eyebrow': 'आपके लिए सुझाव', 'home.rec.title': 'सबसे ज़्यादा ऑर्डर होने वाले डिज़ाइन',
  'home.biz.eyebrow': 'बिज़नेस सॉल्यूशन', 'home.biz.title': 'आपके व्यापार के लिए ग्राफ़िक्स', 'home.biz.text': 'अपना व्यापार चुनें और देखें उसे किन-किन ग्राफ़िक्स की ज़रूरत पड़ती है, मेन्यू कार्ड से दुकान के बैनर तक।',
  'home.reviews.title': 'ग्राहक क्या कहते हैं',
  'reviews.title': 'ग्राहक समीक्षाएँ', 'reviews.rate': 'रेटिंग और समीक्षा दें', 'reviews.empty': 'अभी कोई समीक्षा नहीं है। अपना अनुभव सबसे पहले बताएँ।', 'reviews.login': 'समीक्षा लिखने के लिए लॉग इन करें', 'reviews.submit': 'समीक्षा भेजें', 'reviews.thanks': 'धन्यवाद। स्टूडियो की जाँच के बाद आपकी समीक्षा दिखाई देगी।', 'reviews.yourRating': 'आपकी रेटिंग', 'reviews.yourWords': 'अपना अनुभव बताएँ', 'reviews.nudge': 'हम कैसा कर रहे हैं? श्रृष्टि क्रिएशन पॉइंट को रेट करें', 'reviews.later': 'बाद में', 'reviews.rateNow': 'अभी रेट करें', 'reviews.avg': 'औसत, कुल',
  'biz.title': 'बिज़नेस सॉल्यूशन', 'biz.lead': 'हर व्यापार को अपने ग्राफ़िक्स चाहिए। अपना चुनें।', 'biz.graphics': 'ग्राफ़िक्स:', 'biz.owner': 'आपके डिज़ाइनर', 'biz.sample': 'नमूना चित्र। आपका असली डिज़ाइन आपकी ज़रूरत से बनेगा।', 'biz.quote': 'कोटेशन पाएँ',
  'footer.rate': 'हमारी सेवा को रेट करें',
  'lang.label': 'भाषा',
};
export const DICTIONARIES: Record<Lang, Dict> = { en, hi };
