import { useId, type CSSProperties } from "react";
import { coastLine, HarborVillage } from "./HarborVillage";
import "./harbor-art.css";

const mountains = coastLine(110, [[-280,36],[-206,46],[-157,43],[-144,48],[-82,33],[-63,41],[-31,40],[15,60],[30,58],[68,77],[79,74],[96,82],[143,93],[154,91],[211,104],[270,100],[320,91],[335,92],[374,80],[386,81],[406,77],[430,79],[476,65],[490,66],[514,61],[539,67],[566,65],[599,55],[607,56],[669,40],[696,43],[754,42],[810,52],[850,36]],4);
const hills = coastLine(110,[[-280,35],[-200,56],[-168,53],[-141,68],[-112,57],[-73,60],[-52,66],[-25,67],[12,80],[23,79],[54,86],[83,88],[101,94],[133,96],[159,106],[198,108],[264,106],[296,101],[313,102],[354,91],[371,94],[395,88],[426,90],[444,81],[457,84],[496,73],[510,74],[548,63],[570,67],[588,64],[602,57],[630,59],[674,49],[701,49],[739,56],[780,50],[822,60],[850,35]]);
const clouds = "M0 0h9v-3h9v-3h6v-4h6v-2h9v2h4v-6h4v-4h5v-4h6v-2h10v2h6v3h4v5h3v6h8v-2h7v2h6v4h7v3h15v3H0Zm45 4h38v2H45zm49 0h17v1H94z";
const whitecaps = Array.from({length:180},(_,i)=>`M${(i*617)%1010-215} ${111+(i*i*47+i*5)%47}h${1+(i*31)%14}v1h-${1+(i*31)%14}Z`).join("");
const reflections = Array.from({length:42},(_,i)=>`M${(i*59)%43-23} ${111+(i*73)%42}h${3+(i*13)%17}v1h-${3+(i*13)%17}Z`).join("");
const stars = Array.from({length:120},(_,i)=>`M${(i*629)%1012-235} ${(i*5477+i*i*4351)%121-36}h1v1h-1z`).join("");
const sun = "M-7-22h14v2h5v2h3v3h3v3h2v5h2V7h-2v5h-2v3h-3v3h-3v2H7v2H-7v-2h-5v-2h-3v-3h-3v-3h-2V7h-2V-7h2v-5h2v-3h3v-3h3v-2h5Z";
const gull = "M0 0h4v1h2v2h1V1h2v-2h5v1h-4v2H8v2H5V2H3V1H0Z";

function Yacht({x,y,small=false}:{x:number;y:number;small?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${small?0.58:1})`}>
    <path fill="var(--h-foam)" d="M-3 2h23v1H-3Zm5 3h10v1H2Z"/>
    <path fill="var(--h-inky)" d="M-1-3H18v1h-2v2H1v-1h-2zM9-22h1v19H9z"/>
    <path fill="var(--h-house)" d="M-1-5v-2h2v-3h2v-3h2v-3h2v-3h1v14z"/>
    <path fill="var(--h-roof)" d="M11-16h1v3h2v3h2v3h1v2h-6zm-1-6h5v1h-2v1h-3z"/>
  </g>;
}

function Sky() {
  return <>
    <g className="harbor-lights" fill="#fff4ce">
      <path d={stars} opacity=".68"/>
      <path className="harbor-wink" d="M139 6h1v2h2v1h-2v2h-1V9h-2V8h2zm150 38h1v2h2v1h-2v2h-1v-2h-2v-1h2zm245-32h1v1h1v1h-1v1h-1v-1h-1v-1h1zM-29 26h1v1h2v1h-2v2h-1v-2h-2v-1h2z"/>
    </g>
    <g transform="translate(202 45)">
      <g className="harbor-sun">
        <path fill="#ffefb0" opacity=".24" transform="scale(1.27)" d={sun}/>
        <path fill="var(--h-sun)" d={sun}/>
      </g>
    </g>
    <g transform="translate(280 27)">
      <g className="harbor-moon">
        <path fill="#fff2ba" opacity=".11" transform="scale(.96)" d={sun}/>
        <path fill="#fff4cf" transform="scale(.72)" d={sun}/>
        <path fill="#ede0bd" d="M-9-5h4v3h-4zM3 6h4v3H3zm-12 1h6v3h-4V9h-2zM7-5h2v2H7Z"/>
      </g>
    </g>
    <g fill="var(--h-cloud)" className="harbor-cloud">
      <path d={clouds} transform="translate(-177 48) scale(1.3)"/>
      <path d={clouds} transform="translate(22 51) scale(1.04)"/>
      <path d={clouds} transform="translate(123 58) scale(.77 .54)"/>
      <path d={clouds} transform="translate(317 31) scale(.62 .51)"/>
      <path d={clouds} transform="translate(473 45) scale(1.2)"/>
      <path d={clouds} transform="translate(599 39) scale(.81)"/>
      <path d="M-121 14h51v1h-51zm171 0h19v1H50zm11-3h38v1H61zm108 57h39v1h-39zm52-4h44v2h-44zm13 4h15v1h-15zm194-58h44v1h-44zm24-3h38v1h-38zm-170 48h53v2h-53zm32-3h39v1h-39zm36 5h15v1h-15z"/>
    </g>
    <g className="harbor-gulls" fill="var(--h-bird)">
      <path d={gull} transform="translate(270 39) scale(1.15)"/>
      <path d={gull} transform="translate(291 31) scale(.84)"/>
      <path d={gull} transform="translate(313 40) scale(.6)"/>
      <path d={gull} transform="translate(254 51) scale(.6)"/>
    </g>
  </>;
}

export function Coast() {
  const id = useId();
  return (
    <svg className="log-view harbor-art" viewBox="-270 -34 1100 194" preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges" aria-hidden="true" style={{"--h-beam":`url(#${id}beam)`} as CSSProperties}>
      <defs>
        <linearGradient id={id+"beam"}>
          <stop stopColor="#ffd588" stopOpacity="0"/><stop offset="1" stopColor="#ffe3a3" stopOpacity=".7"/>
        </linearGradient>
        <linearGradient id={id+"water"} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--h-sea)"/><stop offset="1" stopColor="var(--h-tide)"/>
        </linearGradient>
      </defs>
      <Sky/>
      {/* Each ridge spans 1130 scene units. Identical neighbouring tiles meet
          under the clipping edge, including on long runs and at large widths. */}
      <g className="harbor-ridge far" fill="var(--h-far)">
        <path id={id+"far"} d={mountains}/>
        <use href={`#${id}far`} x="1130"/>
      </g>
      <g className="harbor-ridge near" fill="var(--h-mid)">
        <path id={id+"near"} d={hills}/>
        <use href={`#${id}near`} x="1130"/>
      </g>
      <path fill={`url(#${id}water)`} d="M-275 109H835v54H-275Z"/>
      <path fill="var(--h-foam)" opacity=".5" d="M-275 109H835v1H-275Z"/>
      <g fill="var(--h-foam)">
        <path className="harbor-waves" opacity=".53" d={whitecaps}/>
        <path className="harbor-waves" transform="translate(47 2)" opacity=".38" d={whitecaps}/>
        <path className="harbor-ripple" fill="var(--h-glint)" d={reflections}/>
        <path className="harbor-lights" transform="translate(423 18) scale(.52 1)" fill="#ffe3a2" d={reflections}/>
      </g>
      <HarborVillage/>
      <g className="harbor-yachts"><Yacht x={286} y={130}/><Yacht x={242} y={117} small/><Yacht x={-18} y={125} small/></g>
    </svg>
  );
}
