import { useId } from "react";

function Firs({ n, x, y, spacing, size, hill = 0, tone }: {
  n: number; x: number; y: number; spacing: number; size: number; hill?: number; tone: string;
}) {
  return (
    <g fill={tone}>
      {Array.from({ length: n }, (_, i) => {
        const k = (0.51 + (Math.sin(7 * i + 4) + 1) * 0.246) * size;
        const base = y + 8 * Math.sin(i * 1.7) + i * hill;
        return (
          <g key={i} transform={`translate(${x + spacing * i} ${base}) scale(${k} ${k})`}>
            <path d="M-3 0V-31L-30-24l13-22-10 4 15-27-9 4 14-30-6 2L0-135l13 42-6-2 14 30-9-4 15 27-10-4 13 22-27-7V0Z" />
            {k > 0.64 && <path d="M-2-107v81M-3-49l-8 6m8-28-5 5m9 11 10 10m-8-34 6 12" stroke="var(--fo-paper)" opacity=".47" strokeWidth="1.5"/>}
          </g>
        );
      })}
    </g>
  );
}

export function Forest() {
  const id = useId();
  const stripe = `url(#${id}stripe)`;
  const far = `url(#${id}far)`;
  const ridge = "M-4 490l103-53 56-62 22-17 36-36 58-19 32-31 20 4 77-87 25 16 53 80 44 22 17-13 38 9 67 78 48 23 68 60 104 9v110H-4Z";
  return (
    <svg className="log-view" viewBox="0 0 860 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <pattern id={id + "stripe"} width="5" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M1 0v6" stroke="var(--fo-paper)" strokeWidth="1.4" />
        </pattern>
        <pattern id={id + "far"} width="6" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0h6" stroke="var(--fo-paper)" strokeWidth="1.2" />
        </pattern>
        <clipPath id={id + "cut"}><path d={ridge}/></clipPath>
      </defs>
      <circle cx="537" cy="265" r="123" fill="var(--fo-sun)" />
      <g fill="var(--fo-paper)">
        <path d="M397 220h94l21 4h-48l-9 4h-79Zm109 155h165v-13l-67 2-26 5h-72Z" />
        <path d="M538 261h73l29-5h81v22H614l-24-7h-70Z" />
      </g>
      <g stroke="var(--fo-bird)" fill="none" strokeWidth="3">
        <path d="M244 201q13 0 21 8 3-11 20-16m20-26q18 4 23 16 10-21 30-22M230 143q11-1 16 7 5-11 19-12"/>
      </g>
      <g opacity=".8" fill="var(--fo-haze)">
        <path d="M0 360l96 29 52-20 26 1 84 87 111 42 156-89 36-23 37-10 39-37 18 3 19-15 29 20 20-11 42 45 54 6 49-41v208H0Z"/>
        <path d="M130 285h72l22 5h47v4H137l-42 5H0v-5h95Zm516-95h120v5H640Zm41 16h95l34 6h50v3H726Z" />
      </g>
      <path d={ridge} fill="var(--fo-mid)"/>
      <path d={ridge} fill={far} />
      <g clipPath={`url(#${id}cut)`}>
        <path fill="var(--fo-cut)" d="M154 351l108-161 183-37 104 106 60 106-65-45-32 11-33-10-31-46 6 30-21-24-12-36-19-18-9 41-37 45-18-2-76 62 19-37-39 9-63 60 31-59Z" />
        <path fill="var(--fo-deep)" d="M217 493l140-139-12 31 63-82-14 70 51-64 14 16-15-50 102 91-5-38 74 78 96 16-5 71-206 74Z"/>
        <path fill={stripe} d="M234 486l152-130-22 42 67-55-38 66 58-30-24 62 138-57 107 58-256 49Z" />
        <path d="M346 372 400 213m-5 23-47 77 18-37-90 71 15-25-27 4-111 84M469 349l-6-22 89 71-23-30 100 46" stroke="var(--fo-paper)" strokeWidth="4" fill="none"/>
      </g>
      <path d="M0 390l120 40 81 6 81 33 73 11 96-8 69-13 19 1 42-17 55-1 38-17 46-13 41 4 99-24v192H0Z" fill="var(--fo-forest)"/>
      <Firs x={0} n={29} spacing={31} y={519} size={0.56} tone="var(--fo-forest)" />
      <path d="M0 489l173 18 86 14h311l157-25 133-12v172H0Z" fill="var(--fo-lake)"/>
      <g stroke="var(--fo-paper)" opacity=".8">
        {Array.from({length: 34}, (_, i) => <path key={i} d={`M${140 + (i * 97) % 533} ${524 + i * 3.2}h${10 + (i * 17) % 138}`} strokeWidth={1.2 + i % 4 * 0.4}/>)}
      </g>
      <path d="M0 463q102 39 169 82l91 4 97 26H0Zm860-8-122 49-50 12-64 4-77 35h313Z" fill="var(--fo-deep)"/>
      <Firs x={-18} y={524} hill={4.6} n={10} spacing={23} size={0.92} tone="var(--fo-deep)" />
      <Firs x={627} y={548} hill={-6.3} n={12} spacing={24} size={0.9} tone="var(--fo-deep)" />
      <path d="M0 535l166 47 72 3 114 49 163-21 30-15 94-18 93-25 128-55v260H0Z" fill="var(--fo-forest)" />
      <path d="M-1 585q163-9 296 42t197 26c69-19 162-33 220-79l157-29v216H-1Z" fill={stripe} />
      <g transform="translate(523 522)">
        <path d="M30 26V3h9v22" fill="var(--fo-deep)" />
        <g className="log-smoke"><path d="M-12 22Q-36 9-14-8T-23-31" stroke="var(--fo-cut)" strokeWidth="5" fill="none" transform="translate(49 -22)"/></g>
        <path d="M14 30h95v50H14Z" fill="var(--fo-paper)" />
        <path d="M75 80V30L91 8l26 30v42Z" fill="var(--fo-haze)"/>
        <path d="M-1 40 24 8h66L65 40Zm91-32 36 33h-10L90 17l-21 24h-8Z" fill="var(--fo-sun)"/>
        <path d="M26 52h13v16H26Zm24 0h13v16H50Z" fill="var(--fo-window)"/>
        <path d="M87 50h15v30H87Z" fill="var(--fo-deep)"/>
        <path d="M13 46h56m-56 27h56" stroke="var(--fo-haze)" strokeWidth="3"/>
      </g>
      <path d="M0 527l65 26 38 29 62 16 52 47 58 10 62 24 66 6 30-31 50-10 42-29 92-21 104-57 139-27v250H0Z" fill="var(--fo-ink)" />
      <Firs x={677} y={635} n={5} spacing={42} size={1.73} hill={-24} tone="var(--fo-ink)" />
      <Firs x={-10} y={610} n={5} spacing={46} size={2.15} hill={16} tone="var(--fo-ink)" />
      <path d="M264 758q101-57 222-73t45-49l-34-6 67-30-45 28q146 26 33 53t59 77Z" fill="var(--fo-track)" opacity=".86"/>
      <g stroke="var(--fo-paper)" strokeWidth="2" opacity=".65">
        {Array.from({length: 43}, (_, i) => <path key={i} d={`M${(i * 271) % 868} ${663 + (i * 17) % 95}l${10 + i % 6 * 4} -4`} />)}
      </g>
    </svg>
  );
}
