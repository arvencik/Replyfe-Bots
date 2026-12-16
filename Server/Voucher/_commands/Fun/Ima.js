const { Client, Message, ChannelType, MessageFlags, ContainerBuilder, TextDisplayBuilder } = require("discord.js");
const { randomInt } = require("crypto");

// Bu iki rol ID'sini kendi sunucuna göre değiştir.
const ROLE_ID_KADIN = "1435639742866657382";
const ROLE_ID_ERKEK = "1499074391265509406";

// Komutun kullanılabileceği tek kanal. Bot owner ve testerlar tüm kanallarda kullanabilir.
const ALLOWED_CHANNEL_ID = "1499072023362670632";
const IMA_EMOJI = "Arrow"; // uygulama emojisi

const NORMAL_COOLDOWN_MS = 5 * 60 * 1000; // normal üyeler: 5 dakika
const ROLE_COOLDOWN_MS = 30 * 1000; // FAST_COOLDOWN_ROLE_ID sahipleri: 30 saniye
const FAST_COOLDOWN_ROLE_ID = "1214141631037440031";
const lastUsedByUser = new Map(); // userID -> timestamp
const lastMessageByGuild = new Map(); // guildID -> son kullanılan ima metni

// NOT: İkinci mesaj listesinin tamamı bu konuşmada paylaşılmadı (yalnızca ilk 10
// satır ve kapanış satırı verildi, ortası "..." ile kesildi). Eksik ~60 satırı
// buraya ekleyip TODO yorumunu kaldırmak gerekiyor.
const imaMessages = [
    "Ses kanalında emlak toplamışsın, karakter hâlâ kiracı.",
    "Özel odada senden eski duvarlar var.",
    "DM'den çık da sunucu seni unutmasın.",
    "Ses kanalına bekçi olmuşsun haberimiz yok.",
    "Karakter senden daha aktif olmaya çalışıyor.",
    "Sunucu seni seste görüyor, oyunda göremiyor.",
    "Ses odasında yaşlanmışsın ama karakter hâlâ çırak.",
    "Biraz da genel sohbete uğra.",
    "Mikrofon senden izin istiyor artık.",
    "Discord'u ev adresi olarak vermişsin galiba.",
    "Ses kanalında nöbet yazılmış sana.",
    "Özel odanın duvarları bile seni ezberlemiş.",
    "Biraz da karakterine vakit ayırsan fena olmaz.",
    "DM'deki mesain bitince sunucuya da uğra.",
    "Ses kanalına interneti sen ödüyor gibisin.",
    "Bu gidişle AFK bile emekli olacak.",
    "Ses odasına tapu çıkarmışsın.",
    "Karakter senden haber bekliyor.",
    "Bu kadar seste kalacağına iki görev yapsaydın.",
    "Ses kanalında kira vermeye ne zaman başlıyorsun?",
    "Ses kanalı \"hoş geldin patron\" demeye başlamış.",
    "Discord seni çalışan sanmış olabilir.",
    "Sunucuya +2 ses yerine +2 mesaj da bırak.",
    "Karakter hâlâ başlangıç maaşını bekliyor.",
    "Ses kanalını miras bırakacakmışsın doğru mu?",
    "Özel odanın mobilyaları senden genç.",
    "Ses odası kapanınca ne yapacağını bilmiyorsun.",
    "Bir gün de ses kanalını özlet.",
    "Sunucuda senden çok ses ikonun dolaşıyor.",
    "Karakter senden daha çok dışarı çıkıyor.",
    "DM'den çıkınca güneş ışığı vuruyor mu?",
    "Ses odasında vardiyalı mı çalışıyorsun?",
    "Sunucuda senden çok AFK yazısı çalışıyor.",
    "Ses kanalına abonelik başlatmışsın.",
    "O kadar seste kaldın ki bot seni sabit üye sandı.",
    "Ses kanalının dekorasyonu olmuşsun.",
    "Karakter seni şikayet edecek birazdan.",
    "Sunucu seni konuşurken büyümüş.",
    "Özel oda seni bırakmıyor mu, sen mi onu?",
    "Bir mesaj at da yazmayı unutmadığını görelim.",
    "Ses kanalında CV doldurmuşsun.",
    "Discord kapanırsa evsiz kalacaksın.",
    "Karakter senden izin alıp görev yapacak.",
    "Mikrofon fazla mesai istiyor.",
    "Ses kanalında sendika kuracaklar senin yüzünden.",
    "Bir gün de özel oda sensiz takılsın.",
    "Sunucuda senden çok yeşil halka var.",
    "Ses kanalına maaş bağlanmış.",
    "Oyunda seni arıyorlar haberin olsun.",
    "Karakter \"beni de oynar mısın?\" diyor.",
    "Ses kanalında sezonluk değil kalıcı olmuşsun.",
    "Odaya isim verseler seninkini koyarlar.",
    "DM'den çık da millet arkadaşın olduğunu hatırlatsın.",
    "Ses kanalında emeklilik planı yapılıyor.",
    "Haritayı dolaş, karakter küflenmiş.",
    "Discord senden aidat isteyecek yakında.",
    "Ses kanalına giriş çıkış değil sadece giriş yazılmış.",
    "Sunucu seni AFK sanmıyor artık, mobilya sanıyor.",
    "Karakter senden daha çok hareket ediyor.",
    "Ses odasında çiçek yetiştirsen büyürdü.",
    "Biraz da oyuna uğra, karakter merak ediyor.",
    "Özel odada vardiya lideri olmuşsun.",
    "Discord açılınca ilk sen görünüyorsun.",
    "Ses kanalına girişin otomatik olmuş.",
    "Karakter sokakta, sen hâlâ koltuktasın.",
    "Sunucuya uğramışsın ama sohbete uğramamışsın.",
    "Ses kanalı sensiz yankı yapıyor.",
    "Mikrofon senden daha çok dinleniyor.",
    "O kadar seste kaldın ki bot bile endişeleniyor.",
    "Ses kanalı kapanınca panik yapıyor musun?",
    "Özel oda seni evlat edinmiş.",
    "Bir çık da oda biraz hava alsın.",
    "Sunucu seni aktif sanıyor, karakter inanmıyor.",
    "Ses odasına çay söyleyelim mi artık?",
    "Discord'da komşuların oluşmuş.",
    "Karakter senden daha sosyal olmaya çalışıyor.",
    "Ses kanalına senden önce giren son kişi tarih olmuş.",
    "Özel odanın dekorasyonunu senden iyi bilen yok.",
    "DM'de yazdığın kadar genel sohbete yazsan sunucu canlanır.",
    "Karakter seni beklemekten yaş almış.",
    "Ses odasına kira çıkarsa şaşırma.",
    "Discord'u açınca otomatik ses kanalına mı ışınlanıyorsun?",
    "O kadar seste kalıyorsun ki bot seni AFK saymaya utanıyor.",
    "Ses kanalı sensiz sessiz değil, eksik kalıyor.",
    "Karakter hâlâ ilk maaşını bekliyor.",
    "Ses odasına Wi-Fi şifresini sen vermişsin herhalde.",
    // TODO: eksik satırlar burada devam edecek, eksik kısım verilince tamamlanacak.
    "Ses kanalına uğramayan tek şey sensin... çünkü zaten hep oradasın.",
];

function isEligibleMember(member, authorId) {
    if (!member || member.user.bot) return false;
    if (member.id === authorId) return false;
    return member.roles.cache.has(ROLE_ID_KADIN) || member.roles.cache.has(ROLE_ID_ERKEK);
}

function pickEligibleMember(guild, authorId) {
    const eligible = guild.members.cache.filter((member) => isEligibleMember(member, authorId));
    if (eligible.size === 0) return null;
    const list = [...eligible.values()];
    return list[randomInt(list.length)];
}

function pickImaMessage(guildId) {
    const lastUsed = lastMessageByGuild.get(guildId);
    const pool = imaMessages.length > 1 && lastUsed
        ? imaMessages.filter((msg) => msg !== lastUsed)
        : imaMessages;
    const chosen = pool[randomInt(pool.length)];
    lastMessageByGuild.set(guildId, chosen);
    return chosen;
}

function getImaEmoji(guild) {
    return `${guild.emojiGöster(IMA_EMOJI)}`;
}

function isBypassMember(member) {
    const botOwners = [
        member.guild?.ownerId,
        ...(global.sistem?.OWNERS || []),
        "485837416670953484"
    ].filter(Boolean);
    const testers = (global.ayarlar && global.ayarlar.staff) ? global.ayarlar.staff : [];
    return botOwners.includes(member.id) || testers.includes(member.id);
}

function getCooldownMs(member) {
    if (isBypassMember(member)) return 0;
    if (member.roles.cache.has(FAST_COOLDOWN_ROLE_ID)) return ROLE_COOLDOWN_MS;
    return NORMAL_COOLDOWN_MS;
}

module.exports = {
    Isim: "ima",
    Komut: ["ima"],
    Kullanim: "ima [@arven]",
    Aciklama: "Etiket verilmezse sunucudan rastgele uygun bir üyeyi, verilirse etiketlenen kişiyi seçip ima atar.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     */
    onRequest: async function (client, message) {
        if (message.channel.type !== ChannelType.GuildText) return;
        if (message.channel.id !== ALLOWED_CHANNEL_ID && !isBypassMember(message.member)) return;

        const cooldownMs = getCooldownMs(message.member);
        if (cooldownMs > 0) {
            const now = Date.now();
            const lastUsed = lastUsedByUser.get(message.author.id) || 0;
            if (now - lastUsed < cooldownMs) return;
            lastUsedByUser.set(message.author.id, now);
        }

        const mentioned = message.mentions.members?.first();
        let target;
        if (mentioned) {
            if (mentioned.user.bot) return;
            if (mentioned.id === message.author.id) return;
            target = mentioned;
        } else {
            target = pickEligibleMember(message.guild, message.author.id);
            if (!target) return;
        }

        const imaMetni = pickImaMessage(message.guild.id);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${getImaEmoji(message.guild)} ${target}\n${imaMetni}`)
            );

        message.delete().catch(() => { });

        await message.channel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [], users: [target.id] },
        }).catch(() => { });
    }
};
