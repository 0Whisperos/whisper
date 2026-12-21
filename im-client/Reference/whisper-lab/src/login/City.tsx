import { useId } from "react";

function Skyline({ y, tone, seed, windowColor }: { y: number; tone: string; seed: number; windowColor?: string }) {
  return (
    <g fill={tone}>
      {Array.from({ length: 36 }, (_, i) => {
        const width = 12 + (i * 31 + seed) % 14;
        const height = 13 + ((i + 3) * 43 + seed) ** 2 % 47;
        return (
          <g key={i} transform={`translate(${i * 17 - 76} ${y - height})`}>
            <path d={`M0 0h${width}v${height}H0ZM4-2h7v2H4Z`} />
            {i % 3 === 1 && <path d="M4-9h1v9H4zM9-6h2v6H9z" />}
            {windowColor && (
              <g fill={windowColor}>
                {Array.from({ length: Math.floor((height - 4) / 5) }, (_, row) => (
                  <path key={row} opacity={0.26 + ((i + row) * 9) % 11 * 0.07} d={`M2 ${3 + row * 5}h${row % 3 === 2 ? 7 : 3}v2H2Z M${width - 5} ${3 + row * 5}h3v2h-3z`} />
                ))}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function City() {
  const id = useId();
  return (
    <svg className="log-view" viewBox="-65 0 590 164" shapeRendering="crispEdges" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <defs>
        <pattern id={id} width="10" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0h2v2H0zM5 3h2v2H5z" fill="var(--ci-antenna)" opacity=".33"/>
        </pattern>
      </defs>
      <g className="log-night-only" fill="#ffe6b5">
        {Array.from({length: 48}, (_, i) => <path key={i} d={`M${-46 + i * 61 % 540} ${5 + (i * 29) % 78}h1v1h-1z`} />)}
      </g>
      <path fill="var(--ci-sun)" d="M184 48h18v3h6v5h4v6h3v17h-3v6h-4v5h-6v3h-18v-3h-6v-5h-4v-6h-3V62h3v-6h4v-5h6Z" />
      <g fill="var(--ci-cloud)">
        <path d="M18 72h14v-4h7v-3h8v-8h22v3h7v8h16v4h16v4H18zM79 80h52v2H79zM2 52h35v2H2zM7 48h16v1H7z"/>
        <path d="M244 62h16v-3h11v-4h7v-5h24v3h8v5h7v3h8v3h-81zM220 71h53v2h-53zM381 50h18v-3h23v3h24v2h-65z"/>
      </g>
      <Skyline y={145} tone="var(--ci-far)" seed={4} />
      <path d="M92 153V79h6v-6h19v8h6v72ZM220 153V94h10v-9h11v-7h15v6h6v69Z" fill="var(--ci-mid)"/>
      <path d="M95 83h25v35H95ZM233 88h22v30h-22Z" fill={`url(#${id})`}/>
      <Skyline y={161} tone="var(--ci-mid)" seed={17} windowColor="var(--ci-windows)"/>
      <path d="M-66 131h37v8h14v9H21v-5h48v7h81v-5h27v4h24v-14h16v3h8v7h27v-11h16v9h63v-4h33v6h29v-10h46v7h28v6h25v-13h37v31H-66Z" fill="var(--ci-near)" />
      <g transform="translate(300 26)">
        <path d="M1 127 30 37h3l30 90h-5L31 47 6 127Z" fill="var(--ci-antenna)"/>
        <g stroke="var(--ci-antenna)" strokeWidth="2" fill="none">
          <path d="M12 95h39m-36-2 26-25H22l28 25m-37 3 44 26m-50 0 42-26M31 42V20" />
        </g>
        <path d="M28 17h7v8h-7zM19 38h25v4H19zM12 67h40v4H12zM6 94h52v4H6z" fill="var(--ci-antenna)" />
        <path d="M29 13h5v6h-5zM17 39h28v2H17zM12 68h40v2H12z" fill="var(--ci-red)"/>
        <path className="log-signal" fill="var(--ci-red)" d="M24 8h2v3h-2zM21 11h3v8h-3zM19 13h2v5h-2zM37 8h2v3h-2zM39 11h3v8h-3zM42 13h2v5h-2zM17 4h3v3h-3zM14 7h3v5h-3zM12 11h2v8h-2zM43 4h3v3h-3zM46 7h3v5h-3zM49 11h2v8h-2z" />
      </g>
      <g fill="var(--ci-rail)">
        <path d="M-66 145h596v2H-66zm0 9h596v1H-66zm0 8h596v2H-66Z" />
        {Array.from({length: 31}, (_, i) => <path key={i} d={`M${i * 20 - 60} 144h2v20h-2z`}/>)}
        <path d="M375 164V88h3v76zm-11-72h25v3h-25zm5-8h2v8h-2zm13 0h2v8h-2zm72 80v-50h3v50zm-7-45h15v3h-15zM46 164v-45h3v45zm-5-47h15v3H41z"/>
        <path d="M370 88q-10 18-108 7M383 88q38 26 73 27l71-20M383 93q24 26 73 26l71-17M48 117q-76 4-119-29" fill="none" stroke="var(--ci-rail)" strokeWidth="1" />
      </g>
    </svg>
  );
}
