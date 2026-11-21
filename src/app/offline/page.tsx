import type { Metadata } from "next";
import Ambient from "@/components/Ambient";
import SylphIcon from "@/components/SylphIcon";

export const metadata: Metadata = { title: "Offline · Sylph", robots: { index: false } };

export default function OfflinePage() {
  return (
    <div className="sy-sky relative flex min-h-dvh items-center justify-center px-6">
      <Ambient />
      <div className="relative flex max-w-md flex-col items-center gap-5 text-center">
        <SylphIcon size={56} />
        <h1 className="text-4xl text-mist" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>The garden is resting</h1>
        <p className="text-xl leading-relaxed text-mist" style={{ fontFamily: "var(--font-hand)", fontWeight: 500 }}>
          You&apos;re offline right now. Sylph needs the internet to write with you. Reconnect and the garden will open again.
        </p>
        <p className="text-sm text-sage">Tip: you can still jot your story in your notes app and paste it in later.</p>
      </div>
    </div>
  );
}
