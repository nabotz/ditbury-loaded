// The ending, after KILL SWITCH: Radio Ditbury reports what became of Preston Maddox, Andrei and
// Charles decide what comes next, and the credits roll over the city (ui/credits.js). Then free
// roam goes on, with Human Taxi open for business.
import { say } from './dialogue.js';

export const EPILOGUE = [
  ['RADIO DITBURY', 'Breaking news. DitburyOS is down city-wide. Glide robotaxis are being towed to a car park, where they are recalculating.'],
  ['RADIO DITBURY', 'HYPERFLOP confirms that Preston Maddox has resigned. Again. To focus on family.'],
  ['RADIO DITBURY', 'He leaves with a two billion dollar severance, and joins the boards of three AI startups.'],
  ['CHARLES', 'Two billion. For resigning twice.'],
  ['ANDREI', 'This city still needs drivers, Charles. Real ones.'],
  ['CHARLES', 'Human Taxi. Drivers who actually talk to you.'],
  ['ANDREI', 'Four point nine nine. Get in.'],
];

// The credits start when the last line of the epilogue has been said.
const epilogueSeconds = () => EPILOGUE.reduce((s, [, text]) => s + 1.4 + text.split(' ').length * 0.32, 0);

export function startEnding(state) {
  say(state.dialogue, EPILOGUE);
  state.story.ending = { creditsAt: state.time + epilogueSeconds() + 1, closed: false };
}

// Whether the credits should be on screen now.
export const creditsDue = (state) => !!state.story.ending && !state.story.ending.closed && state.time >= state.story.ending.creditsAt;

export function closeCredits(state) {
  if (state.story.ending) state.story.ending.closed = true;
}

export const CREDITS = [
  ['title', 'DITBURY LOADED'],
  ['line', 'THE END'],
  ['gap'],
  ['line', 'Preston Maddox resigned again, to focus on family.'],
  ['line', 'DitburyOS is still recalculating.'],
  ['line', 'Andrei and Charles opened HUMAN TAXI: drivers who actually talk to you.'],
  ['gap'],
  ['head', 'STARRING'],
  ['line', 'ANDREI · former rideshare driver, rated 4.99'],
  ['line', 'CHARLES · tow yard, chop shop, former HYPERFLOP engineer'],
  ['line', 'PRESTON MADDOX · former Chief Vision Officer, board member of everything'],
  ['gap'],
  ['head', 'ALSO STARRING'],
  ['line', 'MADDOX SECURE · the Ditbury Police Department · DPD Air One'],
  ['line', 'DitburyOS and its drones (offline) · Glide robotaxis (recalculating)'],
  ['line', 'Radio Ditbury · SprayDay Auto Paint · $DITCOIN (down 98%)'],
  ['gap'],
  ['line', 'The city of Ditbury, its streets, people, cars, boats, signs and every line of code'],
  ['line', 'were made for this game, in three.js.'],
  ['gap'],
  ['head', 'ON THE RADIO'],
  ['line', 'WAVE 88.1 · RITMO 104.5 · BLOCK 97.3: nine songs written for Ditbury, made with ACE-Step 1.5'],
  ['head', 'SOUND EFFECTS'],
  ['line', 'Guns, crashes, engines, sirens and rotors made for Ditbury with Stable Audio 3 Small SFX'],
  ['line', 'Powered by Stability AI'],
  ['gap'],
  ['head', 'HUMAN TAXI IS OPEN · FREE ROAM CONTINUES'],
  ['line', 'Press Enter to keep driving'],
];
