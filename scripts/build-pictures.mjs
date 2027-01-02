// Copies only the pictures the app uses into src/data/pictures.ts, so every device shows the
// same artwork with no internet. Run: node scripts/build-pictures.mjs
// Artwork: Microsoft Fluent Emoji (MIT), plus our own drawings below.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { icons, aliases } = createRequire(import.meta.url)('@iconify-json/fluent-emoji-flat/icons.json');

const FROM_SET = {
  apple: 'red-apple', ball: 'soccer-ball', cat: 'cat-face', dog: 'dog-face', elephant: 'elephant',
  fish: 'fish', grapes: 'grapes', house: 'house', ice_cream: 'soft-ice-cream', kite: 'kite',
  lion: 'lion', moon: 'crescent-moon', nest: 'nest-with-eggs', orange_fruit: 'tangerine',
  pencil: 'pencil', crown: 'crown', rainbow: 'rainbow', sun: 'sun', tree: 'deciduous-tree',
  umbrella: 'umbrella', van: 'minibus', watch: 'watch', yoyo: 'yo-yo', zebra: 'zebra',
  banana: 'banana', carrot: 'carrot', tomato: 'tomato', broccoli: 'broccoli', potato: 'potato',
  bird: 'bird', car: 'automobile', bus: 'bus', bicycle: 'bicycle', train: 'locomotive',
  chair: 'chair', bed: 'bed', cup: 'cup-with-straw', lamp: 'light-bulb', book: 'open-book',
  bag: 'backpack', flower: 'cherry-blossom', heart: 'yellow-heart',
  wash_hands: 'soap', step_tap: 'potable-water', step_wet: 'droplet', step_soap: 'soap',
  step_rub: 'bubbles', step_rinse: 'shower', brush_teeth: 'toothbrush', step_toothbrush: 'toothbrush',
  step_brush: 'beaming-face-with-smiling-eyes', step_rinse_mouth: 'droplet', step_store_brush: 'toothbrush',
  take_bath: 'bathtub', step_warm_water: 'thermometer', step_shower: 'shower',
  wear_clothes: 't-shirt', step_pick_clothes: 'basket', step_shirt: 't-shirt', step_pants: 'jeans',
  step_shoes: 'running-shoe', eat_food: 'fork-and-knife-with-plate', step_eat: 'bowl-with-spoon',
  money: 'money-bag', step_coin: 'coin', step_price: 'label', step_wallet: 'purse',
  clock: 'three-oclock', step_lunch: 'sandwich', traffic_light: 'vertical-traffic-light',
  signal_red: 'stop-sign', signal_yellow: 'yellow-circle', signal_green: 'green-circle',
  step_crosswalk: 'person-walking', daily_routine: 'calendar', clean_room: 'broom',
  step_toys: 'teddy-bear', step_shelf: 'books', step_bin: 'wastebasket', step_tidy: 'sparkles',
  owl: 'owl', bear: 'bear', bunny: 'rabbit-face', fox: 'fox', panda: 'panda',
  // Extra pictures teachers can choose for their own lessons
  mango: 'mango', cow: 'cow', horse: 'horse', tiger: 'tiger-face', monkey: 'monkey-face',
  chicken: 'chicken', duck: 'duck', butterfly: 'butterfly', frog: 'frog', strawberry: 'strawberry',
  watermelon: 'watermelon', pineapple: 'pineapple', rice: 'cooked-rice', bread: 'bread',
  milk: 'glass-of-milk', aeroplane: 'airplane', ship: 'ship', rocket: 'rocket',
  ambulance: 'ambulance', fire_engine: 'fire-engine', door: 'door', television: 'television',
  phone: 'mobile-phone', key: 'key', spoon: 'spoon', scissors: 'scissors', ruler: 'straight-ruler',
  crayon: 'crayon', drum: 'drum', guitar: 'guitar', bell: 'bell', balloon: 'balloon',
  birthday_cake: 'birthday-cake', hospital: 'hospital', school: 'school', police_officer: 'police-officer',
  cloud: 'cloud', snowflake: 'snowflake', happy: 'smiling-face', sad: 'crying-face',
  angry: 'angry-face', sleepy: 'sleeping-face',
  // Interface
  ui_star: 'glowing-star', ui_trophy: 'trophy', ui_medal: 'sports-medal', ui_fire: 'fire',
  ui_puzzle: 'puzzle-piece', ui_paint: 'paintbrush', ui_letters: 'input-latin-letters',
  ui_numbers: 'input-numbers', ui_shapes: 'triangular-ruler', ui_palette: 'artist-palette',
  ui_calm: 'leaf-fluttering-in-wind', ui_wave: 'waving-hand', ui_clap: 'clapping-hands',
};

const bars = ['#F8312F', '#FF822D', '#FCD53F', '#00A36C', '#0074BA', '#8D65C5'];
const DRAWN = {
  xylophone:
    bars.map((c, i) => `<rect x="${3 + i * 4.5}" y="${4 + i * 1.6}" width="3.7" height="${24 - i * 3.2}" rx="1.4" fill="${c}"/>`).join('') +
    '<path d="M2 10h28M2 22l28-3" stroke="#6D4534" stroke-width="1.2"/><path d="m22 30 7-9" stroke="#990838" stroke-width="1.4" stroke-linecap="round"/><circle cx="29" cy="20.5" r="2.2" fill="#F8312F"/>',
  eraser:
    '<g transform="rotate(-28 16 16)"><rect x="4" y="10" width="24" height="12" rx="2.5" fill="#F9A8C9"/><path d="M13 10h12.500a2.500 2.500 0 0 1 2.500 2.500v7a2.500 2.500 0 0 1-2.500 2.500H13z" fill="#0074BA"/><path d="M16 10h2v12h-2z" fill="#fff"/><path d="M4 18h9v4H6.500A2.500 2.500 0 0 1 4 19.500z" fill="#EE7DAA"/></g>',
  step_towel:
    '<path d="M3 5h26" stroke="#9B9B9B" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4.500h18V27a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z" fill="#3FB6E8"/><path d="M7 4.500h8V24H8a1 1 0 0 1-1-1z" fill="#7BD0F2"/><path d="M7 19h18v2H7zm0 3.500h18v1.500H7z" fill="#fff"/><path d="M9 28v2m3.500-2v2m3.500-2v2m3.500-2v2M23 28v2" stroke="#3FB6E8" stroke-width="1.300"/>',
  step_paste:
    '<g transform="rotate(-35 16 16)"><path d="M5 10.500 24 12v8L5 21.500z" fill="#F4F4F4"/><path d="M5 10.500 24 12v2.600L5 14.500zM5 18.500l19-.6V20L5 21.500z" fill="#0084CE"/><rect x="3" y="10" width="2.600" height="12" rx="1" fill="#D3D3D3"/><rect x="24" y="13" width="4" height="6" rx="1" fill="#F8312F"/></g><path d="M23 25h6" stroke="#fff" stroke-width="0"/>',
  jug:
    '<path d="M22 11h2.500a4 4 0 0 1 4 4v3a5 5 0 0 1-5 5H22" fill="none" stroke="#0074BA" stroke-width="2.400"/><path d="M5 6.500 8 9l1 17.500A2.500 2.500 0 0 0 11.500 29h8a2.500 2.500 0 0 0 2.500-2.500L23 5H9z" fill="#BFE6FA"/><path d="M8.300 14h14.300L22 26.500a2.500 2.500 0 0 1-2.500 2.500h-8A2.500 2.500 0 0 1 9 26.500z" fill="#3FB6E8"/><path d="M11.500 17v8" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".7"/>',
  step_note:
    '<rect x="1.500" y="8" width="29" height="16" rx="2" fill="#B7A3E0"/><rect x="3.500" y="10" width="25" height="12" rx="1" fill="none" stroke="#5B3FA3" stroke-width=".8"/><circle cx="16" cy="16" r="4.600" fill="#E9E0FA"/><path d="M13.800 13.200h4.600M13.800 15h4.600M14 13.200h1.400a1.800 1.800 0 0 1 0 3.500H14l3 3" fill="none" stroke="#5B3FA3" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 13v6M8 13.500v5M24 13.500v5M26 13v6" stroke="#5B3FA3" stroke-width="1.100" stroke-linecap="round"/>',
};

const out = {};
for (const [key, name] of Object.entries(FROM_SET)) {
  const icon = icons[name] || icons[aliases?.[name]?.parent];
  if (!icon) throw new Error(`No picture called ${name}`);
  if (/\bid="/.test(icon.body)) throw new Error(`${name} uses ids, which clash when repeated`);
  out[key] = icon.body;
}
Object.assign(out, DRAWN);
writeFileSync(
  new URL('../src/data/pictures.ts', import.meta.url),
  `// Generated by scripts/build-pictures.mjs. Do not edit.\n// Fluent Emoji (c) Microsoft Corporation, MIT License.\nexport const PICTURES: Record<string, string> = ${JSON.stringify(out, null, 1)};\n`
);
console.log(Object.keys(out).length, 'pictures');
