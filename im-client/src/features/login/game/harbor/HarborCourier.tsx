export function HarborCourier() {
  return (
    <svg viewBox="0 0 52 48" shapeRendering="crispEdges" aria-hidden="true" className="harbor-courier" fill="#193d49">
      <g className="harbor-foot rear">
        <path d="M29 36h9v5h3v2h2v4H30Z"/>
        <path d="M32 40h4v3h4v2h-8Z" fill="#43aa92"/>
      </g>
      <g className="harbor-foot front">
        <path d="M17 36h9v6h3v2h1v3H17Z"/>
        <path d="M19 41h5v2h2v2h-7Z" fill="#7ae3b8"/>
      </g>
      <g className="log-bob">
        <path d="M16 14V9h4V5h5V2h5V0h8v2h4v2h3v5h2v6h3v2h2v9h-2v2h-4v2H37v3h3v6h-4v2h-6v2H16v-2h-5v-2H7v-3H4v-4H2v-6h4v2h3v2h5v-7h2v-5h-2v-4Z"/>
        <path fill="#3b9b86" d="M16 15v-4h6V7h5V4h4v6h-6v4h-4v5h-4v-4Z"/>
        <path fill="#76e1b1" d="M18 30v-9h3V12h3V8h4V5h3V3h6v1h4v2h2v4h2v7h3v2h2v6h-2v1h-4v2h-9v6h1v4h-5v2H17v-1h-5v-2H8v-3H6v-3h2v1h8v-2Z"/>
        <path fill="#49b599" d="M18 29v-6h4V13h2v-3h2v12h2v5h3v11h-3v2H16v-2h-4v-1h-2v-2h7v-6ZM6 30h2v1H6Z"/>
        <path fill="#b3f3cc" d="M28 7V5h4V3h5v1h3v2h-9v1H28zm-3 2h2v2h-2Z"/>
        <path fill="#fff1c3" d="M36 18h12v1h2v6h-2v1h-4v2h-9v7h1v3h-3v2h-5v-7h2v-5h2v-6h2v-2h2Z"/>
        <path fill="#eecb8b" d="M32 26h12v2h-9v2h-3ZM28 37h5v3h-5Z"/>
        <path fill="#349d89" d="M25 14h2v2h-2ZM29 10h2v2h-2ZM41 9h2v3h-2Z"/>
        <path fill="#fea17d" d="M28 19h5v2h-5Z"/>
        <g className="log-blink">
          <path d="M34 10h4v1h1v6h-1v1h-4v-1h-1v-6h1Z" fill="#112e3f"/>
          <path fill="white" d="M35 11h2v2h-2Z"/>
          <path fill="#4f7b7e" d="M35 16h2v1h-2Z"/>
        </g>
        <path d="M45 18h2v2h-2ZM34 23h2v1h5v1h-6v-1h-1Z"/>
        <g className="log-scarf-end">
          <path d="M20 21H14v-2H5v2H0v4h4v2H2v2h8v-2h7v1h3Z"/>
          <path fill="#f25f3d" d="M19 23h-6v-2H6v2H3v1h4v3h2v-2h10Z"/>
          <path fill="#ffa85b" d="M7 21h6v1H7Z"/>
        </g>
        <path d="M16 21h6v2h5v1h7v2h3v4h-3v1h-7v-2h-6v-1h-5v-2h-2v-3h2Z"/>
        <path fill="#f26946" d="M17 23h4v1h4v1h5v1h5v3h-7v-2h-6v-1h-5Z"/>
        <path fill="#ffab5a" d="M18 23h3v1h4v1h-5v-1h-2ZM31 26h4v1h-4Z"/>
        <path d="M27 28h3v3h-2v3h-5v-4h3z"/>
        <path fill="#ffb550" d="M27 29h2v1h-2v2h-2v-1h2Z"/>
        <path d="M14 29h12v1h2v10h-2v2H13v-2h-1v-9h2Z"/>
        <path fill="#cf733b" d="M14 31h12v9H14Z"/>
        <path fill="#ffb653" d="M14 31h12v4h-4v2h-4v-2h-4Z"/>
        <path fill="#fff2c1" d="M15 32h10v1h-3v1h-4v-1h-3Zm4 3h2v2h-2Z"/>
        <path d="M31 34h3v-2h4v1h2v4h-2v2h-7Z"/>
        <path fill="#71ddb1" d="M31 35h4v-1h3v2h-2v1h-5Z"/>
      </g>
    </svg>
  );
}

export function HarborObstacle() {
  return (
    <svg viewBox="0 0 21 21" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#193d49" d="M2 20v-4h2v-2h1v-4h1V6h1V2h7v4h1v4h1v4h1v2h2v4Z"/>
      <path fill="#f77747" d="M5 16v-2h1v-4h1V6h1V3h5v3h1v4h1v4h1v2h2v2H3v-2Z"/>
      <path fill="#fff1c4" d="M7 6h7v3H7Zm-1 6h9v2H6Z"/>
      <path fill="#912923" opacity=".5" d="M12 4h1v2h1v4h1v4h1v2h-3v-5h-1Z"/>
    </svg>
  );
}
