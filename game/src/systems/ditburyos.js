// DitburyOS, Preston Maddox's AI that runs the city: police drones, Glide robotaxis, plate
// cameras. It is on until Andrei throws the kill switch in its core cage (KILL SWITCH), and off
// for good after that: no drone lifts off again, and every Glide sits where it stopped with
// RECALCULATING on its roof. This file imports nothing, so the drones and the Glide traffic can
// both read it without an import cycle.

// True once KILL SWITCH is passed, and already during the job from the moment the switch is thrown.
export const ditburyOffline = (story) => story.done.includes('kill-switch') || !!story.active?.vars.killed;
