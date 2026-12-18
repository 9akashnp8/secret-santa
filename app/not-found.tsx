import { Globe, GLOBE } from "@/components/Globe";
import { Plaque, Stage } from "@/components/ui";

export default function NotFound() {
  return (
    <Stage
      header={
        <>
          <h1 className="disp" style={{ fontSize: 32 }}>
            This link melted.
          </h1>
          <p className="sub">Page not found. Nothing to shake here.</p>
        </>
      }
      globe={<Globe id="missing" seed={29} scene={false} calmCount={16} {...GLOBE.home} />}
    >
      <Plaque style={{ marginTop: 6, minHeight: 84 }}>
        <p className="eng" style={{ fontSize: 24, letterSpacing: "0.12em" }}>
          Nothing inside
        </p>
      </Plaque>
      <div className="center stack" style={{ margin: "32px 18px 0", gap: 14 }}>
        <p style={{ fontSize: 18, lineHeight: 1.45 }}>This address doesn’t lead anywhere.</p>
        <p className="mut">
          If it was your Secret Santa link, the draw may have been redone, which retires the old links. Ask the
          organizer for your new one.
        </p>
      </div>
    </Stage>
  );
}
