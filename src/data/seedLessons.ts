import { Activity, DailyStep, Lesson, ModuleCategory } from '../types/database';

// 1. 26 ALPHABET LESSONS (A-Z)
const ALPHABET_ITEMS: Array<{ letter: string; word: string; visualKey: string; hint: string }> = [
  { letter: 'A', word: 'Apple', visualKey: 'apple', hint: 'A sweet red fruit that starts with A.' },
  { letter: 'B', word: 'Ball', visualKey: 'ball', hint: 'A round toy you bounce and kick.' },
  { letter: 'C', word: 'Cat', visualKey: 'cat', hint: 'A friendly pet that says meow.' },
  { letter: 'D', word: 'Dog', visualKey: 'dog', hint: 'A loyal pet that barks.' },
  { letter: 'E', word: 'Elephant', visualKey: 'elephant', hint: 'A big grey animal with a long trunk.' },
  { letter: 'F', word: 'Fish', visualKey: 'fish', hint: 'An animal that swims in water.' },
  { letter: 'G', word: 'Grapes', visualKey: 'grapes', hint: 'Small round purple or green fruits.' },
  { letter: 'H', word: 'House', visualKey: 'house', hint: 'A safe place where families live.' },
  { letter: 'I', word: 'Ice Cream', visualKey: 'ice_cream', hint: 'A cold, sweet treat in a cone.' },
  { letter: 'J', word: 'Jug', visualKey: 'jug', hint: 'We use it to pour water.' },
  { letter: 'K', word: 'Kite', visualKey: 'kite', hint: 'It flies high in the windy sky.' },
  { letter: 'L', word: 'Lion', visualKey: 'lion', hint: 'A big wild cat with a golden mane.' },
  { letter: 'M', word: 'Moon', visualKey: 'moon', hint: 'It shines softly in the night sky.' },
  { letter: 'N', word: 'Nest', visualKey: 'nest', hint: 'A little home built by birds.' },
  { letter: 'O', word: 'Orange', visualKey: 'orange_fruit', hint: 'A juicy round orange fruit.' },
  { letter: 'P', word: 'Pencil', visualKey: 'pencil', hint: 'We use it to draw and write.' },
  { letter: 'Q', word: 'Queen', visualKey: 'crown', hint: 'She wears a shiny golden crown.' },
  { letter: 'R', word: 'Rainbow', visualKey: 'rainbow', hint: 'Bright colours in the sky after rain.' },
  { letter: 'S', word: 'Sun', visualKey: 'sun', hint: 'It gives us bright warm light every day.' },
  { letter: 'T', word: 'Tree', visualKey: 'tree', hint: 'A tall plant with green leaves.' },
  { letter: 'U', word: 'Umbrella', visualKey: 'umbrella', hint: 'It keeps us dry when it rains.' },
  { letter: 'V', word: 'Van', visualKey: 'van', hint: 'A vehicle that carries people or bags.' },
  { letter: 'W', word: 'Watch', visualKey: 'watch', hint: 'We wear it on our wrist to tell time.' },
  { letter: 'X', word: 'Xylophone', visualKey: 'xylophone', hint: 'A colourful musical toy you tap.' },
  { letter: 'Y', word: 'Yo-yo', visualKey: 'yoyo', hint: 'A fun toy that goes up and down on a string.' },
  { letter: 'Z', word: 'Zebra', visualKey: 'zebra', hint: 'An animal with black and white stripes.' },
];

export const ALPHABET_LESSONS: Lesson[] = ALPHABET_ITEMS.map((item, idx) => ({
  id: `lesson-alpha-${item.letter.toLowerCase()}`,
  title: `${item.letter} is for ${item.word}`,
  category: 'alphabets',
  sub_category: 'English Alphabets',
  description: `Learn the letter ${item.letter} with ${item.word}.`,
  difficulty_level: idx < 10 ? 'beginner' : idx < 18 ? 'intermediate' : 'advanced',
  lesson_content: {
    primaryLabel: item.letter,
    secondaryLabel: item.word,
    exampleWord: item.word,
    oneLineExplanation: item.hint,
    visualType: 'alphabet',
    visualKey: item.visualKey,
  },
  audio_reference: `${item.letter}. ${item.letter} is for ${item.word}. ${item.hint}`,
  image_reference: item.visualKey,
  is_enabled: true,
  order_index: idx + 1,
}));

// 2. 20 NUMBER LESSONS (1-20)
const NUMBER_WORDS = [
  'One', 'Two', 'Three', 'Four', 'Five',
  'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
  'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
];

const NUMBER_DISPLAY_WORDS = [
  'One', 'Two', 'Three', 'Four', 'Five',
  'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
  'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
];

export const NUMBER_LESSONS: Lesson[] = Array.from({ length: 20 }, (_, i) => {
  const num = i + 1;
  const word = NUMBER_DISPLAY_WORDS[i];
  const speakWord = NUMBER_WORDS[i];
  const visualKeys = ['apple', 'star', 'ball', 'flower', 'heart'];
  const visualKey = visualKeys[i % visualKeys.length];
  return {
    id: `lesson-num-${num}`,
    title: `Number ${num} — ${word}`,
    category: 'numbers',
    sub_category: num <= 10 ? 'Counting 1 to 10' : 'Counting 11 to 20',
    description: `Learn to count to ${num}.`,
    difficulty_level: num <= 5 ? 'beginner' : num <= 12 ? 'intermediate' : 'advanced',
    lesson_content: {
      primaryLabel: String(num),
      secondaryLabel: word,
      oneLineExplanation: num === 1 ? 'There is just one. Point to it!' : `Point to each picture and count to ${num}.`,
      visualType: 'number',
      visualKey,
      numericValue: num,
    },
    audio_reference: `Number ${num}. ${speakWord}. Let us count ${num}.`,
    image_reference: visualKey,
    is_enabled: true,
    order_index: num,
  };
});

// 3. 6 SHAPE LESSONS
const SHAPE_ITEMS = [
  { key: 'circle', name: 'Circle', realWorld: 'Clock or Sun', desc: 'A Circle is completely round with no corners.' },
  { key: 'square', name: 'Square', realWorld: 'Window or Gift Box', desc: 'A Square has 4 equal straight sides.' },
  { key: 'rectangle', name: 'Rectangle', realWorld: 'Door or Book', desc: 'A Rectangle has 2 long sides and 2 short sides.' },
  { key: 'triangle', name: 'Triangle', realWorld: 'Pizza Slice or Roof', desc: 'A Triangle has 3 straight sides and 3 corners.' },
  { key: 'star', name: 'Star', realWorld: 'Night Star or Sticker', desc: 'A Star shines bright with 5 points.' },
  { key: 'oval', name: 'Oval', realWorld: 'Egg or Balloon', desc: 'An Oval looks like a stretched circle.' },
];

export const SHAPE_LESSONS: Lesson[] = SHAPE_ITEMS.map((item, idx) => ({
  id: `lesson-shape-${item.key}`,
  title: item.name,
  category: 'shapes',
  sub_category: 'Basic Shapes',
  description: item.desc,
  difficulty_level: idx < 3 ? 'beginner' : idx < 5 ? 'intermediate' : 'advanced',
  lesson_content: {
    primaryLabel: item.name,
    secondaryLabel: `Like a ${item.realWorld}`,
    oneLineExplanation: item.desc,
    visualType: 'shape',
    visualKey: item.key,
  },
  audio_reference: `This shape is a ${item.name}. ${item.desc} It looks like a ${item.realWorld}.`,
  image_reference: item.key,
  is_enabled: true,
  order_index: idx + 1,
}));

// 4. 8 COLOUR LESSONS
const COLOUR_ITEMS = [
  { key: 'red', name: 'Red', hex: '#EF4444', object: 'Apple', desc: 'Red is the colour of a ripe apple.' },
  { key: 'blue', name: 'Blue', hex: '#3B82F6', object: 'Sky & Ocean', desc: 'Blue is the colour of the bright sky.' },
  { key: 'green', name: 'Green', hex: '#22C55E', object: 'Tree Leaf', desc: 'Green is the colour of fresh leaves.' },
  { key: 'yellow', name: 'Yellow', hex: '#FACC15', object: 'Sun & Banana', desc: 'Yellow is the colour of the warm sun.' },
  { key: 'orange', name: 'Orange', hex: '#F97316', object: 'Orange Fruit', desc: 'Orange is bright and cheerful like an orange.' },
  { key: 'purple', name: 'Purple', hex: '#A855F7', object: 'Grapes', desc: 'Purple is the colour of sweet grapes.' },
  { key: 'black', name: 'Black', hex: '#1E293B', object: 'Night Sky', desc: 'Black is dark like the night sky.' },
  { key: 'white', name: 'White', hex: '#F8FAFC', object: 'Cloud & Milk', desc: 'White is soft and clean like a fluffy cloud.' },
];

export const COLOUR_LESSONS: Lesson[] = COLOUR_ITEMS.map((item, idx) => ({
  id: `lesson-colour-${item.key}`,
  title: item.name,
  category: 'colours',
  sub_category: 'Basic Colours',
  description: item.desc,
  difficulty_level: idx < 4 ? 'beginner' : idx < 6 ? 'intermediate' : 'advanced',
  lesson_content: {
    primaryLabel: item.name,
    secondaryLabel: `Like ${item.object}`,
    oneLineExplanation: item.desc,
    visualType: 'colour',
    visualKey: item.key,
    colourHex: item.hex,
  },
  audio_reference: `This colour is ${item.name}. ${item.desc}`,
  image_reference: item.key,
  is_enabled: true,
  order_index: idx + 1,
}));

// 5. 24 EVERYDAY OBJECTS (4 per category x 6 categories = 24)
const OBJECT_ITEMS: Array<{
  id: string;
  name: string;
  subCategory: 'Fruits' | 'Vegetables' | 'Animals' | 'Vehicles' | 'Household objects' | 'School objects';
  visualKey: string;
  explanation: string;
}> = [
  // Fruits
  { id: 'obj-apple', name: 'Apple', subCategory: 'Fruits', visualKey: 'apple', explanation: 'A crunchy sweet fruit.' },
  { id: 'obj-banana', name: 'Banana', subCategory: 'Fruits', visualKey: 'banana', explanation: 'A soft yellow fruit you peel.' },
  { id: 'obj-grapes', name: 'Grapes', subCategory: 'Fruits', visualKey: 'grapes', explanation: 'Small juicy fruits in a bunch.' },
  { id: 'obj-orange', name: 'Orange', subCategory: 'Fruits', visualKey: 'orange_fruit', explanation: 'A round fruit full of vitamin C.' },
  // Vegetables
  { id: 'obj-carrot', name: 'Carrot', subCategory: 'Vegetables', visualKey: 'carrot', explanation: 'A crunchy orange vegetable.' },
  { id: 'obj-tomato', name: 'Tomato', subCategory: 'Vegetables', visualKey: 'tomato', explanation: 'A round red salad vegetable.' },
  { id: 'obj-broccoli', name: 'Broccoli', subCategory: 'Vegetables', visualKey: 'broccoli', explanation: 'A healthy green tree-like vegetable.' },
  { id: 'obj-potato', name: 'Potato', subCategory: 'Vegetables', visualKey: 'potato', explanation: 'A brown vegetable used to make mash.' },
  // Animals
  { id: 'obj-dog', name: 'Dog', subCategory: 'Animals', visualKey: 'dog', explanation: 'A friendly animal that loves to play.' },
  { id: 'obj-cat', name: 'Cat', subCategory: 'Animals', visualKey: 'cat', explanation: 'A soft furry pet that purrs.' },
  { id: 'obj-elephant', name: 'Elephant', subCategory: 'Animals', visualKey: 'elephant', explanation: 'A gentle giant with big ears.' },
  { id: 'obj-bird', name: 'Bird', subCategory: 'Animals', visualKey: 'bird', explanation: 'An animal with wings that can fly.' },
  // Vehicles
  { id: 'obj-car', name: 'Car', subCategory: 'Vehicles', visualKey: 'car', explanation: 'A four-wheel vehicle for families.' },
  { id: 'obj-bus', name: 'School Bus', subCategory: 'Vehicles', visualKey: 'bus', explanation: 'A big yellow bus that takes us to school.' },
  { id: 'obj-bicycle', name: 'Bicycle', subCategory: 'Vehicles', visualKey: 'bicycle', explanation: 'A two-wheel ride powered by pedals.' },
  { id: 'obj-train', name: 'Train', subCategory: 'Vehicles', visualKey: 'train', explanation: 'A long vehicle that runs on tracks.' },
  // Household objects
  { id: 'obj-chair', name: 'Chair', subCategory: 'Household objects', visualKey: 'chair', explanation: 'We sit comfortably on a chair.' },
  { id: 'obj-bed', name: 'Bed', subCategory: 'Household objects', visualKey: 'bed', explanation: 'We sleep and rest in a bed.' },
  { id: 'obj-cup', name: 'Cup', subCategory: 'Household objects', visualKey: 'cup', explanation: 'We drink water or milk from a cup.' },
  { id: 'obj-lamp', name: 'Lamp', subCategory: 'Household objects', visualKey: 'lamp', explanation: 'A lamp gives light in our room.' },
  // School objects
  { id: 'obj-book', name: 'Book', subCategory: 'School objects', visualKey: 'book', explanation: 'We read stories and learn from books.' },
  { id: 'obj-pencil', name: 'Pencil', subCategory: 'School objects', visualKey: 'pencil', explanation: 'We write and draw with a pencil.' },
  { id: 'obj-bag', name: 'School Bag', subCategory: 'School objects', visualKey: 'bag', explanation: 'We carry books and lunch in our bag.' },
  { id: 'obj-scissors', name: 'Eraser', subCategory: 'School objects', visualKey: 'eraser', explanation: 'It cleans away pencil mistakes gently.' },
];

export const OBJECT_LESSONS: Lesson[] = OBJECT_ITEMS.map((item, idx) => ({
  id: `lesson-${item.id}`,
  title: item.name,
  category: 'objects',
  sub_category: item.subCategory,
  description: item.explanation,
  difficulty_level: idx % 3 === 0 ? 'beginner' : idx % 3 === 1 ? 'intermediate' : 'advanced',
  lesson_content: {
    primaryLabel: item.name,
    secondaryLabel: item.subCategory,
    oneLineExplanation: item.explanation,
    visualType: 'object',
    visualKey: item.visualKey,
    subCategory: item.subCategory,
  },
  audio_reference: `${item.name}. ${item.explanation}`,
  image_reference: item.visualKey,
  is_enabled: true,
  order_index: idx + 1,
}));

// 6. 10 DAILY-LIFE SKILLS LESSONS
const DAILY_LIFE_ITEMS: Array<{
  id: string;
  title: string;
  description: string;
  visualKey: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  steps: DailyStep[];
}> = [
  {
    id: 'washing-hands',
    title: 'Washing Hands',
    description: 'Keep your hands clean and germ-free in 6 easy steps.',
    visualKey: 'wash_hands',
    difficulty: 'beginner',
    steps: [
      { stepNumber: 1, title: 'Turn on the tap', instruction: 'Turn on the water tap gently.', visualKey: 'step_tap', audioText: 'Step 1: Turn on the tap.' },
      { stepNumber: 2, title: 'Wet your hands', instruction: 'Put both hands under clean water.', visualKey: 'step_wet', audioText: 'Step 2: Wet your hands.' },
      { stepNumber: 3, title: 'Apply soap', instruction: 'Take a little soap in your hands.', visualKey: 'step_soap', audioText: 'Step 3: Apply soap.' },
      { stepNumber: 4, title: 'Rub your hands', instruction: 'Rub palms and fingers together to make bubbles.', visualKey: 'step_rub', audioText: 'Step 4: Rub your hands.' },
      { stepNumber: 5, title: 'Wash with water', instruction: 'Rinse off all the soap with clean water.', visualKey: 'step_rinse', audioText: 'Step 5: Wash with water.' },
      { stepNumber: 6, title: 'Dry your hands', instruction: 'Wipe your hands dry with a clean towel.', visualKey: 'step_towel', audioText: 'Step 6: Dry your hands.' },
    ],
  },
  {
    id: 'brushing-teeth',
    title: 'Brushing Teeth',
    description: 'Keep your smile bright every morning and night.',
    visualKey: 'brush_teeth',
    difficulty: 'beginner',
    steps: [
      { stepNumber: 1, title: 'Pick up toothbrush', instruction: 'Hold your clean toothbrush.', visualKey: 'step_toothbrush', audioText: 'Step 1: Pick up your toothbrush.' },
      { stepNumber: 2, title: 'Put toothpaste', instruction: 'Squeeze a pea-sized dot of toothpaste.', visualKey: 'step_paste', audioText: 'Step 2: Put toothpaste on the brush.' },
      { stepNumber: 3, title: 'Brush gently', instruction: 'Brush front, back, and top teeth gently.', visualKey: 'step_brush', audioText: 'Step 3: Brush your teeth gently.' },
      { stepNumber: 4, title: 'Rinse mouth', instruction: 'Swish clean water and spit into the sink.', visualKey: 'step_rinse_mouth', audioText: 'Step 4: Rinse your mouth with water.' },
      { stepNumber: 5, title: 'Clean & store brush', instruction: 'Wash the brush and put it back safely.', visualKey: 'step_store_brush', audioText: 'Step 5: Clean and put away your toothbrush.' },
    ],
  },
  {
    id: 'taking-bath',
    title: 'Taking a Bath',
    description: 'Stay fresh, clean, and healthy every day.',
    visualKey: 'take_bath',
    difficulty: 'beginner',
    steps: [
      { stepNumber: 1, title: 'Check warm water', instruction: 'Make sure the water is warm, not too hot.', visualKey: 'step_warm_water', audioText: 'Step 1: Check that the water is warm.' },
      { stepNumber: 2, title: 'Wet body', instruction: 'Pour water gently over your body.', visualKey: 'step_shower', audioText: 'Step 2: Wet your body with water.' },
      { stepNumber: 3, title: 'Use mild soap', instruction: 'Wash gently with soap and rinse clean.', visualKey: 'step_soap', audioText: 'Step 3: Wash gently with soap and rinse.' },
      { stepNumber: 4, title: 'Dry with towel', instruction: 'Pat yourself dry using a soft towel.', visualKey: 'step_towel', audioText: 'Step 4: Dry yourself with a soft towel.' },
    ],
  },
  {
    id: 'wearing-clothes',
    title: 'Wearing Clothes',
    description: 'Get dressed neatly step by step.',
    visualKey: 'wear_clothes',
    difficulty: 'beginner',
    steps: [
      { stepNumber: 1, title: 'Pick clean clothes', instruction: 'Choose fresh clothes for the day.', visualKey: 'step_pick_clothes', audioText: 'Step 1: Pick clean clothes.' },
      { stepNumber: 2, title: 'Put on shirt', instruction: 'Put your head and arms through the shirt.', visualKey: 'step_shirt', audioText: 'Step 2: Put on your shirt.' },
      { stepNumber: 3, title: 'Put on pants', instruction: 'Slide one leg at a time into your pants.', visualKey: 'step_pants', audioText: 'Step 3: Put on your pants.' },
      { stepNumber: 4, title: 'Wear socks & shoes', instruction: 'Put on socks first, then your shoes.', visualKey: 'step_shoes', audioText: 'Step 4: Wear your socks and shoes.' },
    ],
  },
  {
    id: 'eating-properly',
    title: 'Eating Food Properly',
    description: 'Healthy and polite mealtime habits.',
    visualKey: 'eat_food',
    difficulty: 'beginner',
    steps: [
      { stepNumber: 1, title: 'Wash hands first', instruction: 'Always wash hands before eating.', visualKey: 'wash_hands', audioText: 'Step 1: Wash your hands before eating.' },
      { stepNumber: 2, title: 'Sit calmly', instruction: 'Sit nicely at the dining table.', visualKey: 'chair', audioText: 'Step 2: Sit calmly at the table.' },
      { stepNumber: 3, title: 'Chew slowly', instruction: 'Take small bites and chew well.', visualKey: 'step_eat', audioText: 'Step 3: Take small bites and chew slowly.' },
      { stepNumber: 4, title: 'Drink water', instruction: 'Sip water when finished and say thank you.', visualKey: 'cup', audioText: 'Step 4: Drink water and tidy your plate.' },
    ],
  },
  {
    id: 'identifying-money',
    title: 'Identifying Money',
    description: 'Recognise coins and notes for simple shopping.',
    visualKey: 'money',
    difficulty: 'intermediate',
    steps: [
      { stepNumber: 1, title: 'Look at coins', instruction: 'Coins are round metal money like 1, 2, 5, and 10.', visualKey: 'step_coin', audioText: 'Step 1: Coins are round metal money.' },
      { stepNumber: 2, title: 'Look at paper notes', instruction: 'Notes have big numbers printed on the corners.', visualKey: 'step_note', audioText: 'Step 2: Paper notes show numbers on the corners.' },
      { stepNumber: 3, title: 'Check the price', instruction: 'Read the price tag before buying an item.', visualKey: 'step_price', audioText: 'Step 3: Check the price tag before paying.' },
      { stepNumber: 4, title: 'Keep change safely', instruction: 'Put your remaining money safely in your wallet.', visualKey: 'step_wallet', audioText: 'Step 4: Put your change safely in a wallet.' },
    ],
  },
  {
    id: 'understanding-time',
    title: 'Understanding Time',
    description: 'Know morning, afternoon, evening, and clock hours.',
    visualKey: 'clock',
    difficulty: 'intermediate',
    steps: [
      { stepNumber: 1, title: 'Morning time', instruction: 'The sun rises in the morning — time to wake up!', visualKey: 'sun', audioText: 'Step 1: Morning is when the sun rises.' },
      { stepNumber: 2, title: 'Afternoon time', instruction: 'Midday is bright — time for lunch and learning.', visualKey: 'step_lunch', audioText: 'Step 2: Afternoon is bright and time for lunch.' },
      { stepNumber: 3, title: 'Night time', instruction: 'The moon shines at night — time to sleep.', visualKey: 'moon', audioText: 'Step 3: Night is when the moon shines and we rest.' },
      { stepNumber: 4, title: 'Read the short hand', instruction: 'On a clock, the short hand points to the hour.', visualKey: 'clock', audioText: 'Step 4: The short hand on the clock tells the hour.' },
    ],
  },
  {
    id: 'traffic-signals',
    title: 'Recognising Traffic Signals',
    description: 'Stay safe near roads by learning traffic light colours.',
    visualKey: 'traffic_light',
    difficulty: 'intermediate',
    steps: [
      { stepNumber: 1, title: 'Red means STOP', instruction: 'When the light is Red, stop and wait safely.', visualKey: 'signal_red', audioText: 'Step 1: Red light means STOP.' },
      { stepNumber: 2, title: 'Yellow means WAIT', instruction: 'Yellow means get ready and be careful.', visualKey: 'signal_yellow', audioText: 'Step 2: Yellow light means WAIT and get ready.' },
      { stepNumber: 3, title: 'Green means GO', instruction: 'Green means cars go, or walk when safe.', visualKey: 'signal_green', audioText: 'Step 3: Green light means GO safely.' },
      { stepNumber: 4, title: 'Look both ways', instruction: 'Hold an adult’s hand and look left and right.', visualKey: 'step_crosswalk', audioText: 'Step 4: Always look both ways with an adult.' },
    ],
  },
  {
    id: 'daily-routines',
    title: 'Following Daily Routines',
    description: 'Organise your day from waking up to bedtime.',
    visualKey: 'daily_routine',
    difficulty: 'advanced',
    steps: [
      { stepNumber: 1, title: 'Wake up & brush', instruction: 'Wake up happy and brush your teeth.', visualKey: 'brush_teeth', audioText: 'Step 1: Wake up and brush your teeth.' },
      { stepNumber: 2, title: 'Eat healthy breakfast', instruction: 'Have a good breakfast before school.', visualKey: 'eat_food', audioText: 'Step 2: Eat a healthy breakfast.' },
      { stepNumber: 3, title: 'Learn & play', instruction: 'Enjoy lessons, drawing, and playtime.', visualKey: 'book', audioText: 'Step 3: Learn new things and play.' },
      { stepNumber: 4, title: 'Sleep on time', instruction: 'Go to bed calmly to rest for tomorrow.', visualKey: 'bed', audioText: 'Step 4: Go to bed on time.' },
    ],
  },
  {
    id: 'keeping-clean',
    title: 'Keeping Surroundings Clean',
    description: 'Help keep your room and classroom neat and tidy.',
    visualKey: 'clean_room',
    difficulty: 'advanced',
    steps: [
      { stepNumber: 1, title: 'Pick up toys & books', instruction: 'Collect toys and books after playing.', visualKey: 'step_toys', audioText: 'Step 1: Pick up your toys and books.' },
      { stepNumber: 2, title: 'Put in right place', instruction: 'Place books on the shelf and toys in the box.', visualKey: 'step_shelf', audioText: 'Step 2: Put items back in their right place.' },
      { stepNumber: 3, title: 'Throw waste in bin', instruction: 'Drop wrappers and paper inside the dustbin.', visualKey: 'step_bin', audioText: 'Step 3: Throw paper and waste in the bin.' },
      { stepNumber: 4, title: 'Enjoy a tidy room', instruction: 'A clean space feels peaceful and safe!', visualKey: 'step_tidy', audioText: 'Step 4: Great job! Your room is clean and tidy.' },
    ],
  },
];

export const DAILY_LIFE_LESSONS: Lesson[] = DAILY_LIFE_ITEMS.map((item, idx) => ({
  id: `lesson-daily-${item.id}`,
  title: item.title,
  category: 'daily_life',
  sub_category: 'Daily Living Skills',
  description: item.description,
  difficulty_level: item.difficulty,
  lesson_content: {
    primaryLabel: item.title,
    secondaryLabel: `${item.steps.length} Simple Steps`,
    oneLineExplanation: item.description,
    visualType: 'daily_life',
    visualKey: item.visualKey,
    steps: item.steps,
  },
  audio_reference: `${item.title}. ${item.description}`,
  image_reference: item.visualKey,
  is_enabled: true,
  order_index: idx + 1,
}));

export const INITIAL_LESSONS: Lesson[] = [
  ...ALPHABET_LESSONS,
  ...NUMBER_LESSONS,
  ...SHAPE_LESSONS,
  ...COLOUR_LESSONS,
  ...OBJECT_LESSONS,
  ...DAILY_LIFE_LESSONS,
];

// Generate rich interactive activities for every lesson
export function buildInitialActivities(lessons: Lesson[]): Activity[] {
  const activities: Activity[] = [];

  // Alphabets: multiple choice + matching
  const alphaLessons = lessons.filter((l) => l.category === 'alphabets');
  alphaLessons.forEach((lesson, idx) => {
    const target = lesson.lesson_content.primaryLabel;
    const word = lesson.lesson_content.secondaryLabel || '';
    const distractors = alphaLessons
      .filter((l) => l.id !== lesson.id)
      .slice((idx * 3) % 20, ((idx * 3) % 20) + 3);
    activities.push({
      id: `act-${lesson.id}-mc`,
      lesson_id: lesson.id,
      category: 'alphabets',
      activity_type: 'multiple_choice',
      question: `Which letter is for ${word}?`,
      audio_prompt: `Look at the ${word}. Which letter is this?`,
      options: [
        { id: target, label: target, visualKey: lesson.lesson_content.visualKey },
        ...distractors.map((d) => ({
          id: d.lesson_content.primaryLabel,
          label: d.lesson_content.primaryLabel,
        })),
      ].sort((a, b) => a.label.localeCompare(b.label)),
      correct_answer: target,
      hint_text: `Say "${word}" slowly. It starts with the letter ${target}!`,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });
  });

  // Numbers: counting + arithmetic for intermediate/advanced
  const numLessons = lessons.filter((l) => l.category === 'numbers');
  numLessons.forEach((lesson) => {
    const n = lesson.lesson_content.numericValue || 1;
    const opt1 = Math.max(1, n - 2);
    const opt2 = n;
    const opt3 = n + 2;
    const opt4 = n + 1;
    const rawOpts = Array.from(new Set([opt1, opt2, opt3, opt4])).slice(0, 4);
    activities.push({
      id: `act-${lesson.id}-count`,
      lesson_id: lesson.id,
      category: 'numbers',
      activity_type: 'counting',
      question: `How many items do you see?`,
      audio_prompt: `Let us count together. How many items are there?`,
      options: rawOpts
        .sort((a, b) => a - b)
        .map((v) => ({ id: String(v), label: String(v), numericValue: v })),
      correct_answer: String(n),
      hint_text: `Touch each picture and count 1, 2, 3 up to ${n}.`,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });

    // Simple addition/subtraction activity for higher numbers
    if (n >= 2 && n <= 10) {
      const a = Math.max(1, Math.floor(n / 2));
      const b = n - a;
      activities.push({
        id: `act-${lesson.id}-add`,
        lesson_id: lesson.id,
        category: 'numbers',
        activity_type: 'multiple_choice',
        question: `What is ${a} + ${b}?`,
        audio_prompt: `Let us add! What is ${a} plus ${b}?`,
        options: [
          { id: String(n), label: String(n), numericValue: n },
          { id: String(n + 1), label: String(n + 1), numericValue: n + 1 },
          { id: String(Math.max(1, n - 1)), label: String(Math.max(1, n - 1)), numericValue: Math.max(1, n - 1) },
          { id: String(n + 2), label: String(n + 2), numericValue: n + 2 },
        ].sort((x, y) => Number(x.label) - Number(y.label)),
        correct_answer: String(n),
        hint_text: `Count ${a} and then count ${b} more!`,
        difficulty_level: 'advanced',
        is_enabled: true,
      });
    }
  });

  // Shapes: find the shape
  const shapeLessons = lessons.filter((l) => l.category === 'shapes');
  shapeLessons.forEach((lesson, idx) => {
    const others = shapeLessons.filter((s) => s.id !== lesson.id).slice(0, 3);
    const ordered = [lesson, ...others];
    // Deterministic rotate so correct answer isn't always first
    const rotated = ordered.map((_, i) => ordered[(i + idx) % ordered.length]);
    activities.push({
      id: `act-${lesson.id}-find`,
      lesson_id: lesson.id,
      category: 'shapes',
      activity_type: 'multiple_choice',
      question: `Find the ${lesson.title}!`,
      audio_prompt: `Tap on the ${lesson.title} shape.`,
      options: rotated.map((s) => ({
        id: s.lesson_content.visualKey,
        label: s.title,
        visualKey: s.lesson_content.visualKey,
      })),
      correct_answer: lesson.lesson_content.visualKey,
      hint_text: lesson.description,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });
  });

  // Colours: find the colour
  const colourLessons = lessons.filter((l) => l.category === 'colours');
  colourLessons.forEach((lesson, idx) => {
    const others = colourLessons.filter((c) => c.id !== lesson.id).slice(0, 3);
    const ordered = [lesson, ...others];
    const rotated = ordered.map((_, i) => ordered[(i + idx) % ordered.length]);
    activities.push({
      id: `act-${lesson.id}-find`,
      lesson_id: lesson.id,
      category: 'colours',
      activity_type: 'multiple_choice',
      question: `Find the ${lesson.title.toUpperCase()} colour!`,
      audio_prompt: `Tap on the ${lesson.title} colour card.`,
      options: rotated.map((c) => ({
        id: c.lesson_content.visualKey,
        label: c.title,
        visualKey: c.lesson_content.visualKey,
        colourHex: c.lesson_content.colourHex,
      })),
      correct_answer: lesson.lesson_content.visualKey,
      hint_text: lesson.description,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });
  });

  // Objects: identify the object
  const objectLessons = lessons.filter((l) => l.category === 'objects');
  objectLessons.forEach((lesson, idx) => {
    const others = objectLessons
      .filter((o) => o.id !== lesson.id)
      .slice((idx * 2) % 18, ((idx * 2) % 18) + 3);
    const ordered = [lesson, ...others];
    const rotated = ordered.map((_, i) => ordered[(i + idx) % ordered.length]);
    activities.push({
      id: `act-${lesson.id}-identify`,
      lesson_id: lesson.id,
      category: 'objects',
      activity_type: 'identify_object',
      question: `What is this picture?`,
      audio_prompt: `Look closely at the picture. What is this?`,
      options: rotated.map((o) => ({
        id: o.id,
        label: o.title,
        visualKey: o.lesson_content.visualKey,
      })),
      correct_answer: lesson.id,
      hint_text: lesson.description,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });
  });

  // Daily-life skills: sequence game
  const dailyLessons = lessons.filter((l) => l.category === 'daily_life');
  dailyLessons.forEach((lesson) => {
    const steps = lesson.lesson_content.steps || [];
    activities.push({
      id: `act-${lesson.id}-seq`,
      lesson_id: lesson.id,
      category: 'daily_life',
      activity_type: 'sequence',
      question: `Put the steps for "${lesson.title}" in the right order!`,
      audio_prompt: `Let us arrange the steps for ${lesson.title} from first to last.`,
      options: steps.map((st) => ({
        id: `step-${st.stepNumber}`,
        label: st.title,
        visualKey: st.visualKey,
        numericValue: st.stepNumber,
      })),
      correct_answer: steps.map((st) => `step-${st.stepNumber}`),
      hint_text: `Think about what you do first, next, and last for ${lesson.title}.`,
      difficulty_level: lesson.difficulty_level,
      is_enabled: true,
    });
  });

  return activities;
}

export const INITIAL_ACTIVITIES: Activity[] = buildInitialActivities(INITIAL_LESSONS);

/**
 * Lessons a teacher adds have no saved activity, so their game is made on the spot:
 * counting for numbers, ordering for step-by-step skills, otherwise "which one is this?".
 */
export function buildCustomActivity(lesson: Lesson, all: Lesson[]): Activity | null {
  const content = lesson.lesson_content;
  const base = {
    id: `act-${lesson.id}-auto`,
    lesson_id: lesson.id,
    category: lesson.category,
    difficulty_level: lesson.difficulty_level,
    is_enabled: true,
  };
  if (lesson.category === 'daily_life' && (content.steps?.length || 0) >= 2) {
    const steps = content.steps!;
    return {
      ...base,
      activity_type: 'sequence',
      question: `Put the steps for "${lesson.title}" in the right order!`,
      audio_prompt: `Let us arrange the steps for ${lesson.title} from first to last.`,
      options: steps.map((st) => ({
        id: `step-${st.stepNumber}`,
        label: st.title,
        visualKey: st.visualKey,
      })),
      correct_answer: steps.map((st) => `step-${st.stepNumber}`),
      hint_text: `Think about what you do first, next, and last.`,
    };
  }
  if (lesson.category === 'numbers' && content.numericValue) {
    const n = content.numericValue;
    const values = [n, n + 1, n + 2, ...(n > 1 ? [n - 1] : [])];
    return {
      ...base,
      activity_type: 'counting',
      question: 'How many do you see?',
      audio_prompt: 'Let us count together. How many are there?',
      options: values.map((v) => ({ id: String(v), label: String(v), numericValue: v })),
      correct_answer: String(n),
      hint_text: `Touch each picture and count up to ${n}.`,
    };
  }
  const others = all.filter(
    (l) =>
      l.id !== lesson.id &&
      l.category === lesson.category &&
      l.is_enabled &&
      l.lesson_content.primaryLabel !== content.primaryLabel &&
      l.lesson_content.visualKey !== content.visualKey
  );
  if (others.length < 2) return null;
  const start = lesson.id.length % others.length;
  const picks = [0, 1, 2].map((i) => others[(start + i) % others.length]);
  const options = Array.from(new Set([lesson, ...picks]));
  return {
    ...base,
    activity_type: 'identify_object',
    question: 'What is this picture?',
    audio_prompt: 'Look closely at the picture. What is this?',
    options: options.map((l) => ({
      id: l.id,
      label: l.lesson_content.primaryLabel,
      visualKey: l.lesson_content.visualKey,
      colourHex: l.lesson_content.colourHex,
    })),
    correct_answer: lesson.id,
    hint_text: content.oneLineExplanation || lesson.description,
  };
}

export const MODULE_METADATA: Record<
  ModuleCategory,
  {
    title: string;
    shortTitle: string;
    subtitle: string;
    /** Deep enough for white text on top. */
    accentColor: string;
    picture: string;
    analyticsGroup: string;
  }
> = {
  alphabets: {
    title: 'Alphabets',
    shortTitle: 'A–Z',
    subtitle: 'Letters & words from A to Z',
    accentColor: '#3450dd',
    picture: 'ui_letters',
    analyticsGroup: 'Literacy',
  },
  numbers: {
    title: 'Numbers',
    shortTitle: '1–20',
    subtitle: 'Count objects & simple math',
    accentColor: '#0b7a53',
    picture: 'ui_numbers',
    analyticsGroup: 'Numeracy',
  },
  shapes: {
    title: 'Shapes',
    shortTitle: 'Shapes',
    subtitle: 'Circle, Square, Triangle & more',
    accentColor: '#6d42d8',
    picture: 'ui_shapes',
    analyticsGroup: 'Shapes & Colours',
  },
  colours: {
    title: 'Colours',
    shortTitle: 'Colours',
    subtitle: 'Bright colours & matching',
    accentColor: '#c2470f',
    picture: 'ui_palette',
    analyticsGroup: 'Shapes & Colours',
  },
  objects: {
    title: 'Everyday Objects',
    shortTitle: 'Objects',
    subtitle: 'Fruits, Animals, Vehicles & more',
    accentColor: '#b9266a',
    picture: 'step_toys',
    analyticsGroup: 'Everyday Objects',
  },
  daily_life: {
    title: 'Daily-Life Skills',
    shortTitle: 'Life Skills',
    subtitle: 'Step-by-step everyday habits',
    accentColor: '#0b7285',
    picture: 'brush_teeth',
    analyticsGroup: 'Daily-Life Skills',
  },
};
