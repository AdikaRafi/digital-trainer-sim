<p align="center">
  <img src="assets/readme/hero.svg" width="100%" alt="EDTRONICS Digital Trainer Simulator — Interactive 4-State Digital Logic Breadboard and TTL IC Workbench" />
</p>

# EDTRONICS Digital Trainer Simulator

Simulator web interaktif 1:1 untuk papan praktikum **EDTRONICS TRAINER DIGITAL**. Dirancang agar mahasiswa dan pengajar elektronika digital dapat merangkai, menguji, menyimpan, dan memverifikasi rangkaian logika kombinasional maupun sekuensial langsung di browser tanpa instalasi simulator desktop.

---

## Fitur Utama

- **Engine Simulasi 4-State (`0`, `1`, `Z`, `X`):** Menggunakan Union-Find netlist resolver dengan *combinational pre-settle* sebelum deteksi edge clock serta stabilisasi *delta-cycle* (tahan loop feedback & ripple counter).
- **Deteksi Short-Circuit Otomatis:** Langsung menandai kabel dan pin yang mengalami konflik driver (misalnya `+5V` terhubung langsung ke `0V GND`) dengan peringatan visual.
- **Kabel Jumper Interaktif (SVG Bezier):** Klik soket asal lalu klik soket tujuan untuk memasang kabel melengkung dalam 8 pilihan warna; klik kabel untuk mencabutnya.
- **Simpan & Muat Rangkaian:**
  - **Simpan Lokal (`localStorage`):** Simpan rangkaian dengan nama kustom, muat kembali, atau hapus langsung dari toolbar.
  - **Export / Import JSON:** Bagikan atau cadangkan file `.json` rangkaian antar perangkat.
- **Undo / Redo & Preset Praktikum:** Dilengkapi riwayat perubahan kabel dan 4 preset siap pakai yang dapat langsung diuji.

---

## Arsitektur Engine

<p align="center">
  <img src="assets/readme/architecture.svg" width="100%" alt="4-Stage Simulation Engine Architecture: Board UI to Union-Find Netlist to Combinational Pre-Settle and Sequential Edge Engine to Indicators" />
</p>

1. **Board UI (`src/components/TrainerBoard.tsx`):** Merender papan aluminium berbingkai kayu dalam SVG murni beserta seluruh sakelar, tombol `PULSER`, knob `CLOCK`, LED, dan 7-Segment.
2. **Netlist Graph (`src/engine/simulator.ts`):** Mengelompokkan soket yang terhubung kabel menggunakan struktur *Union-Find* dan menyelesaikan konflik multi-driver.
3. **2-Phase Logic Kernel (`src/engine/gates.ts`, `src/engine/simulator.ts`):** Menstabilkan gerbang kombinasional terlebih dahulu agar sinyal *setup* (`D`, `J`, `K`, `SET̄`, `CLR̄`) siap sebelum edge clock terbaca, lalu menyebarkan output `Q`/`Q̄` melalui *delta-cycle*.
4. **Outputs & Persistence (`src/App.tsx`, `src/components/Toolbar.tsx`):** Memperbarui indikator LED, dekoder BCD 7-Segment, status short-circuit, serta penyimpanan lokal dan JSON.

---

## Mulai Cepat (Quick Start)

Pastikan **Node.js >= 22** sudah terpasang (dibutuhkan untuk `--experimental-strip-types` saat menjalankan unit test).

```bash
# 1. Masuk ke direktori proyek
cd digital-trainer-sim

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan lokal
npm run dev
```

Buka URL lokal yang ditampilkan Vite (default: `http://localhost:5173`).

### Perintah Pengembangan & Pengujian

```bash
# Jalankan seluruh unit test engine (termasuk verifikasi 16 baris tabel kebenaran)
npm test

# Type-check TypeScript dan build produksi ke dist/
npm run build

# Pratinjau hasil build produksi
npm run preview
```

---

## Modul Perangkat Keras pada Papan

| Kelompok | Modul / IC | Jumlah | Keterangan Pin |
| :--- | :--- | :---: | :--- |
| **Gerbang Dasar** | AND (`7408`), NAND (`7400`), OR (`7432`), NOR (`7402`) | 4× masing-masing | `A`, `B` → `Y` |
| **Inverter** | NOT (`7404`) | 6× | `A` → `Y` |
| **Flip-Flop** | D Flip-Flop (`7474`) | 2× | `D`, `CLK` (↑ rising), `SET̄`, `CLR̄` → `Q`, `Q̄` |
| **Flip-Flop** | JK Flip-Flop (`7476`) | 2× | `J`, `K`, `CLK` (↓ falling), `SET̄`, `CLR̄` → `Q`, `Q̄` |
| **Counter** | 4-Bit Binary Counter (`74193`) | 1× | `CLK` (↑ rising), `RST` (active HIGH) → `A`, `B`, `C`, `D` |
| **Input** | Logic Switch (`S0–S7`) | 8× | Toggle `0` / `1` |
| **Clock & Pulser** | Clock Generator + Pulser | 1× | `CLK` (`0.5–10 Hz`) + tombol `PULSER` (`Q`, `Q̄`) |
| **Power Supply** | Rail `+5V` / `0V GND` + Sakelar `POWER` | 1× | Mematikan `POWER` memutus semua output ke `Z` |
| **Indikator** | Logic LED (`L0–L7`) & Numeric 7-Segment BCD | 8× LED, 2× 7-Seg | Dekoder BCD `A–D` menampilkan angka `0–9` |

---

## Preset Praktikum Bawaan

Saat aplikasi pertama dibuka, preset **Priority Encoder + FF Latch + Decoder Katup** langsung dimuat dan siap diuji:

| Preset | Deskripsi Singkat |
| :--- | :--- |
| **Priority Encoder + FF Latch + Decoder Katup** *(Default)* | 4-to-2 Priority Encoder (`S0–S3`) → `D-FF1/2 (7474)` & `JK-FF (7476)` dipicu `PULSER` → Decoder `4x NAND + 4x NOR` → `L0–L3` (`K1–K4`), `L4` (`Alarm`), dan `Numeric 1` (`0–3`). |
| **4-Bit Binary Counter → LED & 7-Segment** | Menghubungkan `CLK` ke `74193` dan menampilkan hitungan `0–15` pada LED `L0–L3` serta digit `0–9` pada 7-Segment. |
| **Half Adder (`S0 + S1`)** | Penjumlah 1-bit menggunakan gerbang dasar menuju `Sum` (`L0`) dan `Carry` (`L1`). |
| **2-Bit Ripple Counter** | Dua tahap `7476 JK Flip-Flop` dalam mode toggle (`J=K=+5V`) dipicu oleh `PULSER`. |

### Ringkasan Tabel Kebenaran Preset Default (Terverifikasi 16/16 Baris)

Atur sakelar `S3..S0`, lalu **klik & lepas `PULSER`**:

| `S3` | `S2` | `S1` | `S0` | `K1 (L0)` | `K2 (L1)` | `K3 (L2)` | `K4 (L3)` | `Alarm (L4)` | `Numeric` |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `0` | `0` | `0` | `0` | `0` | `0` | `0` | `0` | `0` | `0` |
| `0` | `0` | `0` | `1` | `1` | `0` | `0` | `0` | `1` | `0` |
| `0` | `0` | `1` | `X` | `0` | `1` | `0` | `0` | `1` | `1` |
| `0` | `1` | `X` | `X` | `0` | `0` | `1` | `0` | `1` | `2` |
| `1` | `X` | `X` | `X` | `0` | `0` | `0` | `1` | `1` | `3` |

Seluruh 16 kombinasi input (`0000`–`1111`) diverifikasi otomatis di `test/engine.test.ts` dengan **8/8 unit test lulus**.

---

## Struktur Proyek

```text
digital-trainer-sim/
├── assets/readme/          # Aset SVG hero & diagram arsitektur untuk README
├── src/
│   ├── board/
│   │   ├── layout.ts       # Koordinat soket & modul papan Edtronics 1:1
│   │   └── presets.ts      # 4 preset rangkaian praktikum siap pakai
│   ├── components/
│   │   ├── Toolbar.tsx     # Pilihan warna kabel, Clock Hz, Undo/Redo, Save/Load
│   │   └── TrainerBoard.tsx# Kanvas SVG interaktif papan & kabel jumper Bezier
│   ├── engine/
│   │   ├── gates.ts        # Evaluasi gerbang 4-state, 7474, 7476, 74193, 7-Segment
│   │   ├── simulator.ts    # Union-Find netlist, combinational pre-settle, delta-cycle
│   │   └── types.ts        # Definisi tipe LogicLevel, Wire, BoardInputs, SimulationResult
│   ├── App.tsx             # State utama, loop clock, localStorage & JSON I/O
│   └── styles.css          # Styling tema bengkel elektronika gelap
└── test/
    └── engine.test.ts      # 8 unit test otomatis termasuk 16-row truth table
```

---

## Batasan Saat Ini

- **Breadboard kanan** pada papan saat ini masih bersifat visual (belum memiliki koneksi internal baris/kolom).
- Pin `SET̄` dan `CLR̄` yang tidak dihubungkan (*floating*) mengikuti perilaku TTL standar (`HIGH` / tidak aktif).
- Penyimpanan lokal menggunakan `localStorage` browser; gunakan **Export JSON** untuk cadangan permanen atau berpindah perangkat.
