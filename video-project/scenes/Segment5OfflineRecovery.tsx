import { useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import seg5Footage from '../assets/footage/seg5-offline-recovery.mp4';
import voiceover5 from '../voiceovers/segment5.mp3';
import { FootageViewport, SegmentShell } from './SharedOverlays';

export const Segment5OfflineRecovery: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment5');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const badge =
    t < 3.0
      ? { text: 'ONLINE · CONNECTED', color: '#34d399' }
      : t < 13.5
        ? { text: 'OFFLINE · QUEUED IN INDEXEDDB', color: '#fbbf24' }
        : t < 18.0
          ? { text: 'RECONNECTED · REPLAYING OPS', color: '#60a5fa' }
          : { text: 'TABLET B · SESSION RECOVERED', color: '#34d399' };

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover5} standalone={standalone}>
      <FootageViewport
        videoSrc={seg5Footage}
        zoomEffects={seg.zoomEffects}
        highlights={seg.highlights}
        extraOverlay={
          <div
            style={{
              position: 'absolute',
              top: 102,
              right: 108,
              background: 'rgba(15, 23, 42, 0.94)',
              border: `2px solid ${badge.color}`,
              color: badge.color,
              borderRadius: 999,
              padding: '8px 18px',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: '0.04em',
              zIndex: 28,
            }}
          >
            ● {badge.text}
          </div>
        }
      />
    </SegmentShell>
  );
};
