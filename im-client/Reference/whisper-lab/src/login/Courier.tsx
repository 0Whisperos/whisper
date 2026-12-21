import type { Variant } from "./runner";
import { HarborCourier, HarborObstacle } from "./HarborCourier";

function PixelCourier() {
  return (
    <svg viewBox="0 0 40 40" fill="var(--log-dino)" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="var(--log-shadow)" d="M3 37h34v2H3z" opacity=".35" />
      <g className="log-stride">
        <path d="M13 31h6v5h2v2h-8zM24 31h6v5h2v2h-8z" fill="var(--log-dino-edge)" />
        <path d="M14 32h4v4h-4zM25 32h4v4h-4z" />
      </g>
      <g className="log-bob">
        <path d="M13 9h4V5h5V3h9v2h3v3h2v5h3v7h-2v2h-7v5h2v4h-3v3H12v-2H7v-2H4v-3H2v-6h3v2h3v2h5z" fill="var(--log-dino-edge)" />
        <path d="M15 10h4V7h5V5h6v2h2v3h2v5h3v4h-2v1h-8v5h2v4h-2v3H13v-2H8v-2H6v-2H4v-2h1v1h3v2h6z" />
        <path d="M28 15h9v4H27v6h-2v6h-6v-6h3v-7h4v-3z" fill="#fff0c7"/>
        <path className="log-blink" d="M26 9h3v5h-3z" fill="#192741"/>
        <path d="M27 9h1v1h-1z" fill="#fff"/>
        <path d="M32 16h2v1h-2z" fill="#26314c"/>
        <path d="M17 9h-4v3h-3v4h5v-4h2zM12 19H8v4h5z" fill="var(--log-dino-edge)" />
        <path d="M14 19h14v3H14zM8 17h7v3H8v2H2v-3h6z" fill="var(--log-scarf)" />
        <path d="M11 22h11v10H11z" fill="#354268"/>
        <path d="M12 23h9v7h-9z" fill="#f3bb5c"/>
        <path d="M12 23h9v2h-3v2h-3v-2h-3z" fill="#fff2be"/>
        <path d="M26 23h4v3h-4z" />
      </g>
    </svg>
  );
}

export function Courier({ variant }: { variant: Variant }) {
  if (variant === "tide") return <HarborCourier />;
  if (variant === "relay") return <PixelCourier />;
  return (
    <svg viewBox="0 0 120 116" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
      <g stroke="var(--log-dino-edge)" strokeWidth="3.1" fill="var(--log-dino)">
        <g className="log-stride">
          <path fill="var(--log-dino-shade)" d="M66 84h20l-1 15q10 1 9 8c0 4-19 4-23 2z" />
          <path d="M40 84h21l-2 15q10 0 10 8c0 4-21 4-25 2z" />
        </g>
        <g className="log-bob">
          <path fill="var(--log-dino-shade)" d="M33 73Q23 64 24 59t13-1Q28 45 31 41t13 1Q34 29 38 25t14 1Q48 11 54 8t13 10l-4 23Z" />
          <path d="M8 76q10 5 21 0c10-5 13-24 17-43C49 16 61 9 76 9c18 0 25 10 25 23 11 1 16 7 15 16-1 12-13 15-30 14q11 36-18 37C39 101 15 94 6 81q-3-7 2-5Z" />
          <path stroke="none" fill="var(--log-belly)" d="M101 35q14 3 13.5 13C113 59 97 62 84 60c-14 0-21 18-17 37 21-1 26-12 19-35-10-2-13-5-12-13q2-13 27-14Z" />
          <path d="M83 60c-9-1-12-4-13-8" fill="none" strokeWidth="2.5" />
          <path d="M104 42l2 1" />
          <path stroke="none" fill="var(--log-dino-edge)" d="M55 24q4-5 9-4l-1 3q-5-1-8 1Z" />
          <g className="log-blink">
            <ellipse cx="76" cy="32" rx="4.3" ry="6.4" fill="#1f3634" stroke="none" />
            <circle cx="77" cy="29" r="1.4" fill="white" stroke="none" />
          </g>
          <ellipse cx="66" cy="43" rx="6.5" ry="3.5" fill="var(--log-blush)" stroke="none" />
          <path className="log-scarf-end" d="M49 54Q34 44 22 50c-9 4-14 1-19 1l6 6-6 5c14 4 23-6 31-3l12 4z" fill="var(--log-scarf)" />
          <path d="M44 51c8 6 25 10 40 8l3 9c-13 5-34 0-46-7Z" fill="var(--log-scarf)" />
          <path d="M78 70L55 91l-7-5 23-18" fill="var(--log-bag)" />
          <g transform="rotate(10 46 82)">
            <rect x="31" y="68" width="33" height="25" rx="5" fill="var(--log-bag)" />
            <path d="M32 70h31v5l-15 8-16-8Z" fill="var(--log-flap)" strokeWidth="2.4" />
            <rect x="46" y="79" width="4" height="5" rx="1" fill="var(--log-dino-edge)" strokeWidth="1" />
          </g>
          <path d="M75 73q1 5 7 3l4-2c6-2 9 7 3 10q-12 7-19-2" />
        </g>
      </g>
    </svg>
  );
}

export function Obstacle({ variant }: { variant: Variant }) {
  if (variant === "tide") return <HarborObstacle />;
  if (variant === "relay") return (
    <svg viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M3 3h26v29H3z" fill="var(--log-dino-edge)" />
      <path d="M5 5h22v24H5z" fill="#ed7957"/>
      <path d="M5 13h22v4H5zM9 9h4v4H9zM19 17h4v4h-4z" fill="#ffcc87"/>
    </svg>
  );
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true" stroke="var(--log-dino-edge)" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M9 40V7l6-4h12l6 4v33Z" fill="var(--log-flap)" />
      <path d="M9 18l24-8v10l-24 8zM9 37l24-8v10H9z" fill="var(--log-scarf)"/>
    </svg>
  );
}
