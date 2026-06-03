import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash"
];
const GEMINI_MODELS = (
  process.env.GEMINI_MODELS ?? DEFAULT_GEMINI_MODELS.join(",")
)
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
const FUSEKI_QUERY_ENDPOINT =
  process.env.FUSEKI_QUERY_ENDPOINT ?? "http://localhost:3030/nihongo/query";
const MAX_AI_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 700;

type GenerateTextOptions = {
  temperature?: number;
};

type GenerateTextResult = {
  model: string;
  provider: "gemini" | "openai";
  text: string;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function getStatusCode(error: unknown) {
  const message = getErrorMessage(error);
  const statusMatch =
    message.match(/\[(\d{3})\s/) ??
    message.match(/status(?: code)?:?\s*(\d{3})/i);

  return statusMatch ? Number(statusMatch[1]) : undefined;
}

function isRetryableAiError(error: unknown) {
  const statusCode = getStatusCode(error);

  if (!statusCode) {
    return true;
  }

  return [408, 429, 500, 502, 503, 504].includes(statusCode);
}

async function withRetry<T>(operation: () => Promise<T>) {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_AI_RETRIES; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt === MAX_AI_RETRIES || !isRetryableAiError(error)) {
        throw error;
      }

      await sleep(BASE_RETRY_DELAY_MS * 2 ** attempt);
    }
  }

  throw lastError;
}

async function generateWithGemini(
  prompt: string,
  { temperature = 0.2 }: GenerateTextOptions = {}
): Promise<GenerateTextResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown;

  for (const modelName of GEMINI_MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await withRetry(() =>
        model.generateContent({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature }
        })
      );

      return {
        model: modelName,
        provider: "gemini",
        text: result.response.text().trim()
      };
    } catch (error) {
      lastError = error;
      console.warn(`Gemini model ${modelName} gagal:`, getErrorMessage(error));

      if (!isRetryableAiError(error) && getStatusCode(error) !== 404) {
        break;
      }
    }
  }

  throw lastError;
}

async function generateWithOpenAI(
  prompt: string,
  { temperature = 0.2 }: GenerateTextOptions = {}
): Promise<GenerateTextResult | null> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const openai = new OpenAI({ apiKey });
  const result = await withRetry(() =>
    openai.responses.create({
      model: OPENAI_MODEL,
      input: prompt,
      temperature
    })
  );

  return {
    model: OPENAI_MODEL,
    provider: "openai",
    text: result.output_text.trim()
  };
}

async function generateText(
  prompt: string,
  options?: GenerateTextOptions
): Promise<GenerateTextResult> {
  const errors: string[] = [];

  try {
    const geminiResult = await generateWithGemini(prompt, options);

    if (geminiResult) {
      return geminiResult;
    }
  } catch (error) {
    errors.push(`Gemini: ${getErrorMessage(error)}`);
  }

  try {
    const openaiResult = await generateWithOpenAI(prompt, options);

    if (openaiResult) {
      return openaiResult;
    }
  } catch (error) {
    errors.push(`OpenAI: ${getErrorMessage(error)}`);
  }

  console.error("Semua provider AI gagal:", errors);

  throw new Error(
    "Layanan AI sedang sibuk atau tidak tersedia. Coba lagi sebentar, atau tambahkan OPENAI_API_KEY sebagai fallback."
  );
}

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt kosong!" }, { status: 400 });
    }

    const sparqlPrompt = `
      Tugas Anda hanya menghasilkan query SPARQL murni tanpa penjelasan atau format markdown.
      
      Ontologi RDF:
      PREFIX lex: <http://semantik.unpad.ac.id/nihongo#>
      PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
      - lex:KataJepang (Class utama)
        - lex:mewakiliKonsep -> (Makna)
        - lex:mengandungAksaraKanji -> (Kanji)
        - lex:mengandungAksaraKana -> (Hiragana)
        - lex:hasTransliteration -> (Romaji)
      - Makna memiliki lex:hasTranslation (string Literal B. Inggris) dan lex:partOfSpeech.
      - Aksara dan transliterasi memiliki rdf:value untuk teks asli.
      
      ATURAN KRUSIAL:
      Data terjemahan di dalam database menggunakan Bahasa Inggris (misal: "money"@en, "fire"@en).
      Jika user bertanya dalam Bahasa Indonesia, Anda WAJIB menerjemahkan kata kuncinya ke Bahasa Inggris terlebih dahulu di dalam fungsi FILTER.
      Contoh: Jika ditanya "air", gunakan FILTER(CONTAINS(LCASE(STR(?translation)), "water"))
      
      Pertanyaan User: "${prompt}"
      
      Buat query SPARQL SELECT untuk mencari (kanji, kana, romaji, translation) dari kata yang ditanyakan user.
    `;

    const resultSparql = await generateText(sparqlPrompt, { temperature: 0 });
    let sparqlQuery = resultSparql.text;

    // Membersihkan tag markdown jika ada
    sparqlQuery = sparqlQuery
      .replace(/```sparql/gi, "")
      .replace(/```/g, "")
      .trim();

    // Fetch ke endpoint Fuseki
    const fusekiRes = await fetch(FUSEKI_QUERY_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/sparql-query",
        Accept: "application/sparql-results+json"
      },
      body: sparqlQuery
    });

    if (!fusekiRes.ok) {
      throw new Error(`Fuseki Error: ${fusekiRes.statusText}`);
    }

    const fusekiData = await fusekiRes.json();
    const bindings = fusekiData.results.bindings;

    if (bindings.length === 0) {
      return NextResponse.json({
        answer:
          "Maaf, informasi tersebut belum tersedia di dalam Knowledge Graph N5 kami.",
        sparql: sparqlQuery
      });
    }

    const nlgPrompt = `
      Anda adalah asisten linguistik bahasa Jepang yang santai.
      Pertanyaan awal user: "${prompt}"
      
      Data dari Knowledge Graph (JSON):
      ${JSON.stringify(bindings)}
      
      Rangkai jawaban natural dalam bahasa Indonesia berdasarkan data di atas. 
      Tampilkan Kanji, Hiragana, Romaji, dan artinya dengan jelas. Jawab secara langsung tanpa menyebutkan "berdasarkan JSON/data".
    `;

    const finalResult = await generateText(nlgPrompt);

    return NextResponse.json({
      answer: finalResult.text,
      model: finalResult.model,
      provider: finalResult.provider,
      sparql: sparqlQuery
    });
  } catch (error) {
    console.error("API Error:", error);

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan internal server.";

    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
