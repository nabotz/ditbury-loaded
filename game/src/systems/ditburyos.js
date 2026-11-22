// DitburyOS, Preston Maddox's AI that runs the city: police drones, Glide robotaxis, plate
// cameras. It is on until Andrei throws the kill switch in its core cage (KILL SWITCH), and off
// for good after that: no drone lifts off again, and every Glide sits where it stopped with
// RECALCULATING on its roof. (No imports here, so the drones and the robotaxis can ask.)

export const ditburyOffline = (story) => story.done.includes('kill-switch') || !!story.active?.vars.killed;
