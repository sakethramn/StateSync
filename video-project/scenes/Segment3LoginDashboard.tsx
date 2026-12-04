import { getSegmentById } from '../config/segments';
import seg3Footage from '../assets/footage/seg3-login-dashboard.mp4';
import voiceover3 from '../voiceovers/segment3.mp3';
import { FootageViewport, SegmentShell } from './SharedOverlays';

export const Segment3LoginDashboard: React.FC<{ standalone?: boolean }> = ({
  standalone = false,
}) => {
  const seg = getSegmentById('segment3');
  return (
    <SegmentShell segment={seg} voiceoverSrc={voiceover3} standalone={standalone}>
      <FootageViewport
        videoSrc={seg3Footage}
        zoomEffects={seg.zoomEffects}
        highlights={seg.highlights}
      />
    </SegmentShell>
  );
};
