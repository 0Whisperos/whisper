// The hills use irregular, stepped contours. Drawing each as a single path
// keeps the skyline sharp without mounting an element for every pixel.
type Point = [number, number];

export function coastLine(bottom: number, points: Point[], grain = 3) {
  const [x, y] = points[0];
  let path = `M${x} ${bottom}V${y}`;
  for (let i = 1; i < points.length; i++) {
    const [from, level] = points[i - 1];
    const [to, end] = points[i];
    const count = Math.ceil(Math.abs(to - from) / grain);
    for (let n = 1; n <= count; n++) {
      const step = n / count;
      path += `H${Math.round(from + (to - from) * step)}V${Math.round(level + (end - level) * step)}`;
    }
  }
  return path + `V${bottom}Z`;
}

const headland = coastLine(124, [[331,124],[350,118],[365,118],[397,106],[411,106],[433,96],[459,102],[469,101],[502,89],[529,94],[557,85],[580,88],[632,68],[652,69],[693,56],[850,58]]);
const grass = coastLine(118, [[365,118],[383,111],[396,99],[409,98],[424,92],[442,92],[449,96],[468,94],[488,88],[509,86],[523,78],[546,81],[571,69],[601,79],[621,65],[644,65],[685,48],[850,47]]);
const shore = coastLine(127, [[357,127],[374,122],[391,122],[406,116],[429,110],[438,114],[447,112],[451,108],[478,116],[490,110],[507,106],[530,109],[558,98],[579,96],[617,92],[648,76],[670,75],[720,52],[850,62]]);
const inlet = coastLine(116, [[-285,54],[-170,58],[-131,92],[-95,82],[-68,85],[-39,94],[-20,92],[3,98],[46,99],[62,103],[76,103],[89,108],[112,110],[125,116]]);

function Cottage({x,y,flip = false,red = false}:{x:number;y:number;flip?:boolean;red?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${flip?-1:1} 1)`}>
    <path fill="var(--h-house)" d="M0 0v-10h3v-3h3v-2h2v2h3v3h12V0Z"/>
    <path fill="var(--h-shade)" d="M13 0v-10h10V0zM16-14v-5h3v5z"/>
    <path fill={red?"var(--h-roof)":"var(--h-rock)"} d="M-2-9v-2h2v-2h2v-2h2v-2h14v2h2v2h2v2h3v2H12v-2h-2v-2H8v-2H5v2H3v2H1v2Z"/>
    <path fill="var(--h-pane)" d="M5-10h2v2H5zM2-6h2v3H2zM9-6h2v3H9zM15-6h2v3h-2zM19-6h2v3h-2z"/>
    <path fill="var(--h-inky)" d="M5 0v-5h2v5z"/>
  </g>;
}

function Beacon() {
  return <g transform="translate(426 93)">
    <g className="harbor-beam">
      <path d="M-1-54 -200-89v52L-1-50Z" fill="var(--h-beam)"/>
    </g>
    <path fill="var(--h-inky)" d="M-11 0v-11h1v-11h1v-11h1v-12H8v12h1v11h1v11h1V0Z"/>
    <path fill="var(--h-house)" d="M-10 0v-11h1v-11h1v-11h1v-12H7v12h1v11h1v11h1V0Z"/>
    <path fill="var(--h-shade)" d="M4 0v-15H3v-14H2v-16h5v12h1v11h1v11h1V0Z"/>
    <path fill="var(--h-roof)" d="M-9-12v-10H9v10ZM-7-33v-9H7v9Z"/>
    <path fill="#813747" opacity=".44" d="M3-22h6v10H3ZM2-42h5v9H2Z"/>
    <path fill="var(--h-inky)" d="M-12-46h24v3h-24ZM-7-46v-12H7v12Zm-2-12v-2h2v-2h3v-2h3v-6h2v6h3v2h3v2h2v2Z"/>
    <path fill="var(--h-roof)" d="M-7-60v-2h3v-2h8v2h2v2Z"/>
    <path fill="#fff7c9" d="M-5-56h4v7h-4zm6 0h4v7H1Z"/>
    <path fill="none" stroke="var(--h-inky)" d="M-11-45v-5h22v5m-4-5v5m-14-5v5"/>
    <path fill="var(--h-pane)" d="M-3-40h3v4h-3Zm-1 11h3v4h-3zM-5-19h3v4h-3z"/>
    <path fill="var(--h-inky)" d="M-4 0v-7h1v-1h4v1h1v7Z"/>
    <path className="harbor-wink" fill="#ff8e5e" d="M-1-71h2v2h-2z"/>
    <g className="harbor-lights" fill="#ffce78">
      <circle r="12" cy="-53" opacity=".12"/>
      <circle r="8" cy="-53" opacity=".25"/>
      <path fill="#fff6ce" d="M-5-55h10v5h-10z"/>
    </g>
  </g>;
}

const cypress = "M-3 0v-9h1v-4h1v-4h2v4h1v4h1v9Z";

export function HarborVillage() {
  return <>
    <path d={inlet} fill="var(--h-inlet)"/>
    <path fill="var(--h-distant)" d="M-160 98h46v-9h4v-3h10v4h7v-3h8v-8h4v-2h4v2h4v4h13v5h11v-8h2v-8h1v8h2v8h3v9h9v-6h10v8h5v-6h11v5h8v-4h7v4h9v-8h3v-3h5v4h7v7h9v-4h5v9h18v5h26v3h-250Z"/>
    <path className="harbor-lights" opacity=".8" fill="#ffc184" d="M-105 92h2v1h-2zm12 3h3v1h-3zm13-8h2v2h-2zm12 9h2v1h-2zm6-3h1v1h-1zm13 1h1v1h-1zm6-3h1v1h-1zm17 10h2v1h-2zm19-3h3v1h-3zm21 3h2v1h-2zm5-7h2v2h-2zm4 0h2v2h-2zm8 4h2v1h-2zm18 4h2v2h-2z"/>
    <Beacon/>
    <path d={grass} fill="var(--h-grass)"/>
    <g fill="var(--h-foliage)">
      {[[389,109],[401,104],[448,99],[479,99],[487,100],[510,90],[515,86],[545,88],[551,91],[581,79],[607,84],[646,69],[652,71]].map(([x,y],i)=>
        <path key={x} d={cypress} transform={`translate(${x} ${y}) scale(1 ${.6+i%4*.25})`}/>)}
    </g>
    <Cottage x={411} y={103} flip red/>
    <Cottage x={452} y={102}/>
    <Cottage x={487} y={97} red/>
    <Cottage x={542} y={88} flip red/>
    <Cottage x={553} y={87}/>
    <Cottage x={619} y={82} flip red/>
    <path d={headland} fill="var(--h-rock)"/>
    <path fill="var(--h-foliage)" d="M368 118v-3h12v-4h11v-2h8v-4h12v-2h10v-4h14v-3h8v2h10v3h24v-3h20v-4h11v-3h11v-2h8v-2h24v-2h13v-2h21v-4h14v6h-14v3h-16v2h-10v1h-22v2h-18v4h-14v3h-18v3h-10v3h-34v-3h-17v3h-16v3h-15v4h-12v2h-9v3Z"/>
    <path d={shore} fill="var(--h-inky)"/>
    <path fill="var(--h-sea)" d="M322 123h42v1h38v2h11v2h-91zm91-3h14v1h-14zm57 6h34v2h-34zm43-2h51v1h-51z"/>
    <path fill="var(--h-foam)" d="M336 124h32v1h-32zm31-3h20v1h-20zm5 6h33v1h-33zm86 3h16v1h-16zm-42-11h8v1h-8z"/>
  </>;
}
