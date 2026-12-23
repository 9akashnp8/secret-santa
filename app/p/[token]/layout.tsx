import { SoundUnlock } from "@/components/Sound";

/** Shared by a link's pages, so sound stays unlocked from one to the next. */
export default function ParticipantLayout({ children }: LayoutProps<"/p/[token]">) {
  return (
    <>
      <SoundUnlock />
      {children}
    </>
  );
}
