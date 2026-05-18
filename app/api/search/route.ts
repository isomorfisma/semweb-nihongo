import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Inisiasi Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt kosong!" }, { status: 400 });
    }

const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });    // TAHAP 1: TEXT-TO-SPARQL
    // ==========================================
    const sparqlPrompt = `
      Lu adalah ahli Semantic Web. Tugas lu HANYA menghasilkan query SPARQL. Jangan kasih penjelasan apapun.
      
      Skema Ontologi RDF gue:
      PREFIX lex: <http://semantik.unpad.ac.id/nihongo#>
      PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
      - lex:KataJepang (Class utama kata)
        - lex:mewakiliKonsep -> Titik makna
        - lex:mengandungAksaraKanji -> Titik huruf Kanji
        - lex:mengandungAksaraKana -> Titik huruf Hiragana
        - lex:hasTransliteration -> Titik huruf Romaji
      - Titik makna punya predikat lex:hasTranslation (Bahasa Inggris literal) dan lex:partOfSpeech.
      - Titik aksara dan transliterasi punya predikat rdf:value untuk nampilin teks aslinya.
      
      Pertanyaan User: "${prompt}"
      
      Buatkan query SPARQL SELECT untuk mencari data yang relevan dengan pertanyaan user. 
      Gunakan fungsi FILTER(CONTAINS(LCASE(?variabel), "kata_kunci")) untuk pencarian teks.
      Hanya output kode SPARQL murni, tanpa markdown \`\`\`sparql.
    `;

    const resultSparql = await model.generateContent(sparqlPrompt);
    let sparqlQuery = resultSparql.response.text().trim();

    // Bersihin kalau Gemini bandel ngasih markdown ```sparql
    sparqlQuery = sparqlQuery.replace(/```sparql/gi, "").replace(/```/g, "").trim();

    // ==========================================
    // TAHAP 2: EKSEKUSI KE JENA FUSEKI
    // ==========================================
    const fusekiRes = await fetch("http://localhost:3030/nihongo/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/sparql-query",
        "Accept": "application/sparql-results+json",
      },
      body: sparqlQuery,
    });

    if (!fusekiRes.ok) {
      throw new Error(`Fuseki Error: ${fusekiRes.statusText}`);
    }

    const fusekiData = await fusekiRes.json();
    const bindings = fusekiData.results.bindings;

    // Kalau data nggak ketemu di graf
    if (bindings.length === 0) {
      return NextResponse.json({
        answer: "Sori, gue nggak nemu data itu di dalam *Knowledge Graph* N5 gue.",
        sparql: sparqlQuery
      });
    }

    // ==========================================
    // TAHAP 3: NATURAL LANGUAGE GENERATION (RAG)
    // ==========================================
    const nlgPrompt = `
      Lu adalah asisten linguistik bahasa Jepang.
      Pertanyaan awal user: "${prompt}"
      
      Gue udah query ke database Knowledge Graph dan dapet data mentah JSON ini:
      ${JSON.stringify(bindings, null, 2)}
      
      Tugas lu: Rangkai jawaban yang natural, santai, dan akurat dalam bahasa Indonesia untuk menjawab pertanyaan user berdasarkan data JSON tersebut. 
      Jangan sebutkan "Berdasarkan JSON/data", jawab langsung seolah lu yang tahu. Tampilkan Kanji, Hiragana, dan Romaji-nya dengan jelas.
    `;

    const finalResult = await model.generateContent(nlgPrompt);
    const finalAnswer = finalResult.response.text();

    // Kembalikan ke Frontend
    return NextResponse.json({
      answer: finalAnswer,
      sparql: sparqlQuery
    });

  } catch (error: any) {
    console.error("Error di API:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}