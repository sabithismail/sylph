"use client";

import "@fontsource/playfair-display/400.css";
import "@fontsource/lora/400.css";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "./useAuth";

type Piece = { id: string; kind: string; title: string; body: string; created_at: string };

const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

/** The private journal laid out as a printable book. Print it, or choose "Save as PDF" in the print dialog. */
export default function JournalBook() {
  const { me } = useAuth();
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    void (async () => {
      const sb = getSupabase();
      if (!sb) return setPieces([]);
      const { data } = await sb.from("journal").select("id,kind,title,body,created_at").order("created_at", { ascending: true });
      setPieces((data ?? []) as Piece[]);
    })();
  }, []);

  if (pieces === null) return <p className="text-base text-sage" role="status">Gathering your pages…</p>;
  if (pieces.length === 0) return <p className="text-lg text-mist">Your journal is empty. Keep a piece in your journal and it will appear here.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="no-print flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-full bg-moss px-6 py-3 text-base font-semibold text-[#f1f3e8] transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
        >
          Print or save as PDF
        </button>
        <span className="text-sm text-sage">In the print window, choose &ldquo;Save as PDF&rdquo; as the destination.</span>
      </div>

      <div className="book flex flex-col gap-0 rounded-2xl bg-[#f7f2e5] p-6 text-[#2b2a24] shadow-xl sm:p-12">
        <section className="book-page flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
          <h2 className="text-5xl" style={{ fontFamily: "Playfair Display, Georgia, serif" }}>My Sylph journal</h2>
          <p className="text-lg" style={{ fontFamily: "Lora, Georgia, serif" }}>
            {me?.name ? `by ${me.name}` : ""}
          </p>
          <p className="text-sm text-[#6a665a]">{pieces.length} {pieces.length === 1 ? "piece" : "pieces"}, gathered {fmt(new Date().toISOString())}</p>
        </section>
        {pieces.map((p) => (
          <article key={p.id} className="book-piece flex flex-col gap-3 border-t border-[#d9d2bd] py-10">
            {p.title && <h3 className="text-3xl" style={{ fontFamily: "Playfair Display, Georgia, serif" }}>{p.title}</h3>}
            <p
              className={`whitespace-pre-wrap leading-relaxed ${p.kind === "quote" ? "text-2xl italic" : "text-lg"}`}
              style={{ fontFamily: "Lora, Georgia, serif" }}
            >
              {p.body}
            </p>
            <p className="text-sm text-[#6a665a]">{fmt(p.created_at)}</p>
          </article>
        ))}
      </div>

      <style>{`
        @media print {
          html, body { background: #fff !important; }
          .no-print, header, nav { display: none !important; }
          .book { box-shadow: none !important; background: #fff !important; padding: 0 !important; }
          .book-page { break-after: page; min-height: 90vh; }
          .book-piece { break-inside: avoid; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  );
}
