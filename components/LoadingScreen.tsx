import { Globe, GLOBE } from "./Globe";
import { Stage } from "./ui";

export function LoadingScreen() {
  return (
    <Stage globe={<Globe id="loading" seed={5} calmCount={22} {...GLOBE.slice} />}>
      <p className="mut center" role="status" style={{ marginTop: 24 }}>
        Checking the list twice…
      </p>
    </Stage>
  );
}
