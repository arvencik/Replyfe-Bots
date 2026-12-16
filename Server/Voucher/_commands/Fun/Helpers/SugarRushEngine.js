// Sugar Rush oyun motoru — sadece mantık (çizim yok), simülasyonla test edilebilir.
// Tüm kazançlar bahis katı (x) olarak döner; komut tarafında bahisle çarpılır.

const COLS = 7, ROWS = 7, CELLS = COLS * ROWS;
const MIN_CLUSTER = 5;
const MAX_SPOT = 128;
const MAX_WIN_X = 1000;
const BUY_BONUS_X = 100;
const MAX_CASCADES = 60;
const FS_TABLE = { 3: 10, 4: 12, 5: 15, 6: 20, 7: 30 };

// pays: küme boyutu 5,6,7,8,9,10,11,12,13,14,15+ için bahis katı
const SYMBOLS = [
    { name: "Bear",    weight: 9,  pays: [4.48, 6.72, 8.96, 13.44, 17.92, 26.88, 44.8, 67.2, 112, 224, 448] },
    { name: "Heart",   weight: 11, pays: [3.14, 4.48, 6.72, 8.96, 13.44, 17.92, 26.88, 44.8, 67.2, 112, 268.8] },
    { name: "Star",    weight: 13, pays: [2.24, 3.14, 4.48, 6.72, 8.96, 13.44, 17.92, 26.88, 44.8, 67.2, 179.2] },
    { name: "Wrapped", weight: 15, pays: [1.79, 2.24, 3.14, 4.48, 6.72, 8.96, 13.44, 17.92, 26.88, 44.8, 112] },
    { name: "Gumdrop", weight: 16, pays: [1.34, 1.79, 2.24, 3.14, 4.48, 6.72, 8.96, 13.44, 17.92, 26.88, 67.2] },
    { name: "Bean",    weight: 17, pays: [0.9, 1.34, 1.79, 2.24, 3.14, 4.48, 6.72, 8.96, 13.44, 17.92, 44.8] },
    { name: "Button",  weight: 18, pays: [0.67, 0.9, 1.34, 1.79, 2.24, 3.14, 4.48, 6.72, 8.96, 13.44, 33.6] },
];
const SCATTER = { name: "Scatter", weight: 0.54 };
const ALL = [...SYMBOLS, SCATTER];

// Bedava spinlerde kümeler daha sık düşer, böylece çarpan noktaları birikir (orijinal oyundaki ayrı makara seti gibi)
const BASE_TABLE = { weights: [...SYMBOLS.map(s => s.weight), SCATTER.weight] };
const FS_TABLE_WEIGHTS = { weights: [6, 8, 12, 16, 21, 25, 30, 0.40] };
for (const t of [BASE_TABLE, FS_TABLE_WEIGHTS]) t.total = t.weights.reduce((a, w) => a + w, 0);

function randSym(rng, table = BASE_TABLE) {
    let r = rng() * table.total;
    for (let i = 0; i < ALL.length; i++) { r -= table.weights[i]; if (r <= 0) return ALL[i]; }
    return ALL[ALL.length - 1];
}

function payFor(sym, size) {
    return sym.pays[Math.min(size, 15) - MIN_CLUSTER];
}

function neighbors(idx) {
    const r = Math.floor(idx / COLS), c = idx % COLS, out = [];
    if (r > 0) out.push(idx - COLS);
    if (r < ROWS - 1) out.push(idx + COLS);
    if (c > 0) out.push(idx - 1);
    if (c < COLS - 1) out.push(idx + 1);
    return out;
}

function findClusters(grid) {
    const seen = new Uint8Array(CELLS), clusters = [];
    for (let i = 0; i < CELLS; i++) {
        if (seen[i] || !grid[i] || grid[i] === SCATTER) continue;
        const sym = grid[i], cells = [], stack = [i];
        seen[i] = 1;
        while (stack.length) {
            const cur = stack.pop();
            cells.push(cur);
            for (const n of neighbors(cur)) {
                if (!seen[n] && grid[n] === sym) { seen[n] = 1; stack.push(n); }
            }
        }
        if (cells.length >= MIN_CLUSTER) clusters.push({ sym, cells });
    }
    return clusters;
}

function countScatters(grid) {
    let n = 0;
    for (const s of grid) if (s === SCATTER) n++;
    return n;
}

function freeSpinsFor(scatters) {
    if (scatters < 3) return 0;
    return FS_TABLE[Math.min(scatters, 7)];
}

// Şanslı spin: rastgele bir sembolden 6-9'luk bağlı küme + içinde 1-2 işaretli nokta (sonraki patlamada x2 olur)
const LUCK = { minSize: 5, sizeRange: 3, spotValues: [0, 1], scatterChance: 0.01 };
function applyLuck(grid, spots, rng, { allowScatters }) {
    const sym = SYMBOLS[Math.floor(rng() * SYMBOLS.length)];
    const size = LUCK.minSize + Math.floor(rng() * LUCK.sizeRange);
    const start = Math.floor(rng() * CELLS);
    const shape = new Set([start]);
    while (shape.size < size) {
        const frontier = [];
        for (const c of shape) for (const n of neighbors(c)) if (!shape.has(n)) frontier.push(n);
        shape.add(frontier[Math.floor(rng() * frontier.length)]);
    }
    for (const c of shape) grid[c] = sym;
    const cells = [...shape];
    const spotCount = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < spotCount; i++) {
        const c = cells[Math.floor(rng() * cells.length)];
        const m = LUCK.spotValues[Math.floor(rng() * LUCK.spotValues.length)];
        if (spots[c] < m) spots[c] = m;
    }
    if (allowScatters && rng() < LUCK.scatterChance) placeScatters(grid, 3, rng, shape);
}

function placeScatters(grid, count, rng, avoid = new Set()) {
    const free = [];
    for (let i = 0; i < CELLS; i++) if (grid[i] !== SCATTER && !avoid.has(i)) free.push(i);
    let need = count - countScatters(grid);
    while (need > 0 && free.length) {
        const k = Math.floor(rng() * free.length);
        grid[free[k]] = SCATTER;
        free.splice(k, 1);
        need--;
    }
}

function rollBuyScatterCount(rng) {
    const r = rng();
    if (r < 0.72) return 3;
    if (r < 0.92) return 4;
    if (r < 0.98) return 5;
    if (r < 0.995) return 6;
    return 7;
}

/**
 * Tek spin (bir düşüş zinciri) oynatır.
 * spots: Int32Array(49) — 0: boş, 1: işaretli, >=2: çarpan. Yerinde güncellenir.
 * Dönen steps her düşüşte patlayan kümeleri ve o anki ızgara/çarpan durumunu içerir.
 */
function playSpin({ spots, rng = Math.random, lucky = false, forceScatters = 0, inFreeSpins = false }) {
    const grid = [];
    const table = inFreeSpins ? FS_TABLE_WEIGHTS : BASE_TABLE;
    for (let i = 0; i < CELLS; i++) grid.push(randSym(rng, table));
    if (lucky) applyLuck(grid, spots, rng, { allowScatters: !inFreeSpins });
    if (forceScatters > 0) placeScatters(grid, forceScatters, rng);

    const initialGrid = [...grid];
    const initialSpots = Int32Array.from(spots);
    const steps = [];
    let winX = 0;
    let cur = grid;

    for (let depth = 0; depth < MAX_CASCADES; depth++) {
        const clusters = findClusters(cur);
        if (!clusters.length) break;

        const spotsBefore = Int32Array.from(spots);
        const exploded = new Set();
        for (const cl of clusters) {
            let mult = 0;
            for (const c of cl.cells) if (spots[c] >= 2) mult += spots[c];
            cl.size = cl.cells.length;
            cl.mult = Math.max(1, mult);
            cl.winX = payFor(cl.sym, cl.size) * cl.mult;
            winX += cl.winX;
            for (const c of cl.cells) exploded.add(c);
        }
        for (const c of exploded) {
            spots[c] = spots[c] === 0 ? 1 : spots[c] === 1 ? 2 : Math.min(MAX_SPOT, spots[c] * 2);
        }

        steps.push({ grid: [...cur], clusters, exploded, spotsBefore, spotsAfter: Int32Array.from(spots) });

        const next = cur.map((s, i) => exploded.has(i) ? null : s);
        for (let c = 0; c < COLS; c++) {
            const col = [];
            for (let r = ROWS - 1; r >= 0; r--) if (next[r * COLS + c]) col.push(next[r * COLS + c]);
            while (col.length < ROWS) col.push(randSym(rng, table));
            for (let r = ROWS - 1, k = 0; r >= 0; r--, k++) next[r * COLS + c] = col[k];
        }
        cur = next;
    }

    const scatters = countScatters(cur);
    return { initialGrid, initialSpots, steps, finalGrid: cur, finalSpots: Int32Array.from(spots), winX, scatters, freeSpins: freeSpinsFor(scatters) };
}

module.exports = {
    BASE_TABLE, FS_TABLE_WEIGHTS,
    COLS, ROWS, CELLS, MIN_CLUSTER, MAX_SPOT, MAX_WIN_X, BUY_BONUS_X, FS_TABLE,
    SYMBOLS, SCATTER, ALL,
    playSpin, freeSpinsFor, rollBuyScatterCount, payFor,
    newSpots: () => new Int32Array(CELLS),
};
