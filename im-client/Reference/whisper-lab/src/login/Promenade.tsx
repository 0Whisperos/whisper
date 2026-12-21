function Dune() {
  return (
    <svg viewBox="0 0 91 42" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="var(--h-foliage)" d="M0 1h9v4h5v8h6v-2h8v2h5v4h3v6h4v2h6v-4h9v4h4v4h8v6h4v7H0Z"/>
      <path fill="var(--h-grass)" d="M0 1h9v4h5v8h6v-2h8v2h5v4h3v3h-7v-4h-5v-2h-3v2h-8v-2H9V9H0zm39 25h7v-5h9v4h4v4h8v3h-8v-2h-6v-3h-7v3h-7Z"/>
      <path fill="var(--h-rock)" d="M0 17h10v2h5v6h5v-2h3v-4h6v2h3v6h4v3h8v5h5v-2h5v3h8v6H0Z"/>
      <path fill="var(--h-inky)" d="M0 29h5v-3h5v3h2v5h6v3h4v-6h7v3h4v4h3v3h14v1H0Z"/>
      <path fill="var(--h-sun)" d="M2 12h3v3H2zm12 7h2v2h-2zm21 9h3v3h-3zm-7-8h2v2h-2zm28 12h2v2h-2zm8 5h3v3h-3z"/>
      <path fill="var(--h-house)" d="M22 24h2v2h-2zm-6 6h2v2h-2zm31-4h2v2h-2zm-8 10h3v3h-3Z"/>
    </svg>
  );
}

export function Promenade() {
  return <div className="harbor-promenade" aria-hidden="true">
    <div className="harbor-lattice"/>
    <div className="harbor-tufts"><Dune/><Dune/></div>
  </div>;
}
