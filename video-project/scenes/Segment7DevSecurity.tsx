import { getSegmentById } from '../config/segments';
import seg7Footage from '../assets/footage/seg7-dev-security.mp4';
import voiceover7 from '../voiceovers/segment7.mp3';
import { FootageViewport, SegmentShell } from './SharedOverlays';

export const Segment7DevSecurity: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment7');
  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover7} standalone={standalone}>
      <FootageViewport
        videoSrc={seg7Footage}
        zoomEffects={seg.zoomEffects}
        highlights={seg.highlights}
      />
    </SegmentShell>
  );
};
