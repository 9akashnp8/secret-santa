import { Brand } from "@/components/Brand";

export default function Home() {
  return (
    <main>
      <Brand />
      <div className="card">
        <h1>Ho ho ho!</h1>
        <p>The organizer will send you your own link.</p>
        <p className="muted">Open it to see who you&rsquo;re buying a gift for.</p>
      </div>
    </main>
  );
}
