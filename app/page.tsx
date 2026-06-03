"use client";
import Image from "next/image";
import { useState } from "react";

// Mendefinisikan tipe data dari BE
interface SearchResult {
  answer?: string;
  sparql?: string;
  error?: string;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: query })
      });

      const data = await res.json();
      setResult(data);
    } catch (error) {
      console.error("Error fetching data:", error);
      setResult({ error: "Gagal mengambil data dari Knowledge Graph." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center p-6 overflow-hidden bg-linear-to-br from-white via-rose-50 to-red-50 font-sans">
      <div className="absolute top-[-10%] left-[-10%] w-125 h-125 bg-red-200/50 rounded-full mix-blend-multiply filter blur-[100px] animate-pulse"></div>
      <div className="absolute top-[20%] right-[-10%] w-100 h-100 bg-rose-300/40 rounded-full mix-blend-multiply filter blur-[100px] animate-pulse delay-700"></div>

      <div className="pointer-events-none absolute inset-0 opacity-[0.06] [bg:linear-gradient(to_right,#dc2626_1px,transparent_1px),linear-gradient(to_bottom,#dc2626_1px,transparent_1px)] [bg-size:80px_80px]"></div>

      <Image
        src="/images/anime-left.png"
        alt="Decorative anime character on the left"
        width={550}
        height={574}
        priority
        aria-hidden="true"
        className="pointer-events-none absolute -left-12.5 -bottom-4.5 z-1 hidden lg:block w-70 2xl:w-90 opacity-90 drop-shadow-2xl select-none"
      />

      <Image
        src="/images/anime-right.png"
        alt="Decorative anime character on the right"
        width={480}
        height={519}
        priority
        aria-hidden="true"
        className="pointer-events-none absolute -right-5 -bottom-5 z-1 hidden lg:block w-63.75 2xl:w-82.5 opacity-90 drop-shadow-2xl select-none"
      />

      <div className="relative z-10 w-full max-w-3xl">
        <div className="text-center mb-12 relative">
          <h1 className="relative text-5xl md:text-6xl font-black text-slate-800 tracking-tight mb-2">
            Nihongo GraphRAG<span className="text-red-600">.</span>
          </h1>

          <p className="noto-jp relative text-base md:text-lg text-red-600 font-medium tracking-[0.18em] mb-4">
            日本語グラフRAG
          </p>

          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="h-px w-10 bg-red-300"></span>
            <span className="text-xs uppercase tracking-[0.35em] text-red-500 font-semibold">
              Japanese Minimalist Semantic Search
            </span>
            <span className="h-px w-10 bg-red-300"></span>
          </div>

          <p className="text-lg text-slate-600 font-medium tracking-wide max-w-2xl mx-auto">
            A semantic search prototype for Japanese linguistics powered by a
            Knowledge Graph (RDF/SPARQL) and LLM integration
          </p>
        </div>

        <div className="bg-white/70 backdrop-blur-xl border border-red-100 shadow-lg rounded-3xl p-8 mb-8">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <input
              type="text"
              className="w-full bg-white/80 border border-red-100 text-slate-800 text-lg rounded-2xl px-6 py-5 focus:outline-none focus:ring-4 focus:ring-red-500/20 focus:border-red-300 transition-all placeholder:text-slate-400 font-medium shadow-inner"
              placeholder="Ask Anything! e.g: 'What is the kanji for moon?'"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer absolute right-3 bg-red-600 text-white font-semibold px-8 py-3 rounded-xl hover:bg-red-700 disabled:bg-slate-400 transition-colors shadow-md disabled:cursor-not-allowed"
            >
              {loading ? "Synthesizing..." : "Search"}
            </button>
          </form>
        </div>

        {result && (
          <div className="bg-white/75 backdrop-blur-xl border border-red-100 shadow-2xl rounded-3xl p-8">
            {result.error ? (
              <p className="text-red-500 font-medium">{result.error}</p>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-bold tracking-widest text-red-500 uppercase mb-2">
                    Jawaban Natural (LLM)
                  </h3>
                  <p className="text-xl text-slate-800 font-medium leading-relaxed whitespace-pre-wrap">
                    {result.answer}
                  </p>
                </div>
                <div className="pt-6 border-t border-slate-200/50">
                  <h3 className="text-sm font-bold tracking-widest text-slate-400 uppercase mb-3">
                    Trace Log: SPARQL Query
                  </h3>
                  <div className="bg-slate-900/90 rounded-xl p-5 overflow-x-auto shadow-inner">
                    <pre className="text-sm text-green-400 font-mono">
                      {result.sparql}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
