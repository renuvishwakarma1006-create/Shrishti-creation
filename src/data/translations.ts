/**
 * Interface text in four languages. Service names, prices and long descriptions stay in English for now
 * (the studio can add translated catalogue text later); everything a visitor needs to navigate, sign in, review and enquire is translated.
 * Missing keys fall back to English.
 */
export type Lang = 'en' | 'hi' | 'mr' | 'gu';
export const LANGUAGES: { code: Lang; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
  { code: 'mr', native: 'मराठी', english: 'Marathi' },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati' },
];

type Dict = Record<string, string>;
const en: Dict = {
  'nav.home': 'Home', 'nav.services': 'Services', 'nav.business': 'Business Solutions', 'nav.work': 'Our Work', 'nav.about': 'About Us', 'nav.pricing': 'Pricing', 'nav.reviews': 'Reviews', 'nav.contact': 'Contact', 'nav.account': 'My Account',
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
  'nav.home': 'होम', 'nav.services': 'सेवाएँ', 'nav.business': 'बिज़नेस सॉल्यूशन', 'nav.work': 'हमारा काम', 'nav.about': 'हमारे बारे में', 'nav.pricing': 'कीमत', 'nav.reviews': 'समीक्षाएँ', 'nav.contact': 'संपर्क', 'nav.account': 'मेरा खाता',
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
const mr: Dict = {
  'nav.home': 'मुख्यपृष्ठ', 'nav.services': 'सेवा', 'nav.business': 'व्यवसाय उपाय', 'nav.work': 'आमचे काम', 'nav.about': 'आमच्याबद्दल', 'nav.pricing': 'किंमत', 'nav.reviews': 'अभिप्राय', 'nav.contact': 'संपर्क', 'nav.account': 'माझे खाते',
  'cta.start': 'तुमचे डिझाइन सुरू करा', 'cta.work': 'आमचे काम पहा', 'cta.whatsapp': 'व्हॉट्सअॅप करा', 'cta.login': 'लॉग इन', 'cta.signup': 'खाते उघडा', 'cta.viewAll': 'सर्व पहा', 'cta.order': 'ही सेवा ऑर्डर करा', 'cta.enquiry': 'चौकशी पाठवा',
  'gate.title': 'सृष्टी क्रिएशन पॉइंटमध्ये आपले स्वागत', 'gate.text': 'पुढे जाण्यासाठी तुमची भाषा निवडा आणि साइन इन करा. एका मिनिटापेक्षा कमी वेळ लागतो आणि तुम्ही ऑर्डर, कोटेशन आणि डिझाइन पाहू शकता.', 'gate.language': 'तुमची भाषा निवडा', 'gate.hint': 'भाषा तुम्ही केव्हाही पानाच्या वरून बदलू शकता.',
  'home.eyebrow': 'सर्जनशील डिझाइन आणि प्रिंटिंग · शुजालपूर',
  'home.title1': 'सणसमारंभ आणि व्यवसायांसाठी', 'home.title2': 'असे डिझाइन', 'home.title3': 'जे लक्षात राहतात.',
  'home.lead': 'भारतीय लग्न आणि सणांचे डिझाइन, बिझनेस प्रिंटिंग, फ्लेक्स जाहिरात, सोशल मीडिया, ब्रँडिंग आणि व्हिडिओ, तुमच्या गरजेनुसार बनवलेले आणि काळजीने छापलेले.',
  'home.why.eyebrow': 'सृष्टी क्रिएशन पॉइंट का', 'home.why.title': 'ऐकणारा डिझाइनर आणि वेळेवर देणारा प्रेस.',
  'home.why.text': 'प्रत्येक गरज एक माणूस वाचतो, साचा नाही. भारत ज्या प्रकारे सण साजरे करतो आणि व्यापार करतो त्यानुसार आम्ही डिझाइन करतो. छपाईपूर्वी तुम्ही प्रूफ पाहून मंजुरी देता आणि डिझाइन बनवणारा स्टुडिओच ते प्रेससाठी तयार करतो.',
  'home.rec.eyebrow': 'तुमच्यासाठी सुचवलेले', 'home.rec.title': 'सर्वाधिक ऑर्डर होणारे डिझाइन',
  'home.biz.eyebrow': 'व्यवसाय उपाय', 'home.biz.title': 'तुमच्या व्यवसायासाठी ग्राफिक्स', 'home.biz.text': 'तुमचा व्यवसाय निवडा आणि त्याला लागणारे सर्व ग्राफिक्स पहा.',
  'home.reviews.title': 'ग्राहक काय म्हणतात',
  'reviews.title': 'ग्राहक अभिप्राय', 'reviews.rate': 'रेटिंग आणि अभिप्राय द्या', 'reviews.empty': 'अजून अभिप्राय नाही. तुमचा अनुभव पहिल्यांदा सांगा.', 'reviews.login': 'अभिप्राय लिहिण्यासाठी लॉग इन करा', 'reviews.submit': 'अभिप्राय पाठवा', 'reviews.thanks': 'धन्यवाद. स्टुडिओने तपासल्यानंतर तुमचा अभिप्राय दिसेल.', 'reviews.yourRating': 'तुमचे रेटिंग', 'reviews.yourWords': 'तुमचा अनुभव सांगा', 'reviews.nudge': 'आम्ही कसे काम करतो? सृष्टी क्रिएशन पॉइंटला रेट करा', 'reviews.later': 'नंतर', 'reviews.rateNow': 'आता रेट करा', 'reviews.avg': 'सरासरी, एकूण',
  'biz.title': 'व्यवसाय उपाय', 'biz.lead': 'प्रत्येक व्यवसायाला स्वतःचे ग्राफिक्स हवेत. तुमचा निवडा.', 'biz.graphics': 'ग्राफिक्स:', 'biz.owner': 'तुमचे डिझाइनर', 'biz.sample': 'नमुना चित्र. तुमचे अंतिम डिझाइन तुमच्या गरजेनुसार बनेल.', 'biz.quote': 'कोटेशन मिळवा',
  'footer.rate': 'आमच्या सेवेला रेट करा', 'lang.label': 'भाषा',
};
const gu: Dict = {
  'nav.home': 'હોમ', 'nav.services': 'સેવાઓ', 'nav.business': 'બિઝનેસ સોલ્યુશન', 'nav.work': 'અમારું કામ', 'nav.about': 'અમારા વિશે', 'nav.pricing': 'કિંમત', 'nav.reviews': 'સમીક્ષાઓ', 'nav.contact': 'સંપર્ક', 'nav.account': 'મારું ખાતું',
  'cta.start': 'તમારી ડિઝાઇન શરૂ કરો', 'cta.work': 'અમારું કામ જુઓ', 'cta.whatsapp': 'વોટ્સએપ કરો', 'cta.login': 'લોગ ઇન', 'cta.signup': 'ખાતું બનાવો', 'cta.viewAll': 'બધું જુઓ', 'cta.order': 'આ સેવા ઓર્ડર કરો', 'cta.enquiry': 'પૂછપરછ મોકલો',
  'gate.title': 'સૃષ્ટિ ક્રિએશન પોઈન્ટમાં આપનું સ્વાગત છે', 'gate.text': 'આગળ વધવા માટે તમારી ભાષા પસંદ કરો અને સાઇન ઇન કરો. એક મિનિટથી ઓછો સમય લાગે છે અને તમે ઓર્ડર, ક્વોટેશન અને ડિઝાઇન જોઈ શકો છો.', 'gate.language': 'તમારી ભાષા પસંદ કરો', 'gate.hint': 'ભાષા તમે ગમે ત્યારે પેજની ઉપરથી બદલી શકો છો.',
  'home.eyebrow': 'સર્જનાત્મક ડિઝાઇન અને પ્રિન્ટિંગ · શુજાલપુર',
  'home.title1': 'ઉત્સવો અને વેપાર માટે', 'home.title2': 'એવી ડિઝાઇન', 'home.title3': 'જે યાદ રહી જાય.',
  'home.lead': 'ભારતીય લગ્ન અને તહેવારોની ડિઝાઇન, બિઝનેસ પ્રિન્ટિંગ, ફ્લેક્સ જાહેરાત, સોશિયલ મીડિયા, બ્રાન્ડિંગ અને વિડિયો, તમારી જરૂરિયાત મુજબ બનાવેલા અને કાળજીથી છાપેલા.',
  'home.why.eyebrow': 'સૃષ્ટિ ક્રિએશન પોઈન્ટ કેમ', 'home.why.title': 'સાંભળતો ડિઝાઇનર અને સમયસર આપતું પ્રેસ.',
  'home.why.text': 'દરેક જરૂરિયાત એક વ્યક્તિ વાંચે છે, ટેમ્પ્લેટ નહીં. છાપતા પહેલાં તમે પ્રૂફ જોઈને મંજૂરી આપો છો અને જે સ્ટુડિયો ડિઝાઇન બનાવે છે તે જ તેને પ્રેસ માટે તૈયાર કરે છે.',
  'home.rec.eyebrow': 'તમારા માટે સૂચવેલ', 'home.rec.title': 'સૌથી વધુ ઓર્ડર થતી ડિઝાઇન',
  'home.biz.eyebrow': 'બિઝનેસ સોલ્યુશન', 'home.biz.title': 'તમારા વેપાર માટે ગ્રાફિક્સ', 'home.biz.text': 'તમારો વેપાર પસંદ કરો અને તેને જરૂરી બધા ગ્રાફિક્સ જુઓ.',
  'home.reviews.title': 'ગ્રાહકો શું કહે છે',
  'reviews.title': 'ગ્રાહક સમીક્ષાઓ', 'reviews.rate': 'રેટિંગ અને સમીક્ષા આપો', 'reviews.empty': 'હજી કોઈ સમીક્ષા નથી. તમારો અનુભવ સૌથી પહેલા જણાવો.', 'reviews.login': 'સમીક્ષા લખવા લોગ ઇન કરો', 'reviews.submit': 'સમીક્ષા મોકલો', 'reviews.thanks': 'આભાર. સ્ટુડિયો તપાસ્યા પછી તમારી સમીક્ષા દેખાશે.', 'reviews.yourRating': 'તમારું રેટિંગ', 'reviews.yourWords': 'તમારો અનુભવ જણાવો', 'reviews.nudge': 'અમે કેવું કરી રહ્યા છીએ? સૃષ્ટિ ક્રિએશન પોઈન્ટને રેટ કરો', 'reviews.later': 'પછી', 'reviews.rateNow': 'હમણાં રેટ કરો', 'reviews.avg': 'સરેરાશ, કુલ',
  'biz.title': 'બિઝનેસ સોલ્યુશન', 'biz.lead': 'દરેક વેપારને પોતાના ગ્રાફિક્સ જોઈએ. તમારો પસંદ કરો.', 'biz.graphics': 'ગ્રાફિક્સ:', 'biz.owner': 'તમારા ડિઝાઇનર', 'biz.sample': 'નમૂના ચિત્ર. તમારી અંતિમ ડિઝાઇન તમારી જરૂરિયાત મુજબ બનશે.', 'biz.quote': 'ક્વોટેશન મેળવો',
  'footer.rate': 'અમારી સેવાને રેટ કરો', 'lang.label': 'ભાષા',
};
export const DICTIONARIES: Record<Lang, Dict> = { en, hi, mr, gu };
