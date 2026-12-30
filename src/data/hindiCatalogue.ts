import type { Service, ServiceCategory } from './services';
import { CARD_DESCRIPTION_EN, CARD_DESCRIPTION_HI, HINDI_SAMPLE_CATEGORIES, HINDI_SAMPLE_TEXT, hindiCardTitle } from './hindiSamples';

/** Hindi titles for the built-in services and categories, keyed by the English text. */
export const HINDI_SERVICE_TITLES: Record<string, string> = {
  'Hindu wedding invitations': 'हिंदू शादी के निमंत्रण', 'Muslim wedding invitations': 'मुस्लिम शादी के निमंत्रण', 'Christian wedding invitations': 'ईसाई शादी के निमंत्रण', 'Sikh wedding invitations': 'सिख शादी के निमंत्रण',
  'Engagement invitations': 'सगाई के निमंत्रण', 'Haldi invitations': 'हल्दी के निमंत्रण', 'Mehndi invitations': 'मेहंदी के निमंत्रण', 'Reception invitations': 'रिसेप्शन के निमंत्रण', 'Save-the-date designs': 'सेव-द-डेट डिज़ाइन',
  'Birthday invitations': 'जन्मदिन के निमंत्रण', 'Anniversary invitations': 'सालगिरह के निमंत्रण', 'Baby shower invitations': 'बेबी शावर के निमंत्रण', 'Naming ceremony invitations': 'नामकरण समारोह के निमंत्रण', 'Housewarming invitations': 'गृहप्रवेश के निमंत्रण', 'Religious event invitations': 'धार्मिक आयोजन के निमंत्रण', 'Marriage biodata': 'विवाह बायोडाटा',
  'Diwali designs': 'दिवाली डिज़ाइन', 'Holi designs': 'होली डिज़ाइन', 'Navratri designs': 'नवरात्रि डिज़ाइन', 'Durga Puja designs': 'दुर्गा पूजा डिज़ाइन', 'Ganesh Chaturthi designs': 'गणेश चतुर्थी डिज़ाइन', 'Eid designs': 'ईद डिज़ाइन', 'Christmas designs': 'क्रिसमस डिज़ाइन', 'Raksha Bandhan designs': 'रक्षाबंधन डिज़ाइन', 'Janmashtami designs': 'जन्माष्टमी डिज़ाइन', 'Makar Sankranti designs': 'मकर संक्रांति डिज़ाइन', 'Pongal designs': 'पोंगल डिज़ाइन', 'Onam designs': 'ओणम डिज़ाइन', 'Baisakhi designs': 'बैसाखी डिज़ाइन', 'Independence Day designs': 'स्वतंत्रता दिवस डिज़ाइन', 'Republic Day designs': 'गणतंत्र दिवस डिज़ाइन', 'Regional Indian festivals': 'क्षेत्रीय भारतीय त्योहार',
  'Visiting cards': 'विज़िटिंग कार्ड', 'Business cards': 'बिज़नेस कार्ड', 'Letterheads': 'लेटरहेड', 'Billbooks': 'बिल बुक', 'Envelopes': 'लिफ़ाफ़े', 'ID cards': 'आईडी कार्ड', 'Certificates': 'प्रमाणपत्र', 'Brochures': 'ब्रोशर', 'Pamphlets': 'पैम्फ़लेट', 'Flyers': 'फ़्लायर', 'Book covers': 'किताब के कवर', 'Calendars': 'कैलेंडर', 'Menu cards': 'मेन्यू कार्ड', 'Labels': 'लेबल', 'Packaging designs': 'पैकेजिंग डिज़ाइन', 'Product catalogues': 'प्रोडक्ट कैटलॉग', 'Paper stamps and stationery designs': 'पेपर स्टैम्प और स्टेशनरी डिज़ाइन',
  'Shop banners': 'दुकान के बैनर', 'Flex banners': 'फ़्लेक्स बैनर', 'Hoardings': 'होर्डिंग', 'Event backdrops': 'इवेंट बैकड्रॉप', 'Promotional posters': 'प्रचार के पोस्टर', 'Sale banners': 'सेल बैनर', 'Grand opening designs': 'ग्रैंड ओपनिंग डिज़ाइन', 'School banners': 'स्कूल बैनर', 'Coaching centre ads': 'कोचिंग सेंटर विज्ञापन', 'Hospital ads': 'अस्पताल विज्ञापन', 'Restaurant promotions': 'रेस्टोरेंट प्रमोशन', 'Clothing shop promotions': 'कपड़ों की दुकान के प्रमोशन', 'Local business advertising': 'स्थानीय व्यापार का विज्ञापन',
  'Instagram posts': 'इंस्टाग्राम पोस्ट', 'Instagram stories': 'इंस्टाग्राम स्टोरी', 'Reels covers': 'रील्स कवर', 'YouTube thumbnails': 'यूट्यूब थंबनेल', 'YouTube banners': 'यूट्यूब बैनर', 'WhatsApp status designs': 'व्हाट्सऐप स्टेटस डिज़ाइन', 'Facebook advertisements': 'फ़ेसबुक विज्ञापन', 'Product advertisements': 'प्रोडक्ट विज्ञापन', 'Business announcements': 'बिज़नेस घोषणाएँ', 'Promotional creatives': 'प्रचार क्रिएटिव',
  'Logo design': 'लोगो डिज़ाइन', 'Brand identity': 'ब्रांड पहचान', 'Business stationery': 'बिज़नेस स्टेशनरी', 'Colour palettes': 'रंगों के पैलेट', 'Typography selection': 'फ़ॉन्ट का चयन', 'Packaging identity': 'पैकेजिंग पहचान', 'Brand guideline documents': 'ब्रांड गाइडलाइन दस्तावेज़',
  'Wedding invitation videos': 'शादी के निमंत्रण वीडियो', 'Haldi and Mehndi invitation videos': 'हल्दी और मेहंदी के निमंत्रण वीडियो', 'Birthday invitation videos': 'जन्मदिन के निमंत्रण वीडियो', 'Festival videos': 'त्योहार के वीडियो', 'Promotional video designs': 'प्रचार वीडियो डिज़ाइन', 'Product promotional designs': 'प्रोडक्ट प्रचार डिज़ाइन', 'Business presentations': 'बिज़नेस प्रेज़ेंटेशन', 'Educational presentations': 'शैक्षिक प्रेज़ेंटेशन', 'Social media video designs': 'सोशल मीडिया वीडियो डिज़ाइन',
};

export const HINDI_CATEGORIES: Record<string, { name: string; description: string }> = {
  'wedding-invitations': { name: 'शादी और निमंत्रण', description: 'हर समुदाय के लिए शादी और समारोह के निमंत्रण, प्रिंट या डिजिटल।' },
  'festival-designs': { name: 'त्योहार डिज़ाइन', description: 'भारतीय त्योहारों के लिए शुभकामना कार्ड, पोस्टर और दुकान के ऑफ़र।' },
  'business-printing': { name: 'बिज़नेस और प्रिंटिंग', description: 'कार्ड, स्टेशनरी, ब्रोशर और प्रिंट के लिए तैयार बिज़नेस सामग्री।' },
  'flex-advertising': { name: 'फ़्लेक्स और विज्ञापन', description: 'स्थानीय व्यापार के लिए बैनर, होर्डिंग और प्रचार के डिज़ाइन।' },
  'social-media': { name: 'सोशल मीडिया', description: 'हर प्लेटफ़ॉर्म के साइज़ में पोस्ट, स्टोरी, थंबनेल और विज्ञापन क्रिएटिव।' },
  'branding': { name: 'ब्रांडिंग', description: 'लोगो और ब्रांड पहचान: रंग और फ़ॉन्ट से लेकर गाइडलाइन दस्तावेज़ तक।' },
  'video-presentation': { name: 'वीडियो और प्रेज़ेंटेशन', description: 'निमंत्रण वीडियो, प्रचार वीडियो और स्लाइड प्रेज़ेंटेशन।' },
};

const HINDI_DELIVERY: Record<string, string> = {
  'Digital proof first; print-ready file after your approval.': 'पहले डिजिटल प्रूफ़; आपकी मंज़ूरी के बाद प्रिंट के लिए तैयार फ़ाइल।',
  'Usually shared as an image for WhatsApp and social media; print file on request.': 'आमतौर पर व्हाट्सऐप और सोशल मीडिया के लिए इमेज के रूप में; प्रिंट फ़ाइल माँगने पर।',
  'Digital proof first; print-ready PDF after approval. Printing is quoted separately.': 'पहले डिजिटल प्रूफ़; मंज़ूरी के बाद प्रिंट के लिए तैयार पीडीएफ़। प्रिंटिंग का कोटेशन अलग से।',
  'Print-ready file at the correct proportions; flex printing is quoted separately.': 'सही अनुपात में प्रिंट के लिए तैयार फ़ाइल; फ़्लेक्स प्रिंटिंग का कोटेशन अलग से।',
  'Delivered as images sized for the platform.': 'प्लेटफ़ॉर्म के साइज़ की इमेज के रूप में दी जाती है।',
  'Delivered as a set of files and, for guidelines, a PDF document.': 'फ़ाइलों के सेट के रूप में, और गाइडलाइन के लिए पीडीएफ़ दस्तावेज़ के रूप में।',
  'Video files are produced by the studio; turnaround depends on length.': 'वीडियो फ़ाइलें स्टूडियो तैयार करता है; समय वीडियो की लंबाई पर निर्भर करता है।',
};

const TAIL_EN = 'Tell us your details and preferences and we will send a quotation before any work starts.';
const TAIL_HI = 'अपनी जानकारी और पसंद बताइए, काम शुरू होने से पहले हम कोटेशन भेजेंगे।';
const DESCRIBE: Record<string, (t: string) => string> = {
  'wedding-invitations': (t) => `${t} के लिए कस्टम डिज़ाइन।`,
  'festival-designs': (t) => `${t} के लिए त्योहार की शुभकामना, पोस्टर या दुकान के ऑफ़र का डिज़ाइन।`,
  'business-printing': (t) => `${t} के लिए प्रिंट के लिए तैयार डिज़ाइन।`,
  'flex-advertising': (t) => `${t} के लिए बड़े साइज़ और प्रचार का डिज़ाइन।`,
  'social-media': (t) => `${t} के लिए प्लेटफ़ॉर्म के साइज़ का क्रिएटिव।`,
  'branding': (t) => `ब्रांड डिज़ाइन सेवा: ${t}।`,
  'video-presentation': (t) => `${t} के लिए एनिमेटेड या स्लाइड डिज़ाइन।`,
};

/** Seed English text -> Hindi, used only while the row still carries the original English wording (so owner edits are respected). */
export function hindiService(seed: Service | undefined, service: Service): Service {
  // The studio's sample designs (added from the database) carry their own Hindi text.
  const cardTitle = hindiCardTitle(service.title);
  if (cardTitle) return { ...service, title: cardTitle, description: service.description === CARD_DESCRIPTION_EN ? CARD_DESCRIPTION_HI : service.description };
  const sampleTitle = HINDI_SAMPLE_TEXT[service.title];
  if (sampleTitle) return { ...service, title: sampleTitle, description: HINDI_SAMPLE_TEXT[service.description] ?? service.description };
  const title = HINDI_SERVICE_TITLES[service.title];
  if (!title) return service;
  const seedMatch = seed && seed.description === service.description;
  const describe = DESCRIBE[service.categoryId];
  return {
    ...service,
    title,
    description: seedMatch && describe ? `${describe(title)} ${TAIL_HI}` : service.description,
    deliveryNote: HINDI_DELIVERY[service.deliveryNote] ?? service.deliveryNote,
  };
}

export function hindiCategory(seed: ServiceCategory | undefined, category: ServiceCategory): ServiceCategory {
  const sample = HINDI_SAMPLE_CATEGORIES[category.id];
  if (sample) return { ...category, name: sample.name, description: sample.description };
  const hi = HINDI_CATEGORIES[category.id];
  if (!hi || !seed) return category;
  return { ...category, name: seed.name === category.name ? hi.name : category.name, description: seed.description === category.description ? hi.description : category.description };
}

export { TAIL_EN };

/** The studio always receives English service names, even when the customer browsed in Hindi. */
export function englishTitle(service: Service | undefined, seeds: Service[]): string | undefined {
  if (!service) return undefined;
  const seed = seeds.find((x) => x.id === service.id && HINDI_SERVICE_TITLES[x.title] === service.title);
  return seed ? seed.title : service.title;
}
