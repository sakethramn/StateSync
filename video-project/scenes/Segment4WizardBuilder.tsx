import { useCurrentFrame, useVideoConfig } from 'remotion';
import { getSegmentById } from '../config/segments';
import seg4Footage from '../assets/footage/seg4-wizard-builder.mp4';
import voiceover4 from '../voiceovers/segment4.mp3';
import { FootageViewport, SegmentShell } from './SharedOverlays';

const STEPS = ['1. Data Source', '2. Add Widgets', '3. Configure', '4. Review', '5. Publish'];

export const Segment4WizardBuilder: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment4');
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const activeIndex = t < 5.5 ? 0 : t < 11 ? 1 : t < 19.5 ? 2 : t < 24 ? 3 : 4;

  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover4} standalone={standalone}>
      <FootageViewport
        videoSrc={seg4Footage}
        zoomEffects={seg.zoomEffects}
        highlights={seg.highlights}
        extraOverlay={
          <div
            style={{
              position: 'absolute',
              top: 102,
              right: 108,
              display: 'flex',
              gap: 8,
              background: 'rgba(15, 23, 42, 0.92)',
              border: '1px solid rgba(59, 130, 246, 0.5)',
              borderRadius: 12,
              padding: '8px 14px',
              zIndex: 28,
            }}
          >
            {STEPS.map((label, idx) => (
              <span
                key={label}
                style={{
                  fontFamily: 'Inter, system-ui, sans-serif',
                  fontSize: 14,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 8,
                  background: idx === activeIndex ? '#2563eb' : 'transparent',
                  color: idx === activeIndex ? '#ffffff' : idx < activeIndex ? '#34d399' : '#94a3b8',
                }}
              >
                {label}
              </span>
            ))}
          </div>
        }
      />
    </SegmentShell>
  );
};
