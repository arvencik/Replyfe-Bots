const { ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, UserSelectMenuBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const emojiler = require("../../../../Global/Settings/_emojis.json");
const WeeklyBadge = require("../../../../Global/Databases/Schemas/Plugins/Weekly.Badge");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const { GOREV_TIPLERI, rozetRolleriniCoz, mergeGorev, bildirimKanali, bildirimRolleri } = require("../../../../Global/Config/Rozet.Config");
const Upstaff    = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs");
const UsersModel = require("../../../../Global/Databases/Schemas/Client.Users");
const StatsModel = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const InvitesModel = require("../../../../Global/Databases/Schemas/Global.Guild.Invites");
const sendLog    = require("../../../../Global/Functions/Logger.Helper");

const BOSH_ILERLEME = { mesaj: 0, bilet: 0, davet: 0, kayit: 0, ses: 0, yetkili: 0, stream: 0, afk: 0 };

// ─── Suistimal Koruması ──────────────────────────────────────────────────────
// Mesaj rozeti: aynı kullanıcı için art arda spam ile farm edilmesini önlemek için cooldown
const _mesajCooldown = new Map(); // userId -> son sayılan mesaj zamanı
const MESAJ_COOLDOWN_MS = 4000;

// Davet/Kayıt/Yetkili rozetleri: günlük üst limit (suistimal/farm koruması)
const _gunlukSayac = new Map(); // `${userId}:${tip}:${gun}` -> sayım
const GUNLUK_LIMIT = { davet: 20, kayit: 20, yetkili: 10 };

function _bugunAnahtari() {
    return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

// ─── Rozet Ayarları Cache (60s TTL) ──────────────────────────────────────────
// Görev hedefleri, slot → rol eşlemesi ve bildirim ayarları (.ysetup → Rozet Ayarları)
let _cache = null;
let _cacheAt = 0;
const CACHE_TTL = 60000;

async function getDbOverrides() {
    if (_cache && Date.now() - _cacheAt < CACHE_TTL) return _cache;
    const doc = await GUILD_SETTINGS.findOne({ guildID: global.sistem?.SERVER?.ID })
        .select("Ayarlar.rozetGorevler Ayarlar.rozetRolleri Ayarlar.rozetBildirimKanali Ayarlar.rozetBildirimRolleri").lean().catch(() => null);
    _cache = doc?.Ayarlar || {};
    _cacheAt = Date.now();
    return _cache;
}

// Cache'i dışarıdan temizlemek için (web client'tan güncelleme gelince)
function invalidateCache() {
    _cache = null;
    _cacheAt = 0;
}

// ─── Yardımcı Fonksiyonlar ───────────────────────────────────────────────────

// Üyenin sahip olduğu TÜM rozet rollerini döndürür, gorev alanı DB override + default merge edilmiş
async function getRozetRol(member, dbOverrides) {
    if (!member?.roles?.cache) return null;
    if (!dbOverrides) dbOverrides = await getDbOverrides();
    const sonuc = [];
    for (const [id, data] of Object.entries(rozetRolleriniCoz(dbOverrides))) {
        if (member.roles.cache.has(id)) {
            sonuc.push({ id, ...data, gorev: mergeGorev(data.slot, dbOverrides.rozetGorevler, id) });
        }
    }
    return sonuc.length > 0 ? sonuc : null;
}

function progressBar(guild, current, max) {
    const pct = Math.min(current / max, 1);
    const total = 10;
    const filled = Math.round(pct * total);
    const empty = total - filled;

    const e = (key) => guild.emojiGöster(emojiler.Bar?.[key]) || '';
    const filledStart = e('FilledStart');
    const filledMid   = e('FilledMiddle');
    const filledEnd   = e('FilledEnd');
    const emptyStart  = e('EmptyStart');
    const emptyMid    = e('Empty');
    const emptyEnd    = e('EmptyEnd');

    if (filled === 0)     return `${emptyStart}${emptyMid.repeat(total - 1)}${emptyEnd}`;
    if (filled === total) return `${filledStart}${filledMid.repeat(total - 1)}${filledEnd}`;
    return `${filledStart}${filledMid.repeat(filled - 1)}${filledEnd}${emptyMid.repeat(empty - 1)}${emptyEnd}`;
}

function buildPanel(guild, uye, veri, rozetRoller, hafta) {
    if (!Array.isArray(rozetRoller)) rozetRoller = [rozetRoller];
    const ilerleme = veri?.ilerleme || {};

    let toplamPct = 0;
    let toplamGorev = 0;
    let tamamlanan = 0;
    let detayList = '';
    let afkTarget = null;
    let afkCounted = false;

    for (const rozetRol of rozetRoller) {
        const gorevler = rozetRol.gorev;
        const gorevKeys = Object.keys(gorevler);

        if (rozetRoller.length > 1) {
            const rolObj = guild.roles.cache.get(rozetRol.id);
            detayList += `\n${rozetRol.icon} **${rolObj ? rolObj.name : rozetRol.isim}**\n`;
        }

        for (const key of gorevKeys) {
            // AFK ayrı bölümde gösterilecek, genel ilerlemeye sadece 1 kez katılır
            if (key === 'afk') {
                if (!afkCounted) {
                    afkTarget = gorevler[key];
                    const rawAfk = ilerleme['afk'] || 0;
                    const currentAfk = rawAfk / 3600000;
                    const pctAfk = Math.min(Math.round((currentAfk / afkTarget) * 100), 100);
                    toplamPct += pctAfk;
                    toplamGorev++;
                    if (pctAfk >= 100) tamamlanan++;
                    afkCounted = true;
                }
                continue;
            }

            const target = gorevler[key];
            const rawCurrent = ilerleme[key] || 0;
            const current = (['ses', 'stream'].includes(key)) ? rawCurrent / 3600000 : rawCurrent;
            const pct = Math.min(Math.round((current / target) * 100), 100);
            toplamPct += pct;
            toplamGorev++;
            const bitti = pct >= 100;
            if (bitti) tamamlanan++;

            const gl = GOREV_TIPLERI[key];
            const statusEmoji = bitti
                ? (guild.emojiGöster(emojiler.Görev?.OK) || '✅')
                : (guild.emojiGöster(emojiler.Iptal) || '❌');
            const currentStr = (['ses', 'stream'].includes(key)) ? current.toFixed(1) : current;
            const bar = progressBar(guild, current, target);

            detayList += `**${gl.label}:** \`${currentStr}/${target} ${gl.birim}\`\n`;
            detayList += `${bar} \`%${pct}\` ${statusEmoji}\n`;
        }
    }

    // AFK görevi ayrı bölüm olarak en sona
    if (afkTarget !== null) {
        const rawAfk = ilerleme['afk'] || 0;
        const currentAfk = rawAfk / 3600000;
        const pctAfk = Math.min(Math.round((currentAfk / afkTarget) * 100), 100);
        const bittiAfk = pctAfk >= 100;
        const gl = GOREV_TIPLERI['afk'];
        const statusEmoji = bittiAfk
            ? (guild.emojiGöster(emojiler.Görev?.OK) || '✅')
            : (guild.emojiGöster(emojiler.Iptal) || '❌');
        const bar = progressBar(guild, currentAfk, afkTarget);
        detayList += `\n🌙 **AFK Görevi**\n`;
        detayList += `**${gl.label}:** \`${currentAfk.toFixed(1)}/${afkTarget} ${gl.birim}\`\n`;
        detayList += `${bar} \`%${pctAfk}\` ${statusEmoji}\n`;
    }

    const genelPct = toplamGorev > 0 ? Math.round(toplamPct / toplamGorev) : 0;
    const genelBar = progressBar(guild, genelPct, 100);

    const rollerStr = rozetRoller.map(r => {
        const rolObj = guild.roles.cache.get(r.id);
        return rolObj ? `${rolObj}` : r.isim;
    }).join(', ');

    return new genEmbed()
        .setThumbnail(uye.user.displayAvatarURL({ size: 128 }))
        .setDescription(
            `${guild.emojiGöster(emojiler.user) || '👤'} ${uye}\n` +
            `-# ${hafta ? 'Geçen Hafta Verileri' : 'Bu Hafta Verileri'}\n` +
            `${guild.emojiGöster(emojiler.AsagiList) || ''} **Mevcut Rütbe:** ${rollerStr}\n\n` +
            `${guild.emojiGöster(emojiler.Stat) || '📊'} **Genel İlerleme Durumu**\n` +
            `${genelBar} \`%${genelPct}\`\n` +
            `└ Görev Durumu : \`${tamamlanan}/${toplamGorev} Tamamlandı\`\n\n` +
            `${guild.emojiGöster(emojiler.Görev?.Takvim) || '🎯'} **Detaylı Görev Listesi**\n` +
            detayList +
            `\n📝 *Detaylı Bilgi İçin Aşağıdaki Butonları Kullanabilirsiniz.*`
        );
}

function buildLiderlik(guild, sirali) {
    const madalyalar = ['🥇', '🥈', '🥉'];
    let liste = '';

    sirali.forEach((item, i) => {
        const medal = madalyalar[i] || `**${i + 1}.**`;
        const uye = guild.members.cache.get(item._id);
        const isim = uye ? `@${uye.user.username}` : `<@${item._id}>`;
        const rolIsimler = (item.roleIds || [item.roleId]).map(id => {
            const rol = guild.roles.cache.get(id);
            return rol ? `${rol}` : id;
        }).join(', ');
        liste += `${medal} ${isim}\nRütbe: ${rolIsimler} \`%${item.pct}\`\n\n`;
    });

    const tamamlayanlar = sirali.filter(x => x.pct >= 100).length;
    const ort = sirali.length > 0 ? Math.round(sirali.reduce((a, b) => a + b.pct, 0) / sirali.length) : 0;

    return new genEmbed()
        .setDescription(
            `${guild.emojiGöster(emojiler.BpButtons?.Liderlik) || '🏆'} **Rozet Liderlik Tablosu**\n` +
            `-# Haftalık Performans Sıralaması\n\n` +
            (liste || '*Henüz veri yok.*') +
            `─────────────────────\n` +
            `${guild.emojiGöster(emojiler.Görev?.OK) || '✅'} \`${tamamlayanlar} yetkili görevlerini tamamladı!\`\n` +
            `${guild.emojiGöster(emojiler.uye) || '👤'} \`Toplam ${sirali.length} katılımcı\`\n` +
            `${guild.emojiGöster(emojiler.Stat) || '📊'} \`Ortalama ilerleme %${ort}\`\n\n` +
            `-# Son Senkronizasyon: ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
        );
}

// ─── Rozet Tamamlanma Bildirimi ───────────────────────────────────────────────

function formatRolSuresi(ms) {
    if (!ms || ms <= 0) return 'Bilinmiyor';
    const toplamSaat = Math.floor(ms / 3600000);
    const toplamGun  = Math.floor(toplamSaat / 24);
    const saatKalan  = toplamSaat % 24;
    const ay         = Math.floor(toplamGun / 30);
    const kalanGun   = toplamGun % 30;
    const hafta      = Math.floor(kalanGun / 7);
    const gun        = kalanGun % 7;
    const parts = [];
    if (ay > 0)        parts.push(`${ay} Ay`);
    if (hafta > 0)     parts.push(`${hafta} Hafta`);
    if (gun > 0)       parts.push(`${gun} Gün`);
    if (saatKalan > 0) parts.push(`${saatKalan} Saat`);
    return parts.length > 0 ? parts.join(' ') : '1 Saatten Az';
}

async function _getStaffsHavuz(guildId) {
    const doc = await GUILD_SETTINGS.findOne({ guildID: guildId }).select('Ayarlar._staffs').lean().catch(() => null);
    return doc?.Ayarlar?._staffs || [];
}

async function _sendBildirim(userId, guild, uye, rozetRoller, ilerleme, isReminder) {
    try {
        const rozetAyarlari = await getDbOverrides();
        const kanal = guild.channels.cache.get(bildirimKanali(rozetAyarlari));
        if (!kanal) return;

        const eGet  = (key) => guild.emojiGöster(key);
        const ePrint = (key) => guild.emojiGöster(key) || '';

        const staffsHavuz  = await _getStaffsHavuz(guild.id);
        const mevcutStaff  = staffsHavuz.find(s => uye.roles.cache.has(s.rol));
        const mevcutIdx    = staffsHavuz.indexOf(mevcutStaff);
        const sonrakiStaff = mevcutIdx >= 0 ? staffsHavuz[mevcutIdx + 1] : null;

        const upstaffData = await Upstaff.findOne({ _id: userId }).lean().catch(() => null);
        const rolSuresi   = upstaffData?.Rolde ? formatRolSuresi(Date.now() - Number(upstaffData.Rolde)) : 'Bilinmiyor';

        const taskLines = [];
        for (const rr of rozetRoller) {
            const rolObj  = guild.roles.cache.get(rr.id);
            const rolIsim = rolObj ? rolObj.name : rr.isim;
            for (const [key, target] of Object.entries(rr.gorev)) {
                const raw     = ilerleme[key] || 0;
                const current = (['ses', 'stream', 'afk'].includes(key)) ? (raw / 3600000).toFixed(1) : raw;
                const gl      = GOREV_TIPLERI[key];
                const okEmoji = ePrint(emojiler.Görev?.OK) || '✅';
                taskLines.push(`${okEmoji} **${rolIsim}:** ${gl.label} \`${current}/${target} ${gl.birim}\``);
            }
        }

        const mevcutRolStr  = mevcutStaff  ? `<@&${mevcutStaff.rol}>`  : 'Bilinmiyor';
        const sonrakiRolStr = sonrakiStaff ? `<@&${sonrakiStaff.rol}>` : '*(son yetki — yükseltme yok)*';
        const etiketler     = bildirimRolleri(rozetAyarlari).map(id => `<@&${id}>`).join(' | ');
        const eUser         = ePrint(emojiler.user);
        const eList         = ePrint(emojiler.AsagiList);
        const eStat         = ePrint(emojiler.Stat);

        // Rozet rolü ile terfi havuzu (_staffs) eşleşmiyorsa uyarı ekle
        const tamamlananRozetIdleri = rozetRoller.map(rr => rr.id);
        const eslesmeVarMi = !!mevcutStaff && tamamlananRozetIdleri.includes(mevcutStaff.rol);
        const uyumsuzlukUyarisi = !eslesmeVarMi
            ? `\n\n${ePrint(emojiler.Iptal)} **Uyarı:** Üyenin terfi havuzundaki (\`_staffs\`) mevcut rolü, tamamladığı rozet rolüyle eşleşmiyor. Yükselt butonuna basmadan önce kontrol edin.`
            : '';

        const embed = new genEmbed()
            .setThumbnail(uye.user.displayAvatarURL({ size: 128 }))
            .setAuthor({ name: isReminder ? '🏆 Rozet Hatırlatıcı' : '🏆 Rozet Tamamlandı' })
            .setDescription(
                `${eUser} ${uye} rozetlerini tamamladı ve yükselmeyi bekliyor.\n\n` +
                `${eList} **Roldeki Süre:** \`${rolSuresi}\`\n` +
                `${eList} **Bulunduğu Rol:** ${mevcutRolStr}\n` +
                `${eList} **Yükseleceği Rol:** ${sonrakiRolStr}\n\n` +
                `${eStat} **Tamamlanan Görevler:**\n` +
                taskLines.join('\n') +
                uyumsuzlukUyarisi
            );

        const yukseltBtn = new ButtonBuilder()
            .setCustomId(`rozet_yukselim_yukselt_${userId}`)
            .setLabel('Yükselt')
            .setStyle(ButtonStyle.Success);
        const bekletBtn = new ButtonBuilder()
            .setCustomId(`rozet_yukselim_beklet_${userId}`)
            .setLabel('Beklet (2 Gün)')
            .setStyle(ButtonStyle.Primary);
        const reddetBtn = new ButtonBuilder()
            .setCustomId(`rozet_yukselim_reddet_${userId}`)
            .setLabel('Reddet')
            .setStyle(ButtonStyle.Danger);

        try {
            const eOnay  = eGet(emojiler.Onay);
            const eSaat  = eGet(emojiler.saat);
            const eIptal = eGet(emojiler.Iptal);
            if (eOnay)  yukseltBtn.setEmoji({ id: eOnay.id });
            if (eSaat)  bekletBtn.setEmoji({ id: eSaat.id });
            if (eIptal) reddetBtn.setEmoji({ id: eIptal.id });
        } catch {}

        const row = new ActionRowBuilder().addComponents(yukseltBtn, bekletBtn, reddetBtn);

        await kanal.send({
            content: `${etiketler}\n${uye}`,
            embeds: [embed],
            components: [row],
            allowedMentions: { parse: ['roles', 'users'] }
        });

        await WeeklyBadge.updateOne(
            { _id: userId },
            { $set: { bildirimAtildi: true }, $unset: { bekletSonra: '' } },
            { upsert: true }
        );
    } catch (err) {
        console.error('[RozetBildirim] _sendBildirim hatası:', err);
    }
}

async function checkAndSendRozetBildirim(userId, guild) {
    try {
        const veri = await WeeklyBadge.findOne({ _id: userId }).lean().catch(() => null);
        if (veri?.bildirimAtildi) return;
        if (veri?.bekletSonra && new Date(veri.bekletSonra) > new Date()) return;

        const uye = guild.members.cache.get(userId);
        if (!uye?.roles?.cache) return;

        const dbOverrides = await getDbOverrides();
        const rozetRoller = await getRozetRol(uye, dbOverrides);
        if (!rozetRoller) return;

        const ilerleme = veri?.ilerleme || {};
        for (const rr of rozetRoller) {
            for (const [key, target] of Object.entries(rr.gorev)) {
                const raw     = ilerleme[key] || 0;
                const current = (['ses', 'stream', 'afk'].includes(key)) ? raw / 3600000 : raw;
                if (current < target) return;
            }
        }

        await _sendBildirim(userId, guild, uye, rozetRoller, ilerleme, false);
    } catch {}
}

async function sifirlaRozetIlerleme(userId) {
    await WeeklyBadge.updateOne(
        { _id: userId },
        { $set: { ilerleme: BOSH_ILERLEME, bildirimAtildi: false }, $unset: { bekletSonra: '' } },
        { upsert: true }
    ).catch(() => {});
}

// ─── Sıfırlama Menüsü (Components V2) ───────────────────────────────────────

// Tek bir kullanıcının ilerlemesini arşivleyip sıfırlar (gecenHafta'ya taşıyarak)
async function _arsivleVeSifirlaTek(userId) {
    const k = await WeeklyBadge.findOne({ _id: userId }).lean().catch(() => null);
    if (!k) return false;
    const simdi = new Date();
    await WeeklyBadge.updateOne({ _id: userId }, {
        $set: {
            gecenHafta: { hafta: k.hafta, roleId: k.roleId, ilerleme: k.ilerleme || {} },
            hafta: simdi,
            ilerleme: BOSH_ILERLEME,
            bildirimAtildi: false,
        },
        $unset: { bekletSonra: '' }
    }, { upsert: true }).catch(() => {});
    return true;
}

// Tüm kayıtlı yetkililerin ilerlemesini sıfırlar, sıfırlanan kişi sayısını döndürür
async function _genelSifirla() {
    const tumKayitlar = await WeeklyBadge.find({}).lean().catch(() => []);
    let sayac = 0;
    for (const k of tumKayitlar) {
        const ok = await _arsivleVeSifirlaTek(k._id);
        if (ok) sayac++;
    }
    return sayac;
}

function _buildSifirlaAnaMenu(guild) {
    const e = (key) => guild.emojiGöster(key) || '';
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### ${e(emojiler.Iptal) || '🔄'} Rozet Sıfırlama Sistemi`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${e(emojiler.AsagiList) || '▾'} **Kişi Bazlı** — Seçtiğiniz tek bir üyenin rozet ilerlemesini sıfırlar.\n` +
                `${e(emojiler.AsagiList) || '▾'} **Genel** — Kayıtlı **tüm** yetkililerin rozet ilerlemesini sıfırlar.\n\n` +
                `${appEmoji("unlam") || "⚠️"} *Bu işlemler geri alınamaz, dikkatli kullanın.*`
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('rozet_sifirla_kisi').setLabel('Kişi Bazlı').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('rozet_sifirla_genel').setLabel('Genel').setStyle(ButtonStyle.Danger)
            )
        );
}

function _buildKisiSecEkrani(guild) {
    const e = (key) => guild.emojiGöster(key) || '';
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${e(emojiler.uye) || '👤'} Kişi Bazlı Sıfırlama\n` +
                `Rozet ilerlemesini sıfırlamak istediğiniz üyeyi aşağıdan seçin.`
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new UserSelectMenuBuilder().setCustomId('rozet_sifirla_kisi_select').setPlaceholder('Bir üye seçin...').setMinValues(1).setMaxValues(1)
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('rozet_sifirla_geri').setLabel('Geri').setStyle(ButtonStyle.Secondary)
            )
        );
}

function _buildKisiOnayEkrani(guild, hedefUye) {
    const e = (key) => guild.emojiGöster(key) || '';
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${e(emojiler.Iptal) || '⚠️'} Emin misiniz?\n` +
                `${hedefUye} kullanıcısının rozet ilerlemesini sıfırlamak üzeresiniz.`
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`rozet_sifirla_kisi_onayla_${hedefUye.id}`).setLabel('Evet, Sıfırla').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('rozet_sifirla_geri').setLabel('Vazgeç').setStyle(ButtonStyle.Secondary)
            )
        );
}

function _buildGenelOnayEkrani(guild) {
    const e = (key) => guild.emojiGöster(key) || '';
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${e(emojiler.Iptal) || '⚠️'} Emin misiniz?\n` +
                `Kayıtlı **TÜM** yetkililerin rozet ilerlemesi sıfırlanacak. Bu işlem geri alınamaz.`
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('rozet_sifirla_genel_onayla').setLabel('Evet, Hepsini Sıfırla').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('rozet_sifirla_geri').setLabel('Vazgeç').setStyle(ButtonStyle.Secondary)
            )
        );
}

function _buildSifirlaSonucEkrani(guild, mesaj) {
    const e = (key) => guild.emojiGöster(key) || '';
    return new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${e(emojiler.Onay) || '✅'} ${mesaj}`)
    );
}

async function performRozetYukseltme(uye, guild, executorId, staffsHavuz) {
    const yetkiBilgisi = staffsHavuz.find(s => uye.roles.cache.has(s.rol));
    if (!yetkiBilgisi) return { ok: false, hata: 'Mevcut yetki bulunamadı.' };
    const idx    = staffsHavuz.indexOf(yetkiBilgisi);
    const rolBul = staffsHavuz[idx + 1];
    if (!rolBul) return { ok: false, hata: 'Son yetkide, yükseltme yapılamaz.' };

    await Upstaff.updateOne({ _id: uye.id }, { $set: { "Yönetim": false, "Rolde": Date.now() } }, { upsert: true });

    await UsersModel.updateOne({ _id: uye.id }, {
        $push: { "StaffLogs": { Date: Date.now(), Process: "YÜKSELTİLME", Role: rolBul.rol, Author: executorId } }
    }, { upsert: true });

    const staffRolePool = new Set();
    staffsHavuz.forEach(s => {
        if (s.rol) staffRolePool.add(s.rol);
        if (Array.isArray(s.exrol)) s.exrol.forEach(r => r && staffRolePool.add(r));
    });
    const newRoles = [];
    uye.roles.cache.forEach(role => { if (!staffRolePool.has(role.id)) newRoles.push(role.id); });
    newRoles.push(rolBul.rol);
    if (Array.isArray(rolBul.exrol) && rolBul.exrol.length) newRoles.push(...rolBul.exrol);
    await uye.roles.set([...new Set(newRoles)]).catch(() => {});

    await Upstaff.updateOne({ _id: uye.id }, {
        $set: {
            "Mission": {
                Tagged: 0, Register: 0, Invite: 0, Staff: 0, completedMission: 0,
                CompletedStaff: false, CompletedInvite: false, Sorumluluk: 0,
                CompletedSorumluluk: false, CompletedAllVoice: false,
                CompletedPublicVoice: false, CompletedTagged: false, CompletedRegister: false
            }
        }
    }, { upsert: true });

    const logContent = `<@${executorId}> yöneticisi, <@${uye.id}> üyesini <@&${rolBul.rol}> rolüne yükseltti (Rozet tamamlama).\n\n*bu işlem veritabanında kayıtlı kalır.*`;
    sendLog({ guildID: guild.id, channelName: "terfi-log", content: { embeds: [new genEmbed().setDescription(logContent)] }, type: "embed" }).catch(() => {});

    await StatsModel.updateOne({ guildID: guild.id, userID: uye.id }, {
        $set: { "taskVoiceStats": new Map(), "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0 }
    }, { upsert: true });

    const inviteData = await InvitesModel.findOne({ userID: uye.id }).lean().catch(() => null);
    const inviteBase = inviteData ? (inviteData.total || 0) : 0;
    await Upstaff.updateOne({ _id: uye.id }, {
        $set: { "Point": 0, "staffNo": Number(rolBul.No) + 1, "staffExNo": rolBul.No, "Yetkili": 0, "Görev": 0, "Invite": 0, "Tag": 0, "Register": 0, "Ses": new Map(), "Mesaj": 0, "Bonus": 0, "Toplantı": 0, "Etkinlik": 0, "Responsibilitys": {}, "InviteBase": inviteBase }
    }, { upsert: true });

    await sifirlaRozetIlerleme(uye.id);

    return { ok: true, rolAdi: guild.roles.cache.get(rolBul.rol)?.name || rolBul.rol };
}

// ─── Komut ───────────────────────────────────────────────────────────────────
module.exports = {
    Isim: "rozet",
    Komut: ["rozettakip", "badge", "haftalikrozet", "weekly"],
    Kullanim: "rozet [@arven]",
    Aciklama: "Haftalık rozet takip sistemini gösterir.",
    Kategori: "staff",
    Extend: true,

    onLoad: function (client) {
        // Suistimal koruması Map'lerini her saat temizle (bellek şişmesini önlemek için)
        setInterval(() => {
            const bugun = _bugunAnahtari();
            for (const key of _gunlukSayac.keys()) {
                if (!key.endsWith(bugun)) _gunlukSayac.delete(key);
            }
            const cutoff = Date.now() - 3600000;
            for (const [uid, ts] of _mesajCooldown.entries()) {
                if (ts < cutoff) _mesajCooldown.delete(uid);
            }
        }, 60 * 60 * 1000);

        // Beklet hatırlatıcılarını her 10 dakikada kontrol et
        setInterval(async () => {
            try {
                const now     = new Date();
                const pending = await WeeklyBadge.find({ bekletSonra: { $lte: now, $ne: null } }).lean();
                for (const doc of pending) {
                    await WeeklyBadge.updateOne(
                        { _id: doc._id },
                        { $unset: { bekletSonra: '' }, $set: { bildirimAtildi: false } }
                    );
                    const guild = client.guilds.cache.get(global.sistem?.SERVER?.ID);
                    if (!guild) continue;
                    await checkAndSendRozetBildirim(doc._id, guild).catch(() => {});
                }
            } catch {}
        }, 10 * 60 * 1000);
    },

    onRequest: async function (client, message, args) {
        let hedef = message.mentions.members.first();
        if (!hedef && args[0] && /^\d{17,20}$/.test(args[0])) {
            hedef = await message.guild.members.fetch(args[0]).catch(() => null);
        }
        if (!hedef) hedef = message.member;

        if (args[0] === 'sıfırla' || args[0] === 'sifirla') {
            const testers = global.ayarlar?.staff || [];
            const isTester = testers.includes(message.author.id);
            if (!isTester) {
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu sadece tester yetkisine sahip kullanıcılar kullanabilir.` }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
            }

            const sifirlaMsg = await message.reply({
                components: [_buildSifirlaAnaMenu(message.guild)],
                flags: MessageFlags.IsComponentsV2
            });

            const sifirlaCollector = sifirlaMsg.createMessageComponentCollector({ filter: i => i.user.id === message.author.id, time: 120000 });

            sifirlaCollector.on('collect', async (i) => {
                try {
                    if (i.customId === 'rozet_sifirla_kisi') {
                        await i.update({ components: [_buildKisiSecEkrani(message.guild)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                    }

                    else if (i.customId === 'rozet_sifirla_genel') {
                        await i.update({ components: [_buildGenelOnayEkrani(message.guild)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                    }

                    else if (i.customId === 'rozet_sifirla_geri') {
                        await i.update({ components: [_buildSifirlaAnaMenu(message.guild)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                    }

                    else if (i.customId === 'rozet_sifirla_kisi_select' && i.isUserSelectMenu()) {
                        const hedefUye = i.members?.first() || await message.guild.members.fetch(i.values[0]).catch(() => null);
                        if (!hedefUye) {
                            return i.update({ components: [_buildSifirlaSonucEkrani(message.guild, `${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Üye sunucuda bulunamadı.`)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                        }
                        await i.update({ components: [_buildKisiOnayEkrani(message.guild, hedefUye)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                    }

                    else if (i.customId.startsWith('rozet_sifirla_kisi_onayla_')) {
                        const uid = i.customId.replace('rozet_sifirla_kisi_onayla_', '');
                        const ok  = await _arsivleVeSifirlaTek(uid);
                        const mesaj = ok
                            ? `<@${uid}> için rozet verileri sıfırlandı.`
                            : `<@${uid}> için kayıtlı bir rozet verisi bulunamadı.`;
                        await i.update({ components: [_buildSifirlaSonucEkrani(message.guild, mesaj)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => {});
                        sifirlaCollector.stop();
                    }

                    else if (i.customId === 'rozet_sifirla_genel_onayla') {
                        await i.deferUpdate().catch(() => {});
                        const sayac = await _genelSifirla();
                        await i.editReply({ components: [_buildSifirlaSonucEkrani(message.guild, `Toplam **${sayac}** yetkilinin rozet verileri sıfırlandı.`)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                        sifirlaCollector.stop();
                    }
                } catch (err) {
                    console.error('[RozetSifirlaMenu] Hata:', err);
                }
            });

            sifirlaCollector.on('end', (collected, reason) => {
                if (reason === 'time') {
                    sifirlaMsg.edit({ components: [_buildSifirlaSonucEkrani(message.guild, `${message.guild.emojiGöster(emojiler.Iptal) || '⏱️'} Menü süresi doldu.`)], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                }
            });

            return;
        }

        const dbOverrides = await getDbOverrides();
        const rozetRoller = await getRozetRol(hedef, dbOverrides);
        if (!rozetRoller) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${hedef} için tanımlı bir sorumluluk/denetleyici rolü bulunamadı.` }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        let veri = await WeeklyBadge.findOne({ _id: hedef.id }).lean().catch(() => null);
        const embed = buildPanel(message.guild, hedef, veri, rozetRoller, null);
        embed.setAuthor({ name: '🏆 Rozet Takip Sistemi' });

        const yenileBtn = new ButtonBuilder().setCustomId(`rozet_yenile_${hedef.id}`).setLabel('Yenile').setStyle(ButtonStyle.Secondary);
        const liderlikBtn = new ButtonBuilder().setCustomId('rozet_liderlik').setLabel('Liderlik').setStyle(ButtonStyle.Danger);
        const gecenHaftaBtn = new ButtonBuilder().setCustomId(`rozet_gecenhafta_${hedef.id}`).setLabel('Geçen Hafta').setStyle(ButtonStyle.Primary);

        try {
            const eLiderlik = message.guild.emojiGöster(emojiler.BpButtons?.Liderlik);
            const eYenile   = message.guild.emojiGöster(emojiler.Onay);
            if (eLiderlik) liderlikBtn.setEmoji({ id: eLiderlik.id });
            if (eYenile)   yenileBtn.setEmoji({ id: eYenile.id });
        } catch {}

        const row = new ActionRowBuilder().addComponents(yenileBtn, liderlikBtn, gecenHaftaBtn);
        const msg = await message.reply({ embeds: [embed], components: [row] });
        const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === message.author.id, time: 120000 });

        collector.on('collect', async i => {
            try { await i.deferUpdate().catch(() => {}); } catch {}

            if (i.customId.startsWith('rozet_yenile_')) {
                const uid = i.customId.split('_')[2];
                const uye = message.guild.members.cache.get(uid) || await message.guild.members.fetch(uid).catch(() => null);
                if (!uye) return;
                const fresh_db = await getDbOverrides();
                const rr = await getRozetRol(uye, fresh_db);
                if (!rr) return;
                const fresh = await WeeklyBadge.findOne({ _id: uid }).lean().catch(() => null);
                const freshEmbed = buildPanel(message.guild, uye, fresh, rr, null);
                freshEmbed.setAuthor({ name: '🏆 Rozet Takip Sistemi' });
                await msg.edit({ embeds: [freshEmbed], components: [row] }).catch(() => {});
            }

            else if (i.customId === 'rozet_liderlik') {
                const tumKayitlar = await WeeklyBadge.find({}).lean().catch(() => []);
                const fresh_db = await getDbOverrides();
                const sirali = [];

                for (const k of tumKayitlar) {
                    const uye = message.guild.members.cache.get(k._id);
                    if (!uye) continue;
                    const rr = await getRozetRol(uye, fresh_db);
                    if (!rr) continue;

                    const il = k.ilerleme || {};
                    let toplamPct = 0, toplamGorev = 0;
                    for (const rozetRol of rr) {
                        for (const [key, target] of Object.entries(rozetRol.gorev)) {
                            const raw = il[key] || 0;
                            const current = (['ses', 'stream', 'afk'].includes(key)) ? raw / 3600000 : raw;
                            toplamPct += Math.min((current / target) * 100, 100);
                            toplamGorev++;
                        }
                    }
                    sirali.push({ _id: k._id, roleIds: rr.map(r => r.id), roleId: rr[0].id, pct: toplamGorev > 0 ? Math.round(toplamPct / toplamGorev) : 0 });
                }

                sirali.sort((a, b) => b.pct - a.pct);
                const lEmbed = buildLiderlik(message.guild, sirali.slice(0, 10));
                lEmbed.setAuthor({ name: '🏆 Rozet Liderlik Tablosu' });

                const geriBtn = new ButtonBuilder().setCustomId('rozet_geri').setLabel('Ana Menüye Dön').setStyle(ButtonStyle.Secondary);
                try { const eGeri = message.guild.emojiGöster(emojiler.geri); if (eGeri) geriBtn.setEmoji({ id: eGeri.id }); } catch {}
                await msg.edit({ embeds: [lEmbed], components: [new ActionRowBuilder().addComponents(geriBtn)] }).catch(() => {});
            }

            else if (i.customId.startsWith('rozet_gecenhafta_')) {
                const uid = i.customId.split('_')[3];
                const uye = message.guild.members.cache.get(uid) || await message.guild.members.fetch(uid).catch(() => null);
                if (!uye) return;
                const fresh_db = await getDbOverrides();
                const rr = await getRozetRol(uye, fresh_db);
                if (!rr) return;
                const fresh = await WeeklyBadge.findOne({ _id: uid }).lean().catch(() => null);
                const gecen = fresh?.gecenHafta;

                if (!gecen?.ilerleme) {
                    return i.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Geçen hafta verisi bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                }

                const gecenEmbed = buildPanel(message.guild, uye, { ilerleme: gecen.ilerleme }, rr, gecen.hafta);
                gecenEmbed.setAuthor({ name: '🏆 Rozet Takip Sistemi — Geçen Hafta' });
                const geriBtn = new ButtonBuilder().setCustomId('rozet_geri').setLabel('Ana Menüye Dön').setStyle(ButtonStyle.Secondary);
                try { const eGeri = message.guild.emojiGöster(emojiler.geri); if (eGeri) geriBtn.setEmoji({ id: eGeri.id }); } catch {}
                await msg.edit({ embeds: [gecenEmbed], components: [new ActionRowBuilder().addComponents(geriBtn)] }).catch(() => {});
            }

            else if (i.customId === 'rozet_geri') {
                const fresh_db = await getDbOverrides();
                const fresh = await WeeklyBadge.findOne({ _id: hedef.id }).lean().catch(() => null);
                const freshRr = await getRozetRol(hedef, fresh_db);
                const refreshEmbed = buildPanel(message.guild, hedef, fresh, freshRr || rozetRoller, null);
                refreshEmbed.setAuthor({ name: '🏆 Rozet Takip Sistemi' });
                await msg.edit({ embeds: [refreshEmbed], components: [row] }).catch(() => {});
            }
        });

        collector.on('end', () => { msg.edit({ components: [] }).catch(() => {}); });
    }
};

// ─── Tracker (diğer dosyalardan çağrılır) ────────────────────────────────────
async function rozetTrack(userId, guild, tip, miktar = 1) {
    try {
        if (!guild) return;
        const uye = guild.members.cache.get(userId);
        if (!uye?.roles?.cache) return;

        // Mesaj farm koruması: aynı kullanıcı için minimum aralık zorunlu
        if (tip === 'mesaj') {
            const son = _mesajCooldown.get(userId) || 0;
            const simdi = Date.now();
            if (simdi - son < MESAJ_COOLDOWN_MS) return;
            _mesajCooldown.set(userId, simdi);
        }

        // Davet/Kayıt/Yetkili için günlük suistimal limiti
        if (GUNLUK_LIMIT[tip]) {
            const anahtar = `${userId}:${tip}:${_bugunAnahtari()}`;
            const sayim = _gunlukSayac.get(anahtar) || 0;
            if (sayim >= GUNLUK_LIMIT[tip]) return;
            _gunlukSayac.set(anahtar, sayim + 1);
        }

        const dbOverrides = await getDbOverrides();

        // Kullanıcının en az bir rozet rolünde bu görev tanımlı mı?
        const rozetRoller = await getRozetRol(uye, dbOverrides);
        const hasTask = !!rozetRoller && rozetRoller.some(rr => rr.gorev[tip] !== undefined);
        if (!hasTask) return;

        const ilkRolId = rozetRoller[0].id;

        await WeeklyBadge.updateOne(
            { _id: userId },
            {
                $inc: { [`ilerleme.${tip}`]: miktar },
                $setOnInsert: { hafta: new Date(), roleId: ilkRolId }
            },
            { upsert: true }
        ).catch(() => {});

        // Tamamlanma kontrolü — fire-and-forget
        checkAndSendRozetBildirim(userId, guild).catch(() => {});
    } catch {}
}

module.exports.rozetTrack = rozetTrack;
module.exports.invalidateRozetCache = invalidateCache;
// Güncel { rolID: rozet bilgisi } haritası (ayarlardaki eşlemeye göre)
module.exports.rozetRolHaritasi = async () => rozetRolleriniCoz(await getDbOverrides());
module.exports.sifirlaRozetIlerleme = sifirlaRozetIlerleme;
module.exports.performRozetYukseltme = performRozetYukseltme;
module.exports.BOSH_ILERLEME = BOSH_ILERLEME;
