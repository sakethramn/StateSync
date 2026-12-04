import type { ReactNode } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { HighlightBox, SegmentConfig, SubtitleCue, ZoomEffect } from '../config/segments';
import bgMusic from '../assets/bg-music.wav';

export const StateSyncLogo: React.FC<{ size?: number }> = ({ size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <rect width="64" height="64" rx="16" fill="url(#ssGrad)" />
    <path
      d="M32 14L48 22L32 30L16 22L32 14Z"
      fill="#EFF6FF"
      stroke="#93C5FD"
      strokeWidth="1.5"
    />
    <path
      d="M16 32L32 40L48 32"
      stroke="#60A5FA"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 42L32 50L48 42"
      stroke="#34D399"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <defs>
      <linearGradient id="ssGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1D4ED8" />
        <stop offset="1" stopColor="#0F172A" />
      </linearGradient>
    </defs>
  </svg>
);

export const DarkTechBackdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 900], [0, 40], { extrapolateRight: 'extend' });

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 20% 20%, #1e3a8a 0%, #0f172a 48%, #060b16 100%)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: -80,
          backgroundImage:
            'linear-gradient(rgba(96,165,250,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(96,165,250,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          transform: `translate(${drift % 64}px, ${(drift * 0.5) % 64}px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: -180,
          right: -120,
          width: 620,
          height: 620,
          borderRadius: 9999,
          background: 'radial-gradient(circle, rgba(37,99,235,0.22) 0%, transparent 70%)',
        }}
      />
    </AbsoluteFill>
  );
};

export const SubtitleBar: React.FC<{ subtitles: SubtitleCue[] }> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const active = subtitles.find((c) => t >= c.startSec && t <= c.endSec);
  if (!active) return null;

  const fadeIn = interpolate(t, [active.startSec, active.startSec + 0.18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(t, [active.endSec - 0.18, active.endSec], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 34,
        left: '50%',
        transform: 'translateX(-50%)',
        opacity: Math.min(fadeIn, fadeOut),
        background: 'rgba(6, 11, 22, 0.88)',
        border: '1px solid rgba(96, 165, 250, 0.45)',
        borderRadius: 14,
        padding: '12px 28px',
        maxWidth: 1380,
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(8px)',
        zIndex: 30,
      }}
    >
      <div
        style={{
          color: '#f8fafc',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 28,
          fontWeight: 600,
          lineHeight: 1.32,
          textAlign: 'center',
          letterSpacing: '-0.01em',
        }}
      >
        {active.text}
      </div>
    </div>
  );
};

export const SegmentShell: React.FC<{
  segment: SegmentConfig;
  voiceoverSrc: string;
  standalone?: boolean;
  showTopHeader?: boolean;
  children: ReactNode;
}> = ({ segment, voiceoverSrc, standalone = false, showTopHeader = true, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const enterOpacity = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const exitOpacity = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
  });
  const opacity = Math.min(enterOpacity, exitOpacity);

  return (
    <AbsoluteFill style={{ backgroundColor: '#060b16', opacity }}>
      {children}

      {showTopHeader && (
        <div
          style={{
            position: 'absolute',
            top: 22,
            left: 36,
            right: 36,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 25,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              background: 'rgba(15, 23, 42, 0.88)',
              border: '1px solid rgba(59, 130, 246, 0.45)',
              borderRadius: 999,
              padding: '8px 18px',
              boxShadow: '0 6px 20px rgba(0,0,0,0.3)',
            }}
          >
            <StateSyncLogo size={28} />
            <span
              style={{
                color: '#60a5fa',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 700,
                fontSize: 16,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              0{segment.index} · {segment.title}
            </span>
          </div>

          <div
            style={{
              background: 'rgba(15, 23, 42, 0.88)',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              borderRadius: 999,
              padding: '8px 20px',
              color: '#e2e8f0',
              fontFamily: 'Inter, system-ui, sans-serif',
              fontWeight: 600,
              fontSize: 17,
            }}
          >
            {segment.caption}
          </div>
        </div>
      )}

      <SubtitleBar subtitles={segment.subtitles} />

      <Sequence from={Math.round(0.25 * fps)}>
        <Audio src={voiceoverSrc} volume={1} />
      </Sequence>

      {standalone && (
        <Audio
          src={bgMusic}
          startFrom={Math.round(segment.startSec * fps)}
          volume={0.08}
        />
      )}
    </AbsoluteFill>
  );
};

function computeZoomTransform(
  t: number,
  zoomEffects: ZoomEffect[],
): { scale: number; originX: number; originY: number } {
  let scale = 1;
  let originX = 50;
  let originY = 50;

  for (const z of zoomEffects) {
    if (t >= z.startSec && t <= z.endSec) {
      const ramp = 0.6;
      const inFactor = interpolate(t, [z.startSec, z.startSec + ramp], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      });
      const outFactor = interpolate(t, [z.endSec - ramp, z.endSec], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.cubic),
      });
      const factor = Math.min(inFactor, outFactor);
      scale = 1 + (z.scale - 1) * factor;
      originX = z.originX;
      originY = z.originY;
      break;
    }
  }

  return { scale, originX, originY };
}

export const FootageViewport: React.FC<{
  videoSrc: string;
  zoomEffects: ZoomEffect[];
  highlights: HighlightBox[];
  extraOverlay?: ReactNode;
}> = ({ videoSrc, zoomEffects, highlights, extraOverlay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const { scale, originX, originY } = computeZoomTransform(t, zoomEffects);

  return (
    <AbsoluteFill>
      <DarkTechBackdrop />
      <div
        style={{
          position: 'absolute',
          top: 84,
          left: 84,
          right: 84,
          bottom: 108,
          borderRadius: 18,
          overflow: 'hidden',
          border: '2px solid rgba(59, 130, 246, 0.45)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
          background: '#0f172a',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            transform: `scale(${scale})`,
            transformOrigin: `${originX}% ${originY}%`,
          }}
        >
          <OffthreadVideo
            src={videoSrc}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />

          {highlights.map((h, i) => {
            if (t < h.startSec || t > h.endSec) return null;
            const pop = spring({
              frame: Math.max(0, frame - Math.round(h.startSec * fps)),
              fps,
              config: { damping: 14, stiffness: 160 },
            });
            // Map 1920x1080 coordinates into the viewport container
            const leftPct = (h.x / 1920) * 100;
            const topPct = (h.y / 1080) * 100;
            const widthPct = (h.width / 1920) * 100;
            const heightPct = (h.height / 1080) * 100;

            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  border: '3px solid #38bdf8',
                  borderRadius: 12,
                  background: 'rgba(37, 99, 235, 0.1)',
                  boxShadow: '0 0 0 4px rgba(56, 189, 248, 0.25), 0 12px 30px rgba(0,0,0,0.4)',
                  opacity: pop,
                  transform: `scale(${0.96 + 0.04 * pop})`,
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: -34,
                    left: 0,
                    background: '#2563eb',
                    color: '#ffffff',
                    padding: '4px 12px',
                    borderRadius: 8,
                    fontFamily: 'Inter, system-ui, sans-serif',
                    fontSize: 15,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  }}
                >
                  {h.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {extraOverlay}
    </AbsoluteFill>
  );
};
