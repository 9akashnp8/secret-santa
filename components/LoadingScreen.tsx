import { FitGlobe } from "./Globe";
import { Stage } from "./ui";

export function LoadingScreen() {
  return (
    <Stage globe={<FitGlobe id="loading" seed={5} calmCount={22} size="crest" />}>
      <p className="mut center" role="status" style={{ marginTop: 24 }}>
        Checking the list twice…
      </p>
    </Stage>
  );
}
