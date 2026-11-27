export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface PublicQuestion {
  id: number;
  topic: string;
  prompt: string;
  diagramUrl?: string;
  options: { key: OptionKey; text: string }[];
}

export interface ServerAnswerKey {
  id: number;
  topic: string;
  correctOption: OptionKey;
  explanation: string;
}

export const PUBLIC_QUESTIONS: PublicQuestion[] = [
  {
    id: 1,
    topic: 'Relasi dan Fungsi',
    prompt:
      'Relasi dari $A = \\{1, 2, 3\\}$ dan $B = \\{a, b, c\\}$ dinyatakan oleh pasangan $\\{(1, a), (2, b), (2, c)\\}$. Pernyataan yang benar adalah ....',
    options: [
      { key: 'A', text: 'Relasi tersebut merupakan fungsi karena semua anggota $A$ berpasangan.' },
      { key: 'B', text: 'Relasi tersebut bukan fungsi karena anggota $2$ memiliki dua pasangan.' },
      { key: 'C', text: 'Relasi tersebut merupakan fungsi karena anggota $B$ berbeda.' },
      { key: 'D', text: 'Relasi tersebut bukan fungsi karena anggota $c$ tidak memiliki pasangan.' },
      { key: 'E', text: 'Relasi tersebut merupakan fungsi karena domain dan kodomain sama banyak.' },
    ],
  },
  {
    id: 2,
    topic: 'Relasi dan Fungsi',
    prompt: 'Perhatikan diagram panah berikut! Range fungsi tersebut adalah ....',
    diagramUrl: '/assets/diagrams/soal_2.png',
    options: [
      { key: 'A', text: '$\\{2, 4, 6\\}$' },
      { key: 'B', text: '$\\{2, 4, 6, 8, 10\\}$' },
      { key: 'C', text: '$\\{1, 2, 3, 4\\}$' },
      { key: 'D', text: '$\\{4, 6, 8\\}$' },
      { key: 'E', text: '$\\{1, 2, 3, 4, 6\\}$' },
    ],
  },
  {
    id: 3,
    topic: 'Aljabar Fungsi',
    prompt: 'Jika $f(x) = 3x^2 + 2x - 1$ dan $g(x) = x^2 - 2x + 4$, maka $(f - g)(x) = \\dots$',
    options: [
      { key: 'A', text: '$2x^2 + 4x - 5$' },
      { key: 'B', text: '$2x^2 - 4x + 3$' },
      { key: 'C', text: '$4x^2 + 2x + 3$' },
      { key: 'D', text: '$2x^2 + 2x - 5$' },
      { key: 'E', text: '$3x^2 - 4x + 3$' },
    ],
  },
  {
    id: 4,
    topic: 'Komposisi Fungsi',
    prompt: 'Diketahui $f(x) = x - 3$ dan $g(x) = x + 5$. Hasil $(f \\circ g)(x)$ adalah ....',
    options: [
      { key: 'A', text: '$x + 2$' },
      { key: 'B', text: '$x + 8$' },
      { key: 'C', text: '$x - 8$' },
      { key: 'D', text: '$x^2 + 2x - 15$' },
      { key: 'E', text: '$2x + 2$' },
    ],
  },
  {
    id: 5,
    topic: 'Aljabar Fungsi',
    prompt: 'Jika $f(x) = x^2 - 16$ dan $g(x) = x - 4$, maka $\\left(\\dfrac{f}{g}\\right)(x)$ untuk nilai $x$ yang diperbolehkan adalah ....',
    options: [
      { key: 'A', text: '$x + 4,\\; x \\neq 4$' },
      { key: 'B', text: '$x - 4,\\; x \\neq -4$' },
      { key: 'C', text: '$x + 4,\\; x \\neq -4$' },
      { key: 'D', text: '$x^2 + x + 4,\\; x \\neq 4$' },
      { key: 'E', text: '$x + 4$ untuk semua' },
    ],
  },
  {
    id: 6,
    topic: 'Komposisi Fungsi',
    prompt: 'Diketahui $f(x) = 2x + 3$ dan $g(x) = x^2 - 1$. Rumus $(f \\circ g)(x)$ adalah ....',
    options: [
      { key: 'A', text: '$2x^2 + 1$' },
      { key: 'B', text: '$2x^2 - 1$' },
      { key: 'C', text: '$x^2 + 2$' },
      { key: 'D', text: '$2x^2 + 3$' },
      { key: 'E', text: '$x^2 - 2$' },
    ],
  },
  {
    id: 7,
    topic: 'Komposisi Fungsi',
    prompt: 'Jika $f(x) = 3 - x$ dan $g(x) = 2x + 1$, nilai $(g \\circ f)(2)$ adalah ....',
    options: [
      { key: 'A', text: '$1$' },
      { key: 'B', text: '$2$' },
      { key: 'C', text: '$3$' },
      { key: 'D', text: '$4$' },
      { key: 'E', text: '$5$' },
    ],
  },
  {
    id: 8,
    topic: 'Komposisi Fungsi',
    prompt:
      'Sebuah usaha daur ulang mengolah botol plastik bekas melalui dua tahap. Tahap pertama membersihkan botol dengan fungsi $f(x) = 2x + 1$. Tahap kedua mencacah plastik dengan fungsi $g(x) = x^2$. Jika berat awal botol plastik $3\\text{ kg}$, hasil akhir setelah kedua tahap adalah .... kg.',
    options: [
      { key: 'A', text: '$25$' },
      { key: 'B', text: '$36$' },
      { key: 'C', text: '$49$' },
      { key: 'D', text: '$64$' },
      { key: 'E', text: '$81$' },
    ],
  },
  {
    id: 9,
    topic: 'Komposisi Fungsi',
    prompt:
      'Dalam suatu sistem, data $x$ diproses oleh fungsi $g(x) = x + 1$, kemudian oleh fungsi $f$ sehingga $(f \\circ g)(x) = \\dfrac{3x + 2}{x - 2}$, untuk $x \\neq 2$. Bentuk fungsi $f(x)$ adalah ....',
    options: [
      { key: 'A', text: '$\\dfrac{3x - 1}{x - 3}$' },
      { key: 'B', text: '$\\dfrac{3x + 5}{x - 1}$' },
      { key: 'C', text: '$\\dfrac{3x + 2}{x - 2}$' },
      { key: 'D', text: '$\\dfrac{3x - 4}{x - 3}$' },
      { key: 'E', text: '$\\dfrac{3x + 8}{x - 4}$' },
    ],
  },
  {
    id: 10,
    topic: 'Sifat Fungsi',
    prompt: 'Perhatikan diagram panah berikut! Diagram tersebut menunjukkan fungsi yang ....',
    diagramUrl: '/assets/diagrams/soal_10.png',
    options: [
      { key: 'A', text: 'Tidak injektif dan tidak surjektif' },
      { key: 'B', text: 'Injektif saja, bukan surjektif' },
      { key: 'C', text: 'Surjektif saja, bukan injektif' },
      { key: 'D', text: 'Bijektif' },
      { key: 'E', text: 'Bukan fungsi' },
    ],
  },
  {
    id: 11,
    topic: 'Invers Fungsi',
    prompt: 'Jika $f(x) = \\dfrac{3x - 2}{x + 4},\\; x \\neq -4$, maka invers fungsi tersebut adalah ....',
    options: [
      { key: 'A', text: '$\\dfrac{4x + 2}{3 - x},\\; x \\neq 3$' },
      { key: 'B', text: '$\\dfrac{4x - 2}{x - 3},\\; x \\neq 3$' },
      { key: 'C', text: '$\\dfrac{3x + 2}{4 - x},\\; x \\neq 4$' },
      { key: 'D', text: '$\\dfrac{x + 4}{3x - 2}$' },
      { key: 'E', text: '$\\dfrac{2x - 3}{x + 4}$' },
    ],
  },
  {
    id: 12,
    topic: 'Komposisi Fungsi',
    prompt:
      'Seorang petani menjalankan program penghijauan dengan menanam pohon di lahan seluas $f(x) = 2x - 3$ hektar, dengan $x$ adalah jumlah kelompok penanam. Setelah perluasan, luas lahan menjadi $g(f(x)) = 3f(x) + 5$ hektar. Jika terbentuk $4$ kelompok, luas lahan setelah perluasan adalah ... hektar.',
    options: [
      { key: 'A', text: '$23$' },
      { key: 'B', text: '$27$' },
      { key: 'C', text: '$20$' },
      { key: 'D', text: '$31$' },
      { key: 'E', text: '$33$' },
    ],
  },
  {
    id: 13,
    topic: 'Domain Fungsi',
    prompt: 'Domain fungsi $h(x) = \\dfrac{2}{x - 7}$ adalah ....',
    options: [
      { key: 'A', text: 'Semua bilangan real' },
      { key: 'B', text: '$x > 7$' },
      { key: 'C', text: '$x < 7$' },
      { key: 'D', text: 'Semua bilangan real kecuali $x = 7$' },
      { key: 'E', text: '$x \\neq -7$' },
    ],
  },
  {
    id: 14,
    topic: 'Komposisi Fungsi',
    prompt: 'Diketahui $f(x) = 4x - 1$ dan $(f \\circ g)(x) = 8x + 7$. Fungsi $g(x)$ adalah ....',
    options: [
      { key: 'A', text: '$2x + 2$' },
      { key: 'B', text: '$2x - 2$' },
      { key: 'C', text: '$2x + 4$' },
      { key: 'D', text: '$4x - 2$' },
      { key: 'E', text: '$4x + 4$' },
    ],
  },
  {
    id: 15,
    topic: 'Komposisi Fungsi',
    prompt: 'Jika diketahui $g(x) = x - 5$ dan $(f \\circ g)(x) = x^2 - 6x + 5$, rumus fungsi $f$ adalah ....',
    options: [
      { key: 'A', text: '$x^2 - 1$' },
      { key: 'B', text: '$x^2 + 5$' },
      { key: 'C', text: '$x^2 + 4x$' },
      { key: 'D', text: '$x^2 - 10x + 25$' },
      { key: 'E', text: '$x^2 + 6x + 5$' },
    ],
  },
  {
    id: 16,
    topic: 'Unsur-Unsur Lingkaran',
    prompt: 'Perhatikan gambar berikut. Pernyataan yang benar tentang gambar tersebut adalah ....',
    diagramUrl: '/assets/diagrams/soal_16.png',
    options: [
      { key: 'A', text: '$AB$ adalah tali busur' },
      { key: 'B', text: '$CD$ adalah diameter' },
      { key: 'C', text: '$AB$ adalah diameter lingkaran' },
      { key: 'D', text: '$OD$ adalah jari-jari' },
      { key: 'E', text: '$CD$ adalah busur lingkaran' },
    ],
  },
  {
    id: 17,
    topic: 'Unsur-Unsur Lingkaran',
    prompt: 'Perhatikan gambar berikut. Daerah yang diarsir pada gambar tersebut disebut ....',
    diagramUrl: '/assets/diagrams/soal_17.png',
    options: [
      { key: 'A', text: 'Tembereng' },
      { key: 'B', text: 'Juring' },
      { key: 'C', text: 'Apotema' },
      { key: 'D', text: 'Diameter' },
      { key: 'E', text: 'Garis singgung' },
    ],
  },
  {
    id: 18,
    topic: 'Panjang Busur',
    prompt:
      'Sebuah roda sepeda memiliki jari-jari $35\\text{ cm}$. Jika roda berputar dengan sudut pusat $72^\\circ$, maka panjang busur yang ditempuh titik pada tepi roda adalah ... cm. $\\left(\\pi = \\dfrac{22}{7}\\right)$',
    options: [
      { key: 'A', text: '$22$' },
      { key: 'B', text: '$44$' },
      { key: 'C', text: '$66$' },
      { key: 'D', text: '$88$' },
      { key: 'E', text: '$110$' },
    ],
  },
  {
    id: 19,
    topic: 'Luas Juring',
    prompt:
      'Sebuah juring lingkaran memiliki jari-jari $21\\text{ cm}$ dan sudut pusat $120^\\circ$. Luas juring tersebut $\\left(\\pi = \\dfrac{22}{7}\\right)$ adalah ... $\\text{cm}^2$.',
    options: [
      { key: 'A', text: '$462$' },
      { key: 'B', text: '$396$' },
      { key: 'C', text: '$352$' },
      { key: 'D', text: '$308$' },
      { key: 'E', text: '$264$' },
    ],
  },
  {
    id: 20,
    topic: 'Sudut Pusat dan Sudut Keliling',
    prompt: 'Perhatikan gambar berikut. Besar $\\angle ACB$ adalah ....',
    diagramUrl: '/assets/diagrams/soal_20.png',
    options: [
      { key: 'A', text: '$30^\\circ$' },
      { key: 'B', text: '$45^\\circ$' },
      { key: 'C', text: '$75^\\circ$' },
      { key: 'D', text: '$105^\\circ$' },
      { key: 'E', text: '$120^\\circ$' },
    ],
  },
  {
    id: 21,
    topic: 'Sudut Pusat dan Sudut Keliling',
    prompt: 'Perhatikan gambar berikut. Hasil dari $\\angle KLN + \\angle KMN$ adalah ...',
    diagramUrl: '/assets/diagrams/soal_21.png',
    options: [
      { key: 'A', text: '$112^\\circ$' },
      { key: 'B', text: '$122^\\circ$' },
      { key: 'C', text: '$132^\\circ$' },
      { key: 'D', text: '$142^\\circ$' },
      { key: 'E', text: '$96^\\circ$' },
    ],
  },
  {
    id: 22,
    topic: 'Sudut pada Lingkaran',
    prompt: 'Perhatikan gambar berikut. Besar $\\angle TRU$ adalah ...',
    diagramUrl: '/assets/diagrams/soal_22.png',
    options: [
      { key: 'A', text: '$34^\\circ$' },
      { key: 'B', text: '$75^\\circ$' },
      { key: 'C', text: '$97^\\circ$' },
      { key: 'D', text: '$114^\\circ$' },
      { key: 'E', text: '$123^\\circ$' },
    ],
  },
  {
    id: 23,
    topic: 'Sudut pada Lingkaran',
    prompt: 'Perhatikan gambar berikut. Besar $\\angle QST$ adalah ...',
    diagramUrl: '/assets/diagrams/soal_23.png',
    options: [
      { key: 'A', text: '$38^\\circ$' },
      { key: 'B', text: '$42^\\circ$' },
      { key: 'C', text: '$50^\\circ$' },
      { key: 'D', text: '$62^\\circ$' },
      { key: 'E', text: '$30^\\circ$' },
    ],
  },
  {
    id: 24,
    topic: 'Garis Singgung Lingkaran',
    prompt:
      'Perhatikan gambar berikut. Pada titik singgung $Q$, jari-jari $PQ$ dan garis singgung $m$ memenuhi hubungan ...',
    diagramUrl: '/assets/diagrams/soal_24.png',
    options: [
      { key: 'A', text: '$PQ$ sejajar $m$' },
      { key: 'B', text: '$PQ$ tegak lurus $m$' },
      { key: 'C', text: '$PQ$ sama dengan $m$' },
      { key: 'D', text: '$PQ$ membentuk sudut $60^\\circ$ dengan $m$' },
      { key: 'E', text: '$PQ$ selalu memotong $m$ di dua titik' },
    ],
  },
  {
    id: 25,
    topic: 'Keliling Lingkaran',
    prompt:
      'Roda sepeda berjari-jari $28\\text{ cm}$ berputar $150$ kali tanpa selip. Jarak yang ditempuh $\\left(\\pi = \\dfrac{22}{7}\\right)$ adalah ...',
    options: [
      { key: 'A', text: '$132\\text{ m}$' },
      { key: 'B', text: '$198\\text{ m}$' },
      { key: 'C', text: '$264\\text{ m}$' },
      { key: 'D', text: '$420\\text{ m}$' },
      { key: 'E', text: '$660\\text{ m}$' },
    ],
  },
  {
    id: 26,
    topic: 'Segi Empat Tali Busur',
    prompt: 'Perhatikan gambar berikut. Besar $\\angle M$ adalah ...',
    diagramUrl: '/assets/diagrams/soal_26.png',
    options: [
      { key: 'A', text: '$84^\\circ$' },
      { key: 'B', text: '$96^\\circ$' },
      { key: 'C', text: '$108^\\circ$' },
      { key: 'D', text: '$116^\\circ$' },
      { key: 'E', text: '$144^\\circ$' },
    ],
  },
  {
    id: 27,
    topic: 'Panjang Busur',
    prompt:
      'Sebuah taman berbentuk lingkaran memiliki jari-jari $28\\text{ m}$. Sebagian tepi taman akan dipasang lampu mengikuti busur dengan sudut pusat $45^\\circ$. Jika $\\pi = \\dfrac{22}{7}$, panjang bagian tepi yang dipasangi lampu adalah ....',
    options: [
      { key: 'A', text: '$11\\text{ m}$' },
      { key: 'B', text: '$22\\text{ m}$' },
      { key: 'C', text: '$33\\text{ m}$' },
      { key: 'D', text: '$44\\text{ m}$' },
      { key: 'E', text: '$55\\text{ m}$' },
    ],
  },
  {
    id: 28,
    topic: 'Tali Busur dan Apotema',
    prompt:
      'Sebuah kolam berbentuk lingkaran memiliki jari-jari $17\\text{ cm}$. Jarak titik pusat kolam ke sebuah tali busur adalah $8\\text{ cm}$. Panjang tali busur tersebut adalah ....',
    options: [
      { key: 'A', text: '$15\\text{ cm}$' },
      { key: 'B', text: '$24\\text{ cm}$' },
      { key: 'C', text: '$30\\text{ cm}$' },
      { key: 'D', text: '$32\\text{ cm}$' },
      { key: 'E', text: '$34\\text{ cm}$' },
    ],
  },
  {
    id: 29,
    topic: 'Penerapan Teorema Lingkaran',
    prompt:
      'Sebuah toko tanaman menyusun $10$ pot berbentuk tabung dengan alas lingkaran dalam susunan segitiga seperti gambar. Diameter alas setiap pot adalah $14\\text{ cm}$ dan setiap pot saling bersinggungan. Agar mudah dipindahkan, susunan pot diikat menggunakan pita yang melingkari bagian terluar dengan kencang. Jika $\\pi = \\dfrac{22}{7}$, panjang minimum pita yang diperlukan adalah ....',
    diagramUrl: '/assets/diagrams/soal_29.png',
    options: [
      { key: 'A', text: '$140\\text{ cm}$' },
      { key: 'B', text: '$154\\text{ cm}$' },
      { key: 'C', text: '$160\\text{ cm}$' },
      { key: 'D', text: '$170\\text{ cm}$' },
      { key: 'E', text: '$182\\text{ cm}$' },
    ],
  },
  {
    id: 30,
    topic: 'Segi Empat Tali Busur',
    prompt:
      'Sebuah segi empat $PQRS$ terletak di dalam lingkaran dan keempat titik sudutnya berada pada keliling lingkaran. Berdasarkan sifat segi empat tali busur, hubungan yang benar antara sudut-sudut yang berhadapan adalah ....',
    options: [
      { key: 'A', text: 'Jumlah sudut $P$ dan $R$ adalah $180^\\circ$' },
      { key: 'B', text: 'Jumlah sudut $P$ dan $Q$ adalah $180^\\circ$' },
      { key: 'C', text: 'Sudut $P$ selalu sama dengan sudut $Q$' },
      { key: 'D', text: 'Semua sudut besarnya $90^\\circ$' },
      { key: 'E', text: 'Jumlah seluruh sudut yang berhadapan adalah $90^\\circ$' },
    ],
  },
];

// STRICTLY SERVER-ONLY: Never import this file or return SERVER_ANSWER_KEYS to student endpoints.
export const SERVER_ANSWER_KEYS: ServerAnswerKey[] = [
  {
    id: 1,
    topic: 'Relasi dan Fungsi',
    correctOption: 'B',
    explanation: 'Relasi bukan fungsi karena anggota 2 memiliki dua pasangan, yaitu b dan c.',
  },
  {
    id: 2,
    topic: 'Relasi dan Fungsi',
    correctOption: 'A',
    explanation: 'Range = {2, 4, 6} (anggota kodomain B yang memiliki pasangan dari A).',
  },
  {
    id: 3,
    topic: 'Aljabar Fungsi',
    correctOption: 'A',
    explanation: '(f - g)(x) = (3x^2 + 2x - 1) - (x^2 - 2x + 4) = 2x^2 + 4x - 5.',
  },
  {
    id: 4,
    topic: 'Komposisi Fungsi',
    correctOption: 'A',
    explanation: '(f o g)(x) = f(g(x)) = f(x + 5) = (x + 5) - 3 = x + 2.',
  },
  {
    id: 5,
    topic: 'Aljabar Fungsi',
    correctOption: 'A',
    explanation: '(f/g)(x) = (x^2 - 16)/(x - 4) = ((x - 4)(x + 4))/(x - 4) = x + 4, dengan syarat x != 4.',
  },
  {
    id: 6,
    topic: 'Komposisi Fungsi',
    correctOption: 'A',
    explanation: '(f o g)(x) = f(x^2 - 1) = 2(x^2 - 1) + 3 = 2x^2 + 1.',
  },
  {
    id: 7,
    topic: 'Komposisi Fungsi',
    correctOption: 'C',
    explanation: 'f(2) = 3 - 2 = 1, lalu g(1) = 2(1) + 1 = 3.',
  },
  {
    id: 8,
    topic: 'Komposisi Fungsi',
    correctOption: 'C',
    explanation: 'f(3) = 2(3) + 1 = 7, lalu g(7) = 7^2 = 49 kg.',
  },
  {
    id: 9,
    topic: 'Komposisi Fungsi',
    correctOption: 'A',
    explanation: 'Misal u = x + 1 -> x = u - 1. f(u) = (3(u-1) + 2)/((u-1) - 2) = (3u - 1)/(u - 3), jadi f(x) = (3x - 1)/(x - 3).',
  },
  {
    id: 10,
    topic: 'Sifat Fungsi',
    correctOption: 'A',
    explanation: 'Tidak injektif (2 dan 3 memiliki bayangan sama ke b) dan tidak surjektif (c tidak mendapat pasangan).',
  },
  {
    id: 11,
    topic: 'Invers Fungsi',
    correctOption: 'A',
    explanation: 'y(x + 4) = 3x - 2 -> x(y - 3) = -2 - 4y -> f^-1(x) = (4x + 2)/(3 - x), x != 3.',
  },
  {
    id: 12,
    topic: 'Komposisi Fungsi',
    correctOption: 'C',
    explanation: 'f(4) = 2(4) - 3 = 5, lalu g(5) = 3(5) + 5 = 20 hektar.',
  },
  {
    id: 13,
    topic: 'Domain Fungsi',
    correctOption: 'D',
    explanation: 'Penyebut x - 7 != 0 -> x != 7. Domain = semua bilangan real kecuali x = 7.',
  },
  {
    id: 14,
    topic: 'Komposisi Fungsi',
    correctOption: 'A',
    explanation: '4g(x) - 1 = 8x + 7 -> 4g(x) = 8x + 8 -> g(x) = 2x + 2.',
  },
  {
    id: 15,
    topic: 'Komposisi Fungsi',
    correctOption: 'C',
    explanation: 'Misal u = x - 5 -> x = u + 5. f(u) = (u + 5)^2 - 6(u + 5) + 5 = u^2 + 4u -> f(x) = x^2 + 4x.',
  },
  {
    id: 16,
    topic: 'Unsur-Unsur Lingkaran',
    correctOption: 'C',
    explanation: 'AB melalui titik pusat O dan menghubungkan dua titik pada lingkaran, sehingga AB adalah diameter.',
  },
  {
    id: 17,
    topic: 'Unsur-Unsur Lingkaran',
    correctOption: 'B',
    explanation: 'Daerah yang dibatasi dua jari-jari dan sebuah busur disebut juring.',
  },
  {
    id: 18,
    topic: 'Panjang Busur',
    correctOption: 'B',
    explanation: 's = (72/360) * 2 * (22/7) * 35 = (1/5) * 220 = 44 cm.',
  },
  {
    id: 19,
    topic: 'Luas Juring',
    correctOption: 'A',
    explanation: 'L = (120/360) * (22/7) * 21^2 = (1/3) * 1386 = 462 cm^2.',
  },
  {
    id: 20,
    topic: 'Sudut Pusat dan Sudut Keliling',
    correctOption: 'C',
    explanation: 'Sudut keliling ACB = 1/2 * sudut pusat AOB = 1/2 * 150° = 75°.',
  },
  {
    id: 21,
    topic: 'Sudut Pusat dan Sudut Keliling',
    correctOption: 'E',
    explanation: 'Segitiga KPN sama kaki (PK=PN), sudut KPN = 180° - 2(42°) = 96°. Sudut KLN = KMN = 1/2 * 96° = 48°, jumlah = 96°.',
  },
  {
    id: 22,
    topic: 'Sudut pada Lingkaran',
    correctOption: 'A',
    explanation: 'RU adalah diameter sehingga sudut RTU = 90°. Sudut TRU = 180° - 90° - 56° = 34°.',
  },
  {
    id: 23,
    topic: 'Sudut pada Lingkaran',
    correctOption: 'E',
    explanation: 'PRT = 90°, QRT = 28°, RPT = RQT = 40°, QTR = 112°, QTS = 68°, sehingga QST = 180° - 82° - 68° = 30°.',
  },
  {
    id: 24,
    topic: 'Garis Singgung Lingkaran',
    correctOption: 'B',
    explanation: 'Jari-jari lingkaran selalu tegak lurus terhadap garis singgung di titik singgung (PQ ⊥ m).',
  },
  {
    id: 25,
    topic: 'Keliling Lingkaran',
    correctOption: 'C',
    explanation: 'K = 2 * (22/7) * 28 = 176 cm. s = 176 * 150 = 26.400 cm = 264 m.',
  },
  {
    id: 26,
    topic: 'Segi Empat Tali Busur',
    correctOption: 'B',
    explanation: 'Sudut berhadapan pada segi empat tali busur berjumlah 180°, sehingga sudut M = 180° - 84° = 96°.',
  },
  {
    id: 27,
    topic: 'Panjang Busur',
    correctOption: 'B',
    explanation: 's = (45/360) * 2 * (22/7) * 28 = (1/8) * 176 = 22 m.',
  },
  {
    id: 28,
    topic: 'Tali Busur dan Apotema',
    correctOption: 'C',
    explanation: '1/2 AB = sqrt(17^2 - 8^2) = sqrt(289 - 64) = 15 cm, maka AB = 30 cm.',
  },
  {
    id: 29,
    topic: 'Penerapan Teorema Lingkaran',
    correctOption: 'D',
    explanation: 'Panjang pita = keliling segitiga (3 * 42 = 126 cm) + keliling 1 lingkaran (2 * 22/7 * 7 = 44 cm) = 170 cm.',
  },
  {
    id: 30,
    topic: 'Segi Empat Tali Busur',
    correctOption: 'A',
    explanation: 'Jumlah sudut yang saling berhadapan pada segi empat tali busur adalah 180° (P + R = 180°).',
  },
];
