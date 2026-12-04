import { Audio } from "@remotion/media";
import { interpolate, Sequence, useVideoConfig } from "remotion";
import { PREMOUNT_FRAMES, type Sound, type TimelineEntry } from "./schema";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const MUSIC_VOLUME = 0.22;

export function Soundtrack({ timeline, sound }: { timeline: readonly TimelineEntry<string>[]; sound: Sound }) {
  const { durationInFrames, fps } = useVideoConfig();
  const outro = timeline.find((e) => e.key === "outro");
  return (
    <>
      {sound.music && (
        <Audio
          src="/audio/music.wav"
          loop
          loopVolumeCurveBehavior="extend"
          volume={(f) => MUSIC_VOLUME * interpolate(f, [0, fps * 2, durationInFrames - fps * 2.5, durationInFrames], [0, 1, 1, 0], clamp)}
        />
      )}
      {sound.effects && (
        <Sequence from={0} durationInFrames={fps * 3} layout="none">
          <Audio src="/audio/swell.wav" volume={0.3} />
        </Sequence>
      )}
      {sound.effects && outro && (
        <Sequence from={outro.from + 12} durationInFrames={fps * 4} premountFor={PREMOUNT_FRAMES}>
          <Audio src="/audio/chime.wav" volume={0.3} />
        </Sequence>
      )}
    </>
  );
}
