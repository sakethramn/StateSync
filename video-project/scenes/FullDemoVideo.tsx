import { AbsoluteFill, Audio, Series, useVideoConfig } from 'remotion';
import bgMusic from '../assets/bg-music.wav';
import { getSegmentById, videoConfig } from '../config/segments';
import { Segment1Intro } from './Segment1Intro';
import { Segment2Problem } from './Segment2Problem';
import { Segment3LoginDashboard } from './Segment3LoginDashboard';
import { Segment4WizardBuilder } from './Segment4WizardBuilder';
import { Segment5OfflineRecovery } from './Segment5OfflineRecovery';
import { Segment6TwoDeviceSync } from './Segment6TwoDeviceSync';
import { Segment7DevSecurity } from './Segment7DevSecurity';
import { Segment8Conclusion } from './Segment8Conclusion';

export const FullDemoVideo: React.FC = () => {
  const { fps } = useVideoConfig();

  const frames = (id: string) => Math.round(getSegmentById(id).durationSec * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: '#060b16' }}>
      <Audio src={bgMusic} volume={videoConfig.bgMusicVolume} />
      <Series>
        <Series.Sequence durationInFrames={frames('segment1')}>
          <Segment1Intro />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment2')}>
          <Segment2Problem />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment3')}>
          <Segment3LoginDashboard />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment4')}>
          <Segment4WizardBuilder />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment5')}>
          <Segment5OfflineRecovery />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment6')}>
          <Segment6TwoDeviceSync />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment7')}>
          <Segment7DevSecurity />
        </Series.Sequence>
        <Series.Sequence durationInFrames={frames('segment8')}>
          <Segment8Conclusion />
        </Series.Sequence>
      </Series>
    </AbsoluteFill>
  );
};
