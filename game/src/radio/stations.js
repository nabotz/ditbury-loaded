// Ditbury's three radio stations, as plain data: name, frequency, genre, host, colour, and a
// running order of songs (each a file in game/audio/radio/, made for this game with ACE-Step 1.5),
// the host's links between them and the ads Ditbury's businesses pay for. Every name, song,
// artist and joke here is invented.

export const STATIONS = [
  {
    id: 'wave', name: 'WAVE 88.1', genre: 'Sunpier Synthwave', colour: '#ff5fd2',
    host: 'STARLA NIGHT',
    songs: [
      { title: 'Neon Tide', artist: 'The Palm Hearts', file: 'audio/radio/wave-1.mp3', seconds: 82 },
      { title: 'Midnight on Ocean Drive', artist: 'VHS Kiss', file: 'audio/radio/wave-2.mp3', seconds: 87.5 },
      { title: 'Analog Hearts', artist: 'Chrome Lagoon', file: 'audio/radio/wave-3.mp3', seconds: 95 },
    ],
    links: [
      'Starla Night on WAVE 88.1: music from before the robots learned to dance.',
      'If your Glide is playing this, it was stolen. Respect.',
      'The sun goes down on Sunpier, the neon wakes up, and DitburyOS still cannot find the off switch.',
    ],
    ads: [
      '$DITCOIN. Number go up. Questions go away. Not financial advice. Not anything advice.',
      'SprayDay Auto Paint: any colour in nine minutes or it is free. It is never free.',
    ],
  },
  {
    id: 'ritmo', name: 'RITMO 104.5', genre: 'Latin pop & reggaeton', colour: '#ffb02e',
    host: 'DJ COCO FUEGO',
    songs: [
      { title: 'Calor en la Bahía', artist: 'Luna Brava', file: 'audio/radio/ritmo-1.mp3', seconds: 95 },
      { title: 'Perreo Sin Robot', artist: 'El Chofer', file: 'audio/radio/ritmo-2.mp3', seconds: 95 },
      { title: 'Mango Sunset', artist: 'Sol y Sal', file: 'audio/radio/ritmo-3.mp3', seconds: 95 },
    ],
    links: [
      '¡Ditbury! DJ Coco Fuego on RITMO 104.5. Windows down, let the robotaxis be jealous.',
      'Shout out to every human driver still on the road. ¡Ustedes son leyenda!',
      'Caller says her Glide drove her into the bay. She says the view was nice.',
    ],
    ads: [
      'Coco Loco, Sunpier Boardwalk: fourteen-dollar coconuts. You are on holiday, stop doing maths.',
      'Sunny Mutual Insurance. We cover everything except what happens.',
    ],
  },
  {
    id: 'block', name: 'BLOCK 97.3', genre: 'Hip-hop & trap', colour: '#7dffb2',
    host: 'MC LOW BATTERY',
    songs: [
      { title: 'Five Star Rating', artist: 'Lil Mileage', file: 'audio/radio/block-1.mp3', seconds: 95 },
      { title: 'Surge Pricing', artist: 'Big Tolls', file: 'audio/radio/block-2.mp3', seconds: 90.5 },
      { title: 'Harborside Nights', artist: 'Crane Gang', file: 'audio/radio/block-3.mp3', seconds: 90.5 },
    ],
    links: [
      'MC Low Battery on BLOCK 97.3. Two percent and still going harder than DitburyOS.',
      'Big up Charles at the tow yard. He knows why.',
      'Preston Maddox says AI will set us free. Free from what, Preston? Jobs?',
    ],
    ads: [
      "Ricochet Rick's on the docks: guns, rounds, vests. Est. last Tuesday. Cash only.",
      'The Maddox Mindset, weekdays on Radio Ditbury. Episode 412: Empathy Is A Legacy Feature.',
    ],
  },
];

export const LINK_SECONDS = 9; // a host link or an ad on air
