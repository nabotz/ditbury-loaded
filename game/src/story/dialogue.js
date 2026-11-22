// Subtitled dialogue: lines queued with their speaker and shown one at a time at the bottom of
// the screen, long enough to read (a second plus a beat per word). Missions, phone calls and
// passers-by all speak through here, so every line of the story ends up on screen as text.

export const SPEAKERS = {
  ANDREI: '#7dfcff',
  CHARLES: '#ffb02e',
  GLIDE: '#13c6c6',
  PASSENGER: '#f7e08b',
  OWNER: '#ff8fb1',
  DPD: '#6fa8ff',
  DITBURYOS: '#ff4fd8',
  'AIR ONE': '#8fc4ff',
  GHOST: '#22e3ff',
  PRESTON: '#ffd23f',
  'RADIO DITBURY': '#ff9f6b',
  'MADDOX SECURE': '#c9ced6',
};

// Who each speaker is, on the line under their name in the dialogue box.
export const SPEAKER_ROLES = {
  ANDREI: 'EX-RIDESHARE DRIVER · RATED 4.99',
  CHARLES: 'TOW & SALVAGE · PARTNER',
  GLIDE: 'GLIDE ROBOTAXI · ONBOARD AI',
  PASSENGER: 'FARE · BACK SEAT',
  OWNER: 'THE CAR\'S OWNER',
  DPD: 'DITBURY POLICE DEPARTMENT',
  DITBURYOS: 'POLICE DRONE · LOUDSPEAKER',
  'AIR ONE': 'DPD HELICOPTER · LOUDSPEAKER',
  GHOST: 'HYPERFLOP PROTOTYPE · ONBOARD AI',
  PRESTON: 'EX-CHIEF VISION OFFICER · HYPERFLOP',
  'RADIO DITBURY': 'NEWS DESK · RADIO DITBURY',
  'MADDOX SECURE': "PRIVATE SECURITY · PRESTON'S DETAIL",
};

export function createDialogue() {
  return { queue: [], line: null, left: 0 };
}

// lines: [['CHARLES', 'Come by the yard.'], ['ANDREI', 'On my way.']]
export function say(dialogue, lines) {
  for (const [who, text] of lines) dialogue.queue.push({ who, text, seconds: 1.4 + text.split(' ').length * 0.32 });
}

export function stepDialogue(dialogue, dt) {
  dialogue.left -= dt;
  if (dialogue.line && dialogue.left > 0) return;
  dialogue.line = dialogue.queue.shift() ?? null;
  dialogue.left = dialogue.line?.seconds ?? 0;
}

export function clearDialogue(dialogue) {
  dialogue.queue.length = 0;
  dialogue.line = null;
  dialogue.left = 0;
}

export const talking = (dialogue) => !!dialogue.line || dialogue.queue.length > 0;
