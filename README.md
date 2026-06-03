# Nihongo GraphRAG

Nihongo GraphRAG adalah aplikasi pencarian semantik kosakata bahasa Jepang berbasis Next.js, Apache Jena Fuseki, RDF/Turtle, dan LLM. Aplikasi menerima pertanyaan pengguna, membuat query SPARQL, mengambil data dari Knowledge Graph, lalu merangkai jawaban natural dalam bahasa Indonesia.

## Panduan Instalasi

### 1. Prasyarat

Pastikan perangkat sudah memiliki:

- Node.js 20 atau lebih baru
- npm
- Java JDK
- Apache Jena Fuseki
- File dataset RDF/Turtle, misalnya `dataset.ttl`
- API key Gemini pada `GEMINI_API_KEY`
- Opsional: API key OpenAI pada `OPENAI_API_KEY` sebagai fallback jika Gemini sedang penuh

```
git clone https://github.com/isomorfisma/semweb-nihongo
```


### 2. Instal dependency Next.js


Jalankan dari folder proyek:

```powershell
npm install
```

### 3. Siapkan environment

Buat atau isi file `.env`:

```env
GEMINI_API_KEY=isi_api_key_gemini
OPENAI_API_KEY=isi_api_key_openai_opsional
FUSEKI_QUERY_ENDPOINT=http://localhost:3030/nihongo/query
```

`FUSEKI_QUERY_ENDPOINT` boleh tidak diisi karena aplikasi sudah memakai nilai default `http://localhost:3030/nihongo/query`.

### 4. Jalankan Apache Jena Fuseki

Jalankan Fuseki di port `3030`, lalu buat dataset bernama:

```txt
nihongo
```

Upload file `dataset.ttl` ke dataset tersebut melalui Fuseki UI:

```txt
http://localhost:3030
```

Endpoint query yang dipakai aplikasi:

```txt
http://localhost:3030/nihongo/query
```

Untuk cek koneksi Fuseki dari PowerShell:

```powershell
$query = "ASK { ?s ?p ?o }"

Invoke-RestMethod `
  -Uri 'http://localhost:3030/nihongo/query' `
  -Method Post `
  -ContentType 'application/sparql-query' `
  -Headers @{ Accept = 'application/sparql-results+json' } `
  -Body $query
```

Jika hasilnya `true`, dataset sudah bisa diakses.

### 5. Jalankan aplikasi

```powershell
npm run dev
```

Buka aplikasi di browser:

```txt
http://localhost:3000
```

## Panduan Pengguna

1. Pastikan Fuseki aktif dan dataset `nihongo` sudah berisi data.
2. Pastikan `.env` memiliki `GEMINI_API_KEY`.
3. Jalankan Next.js dengan `npm run dev`.
4. Buka `http://localhost:3000`.
5. Ketik pertanyaan pada kolom pencarian, misalnya:

```txt
Apa bahasa Jepang untuk uang?
```

Contoh lain:

```txt
Kanji dan hiragana untuk air apa?
Bagaimana cara menulis makan dalam bahasa Jepang?
Apa kanji dari bulan?
```

Aplikasi akan menampilkan:

- Jawaban natural dari LLM
- Kanji
- Hiragana
- Romaji
- Arti
- Trace log query SPARQL

Jika data tidak ada di Knowledge Graph, aplikasi akan menampilkan pesan bahwa data tidak ditemukan.

## Contoh Hasil

<div align="left">
  <img height="500" src="./public/images/hasil.png"  />
</div>

## Script Proyek

```powershell
npm run dev
npm run build
npm run start
npm run lint
```

## Struktur Penting

- `app/page.tsx`: tampilan utama aplikasi
- `app/api/search/route.ts`: API untuk membuat SPARQL, query ke Fuseki, dan membuat jawaban natural
- `.env`: konfigurasi API key dan endpoint Fuseki
- `dataset.ttl`: dataset RDF/Turtle yang di-upload ke Fuseki
