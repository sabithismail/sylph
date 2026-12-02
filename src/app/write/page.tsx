import type { Metadata } from "next";
import Link from "next/link";
import Ambient from "@/components/Ambient";
import OwnWriting from "@/components/OwnWriting";
import SignInGate from "@/components/SignInGate";
import SylphIcon from "@/components/SylphIcon";

export const metadata: Metadata = {
  title: "Write in your own words · Sylph",
  description: "Write a poem, story or quote yourself, then dress it up and share it.",
};

export default function WritePage() {
  return (
    <div className="sy-sky relative min-h-dvh">
      <Ambient />
      <div className="relative mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 text-mist" aria-label="Sylph home">
            <SylphIcon size={26} glow={false} />
            <span className="text-3xl" style={{ fontFamily: "var(--font-script)", fontWeight: 700 }}>Sylph</span>
          </Link>
          <Link href="/" className="rounded-full border border-stone px-4 py-2 text-sm text-mist transition-transform duration-150 ease-out hover:-translate-y-0.5">Home</Link>
        </header>
        <SignInGate what="write your own piece">
          <OwnWriting />
        </SignInGate>
      </div>
    </div>
  );
}
