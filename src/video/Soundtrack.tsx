import { Audio } from "@remotion/media";
import { interpolate, Sequence, useVideoConfig } from "remotion";
import type { Sound, TimelineEntry } from "./schema";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const MUSIC_VOLUME = 0.3;

function Effect({ src, from, volume }: { src: string; from: number; volume: number }) {
  return (
    <Sequence from={Math.max(0, from)} durationInFrames={90} layout="none">
      <Audio src={src} volume={volume} />
    </Sequence>
  );
}

export function Soundtrack({ timeline, sound }: { timeline: readonly TimelineEntry<string>[]; sound: Sound }) {
  const { durationInFrames, fps } = useVideoConfig();
  return (
    <>
      {sound.music && (
        <Audio
          src="/audio/music.wav"
          loop
          loopVolumeCurveBehavior="extend"
          volume={(f) => MUSIC_VOLUME * interpolate(f, [0, fps, durationInFrames - fps * 1.5, durationInFrames], [0, 1, 1, 0], clamp)}
        />
      )}
      {sound.effects &&
        timeline.map((entry) =>
          entry.key === "intro" ? (
            <Effect key="intro" src="/audio/rise.wav" from={0} volume={0.45} />
          ) : entry.key === "outro" ? (
            <Sequence key="outro" from={entry.from} layout="none">
              <Effect src="/audio/whoosh.wav" from={0} volume={0.3} />
              <Effect src="/audio/chime.wav" from={10} volume={0.4} />
            </Sequence>
          ) : (
            <Sequence key={entry.key} from={entry.from} layout="none">
              <Effect src="/audio/whoosh.wav" from={0} volume={0.3} />
              <Effect src="/audio/pop.wav" from={24} volume={0.22} />
            </Sequence>
          ),
        )}
    </>
  );
}
