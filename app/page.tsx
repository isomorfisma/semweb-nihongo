"use client";

import { useState } from "react";

export default function Home() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;

    setLoading(true);
    setResult(null);

    try {
      // Nanti ini bakal nembak ke API Route yang kita bikin di Fase 5
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: query }),
      });

      const data = await res.json();
      setResult(data);
    } catch (error) {
      console.error("Error fetching data:", error);
      setResult({ error: "Gagal ngambil data dari server." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4">
      <div className="max-w-2xl w-full space-y-8">
        
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Nihongo GraphRAG</h1>
          <p className="text-gray-600">Sistem Pencarian Semantik Linguistik Jepang</p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="relative">
          <input
            type="text"
            className="w-full p-4 pr-32 text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
            placeholder="Tanya pakai bahasa gaul, misal: 'Apa huruf kanjinya air?'"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading}
            className="absolute right-2 top-2 bottom-2 bg-blue-600 text-white px-6 rounded-md hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
          >
            {loading ? "Mikir..." : "Cari"}
          </button>
        </form>

        {/* Result Container */}
        {result && (
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            {result.error ? (
              <p className="text-red-500">{result.error}</p>
            ) : (
              <div className="space-y-4">
                {/* Bagian ini bakal nampilin hasil racikan AI nanti */}
                <h3 className="text-lg font-semibold text-gray-800">Jawaban Sistem:</h3>
                <p className="text-gray-700 whitespace-pre-wrap">{result.answer}</p>
                
                {/* Debug Info (Buat ditunjukkin ke dosen) */}
                <div className="mt-4 p-4 bg-gray-100 rounded text-sm text-gray-600 font-mono overflow-x-auto">
                  <p className="font-bold mb-2">Sparql Query Executed:</p>
                  <pre>{result.sparql}</pre>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </main>
  );
}