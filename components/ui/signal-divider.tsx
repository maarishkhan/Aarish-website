import { useId } from 'react';

/** EEG-style trace with action-potential spikes and (optionally) a pulse that travels along it. Purely decorative. */
const WIDTH = 1600;
const BASELINE = 54;
const SPIKES = [180, 430, 505, 760, 1010, 1085, 1330, 1500];

function traceY(x: number) {
  let y = BASELINE + Math.sin(x / 23) * 1.4 + Math.sin(x / 7.3) * 0.7;

  SPIKES.forEach((centre) => {
    const rise = x - centre;
    const undershoot = x - (centre + 20);

    y -= 40 * Math.exp(-(rise * rise) / (2 * 4.5 * 4.5));
    y += 11 * Math.exp(-(undershoot * undershoot) / (2 * 13 * 13));
  });

  return y;
}

const trace = Array.from({ length: WIDTH / 2 + 1 }, (_, index) => {
  const x = index * 2;

  return `${index === 0 ? 'M' : 'L'}${x},${traceY(x).toFixed(2)}`;
}).join(' ');

export function SignalDivider({ className = '', animated = true, height }: { className?: string; animated?: boolean; height?: number }) {
  const traceId = `signal-trace-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg className={`signal-divider ${className}`} style={height ? { height } : undefined} viewBox={`0 0 ${WIDTH} 90`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <g className="signal-grid">
        {Array.from({ length: 21 }, (_, index) => (
          <line key={index} x1={index * 80} y1="6" x2={index * 80} y2="84" />
        ))}
        {[18, 54, 78].map((y) => (
          <line key={y} x1="0" y1={y} x2={WIDTH} y2={y} />
        ))}
      </g>
      <path id={traceId} d={trace} className="signal-base" pathLength={1000} />
      {animated && <path d={trace} className="signal-glow" pathLength={1000} />}
      {animated && (
        <g className="signal-motion">
          <circle className="signal-dot" r="1">
            <animateMotion dur="7s" repeatCount="indefinite">
              <mpath href={`#${traceId}`} xlinkHref={`#${traceId}`} />
            </animateMotion>
          </circle>
        </g>
      )}
      {animated && <circle className="signal-rest signal-dot" cx={WIDTH / 2} cy={BASELINE} r="1" />}
    </svg>
  );
}
