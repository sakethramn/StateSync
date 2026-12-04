import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import voiceover8 from '../voiceovers/segment8.mp3';
import { DarkTechBackdrop, SegmentShell, StateSyncLogo } from './SharedOverlays';

const BENEFITS = [
  {
    title: 'Work Continuity',
    desc: 'Every edit, scroll position, and temporary calculation persists locally first.',
  },
  {
    title: 'Session Recovery',
    desc: 'Resume unfinished multi-step workflows safely after interruptions or crashes.',
  },
  {
    title: 'Cross-Device Synchronization',
    desc: 'Continue seamlessly across devices with field-level merge and RBAC protection.',
  },
];

export const Segment8Conclusion: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment8');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 15, stiffness: 120 } });
  const quoteOpacity = interpolate(frame, [30, 52], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover8} standalone={standalone} showTopHeader={false}>
      <DarkTechBackdrop />
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 120px 80px',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            transform: `scale(${headerSpring})`,
            marginBottom: 34,
          }}
        >
          <StateSyncLogo size={76} />
          <div>
            <h2 style={{ margin: 0, fontSize: 60, fontWeight: 800, color: '#f8fafc' }}>
              StateSync Web
            </h2>
            <div style={{ fontSize: 24, color: '#60a5fa', fontWeight: 600 }}>
              Websites That Resume Themselves.
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 24,
            width: '100%',
            maxWidth: 1420,
            marginBottom: 42,
          }}
        >
          {BENEFITS.map((b, idx) => {
            const cardPop = spring({
              frame: Math.max(0, frame - (15 + idx * 14)),
              fps,
              config: { damping: 15, stiffness: 135 },
            });
            return (
              <div
                key={b.title}
                style={{
                  opacity: cardPop,
                  transform: `translateY(${(1 - cardPop) * 24}px)`,
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(96, 165, 250, 0.45)',
                  borderRadius: 18,
                  padding: '26px 28px',
                  boxShadow: '0 14px 36px rgba(0, 0, 0, 0.4)',
                }}
              >
                <div style={{ color: '#34d399', fontWeight: 800, fontSize: 23, marginBottom: 8 }}>
                  ✓ {b.title}
                </div>
                <div style={{ color: '#cbd5e1', fontSize: 18, lineHeight: 1.45 }}>{b.desc}</div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            opacity: quoteOpacity,
            maxWidth: 1180,
            textAlign: 'center',
            padding: '22px 34px',
            borderRadius: 16,
            background: 'rgba(30, 58, 138, 0.25)',
            border: '1px solid rgba(96, 165, 250, 0.35)',
            color: '#e2e8f0',
            fontSize: 24,
            fontWeight: 500,
            lineHeight: 1.45,
          }}
        >
          “StateSync Web makes dashboard creation more reliable by helping users preserve their
          work, recover interrupted sessions and continue across devices. Thank you.”
        </div>
      </AbsoluteFill>
    </SegmentShell>
  );
};
