import type { GameId } from '@/games/scores';

export type GameInfo = {
  id: GameId;
  title: string;
  titleHi: string;
  tagline: string;
  taglineHi: string;
  goal: string;
  goalHi: string;
  action: string; // label for the action button
  actionHi: string;
  emoji: string;
  gradient: string;
};

export const GAMES: GameInfo[] = [
  {
    id: 'car-racing',
    title: '3D Car Racing',
    titleHi: '3D कार रेसिंग',
    tagline: 'Race down the highway, dodge traffic and grab every coin.',
    taglineHi: 'हाईवे पर तेज़ दौड़ें, ट्रैफ़िक से बचें और सारे सिक्के उठाएँ।',
    goal: 'Distance + coins ×50. Blue cans fill nitro. 3 crashes and the race is over.',
    goalHi: 'दूरी + सिक्के ×50। नीले कैन से नाइट्रो भरता है। 3 टक्कर पर रेस खत्म।',
    action: 'Nitro',
    actionHi: 'नाइट्रो',
    emoji: '🏎️',
    gradient: 'from-[#e42b52] to-[#ff7a59]',
  },
  {
    id: 'tractor',
    title: 'Tractor Driving',
    titleHi: 'ट्रैक्टर ड्राइविंग',
    tagline: 'Plough the whole field, collect hay bales and beat the clock.',
    taglineHi: 'पूरा खेत जोतें, भूसे के गट्ठर उठाएँ और समय से पहले काम पूरा करें।',
    goal: 'Each ploughed patch +10, hay bale +100, full field +1500. Red fuel cans add 12 seconds.',
    goalHi: 'हर जुता हिस्सा +10, गट्ठर +100, पूरा खेत +1500। लाल फ्यूल कैन से 12 सेकंड बढ़ते हैं।',
    action: 'Horn',
    actionHi: 'हॉर्न',
    emoji: '🚜',
    gradient: 'from-[#2f8f3a] to-[#9bd35a]',
  },
  {
    id: 'jcb',
    title: 'JCB Simulator',
    titleHi: 'JCB सिम्युलेटर',
    tagline: 'Dig soil piles with the loader and dump them into the truck.',
    taglineHi: 'लोडर से मिट्टी खोदें और ट्रक में डालें।',
    goal: 'Drive the bucket into a pile and press Dig (holds 3 scoops). Dump at the yellow ring: +150 a scoop.',
    goalHi: 'बकेट को मिट्टी के ढेर तक ले जाकर Dig दबाएँ (3 बार भरता है)। पीले घेरे पर खाली करें: हर बार +150।',
    action: 'Dig / Dump',
    actionHi: 'खोदें / डालें',
    emoji: '🏗️',
    gradient: 'from-[#f5b301] to-[#ffd23f]',
  },
  {
    id: 'bike-racing',
    title: 'Bike Racing',
    titleHi: 'बाइक रेसिंग',
    tagline: 'Lean through the desert highway at top speed.',
    taglineHi: 'रेगिस्तानी हाईवे पर पूरी रफ़्तार से बाइक दौड़ाएँ।',
    goal: 'Faster and nimbler than the car. Every kilometre is a +250 bonus. 3 crashes and you are out.',
    goalHi: 'कार से तेज़ और फुर्तीली। हर किलोमीटर पर +250 बोनस। 3 टक्कर पर आउट।',
    action: 'Nitro',
    actionHi: 'नाइट्रो',
    emoji: '🏍️',
    gradient: 'from-[#1e6bff] to-[#6fb6ff]',
  },
];

export const findGame = (id: string | undefined) => GAMES.find((g) => g.id === id);
