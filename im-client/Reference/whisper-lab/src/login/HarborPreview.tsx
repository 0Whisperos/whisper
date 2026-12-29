import { asset } from "../media";
import { Harbor } from "./Harbor";
import type { HarborTheme } from "./useHarborTime";

// Match the 1120 × 720 reference capture. The captured form stays inert while
// the same live harbor used on the login screen covers the upper portion.
export function HarborPreview({ theme }: { theme: HarborTheme }) {
  return (
    <svg className="harbor-preview" aria-hidden="true" viewBox="0 0 1120 720" preserveAspectRatio="xMidYMid slice">
      <foreignObject width="1120" height="720">
        <div className="harbor-mini log-tide">
          <img src={asset(`previews/tide-login-${theme}.jpg`)} alt=""/>
          <Harbor theme={theme} preview/>
        </div>
      </foreignObject>
    </svg>
  );
}
