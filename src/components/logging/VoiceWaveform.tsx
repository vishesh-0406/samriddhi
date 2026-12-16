"use client";

export function VoiceWaveform({ active }: { active: boolean }) {
  const bars = [0, 1, 2, 3, 4, 5];
  return (
    <div className="flex h-5 items-center gap-1 px-1" aria-hidden="true">
      {bars.map((i) => (
        <span
          key={i}
          className={`w-1 rounded-full bg-[#0F5132] dark:bg-[#45B87E] transition-all ${
            active ? "h-4 animate-wave-bar" : "h-1.5 opacity-40"
          }`}
          style={{
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}
