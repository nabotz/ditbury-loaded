// Andrei's story in eight jobs, in order. Titles are two cold words; the jokes live elsewhere.
// A job with stages is playable; the rest are announced on the pause menu until their phase of
// the build lands. Charles gives them all, by phone, from his tow yard in Harborside.
import { FINAL_SHIFT } from './final-shift.js';
import { COLD_START } from './cold-start.js';
import { PAINT_JOB } from './paint-job.js';
import { GHOST_CAR } from './ghost-car.js';

export const MISSIONS = [
  FINAL_SHIFT,
  COLD_START,
  PAINT_JOB,
  GHOST_CAR,
  { id: 'live-fire', number: 5, title: 'LIVE FIRE', brief: 'Crash the DitburyOS launch party on Sunpier Beach.' },
  { id: 'open-source', number: 6, title: 'OPEN SOURCE', brief: "Hack three billboards before the timer runs out and show the city Preston's chat." },
  { id: 'black-tie', number: 7, title: 'BLACK TIE', brief: "Take a speedboat to Preston Maddox's yacht party and lift the master keycard." },
  { id: 'kill-switch', number: 8, title: 'KILL SWITCH', brief: 'Break into HYPERFLOP Tower, shut DitburyOS down, and get out alive.' },
];

export const STORY_LENGTH = MISSIONS.length;
export const missionById = (id) => MISSIONS.find((m) => m.id === id);
export const playable = (m) => Array.isArray(m.stages);

// The first job not yet passed, playable or not.
export function nextMission(story) {
  return MISSIONS.find((m) => !story.done.includes(m.id)) ?? null;
}
