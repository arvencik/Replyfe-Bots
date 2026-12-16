const { join } = require("path");
const { createCanvas, GlobalFonts } = require("@napi-rs/canvas");
const GIFEncoder = require("gif-encoder-2");

const FONT_DIR = join(__dirname, "../../../../Voucher/Assets/fonts");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Bold.ttf"), "ActBold");
GlobalFonts.registerFromPath(join(FONT_DIR, "Roboto-Medium.ttf"), "ActMedium");

const W = 900;
const H = 360;
const PAD = { top: 74, right: 40, bottom: 52, left: 40 };
const FRAMES = 26;          // Çizim animasyonu kare sayısı
const FRAME_DELAY = 45;     // ms
const HOLD_DELAY = 6000;    // Son karede bekleme (ms)

const C = {
    bg: "#121318", grid: "rgba(255,255,255,0.06)", axis: "rgba(232,234,246,0.45)", text: "#eef0f8",
    sub: "rgba(232,234,246,0.55)", voice: "#8b6cff", message: "#ff9a4d", up: "#35d39a", down: "#ff5c7a",
};

const MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function fmtVoice(msValue) {
    const min = Math.round((msValue || 0) / 60000);
    if (min < 60) return `${min} dk`;
    const h = Math.floor(min / 60), m = min % 60;
    return m ? `${h} sa ${m} dk` : `${h} sa`;
}

function fmtChange(cur, prev) {
    if (!prev) return cur > 0 ? { text: "YENİ", color: C.up } : { text: "%0", color: C.sub };
    const p = Math.round(((cur - prev) / prev) * 100);
    if (p === 0) return { text: "%0", color: C.sub };
    return p > 0 ? { text: `%${p}`, color: C.up, arrow: "up" } : { text: `%${Math.abs(p)}`, color: C.down, arrow: "down" };
}

/** Değerleri grafik koordinatlarına çevirir (her seri kendi tepe değerine göre ölçeklenir). */
function toPoints(values) {
    const max = Math.max(...values, 0);
    const iw = W - PAD.left - PAD.right, ih = H - PAD.top - PAD.bottom;
    const step = values.length > 1 ? iw / (values.length - 1) : 0;
    return values.map((v, i) => ({
        x: PAD.left + step * i,
        y: PAD.top + ih - (max > 0 ? (v / max) * ih * 0.9 : 0),
    }));
}

/** Noktalardan geçen yumuşak eğri (taşma yapmayan monoton Catmull-Rom). */
function tracePath(ctx, pts) {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const cp1y = Math.min(Math.max(p1.y + (p2.y - p0.y) / 6, Math.min(p1.y, p2.y)), Math.max(p1.y, p2.y));
        const cp2y = Math.min(Math.max(p2.y - (p3.y - p1.y) / 6, Math.min(p1.y, p2.y)), Math.max(p1.y, p2.y));
        ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, cp1y, p2.x - (p3.x - p1.x) / 6, cp2y, p2.x, p2.y);
    }
}

function drawStatic(ctx, days) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    const ih = H - PAD.top - PAD.bottom;
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
        const y = Math.round(PAD.top + (ih / 3) * i) + 0.5;
        ctx.beginPath(); ctx.moveTo(PAD.left, y); ctx.lineTo(W - PAD.right, y); ctx.stroke();
    }

    ctx.font = "14px ActMedium";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const xs = toPoints(days.map(() => 0));
    days.forEach((d, i) => {
        ctx.fillStyle = i === days.length - 1 ? C.text : C.axis;
        ctx.fillText(d.label, xs[i].x, H - 20);
    });
}

function drawLegend(ctx, legend) {
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const items = legend.map((it) => {
        ctx.font = "16px ActBold";
        const mainW = ctx.measureText(it.label).width;
        ctx.font = "14px ActBold";
        const chW = ctx.measureText(it.change.text).width + (it.change.arrow ? 14 : 0);
        return { ...it, mainW, chW, w: 22 + mainW + 10 + chW };
    });
    const gap = 48;
    let x = (W - (items.reduce((a, b) => a + b.w, 0) + gap * (items.length - 1))) / 2;
    const y = 34;
    for (const it of items) {
        ctx.fillStyle = it.color;
        ctx.beginPath(); ctx.roundRect(x, y - 7, 14, 14, 4); ctx.fill();
        ctx.font = "16px ActBold";
        ctx.fillStyle = C.text;
        ctx.fillText(it.label, x + 22, y);
        ctx.font = "14px ActBold";
        ctx.fillStyle = it.change.color;
        let cx = x + 22 + it.mainW + 10;
        if (it.change.arrow) {
            // Yazı tipinde ok karakteri olmadığından üçgen elle çizilir
            const up = it.change.arrow === "up";
            ctx.beginPath();
            ctx.moveTo(cx, up ? y + 4 : y - 4);
            ctx.lineTo(cx + 10, up ? y + 4 : y - 4);
            ctx.lineTo(cx + 5, up ? y - 5 : y + 5);
            ctx.closePath();
            ctx.fill();
            cx += 14;
        }
        ctx.fillText(it.change.text, cx, y + 1);
        x += it.w + gap;
    }
}

/** Serinin ilk `progress` (0-1) kadarlık kısmını çizer; uç noktada parlayan bir imleç bırakır. */
function drawSeries(ctx, pts, color, progress, final) {
    const left = PAD.left, right = W - PAD.right, bottom = H - PAD.bottom;
    const clipX = left + (right - left) * progress;

    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, clipX + 1, H); ctx.clip();

    // Düz ve hafif dolgu: GIF paleti gradyanlarda şeritlenme yapar
    ctx.beginPath();
    tracePath(ctx, pts);
    ctx.lineTo(pts[pts.length - 1].x, bottom);
    ctx.lineTo(pts[0].x, bottom);
    ctx.closePath();
    ctx.fillStyle = color + "1f";
    ctx.fill();

    ctx.beginPath();
    tracePath(ctx, pts);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();

    for (const p of pts) {
        if (p.x > clipX + 0.5) break;
        ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = C.bg; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke();
    }

    if (!final && progress > 0 && progress < 1) {
        // İmlecin eğri üzerindeki yüksekliği: iki komşu nokta arasında doğrusal yaklaşım
        const idx = Math.min(pts.length - 2, Math.max(0, pts.findIndex((p) => p.x > clipX) - 1));
        const a = pts[idx], b = pts[idx + 1] || a;
        const t = b.x === a.x ? 0 : (clipX - a.x) / (b.x - a.x);
        const y = a.y + (b.y - a.y) * Math.min(1, Math.max(0, t));
        ctx.fillStyle = color + "40";
        ctx.beginPath(); ctx.arc(clipX, y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(clipX, y, 5, 0, Math.PI * 2); ctx.fill();
    }
}

/** Son karede her serinin zirve gününe küçük bir değer etiketi koyar. */
function drawPeak(ctx, pts, values, color, format, placed) {
    const max = Math.max(...values);
    if (max <= 0) return;
    const i = values.lastIndexOf(max);
    const p = pts[i];
    const text = format(max);
    ctx.font = "13px ActBold";
    const w = ctx.measureText(text).width + 16, h = 24;
    let x = Math.min(Math.max(p.x - w / 2, 6), W - w - 6);
    let y = p.y - h - 12;
    if (placed.some((r) => Math.abs(r.x - x) < w && Math.abs(r.y - y) < h + 4)) y = p.y + 12;
    if (y < PAD.top - 20) y = p.y + 12;
    placed.push({ x, y });
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
    ctx.fillStyle = "#14151b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

/**
 * Son günlerin ses/mesaj etkinliğini soldan sağa çizilen animasyonlu bir GIF olarak üretir.
 * @param {{ days: { date: Date, voice: number, message: number }[], prevVoice: number, prevMessage: number }} input
 * @returns {Promise<Buffer>}
 */
async function renderActivityGif({ days, prevVoice = 0, prevMessage = 0 }) {
    if (!Array.isArray(days) || days.length < 2) throw new Error("En az 2 günlük veri gerekli");

    const rows = days.map((d, i) => ({
        voice: Math.max(0, Number(d.voice) || 0),
        message: Math.max(0, Number(d.message) || 0),
        label: i === days.length - 1 ? "Bugün" : `${String(d.date.getDate()).padStart(2, "0")} ${MONTHS[d.date.getMonth()]}`,
    }));
    const voiceVals = rows.map((r) => r.voice), msgVals = rows.map((r) => r.message);
    const totalVoice = voiceVals.reduce((a, b) => a + b, 0), totalMsg = msgVals.reduce((a, b) => a + b, 0);
    const voicePts = toPoints(voiceVals), msgPts = toPoints(msgVals);
    const legend = [
        { label: `SES: ${fmtVoice(totalVoice)}`, color: C.voice, change: fmtChange(totalVoice, prevVoice) },
        { label: `MESAJ: ${totalMsg.toLocaleString("tr-TR")}`, color: C.message, change: fmtChange(totalMsg, prevMessage) },
    ];

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    const encoder = new GIFEncoder(W, H, "neuquant", true, FRAMES + 1);
    encoder.setRepeat(0);
    encoder.setQuality(20);
    encoder.start();

    for (let f = 0; f <= FRAMES; f++) {
        const final = f === FRAMES;
        const progress = final ? 1 : easeOutCubic(f / FRAMES);
        drawStatic(ctx, rows);
        drawLegend(ctx, legend);
        // Mesaj serisi altta, ses serisi üstte kalsın
        drawSeries(ctx, msgPts, C.message, progress, final);
        drawSeries(ctx, voicePts, C.voice, progress, final);
        if (final) {
            const placed = [];
            drawPeak(ctx, voicePts, voiceVals, C.voice, fmtVoice, placed);
            drawPeak(ctx, msgPts, msgVals, C.message, (v) => `${v.toLocaleString("tr-TR")} mesaj`, placed);
        }
        encoder.setDelay(final ? HOLD_DELAY : FRAME_DELAY);
        encoder.addFrame(ctx);
        // Uzun kodlama döngüsünde olay döngüsünü kilitlememek için ara ver
        if (f % 6 === 5) await new Promise((r) => setImmediate(r));
    }

    encoder.finish();
    return encoder.out.getData();
}

module.exports = { renderActivityGif, fmtVoice };
