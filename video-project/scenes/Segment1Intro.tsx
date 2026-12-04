import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import voiceover1 from '../voiceovers/segment1.mp3';
import { DarkTechBackdrop, SegmentShell, StateSyncLogo } from './SharedOverlays';

export const Segment1Intro: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => {
  const seg = getSegmentById('segment1');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const titleOpacity = interpolate(frame, [10, 28], [0, 1], { extrapolateRight: 'clamp' });
  const titleY = interpolate(frame, [10, 28], [24, 0], { extrapolateRight: 'clamp' });

  const pillars = [
    { label: 'Live State Capture', desc: 'UI position, wizard step, edits & temp math' },
    { label: 'Offline-First Queue', desc: 'IndexedDB persistence & automatic replay' },
    { label: 'Cross-Device Resume', desc: 'Continue seamlessly across devices' },
  ];

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover1} standalone={standalone} showTopHeader={false}>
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
            transform: `scale(${logoPop})`,
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <StateSyncLogo size={88} />
          <div
            style={{
              padding: '8px 20px',
              borderRadius: 999,
              border: '1px solid rgba(96, 165, 250, 0.5)',
              background: 'rgba(30, 58, 138, 0.35)',
              color: '#93c5fd',
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: '0.08em',
            }}
          >
            PRODUCT DEMONSTRATION
          </div>
        </div>

        <div
          style={{
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            textAlign: 'center',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 88,
              fontWeight: 800,
              color: '#f8fafc',
              letterSpacing: '-0.03em',
            }}
          >
            StateSync Web
          </h1>
          <p
            style={{
              margin: '14px 0 44px',
              fontSize: 38,
              fontWeight: 500,
              color: '#60a5fa',
              letterSpacing: '-0.01em',
            }}
          >
            Websites That Resume Themselves.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, width: '100%', maxWidth: 1320 }}>
          {pillars.map((p, idx) => {
            const pSpring = spring({
              frame: Math.max(0, frame - (45 + idx * 18)),
              fps,
              config: { damping: 16, stiffness: 130 },
            });
            return (
              <div
                key={p.label}
                style={{
                  opacity: pSpring,
                  transform: `translateY(${(1 - pSpring) * 28}px)`,
                  background: 'rgba(15, 23, 42, 0.82)',
                  border: '1px solid rgba(59, 130, 246, 0.35)',
                  borderRadius: 18,
                  padding: '26px 28px',
                  boxShadow: '0 14px 36px rgba(0, 0, 0, 0.35)',
                }}
              >
                <div style={{ color: '#60a5fa', fontWeight: 700, fontSize: 22, marginBottom: 8 }}>
                  {p.label}
                </div>
                <div style={{ color: '#cbd5e1', fontSize: 18, lineHeight: 1.4 }}>{p.desc}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </SegmentShell>
  );
};
