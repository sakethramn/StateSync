import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import seg6Footage from '../assets/footage/seg6-two-device-sync.mp4';
import voiceover6 from '../voiceovers/segment6.mp3';
import { FootageViewport, SegmentShell } from './SharedOverlays';

export const Segment6TwoDeviceSync: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment6');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const pulse = interpolate(Math.sin(frame * 0.15), [-1, 1], [0.55, 1]);
  const phaseLabel =
    t < 9.5
      ? 'WebSocket Real-Time Sync'
      : t < 19.0
        ? 'Laptop A Offline · Concurrent Edits'
        : 'Reconnect · Conflict Merge UI';
  const phaseColor = t < 9.5 ? '#34d399' : t < 19.0 ? '#fbbf24' : '#f87171';

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover6} standalone={standalone}>
      <FootageViewport
        videoSrc={seg6Footage}
        zoomEffects={seg.zoomEffects}
        highlights={seg.highlights}
        extraOverlay={
          <div
            style={{
              position: 'absolute',
              top: 96,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              background: 'rgba(15, 23, 42, 0.94)',
              border: `2px solid ${phaseColor}`,
              borderRadius: 999,
              padding: '8px 24px',
              zIndex: 28,
              boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
            }}
          >
            <span
              style={{
                color: '#93c5fd',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 700,
                fontSize: 16,
              }}
            >
              Laptop A
            </span>
            <svg width="72" height="22" viewBox="0 0 72 22" style={{ opacity: pulse }}>
              <path
                d="M4 7 H64 L57 2 M68 15 H8 L15 20"
                stroke={phaseColor}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              style={{
                color: phaseColor,
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 800,
                fontSize: 15,
                textTransform: 'uppercase',
              }}
            >
              {phaseLabel}
            </span>
            <svg width="72" height="22" viewBox="0 0 72 22" style={{ opacity: pulse }}>
              <path
                d="M4 7 H64 L57 2 M68 15 H8 L15 20"
                stroke={phaseColor}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              style={{
                color: '#93c5fd',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 700,
                fontSize: 16,
              }}
            >
              Tablet B
            </span>
          </div>
        }
      />
    </SegmentShell>
  );
};
