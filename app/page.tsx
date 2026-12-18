import { Globe, GLOBE } from "@/components/Globe";
import { Plaque, Stage } from "@/components/ui";

export default function Home() {
  return (
    <Stage
      header={
        <>
          <h1 className="disp huge">Ho ho ho.</h1>
          <p className="sub">You’ll need your own link to get in.</p>
        </>
      }
      globe={<Globe id="home" seed={23} {...GLOBE.home} />}
    >
      <Plaque style={{ marginTop: 6, minHeight: 84 }}>
        <p className="eng" style={{ fontSize: 24, letterSpacing: "0.12em" }}>
          Link required
        </p>
      </Plaque>
      <div className="center stack" style={{ margin: "32px 18px 0", gap: 14 }}>
        <p style={{ fontSize: 18, lineHeight: 1.45 }}>
          The organizer sends everyone their own link. Open yours to find out who you’re buying for.
        </p>
        <p className="mut">Lost it? Scroll up in the chat, or ask the organizer to send it again. Nicely.</p>
      </div>
    </Stage>
  );
}
