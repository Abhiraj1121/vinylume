// Decides from the playing element whether a file is a video and whether its sound can be decoded
export const hasPicture = (el) => el.videoWidth > 0;

// AC3 and DTS video plays with a picture but decodes no audio
export const needsSound = (el) => hasPicture(el) && el.currentTime > 1 && el.webkitAudioDecodedByteCount === 0;
