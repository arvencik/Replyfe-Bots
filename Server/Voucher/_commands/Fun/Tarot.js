const {
    Client, Message,
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    EmbedBuilder, AttachmentBuilder, MessageFlags,
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
const mongoose = require("mongoose");

/* ─── Cooldown Schema ─────────────────────────────────────── */
const tarotSchema = new mongoose.Schema({
    _id: String,
    lastReading: { type: Date, default: null }
});
const TarotCD = mongoose.models.TarotCooldown || mongoose.model("TarotCooldown", tarotSchema, "TarotCooldowns");

const COST = 50_000;
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

/* ─── Aktif Oyuncular ─────────────────────────────────────── */
const activeSessions = new Map();

/* ─── Görsel Önbellek ────────────────────────────────────── */
const imageCache = new Map();
async function getCardImage(url) {
    if (!url) return null;
    if (imageCache.has(url)) return imageCache.get(url);
    try { const img = await loadImage(url); imageCache.set(url, img); return img; }
    catch { return null; }
}

/* ─── 22 Major Arcana (Rider-Waite) ──────────────────────── */
const RW = "https://upload.wikimedia.org/wikipedia/commons";
const CARDS = [
    { num: "0",     name: "Deli",            img: `${RW}/9/90/RWS_Tarot_00_Fool.jpg`,            symbol: "🌼", color: "#F4D03F",
      upright:  "Yeni başlangıçlar, masumiyet, kendiliğindenlik ve özgür ruh. Saf bir cesaretle bilinmeyene adım atma zamanı. Kalbin seni nereye çekiyorsa git, sınır tanıma.",
      reversed: "Pervasızlık, dikkatsizlik ve düşüncesizlik. Heyecanla atladığın adımın bedelini görmezden geliyorsun. Duraksayıp etrafına bir kez daha bak." },

    { num: "I",     name: "Büyücü",          img: `${RW}/d/de/RWS_Tarot_01_Magician.jpg`,          symbol: "⚡", color: "#E74C3C",
      upright:  "Tezahür, beceri, irade ve güç. Elinde tüm araçlar mevcut; hava, ateş, su ve toprak. Potansiyelini somut eyleme dönüştürme vakti.",
      reversed: "Yeteneklerini kötüye kullanma, manipülasyon ve zayıf irade. Potansiyelin var ama ya harekete geçmiyorsun ya da başkalarını yanıltmak için kullanıyorsun." },

    { num: "II",    name: "Yüksek Rahibe",   img: `${RW}/8/88/RWS_Tarot_02_High_Priestess.jpg`,   symbol: "🌙", color: "#9B59B6",
      upright:  "Sezgi, bilinçaltı bilgisi ve gizemli dişi enerji. İçindeki sessiz bilgeliği dinle; cevaplar dışarıda değil, içindedir. Bilinmeyeni kucakla.",
      reversed: "Bastırılmış sezgiler, gizli gündem ve yüzeysellik. İçindeki sesi susturuyor, önemli ipuçlarını görmezden geliyorsun. Kendinle dürüst ol." },

    { num: "III",   name: "İmparatoriçe",    img: `${RW}/d/d2/RWS_Tarot_03_Empress.jpg`,          symbol: "🌿", color: "#27AE60",
      upright:  "Bereket, dişilik, güzellik ve doğa. Yaratıcılık çiçek açıyor, verimli bir dönem kapıda. Kendin ve sevdiklerin için besleyici ve şefkatli ol.",
      reversed: "Bağımlılık, yaratıcı blok ve aşırı korumacılık. Büyümeyi boğuyor ya da başkasının seni boğmasına izin veriyorsun. Kendi bahçeni sulama vakti." },

    { num: "IV",    name: "İmparator",       img: `${RW}/c/c3/RWS_Tarot_04_Emperor.jpg`,          symbol: "♦",  color: "#E67E22",
      upright:  "Otorite, yapı, istikrar ve liderlik. Sağlam bir temel üzerine inşa et; mantıkla ve disiplinle ilerle. Düzeni sen kurarsın.",
      reversed: "Tiranlık, katılık ve aşırı kontrol ihtiyacı. Güç, başkalarını ezmek için kullanılıyor. Esnekliği öğrenmeden gerçek lider olunamazsin." },

    { num: "V",     name: "Başrahip",        img: `${RW}/8/8d/RWS_Tarot_05_Hierophant.jpg`,       symbol: "✝",  color: "#D4AC0D",
      upright:  "Manevi bilgelik, kurumsal din, gelenekler ve toplumsal uyum. Köklü bilgiden rehberlik al. Spiritüel bir yol haritası arıyorsan, denenmiş öğretilere bak.",
      reversed: "Dogmatizm, kısıtlayıcı kurallar ve isyan. Dayatılan inanç sistemleri seni kısıtlıyor. Kendi manevi yolunu çizme zamanı gelmiş olabilir." },

    { num: "VI",    name: "Aşıklar",         img: `${RW}/3/3a/TheLovers.jpg`,                     symbol: "♡",  color: "#E91E63",
      upright:  "Aşk, uyum, değerler ve önemli seçimler. Kalp ve akıl arasındaki denge önemli. Değerlerine göre hareket eden bir seçimin eşiğindesin.",
      reversed: "Değer çatışmaları, uyumsuzluk ve kötü seçimler. İlişkide ya da önemli bir kararında kalbinle aklın çelişiyor. İçsel dengeyi bul önce." },

    { num: "VII",   name: "Savaş Arabası",   img: `${RW}/9/9b/RWS_Tarot_07_Chariot.jpg`,         symbol: "⚔",  color: "#3498DB",
      upright:  "Zafer, irade gücü, azim ve kontrol. Birbirine zıt güçleri ehlileştirip aynı yöne çekebilirsin. Kararlılık ve özgüven seni hedefe taşır.",
      reversed: "Kontrol kaybı, agresyon ve yön eksikliği. Zıt güçler seni parçalıyor; ne içinde ne de dışında gerçek bir denetim kurabiliyorsun." },

    { num: "VIII",  name: "Güç",             img: `${RW}/f/f5/RWS_Tarot_08_Strength.jpg`,        symbol: "∞",  color: "#F39C12",
      upright:  "İç güç, cesaret, sabır ve nazik ama kararlı etki. Zorlu bir durumu güç değil, sevgi ve öz disiplinle aşabilirsin. Aslan sende uyuyor.",
      reversed: "Öz şüphe, iç güç eksikliği ve ham güce başvurma. Kendi gücünden korkuyor ya da onu yanlış yönde kullanıyorsun. Kendini tüketme." },

    { num: "IX",    name: "Münzevi",         img: `${RW}/4/4d/RWS_Tarot_09_Hermit.jpg`,          symbol: "🕯", color: "#7F8C8D",
      upright:  "Ruhsal arayış, içsel rehberlik, yalnızlık ve düşünce. Kalabalıktan uzaklaşıp kendini dinleme zamanı. Bilgelik dışarıdan değil, sessizlikten gelir.",
      reversed: "Zorla dayatılan yalnızlık, toplumdan kopukluk ve izolasyon. İçine kapanıyorsun ama bu seni iyileştirmiyor. Yeniden bağlantı kurma vakti." },

    { num: "X",     name: "Kader Çarkı",     img: `${RW}/3/3c/RWS_Tarot_10_Wheel_of_Fortune.jpg`, symbol: "☯",  color: "#8E44AD",
      upright:  "Kader, yaşam döngüleri, dönüm noktaları ve şans. Çark dönüyor ve koşullar değişiyor. Bu değişim seni yükseltecek; akışa bırak kendini.",
      reversed: "Şanssızlık, olumsuz karmik döngü ve dış güçlere direniş. Çark aleyhine dönüyor gibi görünüyor. Kabul etmeden değiştiremezsin." },

    { num: "XI",    name: "Adalet",          img: `${RW}/e/e0/RWS_Tarot_11_Justice.jpg`,         symbol: "⚖",  color: "#C0392B",
      upright:  "Dürüstlük, adalet, hakikat ve sebep-sonuç yasası. Kararların ve eylemlerin sonuçlarıyla yüzleşme zamanı. Dengeli ve tarafsız ol.",
      reversed: "Adaletsizlik, dürüstlük eksikliği ve hesap vermekten kaçma. Verilen kararlar adil değil ya da gerçekle yüzleşmekten kaçıyorsun." },

    { num: "XII",   name: "Asılan Adam",     img: `${RW}/2/2b/RWS_Tarot_12_Hanged_Man.jpg`,      symbol: "⊗",  color: "#16A085",
      upright:  "Duraklama, feragat, farklı perspektif ve teslim olma. Şeylere farklı bir gözle bakmak için duraksıyorsun. Bırakmak, ilerlemenin yolu olabilir.",
      reversed: "Gereksiz gecikme, direniş ve faydasız fedakarlık. Bırakman gereken bir şeye tutunuyorsun. Duraksama artık gelişmeni engelliyor." },

    { num: "XIII",  name: "Ölüm",            img: `${RW}/d/d7/RWS_Tarot_13_Death.jpg`,           symbol: "☽",  color: "#2C3E50",
      upright:  "Sonlar, büyük dönüşüm ve geçiş. Bu kart fiziksel ölümü değil; bir dönemin kapanmasını temsil eder. Eskiyi bırak ki yeni başlayabilsin.",
      reversed: "Değişime direnç, durgunluk ve bir döngüden çıkamama. Bitmesi gereken bir şey hâlâ devam ediyor. Yeniden doğuş için önce bırakmak gerek." },

    { num: "XIV",   name: "İtidal",          img: `${RW}/f/f8/RWS_Tarot_14_Temperance.jpg`,      symbol: "△",  color: "#1ABC9C",
      upright:  "Denge, sabır, ölçülülük ve uzun vadeli amaç. Aşırıya kaçmadan orta yolu buluyorsun. Zaman içinde adım adım ilerlemek seni hedefe ulaştırır.",
      reversed: "Aşırılık, dengesizlik ve sabırsızlık. İki uç arasında sallanıyorsun; ne istediğini tam olarak bilmiyorsun. Ölçüyü bul." },

    { num: "XV",    name: "Şeytan",          img: `${RW}/5/55/RWS_Tarot_15_Devil.jpg`,           symbol: "▼",  color: "#922B21",
      upright:  "Bağlar, gölge benlik, maddi bağımlılık ve kısıtlama. Seni tutan şeyin gerçekte ne kadar güçlü olduğunu sorgula. Zincirler düşündüğünden zayıf.",
      reversed: "Bağlardan kurtulma, özgürleşme ve sınırlamaların farkına varma. Seni tutan şeyin farkına varıyorsun. Zincirleri kırma gücü içinde." },

    { num: "XVI",   name: "Kule",            img: `${RW}/5/53/RWS_Tarot_16_Tower.jpg`,           symbol: "🔥", color: "#A04000",
      upright:  "Ani yıkım, kaos ve gerçeğin aniden ortaya çıkması. Temelsiz yapılar çöküyor. Acı verici ama gerekli; yanlış üzerine inşa edilenler yıkılmalıdır.",
      reversed: "Felaket korkusu, kaçınma ve gecikmiş yıkım. Kaçınılmaz olanı erteliyorsun ama bu yalnızca acıyı uzatıyor. Kaos bazen kurtarıcıdır." },

    { num: "XVII",  name: "Yıldız",          img: `${RW}/d/db/RWS_Tarot_17_Star.jpg`,            symbol: "★",  color: "#5DADE2",
      upright:  "Umut, inanç, yenilenme ve ilham. Fırtınanın ardından gökyüzü açılıyor. İçindeki ışığa güven; iyileşme ve yeniden doğuş süreci başlamış.",
      reversed: "İman eksikliği, hayal kırıklığı ve umutsuzluk. Işığı görmek zor geliyor; kendi potansiyelinden şüphe ediyorsun. Yıldız hâlâ orada, bak." },

    { num: "XVIII", name: "Ay",              img: `${RW}/7/7f/RWS_Tarot_18_Moon.jpg`,            symbol: "🌙", color: "#154360",
      upright:  "İllüzyon, bilinçaltı korkuları, belirsizlik ve yanılsama. Her şey göründüğü gibi değil. Gizli gerçekler ve bastırılmış duygular yüzeye çıkıyor.",
      reversed: "Kafa karışıklığının giderilmesi, gerçeğin ortaya çıkması ve korkunun aşılması. Sis dağılıyor; bilinçaltındaki mesajları artık daha net okuyabilirsin." },

    { num: "XIX",   name: "Güneş",           img: `${RW}/1/17/RWS_Tarot_19_Sun.jpg`,             symbol: "☀",  color: "#F9E11D",
      upright:  "Neşe, başarı, canlılık ve aydınlanma. En güçlü olumlu kart. Gün yüzüne çıkıyorsun; berraklık, enerji ve mutluluk dolu bir dönem kapıda.",
      reversed: "İç çocuğun bastırılması, aşırı iyimserlik ya da küçük gecikmeler. Güneş bulutların ardında ama yok değil. Biraz daha sabır, ışık gelecek." },

    { num: "XX",    name: "Yargı",           img: `${RW}/d/dd/RWS_Tarot_20_Judgement.jpg`,       symbol: "📯", color: "#F0B27A",
      upright:  "Uyanış, yeniden doğuş, affetme ve içsel çağrı. Geçmişini değerlendirip yeni bir benlik anlayışına ulaşıyorsun. Çağrı geldi; yanıt ver.",
      reversed: "Öz şüphe, sert iç yargılama ve çağrıyı reddetme. Pişmanlık ve geçmiş hatalar seni bugünde yaşamaktan alıkoyuyor. Affetmek özgürlüktür." },

    { num: "XXI",   name: "Dünya",           img: `${RW}/f/ff/RWS_Tarot_21_World.jpg`,           symbol: "◉",  color: "#52BE80",
      upright:  "Tamamlama, bütünleşme, başarı ve yeni bir döngünün eşiği. Bir yolculuk mükemmel şekilde noktalanıyor. Kutla; kazandın ve büyüdün.",
      reversed: "Tamamlanmamışlık, kısa yoldan gitme ve gecikmiş kapanış. Döngüyü kapatmadan bir sonrakine geçmeye çalışıyorsun. Sabırla bitir." },
];

const POSITIONS     = ["GEÇMİŞ",            "ŞİMDİ",           "GELECEK"          ];
const POS_SUBTITLES = ["Seni şekillendiren", "Şu anki durumun", "Önündeki yol"     ];
const POS_EMOJI     = ["🌑",                 "🌓",               "🌕"               ];

/* ─── Helpers ─────────────────────────────────────────────── */
function getE(client, name) {
    if (!name) return null;
    return client.emojiGöster(name) || null;
}
function emojiStr(e) {
    if (!e) return "";
    return e.animated ? `<a:${e.name}:${e.id}>` : `<:${e.name}:${e.id}>`;
}
function emojiObj(e) {
    if (!e) return null;
    return { id: e.id, name: e.name, animated: !!e.animated };
}

/* ─── Canvas ──────────────────────────────────────────────── */
function roundedClip(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
    ctx.arcTo(x+w,y,x+w,y+r,r); ctx.lineTo(x+w,y+h-r);
    ctx.arcTo(x+w,y+h,x+w-r,y+h,r); ctx.lineTo(x+r,y+h);
    ctx.arcTo(x,y+h,x,y+h-r,r); ctx.lineTo(x,y+r);
    ctx.arcTo(x,y,x+r,y,r); ctx.closePath();
}

async function drawCard(ctx, card, x, y, w, h, reversed, pos) {
    const r = 10;

    // Konum etiketi (üstte)
    ctx.save(); ctx.font="bold 11px Arial"; ctx.textAlign="center"; ctx.fillStyle="#DDDDDD";
    ctx.fillText(pos, x+w/2, y-8); ctx.restore();

    // Ters ise döndür
    ctx.save();
    if (reversed) {
        ctx.translate(x+w/2, y+h/2);
        ctx.rotate(Math.PI);
        ctx.translate(-(x+w/2), -(y+h/2));
    }

    // Kart alanını kırp (yuvarlatılmış köşe)
    ctx.save();
    roundedClip(ctx, x, y, w, h, r);
    ctx.clip();

    // Gerçek tarot görseli veya fallback
    const img = await getCardImage(card.img);
    if (img) {
        ctx.drawImage(img, x, y, w, h);
    } else {
        const bg = ctx.createLinearGradient(x,y,x+w,y+h);
        bg.addColorStop(0,"#1a0533"); bg.addColorStop(1,"#2d1257");
        ctx.fillStyle=bg; ctx.fillRect(x,y,w,h);
        ctx.font="24px Arial"; ctx.textAlign="center"; ctx.fillStyle=card.color;
        ctx.fillText(card.symbol, x+w/2, y+h/2+8);
        ctx.font="bold 11px Arial"; ctx.fillStyle="#FFF";
        ctx.fillText(card.name.toUpperCase(), x+w/2, y+h-10);
    }
    ctx.restore(); // clip restore
    ctx.restore(); // rotation restore

    // Çerçeve
    ctx.save();
    roundedClip(ctx, x, y, w, h, r);
    ctx.strokeStyle = reversed ? "#FF6B6B" : card.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Ters etiketi (altta)
    if (reversed) {
        ctx.save(); ctx.font="bold 10px Arial"; ctx.textAlign="center"; ctx.fillStyle="#FF6B6B";
        ctx.fillText("(TERS)", x+w/2, y+h+13); ctx.restore();
    }
}

async function buildCanvas(selections) {
    const W=530, H=240;
    const canvas=createCanvas(W,H);
    const ctx=canvas.getContext("2d");
    const bg=ctx.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,"#0d0120"); bg.addColorStop(1,"#1a0533");
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    ctx.fillStyle="rgba(255,255,255,0.45)";
    for(let i=0;i<70;i++){
        ctx.beginPath();
        ctx.arc(Math.random()*W,Math.random()*H,Math.random()*1.3,0,Math.PI*2);
        ctx.fill();
    }
    const cW=112,cH=168,pad=28;
    const sx=(W-(3*cW+2*pad))/2, sy=30;
    for(let i=0;i<3;i++){
        await drawCard(ctx,selections[i].card,sx+i*(cW+pad),sy,cW,cH,selections[i].reversed,POSITIONS[i]);
    }
    return canvas.toBuffer("image/png");
}

/* ─── UI ─────────────────────────────────────────────────── */
function cardSelectMenu(step, usedIndices) {
    const opts = CARDS
        .map((c,i) => ({ c, i }))
        .filter(({i}) => !usedIndices.includes(i))
        .map(({c,i}) => new StringSelectMenuOptionBuilder()
            .setLabel(`${i + 1}. Kart`)
            .setValue(String(i))
        );
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`tarot_card_${step}`)
            .setPlaceholder(`${step + 1}. kartını seç`)
            .addOptions(opts.slice(0,25))
    );
}

function orientationRow(step, onayE, iptalE) {
    const duzBtn = new ButtonBuilder().setCustomId(`tarot_orient_${step}_upright`).setLabel("Düz").setStyle(ButtonStyle.Success);
    const tersBtn = new ButtonBuilder().setCustomId(`tarot_orient_${step}_reversed`).setLabel("Ters").setStyle(ButtonStyle.Danger);
    if (onayE) duzBtn.setEmoji(emojiObj(onayE));
    if (iptalE) tersBtn.setEmoji(emojiObj(iptalE));
    return new ActionRowBuilder().addComponents(duzBtn, tersBtn);
}

function buildV2(text, rows=[]) {
    const c = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
    if (rows.length) {
        c.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        for (const r of rows) c.addActionRowComponents(r);
    }
    return { components: [c], flags: MessageFlags.IsComponentsV2 };
}

function buildStepText(step, prevNames, onayStr, tarotStr, tarotkartStr) {
    const labels = ["1. kart", "2. kart", "3. kart"];
    const steps = labels.map((lbl,i) => {
        if (i < step) return `${onayStr} ~~${lbl}~~ — ${prevNames[i]||"?"} ✓`;
        if (i === step) return `${tarotkartStr} **${lbl}** ← şu an bu`;
        return `⬜ ${lbl}`;
    }).join("\n");
    return `## ${tarotStr} Tarot Falı\n\n${steps}\n\n**${step + 1}. kartını** seç:`;
}

/* ─── Burç Sistemi ───────────────────────────────────────── */
const ZODIAC = [
    { name: "Koç",     symbol: "♈", color: "#E74C3C", element: "Ateş",  dates: [[3,21],[4,19]],  trait: "Cesur, enerjik, tutkulu ve doğrudan. İlk hareket eden sensin.",        compat: ["Aslan","Yay","Kova","Ikizler"],  challenge: "Terazi,Yengeç" },
    { name: "Boğa",    symbol: "♉", color: "#27AE60", element: "Toprak", dates: [[4,20],[5,20]],  trait: "Sadık, sabırlı, pratik ve şehvet düşkün. Güzeli seversin.",           compat: ["Başak","Oğlak","Yengeç","Balık"],  challenge: "Kova,Akrep" },
    { name: "Ikizler", symbol: "♊", color: "#F39C12", element: "Hava",   dates: [[5,21],[6,20]],  trait: "Meraklı, uyumlu, sosyal ve zeki. Konuşmayı çok seversin.",            compat: ["Koç","Aslan","Terazi","Kova"],     challenge: "Yay,Balık" },
    { name: "Yengeç",  symbol: "♋", color: "#5DADE2", element: "Su",     dates: [[6,21],[7,22]],  trait: "Sezgisel, koruyucu, duygusal ve ev sevgisi yüksek.",                  compat: ["Akrep","Balık","Boğa","Başak"],   challenge: "Koç,Terazi" },
    { name: "Aslan",   symbol: "♌", color: "#F4D03F", element: "Ateş",   dates: [[7,23],[8,22]],  trait: "Karizmatik, cömert, lider ruhlu ve gurur sahibi.",                   compat: ["Koç","Yay","Ikizler","Terazi"],   challenge: "Akrep,Kova" },
    { name: "Başak",   symbol: "♍", color: "#82E0AA", element: "Toprak", dates: [[8,23],[9,22]],  trait: "Analitik, düzene düşkün, titiz ve yardımsever.",                     compat: ["Boğa","Oğlak","Yengeç","Akrep"],  challenge: "Yay,Balık" },
    { name: "Terazi",  symbol: "♎", color: "#BB8FCE", element: "Hava",   dates: [[9,23],[10,22]], trait: "Diplomatik, adalet sever, estetik ve dengeli.",                       compat: ["Ikizler","Kova","Aslan","Yay"],    challenge: "Koç,Yengeç" },
    { name: "Akrep",   symbol: "♏", color: "#922B21", element: "Su",     dates: [[10,23],[11,21]],trait: "Yoğun, dönüşümcü, gizemli ve güçlü sezgili.",                        compat: ["Yengeç","Balık","Başak","Oğlak"], challenge: "Aslan,Kova" },
    { name: "Yay",     symbol: "♐", color: "#E67E22", element: "Ateş",   dates: [[11,22],[12,21]],trait: "Macera sever, felsefi, iyimser ve özgürlükçü.",                       compat: ["Koç","Aslan","Terazi","Ikizler"], challenge: "Başak,Balık" },
    { name: "Oğlak",   symbol: "♑", color: "#7F8C8D", element: "Toprak", dates: [[12,22],[1,19]], trait: "Disiplinli, hırslı, sorumlu ve gerçekçi.",                            compat: ["Boğa","Başak","Akrep","Balık"],   challenge: "Koç,Aslan" },
    { name: "Kova",    symbol: "♒", color: "#3498DB", element: "Hava",   dates: [[1,20],[2,18]],  trait: "Yenilikçi, bağımsız, insancıl ve vizyoner.",                          compat: ["Ikizler","Terazi","Koç","Yay"],   challenge: "Akrep,Boğa" },
    { name: "Balık",   symbol: "♓", color: "#9B59B6", element: "Su",     dates: [[2,19],[3,20]],  trait: "Sezgisel, empatik, sanatsal ve hayalperest. Hayal dünyasında yaşarsın.", compat: ["Yengeç","Akrep","Boğa","Oğlak"], challenge: "Ikizler,Başak" },
];

function parseDate(str) {
    const m = str.trim().match(/^(\d{1,2})[.\/-](\d{1,2})(?:[.\/-]\d{2,4})?$/);
    if (!m) return null;
    let a = parseInt(m[1]), b = parseInt(m[2]);
    let gun, ay;
    if (a >= 1 && a <= 12 && b >= 1 && b <= 31) { gun = b; ay = a; }
    else if (b >= 1 && b <= 12 && a >= 1 && a <= 31) { gun = a; ay = b; }
    else return null;
    if (gun < 1 || gun > 31 || ay < 1 || ay > 12) return null;
    return { gun, ay };
}

function getZodiac(gun, ay) {
    if ((ay === 3 && gun >= 21) || (ay === 4 && gun <= 19)) return ZODIAC[0];
    if ((ay === 4 && gun >= 20) || (ay === 5 && gun <= 20)) return ZODIAC[1];
    if ((ay === 5 && gun >= 21) || (ay === 6 && gun <= 20)) return ZODIAC[2];
    if ((ay === 6 && gun >= 21) || (ay === 7 && gun <= 22)) return ZODIAC[3];
    if ((ay === 7 && gun >= 23) || (ay === 8 && gun <= 22)) return ZODIAC[4];
    if ((ay === 8 && gun >= 23) || (ay === 9 && gun <= 22)) return ZODIAC[5];
    if ((ay === 9 && gun >= 23) || (ay === 10 && gun <= 22)) return ZODIAC[6];
    if ((ay === 10 && gun >= 23) || (ay === 11 && gun <= 21)) return ZODIAC[7];
    if ((ay === 11 && gun >= 22) || (ay === 12 && gun <= 21)) return ZODIAC[8];
    if ((ay === 12 && gun >= 22) || (ay === 1 && gun <= 19)) return ZODIAC[9];
    if ((ay === 1 && gun >= 20) || (ay === 2 && gun <= 18)) return ZODIAC[10];
    return ZODIAC[11]; // Balık
}

function buildZodiacText(z, tarotStr) {
    return [
        `## ${tarotStr} Yıldız Uyumu`,
        ``,
        `${z.symbol} **${z.name}** • ${z.element} Burcu`,
        ``,
        `> ${z.trait}`,
        ``,
        `**Uyumlu Burçlar:** ${z.compat.map(c => `\`${c}\``).join(" • ")}`,
        `**Dikkatli Ol:** ${z.challenge.split(",").map(c => `\`${c}\``).join(" • ")}`,
        ``,
        `-# Burç bilgisi yalnızca eğlence amaçlıdır`,
    ].join("\n");
}

/* ─── Export ─────────────────────────────────────────────── */
module.exports = {
    Isim: "tarot",
    Komut: ["tarot", "fal", "kart"],
    Kullanim: "tarot",
    Aciklama: "3 kartlı tarot falı. 50.000 coin karşılığı kendi kartlarını seçersin.",
    Kategori: "fun",
    Extend: true,
    onLoad(client) {},

    async onRequest(client, message, args) {
        const userId  = message.author.id;
        const guild   = message.guild;
        const emjs    = global.emojiler || {};

        const paraEmoji  = getE(client, emjs?.Görev?.Para);
        const onayEmoji  = guild.emojiGöster(emjs?.Onay);
        const iptalEmoji = guild.emojiGöster(emjs?.Iptal);
        const infoEmoji  = getE(client, emjs?.info);
        const tarotEmoji = getE(client, emjs?.tarot);
        const tarotkartEmoji = getE(client, emjs?.tarotkart);

        const paraStr      = emojiStr(paraEmoji)      || "🪙";
        const onayStr      = emojiStr(onayEmoji)      || "✅";
        const iptalStr     = emojiStr(iptalEmoji)     || "❌";
        const infoStr      = emojiStr(infoEmoji)      || "ℹ️";
        const tarotStr     = emojiStr(tarotEmoji)     || "🔮";
        const tarotkartStr = emojiStr(tarotkartEmoji) || "🃏";

        if (activeSessions.has(userId)) {
            return message.reply({ content: `${iptalStr} Zaten devam eden bir tarot seansın var!`, allowedMentions: { parse: [] } })
                .then(m => setTimeout(() => m.delete().catch(()=>{}), 5000));
        }

        const isOwner = (global.sistem?.OWNERS || []).includes(userId);

        if (!isOwner) {
            const record = await TarotCD.findById(userId).catch(()=>null);
            if (record?.lastReading) {
                const diff = Date.now() - new Date(record.lastReading).getTime();
                if (diff < COOLDOWN_MS) {
                    const nextTs = Math.floor((new Date(record.lastReading).getTime() + COOLDOWN_MS) / 1000);
                    return message.reply(buildV2(`## ${tarotStr} Tarot Falı\n\n${iptalStr} Yıldızlar henüz hizalanmadı...\nBir sonraki bakış: <t:${nextTs}:R>`));
                }
            }
        }

        const balance = isOwner ? Infinity : await client.Economy.viewBalance(userId, 1);
        if (!isOwner && balance < COST) {
            return message.reply(buildV2(
                `## ${tarotStr} Tarot Falı\n\n${iptalStr} Yetersiz bakiye!\n**Gerekli:** \`${COST.toLocaleString()}\` ${paraStr}\n**Bakiyeniz:** \`${balance.toLocaleString()}\` ${paraStr}`
            ));
        }

        const startBtn = new ButtonBuilder().setCustomId(`tarot_start_${userId}`).setLabel("Fal Baktır").setStyle(ButtonStyle.Primary);
        if (tarotEmoji) startBtn.setEmoji(emojiObj(tarotEmoji));
        const cancelBtn = new ButtonBuilder().setCustomId(`tarot_cancel_${userId}`).setLabel("İptal").setStyle(ButtonStyle.Secondary);
        if (iptalEmoji) cancelBtn.setEmoji(emojiObj(iptalEmoji));

        const introText = [
            `## ${tarotStr} Tarot Falı`,
            ``,
            `**${message.author.displayName}**, karanlık suların içinden üç kart seçeceksin.`,
            `Her kart bir dönemi temsil eder — geçmişin, şimdinin ve geleceğin.`,
            ``,
            `> ${infoStr} **Nasıl çalışır?**`,
            `> • 22 kart arasından **kendin seçersin**`,
            `> • Her kart için **Düz mü Ters mi** belirtirsin`,
            `> • Ters kart farklı anlam taşır`,
            ``,
            ...(isOwner ? [] : [
                `${paraStr} **Ücret:** \`${COST.toLocaleString()}\` coin`,
                `${paraStr} **Bakiyeniz:** \`${balance.toLocaleString()}\` coin`,
            ]),
        ].join("\n");

        const msg = await message.reply({ ...buildV2(introText, [new ActionRowBuilder().addComponents(startBtn, cancelBtn)]), allowedMentions: { parse: [] } });

        const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === userId, time: 5*60*1000 });
        let session = null;

        collector.on("collect", async (i) => {
            await i.deferUpdate().catch(()=>{});

            if (i.customId === `tarot_cancel_${userId}`) {
                activeSessions.delete(userId);
                collector.stop("cancelled");
                return msg.edit(buildV2(`## ${tarotStr} Tarot Falı\n\n${iptalStr} Fal iptal edildi.`)).catch(()=>{});
            }

            if (i.customId === `tarot_start_${userId}`) {
                if (!isOwner) await client.Economy.updateBalance(userId, COST, "remove", 1, true);
                activeSessions.set(userId, { step: 0, cardIndex: null, selections: [] });
                session = activeSessions.get(userId);
                return msg.edit(buildV2(buildStepText(0, [], onayStr, tarotStr, tarotkartStr), [cardSelectMenu(0, [])])).catch(()=>{});
            }

            if (!session) session = activeSessions.get(userId);
            if (!session) return;

            if (i.customId === `tarot_card_${session.step}`) {
                const chosen = parseInt(i.values[0]);
                session.cardIndex = chosen;
                activeSessions.set(userId, session);
                const card = CARDS[chosen];
                const txt = buildStepText(session.step, session.selections.map(s=>s.card.name), onayStr, tarotStr, tarotkartStr)
                    + `\n\n> Seçilen: **${card.num} — ${card.name}**\n\n**Bu kart düz mü çıktı, ters mi?**`;
                return msg.edit(buildV2(txt, [orientationRow(session.step, onayEmoji, iptalEmoji)])).catch(()=>{});
            }

            if (i.customId.startsWith(`tarot_orient_${session.step}_`)) {
                const reversed = i.customId.endsWith("_reversed");
                session.selections.push({ card: CARDS[session.cardIndex], reversed });
                session.step++;
                activeSessions.set(userId, session);

                if (session.step === 3) {
                    activeSessions.delete(userId);
                    collector.stop("done");
                    if (!isOwner) await TarotCD.findByIdAndUpdate(userId, { lastReading: new Date() }, { upsert: true }).catch(()=>{});

                    const buffer = await buildCanvas(session.selections);
                    const att    = new AttachmentBuilder(buffer, { name: "tarot.png" });

                    const lines = [`## ${tarotStr} Tarot Falı — Sonuç`, ``, `**${message.author.displayName}** için yıldızlar şunu söylüyor:`, ``];
                    for (let idx=0; idx<3; idx++) {
                        const { card, reversed: rev } = session.selections[idx];
                        lines.push(`${POS_EMOJI[idx]} **${POSITIONS[idx]}** — ${card.num} ${card.name}${rev?" *(Ters)*":""}`);
                        lines.push(`*${POS_SUBTITLES[idx]}*`);
                        lines.push(`${card.symbol} ${rev ? card.reversed : card.upright}`);
                        lines.push(``);
                    }
                    lines.push(`-# Tarot yalnızca eğlence amaçlıdır • Bir sonraki bakış 24 saat sonra`);

                    const yildizBtn = new ButtonBuilder()
                        .setCustomId(`tarot_yildiz_${userId}`)
                        .setLabel("Yıldız Uyumuna Bak")
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji(appEmoji("White") || "✨");

                    const resultContainer = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")));
                    const btnContainer = new ContainerBuilder()
                        .addActionRowComponents(new ActionRowBuilder().addComponents(yildizBtn));

                    await msg.edit({
                        components: [resultContainer, btnContainer],
                        files: [att],
                        flags: MessageFlags.IsComponentsV2
                    }).catch(()=>{});

                    // Yıldız uyumu collector
                    const yildizCollector = msg.createMessageComponentCollector({
                        filter: ii => ii.user.id === userId && ii.customId === `tarot_yildiz_${userId}`,
                        time: 5 * 60 * 1000,
                        max: 1
                    });
                    yildizCollector.on("collect", async (ii) => {
                        await ii.deferUpdate().catch(()=>{});
                        yildizBtn.setDisabled(true);
                        await msg.edit({
                            components: [resultContainer, new ContainerBuilder().addActionRowComponents(new ActionRowBuilder().addComponents(yildizBtn))],
                            flags: MessageFlags.IsComponentsV2
                        }).catch(()=>{});

                        const ask = await message.channel.send({
                            ...buildV2(`## ✨ Yıldız Uyumu\n\n${tarotStr} **${message.author.displayName}**, doğum tarihini yaz:\n> Örnek: **15/03** veya **15.03**`),
                            allowedMentions: { parse: [] }
                        });

                        const msgCollector = message.channel.createMessageCollector({
                            filter: m2 => m2.author.id === userId,
                            time: 60 * 1000,
                            max: 5
                        });
                        msgCollector.on("collect", async (m2) => {
                            const parsed = parseDate(m2.content);
                            m2.delete().catch(()=>{});
                            if (!parsed) return;
                            msgCollector.stop("found");
                            const zodiac = getZodiac(parsed.gun, parsed.ay);
                            ask.edit(buildV2(buildZodiacText(zodiac, tarotStr))).catch(()=>{});
                        });
                        msgCollector.on("end", (_, reason) => {
                            if (reason !== "found") ask.edit(buildV2(`## ✨ Yıldız Uyumu\n\n${iptalStr} Geçerli bir tarih girilmedi.`)).catch(()=>{});
                        });
                    });
                    return;
                }

                const usedIdx = session.selections.map(s => CARDS.indexOf(s.card));
                return msg.edit(buildV2(
                    buildStepText(session.step, session.selections.map(s=>s.card.name), onayStr, tarotStr, tarotkartStr),
                    [cardSelectMenu(session.step, usedIdx)]
                )).catch(()=>{});
            }
        });

        collector.on("end", (_, reason) => {
            activeSessions.delete(userId);
            if (reason === "time") msg.edit(buildV2(`## ${tarotStr} Tarot Falı\n\n${iptalStr} Süre doldu. Seansın kapandı.`)).catch(()=>{});
        });
    }
};
