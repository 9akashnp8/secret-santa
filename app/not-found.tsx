import { Brand } from "@/components/Brand";

export default function NotFound() {
  return (
    <main>
      <Brand />
      <div className="card">
        <h1>Page not found</h1>
        <p className="muted">
          This link doesn&rsquo;t lead anywhere. If it was your Secret Santa link, ask the organizer
          for your current one.
        </p>
      </div>
    </main>
  );
}
