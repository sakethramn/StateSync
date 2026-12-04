import { Composition } from 'remotion';
import { videoConfig } from '../config/segments';
import { FullDemoVideo } from '../scenes/FullDemoVideo';
import { Segment1Intro } from '../scenes/Segment1Intro';
import { Segment2Problem } from '../scenes/Segment2Problem';
import { Segment3LoginDashboard } from '../scenes/Segment3LoginDashboard';
import { Segment4WizardBuilder } from '../scenes/Segment4WizardBuilder';
import { Segment5OfflineRecovery } from '../scenes/Segment5OfflineRecovery';
import { Segment6TwoDeviceSync } from '../scenes/Segment6TwoDeviceSync';
import { Segment7DevSecurity } from '../scenes/Segment7DevSecurity';
import { Segment8Conclusion } from '../scenes/Segment8Conclusion';

const SEGMENT_COMPONENTS: Record<string, React.FC<{ standalone?: boolean }>> = {
  segment1: Segment1Intro,
  segment2: Segment2Problem,
  segment3: Segment3LoginDashboard,
  segment4: Segment4WizardBuilder,
  segment5: Segment5OfflineRecovery,
  segment6: Segment6TwoDeviceSync,
  segment7: Segment7DevSecurity,
  segment8: Segment8Conclusion,
};

export const RemotionRoot: React.FC = () => {
  const { fps, width, height, totalDurationSec, segments } = videoConfig;

  return (
    <>
      <Composition
        id="FullDemoVideo"
        component={FullDemoVideo}
        durationInFrames={Math.round(totalDurationSec * fps)}
        fps={fps}
        width={width}
        height={height}
      />

      {segments.map((seg) => {
        const Comp = SEGMENT_COMPONENTS[seg.id]!;
        return (
          <Composition
            key={seg.id}
            id={seg.compositionId}
            component={Comp}
            defaultProps={{ standalone: true }}
            durationInFrames={Math.round(seg.durationSec * fps)}
            fps={fps}
            width={width}
            height={height}
          />
        );
      })}
    </>
  );
};
