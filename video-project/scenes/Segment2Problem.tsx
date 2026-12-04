import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import voiceover2 from '../voiceovers/segment2.mp3';
import { DarkTechBackdrop, SegmentShell } from './SharedOverlays';

const PROBLEMS = [
  {
    title: 'Unexpected Browser Closures',
    detail: 'Tab crashes or accidental closes wipe unsaved UI work.',
    icon: '✕',
    accent: '#f87171',
  },
  {
    title: 'Lost or Unfinished Work',
    detail: 'Multi-step wizard progress and scratch math vanish.',
    icon: '!',
    accent: '#fbbf24',
  },
  {
    title: 'Interrupted Sessions',
    detail: 'Returning hours or days later forces users to start over.',
    icon: '⏸',
    accent: '#fb923c',
  },
  {
    title: 'Offline Connectivity',
    detail: 'Dropped Wi-Fi blocks edits or loses pending actions.',
    icon: '⊘',
    accent: '#38bdf8',
  },
  {
    title: 'Multi-Device Changes',
    detail: 'Switching from laptop to tablet leaves context behind.',
    icon: '⇄',
    accent: '#a78bfa',
  },
];

export const Segment2Problem: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const seg = getSegmentById('segment2');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headingOp = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover2} standalone={standalone}>
      <DarkTechBackdrop />
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '80px 100px 100px',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div style={{ opacity: headingOp, textAlign: 'center', marginBottom: 42 }}>
          <h2 style={{ margin: 0, fontSize: 54, fontWeight: 800, color: '#f8fafc' }}>
            Why Web Workflows Break
          </h2>
          <p style={{ margin: '10px 0 0', fontSize: 24, color: '#94a3b8' }}>
            Traditional apps persist final submissions — not your live working state.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 24,
            maxWidth: 1480,
          }}
        >
          {PROBLEMS.map((item, idx) => {
            const delay = 22 + idx * 32;
            const pop = spring({
              frame: Math.max(0, frame - delay),
              fps,
              config: { damping: 14, stiffness: 140 },
            });
            const pulse = 1 + 0.03 * Math.sin((frame - delay) * 0.12);

            return (
              <div
                key={item.title}
                style={{
                  width: 440,
                  opacity: pop,
                  transform: `translateY(${(1 - pop) * 32}px) scale(${pop > 0.9 ? pulse : 1})`,
                  background: 'rgba(15, 23, 42, 0.88)',
                  border: `1px solid ${item.accent}55`,
                  borderRadius: 18,
                  padding: '24px 26px',
                  boxShadow: '0 14px 36px rgba(0, 0, 0, 0.4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 18,
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: `${item.accent}22`,
                    border: `2px solid ${item.accent}`,
                    color: item.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </div>
                <div>
                  <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: 22, marginBottom: 6 }}>
                    {item.title}
                  </div>
                  <div style={{ color: '#cbd5e1', fontSize: 17, lineHeight: 1.4 }}>
                    {item.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </SegmentShell>
  );
};
