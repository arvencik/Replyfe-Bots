'use strict';

const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    ChannelType, MessageFlags, PermissionFlagsBits,
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");

const EkipAtama = require('../../../../Global/Databases/Schemas/Ekip.Atama');

// Komutu kullanabilecek user ID'leri
const YETKILI_USERS = new Set([
    '485837416670953484',
    '1357734678995534036',
    '853004320315801600'
]);

const DONEM_MS = 14 * 24 * 60 * 60 * 1000; // 14 gun

const KAT = {
    chat: {
        label: 'Chat',
        denetleyici: '1471243340228988960',
        sorumlu: '1435639669076525176',
        yoneticiKanal: '1502767819744477296',
        threadKanal: '1502768026989105365'
    },
    stream: {
        label: 'Streamer',
        denetleyici: '1471243349854785715',
        sorumlu: '1435639674323472465',
        yoneticiKanal: '1502768062787616789',
        threadKanal: '1502768091782713344'
    },
    public: {
        label: 'Public',
        denetleyici: '1471243342867075113',
        sorumlu: '1435639671962210377',
        yoneticiKanal: '1502768127535091862',
        threadKanal: '1502768163408838807'
    }
};

// Fisher-Yates shuffle
function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// Tam rotasyon: eski threadleri sil, yeni atama yap
async function ekipAtaYap(client, guild, katKey) {
    const kat = KAT[katKey];

    await guild.members.fetch().catch(() => { });

    const dList = guild.members.cache
        .filter(m => !m.user.bot && m.roles.cache.has(kat.denetleyici))
        .map(m => m);
    const sList = guild.members.cache
        .filter(m => !m.user.bot && m.roles.cache.has(kat.sorumlu))
        .map(m => m);

    if (dList.length === 0) return { error: 'Bu kategori için Denetleyici rolünde kimse yok.' };

    // Eski atamalari kapat ve threadleri sil
    const eskiEkipler = await EkipAtama.find({ Kategori: katKey, Active: true });
    for (const e of eskiEkipler) {
        if (e.ThreadId) {
            const t = guild.channels.cache.get(e.ThreadId)
                || await guild.channels.fetch(e.ThreadId).catch(() => null);
            if (t) await t.delete('Yeni dönem baslatildi').catch(() => { });
        }
    }
    await EkipAtama.updateMany({ Kategori: katKey, Active: true }, { $set: { Active: false } });

    // Karistir ve round-robin dagit
    const shuffled = shuffle([...sList]);
    const assignments = dList.map(lider => ({ lider, uyeler: [] }));
    shuffled.forEach((s, i) => assignments[i % dList.length].uyeler.push(s));

    const threadKanal = guild.channels.cache.get(kat.threadKanal)
        || await guild.channels.fetch(kat.threadKanal).catch(() => null);

    // Thread kanalinin izinlerini ayarla:
    // @everyone göremez, bot her şeyi yönetir, denetleyici kanalı görür ama ManageThreads YOK (diğer threadleri göremez),
    // sorumlu kanalı görür (private thread erişimi için gerekli) ama kanalda mesaj atamaz
    if (threadKanal && threadKanal.permissionOverwrites) {
        await threadKanal.permissionOverwrites.set([
            {
                id: guild.roles.everyone,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            },
            {
                id: client.user.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageThreads,
                PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.CreatePrivateThreads]
            },
            {
                id: kat.denetleyici,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                deny: [PermissionFlagsBits.ManageThreads, PermissionFlagsBits.SendMessages]
            },
            {
                id: kat.sorumlu,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
                deny: [PermissionFlagsBits.ManageThreads, PermissionFlagsBits.SendMessages]
            }
        ]).catch(() => { });
    }

    const bitis = new Date(Date.now() + DONEM_MS);
    const bitisUnix = Math.floor(bitis.getTime() / 1000);
    const sonuclar = [];

    for (const { lider, uyeler } of assignments) {
        let thread = null;
        if (threadKanal) {
            thread = await threadKanal.threads.create({
                name: kat.label + ' >> ' + lider.user.username,
                type: ChannelType.PrivateThread,
                invitable: false,
                reason: kat.label + ' ekip atamasi'
            }).catch(() => null);

            if (thread) {
                await thread.members.add(lider.id).catch(() => { });
                for (const uye of uyeler) {
                    await thread.members.add(uye.id).catch(() => { });
                }
                const em = global.emojiler || {};
                const eOnay = emojiStr(guild, em.Onay || 'wortex_Onay', '✅');
                const eUye = emojiStr(guild, em.uye || 'uye', '👤');
                const eSaat = emojiStr(guild, em.saat || 'saat', '⏳');
                const eArrow = emojiStr(guild, em.Arrow || 'wortexileri', '›');
                const eStaff = emojiStr(guild, em.staff || 'berwws', '⭐');
                await thread.send({
                    content:
                        eOnay + ' **' + kat.label + ' Ekibi Kuruldu!**\n' +
                        '──────────────────────────────\n' +
                        eStaff + ' **Lider:** <@' + lider.id + '>\n' +
                        eUye + ' **Ekip (' + uyeler.length + ' kişi):** ' +
                        (uyeler.length > 0 ? uyeler.map(u => '<@' + u.id + '>').join(', ') : '*Henüz üye yok*') + '\n\n' +
                        eSaat + ' **Dönem Bitişi:** <t:' + bitisUnix + ':R>\n\n' +
                        eArrow + ' *Bu kanalda yalnızca ekip üyeleri bulunmaktadır. İyi çalışmalar!*',
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }
        }

        await EkipAtama.create({
            Kategori: katKey,
            Lider: lider.id,
            Uyeler: uyeler.map(u => u.id),
            ThreadId: thread ? thread.id : null,
            BaslangicTarihi: new Date(),
            BitisTarihi: bitis,
            Active: true
        });

        sonuclar.push({ lider, uyeler });
    }

    // Yonetici kanalini ayarla: sadece Denetleyici + bot gorur, Sorumlu goremiyor
    const yKanal = guild.channels.cache.get(kat.yoneticiKanal)
        || await guild.channels.fetch(kat.yoneticiKanal).catch(() => null);
    if (yKanal && yKanal.permissionOverwrites) {
        await yKanal.permissionOverwrites.set([
            {
                id: guild.roles.everyone,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            },
            {
                id: client.user.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels]
            },
            {
                id: kat.denetleyici,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.SendMessages]
            },
            {
                id: kat.sorumlu,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            }
        ]).catch(() => { });
    }
    if (yKanal) {
        const em = global.emojiler || {};
        const eKonfeti = emojiStr(guild, em.Konfeti || 'KonfetiGif', '♻️');
        const eStat = emojiStr(guild, em.Stat || 'wortex_stat', '📊');
        const eSaat = emojiStr(guild, em.saat || 'saat', '⏳');
        const eArrow = emojiStr(guild, em.AsagiList || 'wortexturuncu', '📋');
        const eInfo = emojiStr(guild, em.info || 'info', '💡');

        let dagitim = '';
        for (let i = 0; i < sonuclar.length; i++) {
            const { lider, uyeler } = sonuclar[i];
            const pre = i < sonuclar.length - 1 ? '├─' : '└─';
            dagitim += '`' + pre + '` Lider: <@' + lider.id + '> — **' + uyeler.length + ' Kişi**\n';
        }

        await yKanal.send({
            content:
                eKonfeti + ' **Dönemlik (14 Günlük) Takım Atamaları Başarıyla Tamamlandı!**\n' +
                '──────────────────────────────\n' +
                eStat + ' **Oluşturulan Takım Sayısı:** `' + sonuclar.length + '`\n' +
                eSaat + ' **Bitiş Zamanı:** <t:' + bitisUnix + ':R>\n\n' +
                eArrow + ' **Dağıtım Detayları:**\n' + dagitim + '\n' +
                eInfo + ' *Tüm Kullanıcılar İlgili Thread Kanallarına Tanımlanmıştır.*',
            allowedMentions: { parse: [] }
        }).catch(() => { });
    }

    return { sonuclar, bitis };
}

// Senkronize Et: rol degisikliklerini threadlara yansitr
async function senkronizeEt(client, guild, katKey) {
    const kat = KAT[katKey];

    await guild.members.fetch().catch(() => { });

    const mevcutSorumlular = new Set(
        guild.members.cache
            .filter(m => !m.user.bot && m.roles.cache.has(kat.sorumlu))
            .map(m => m.id)
    );

    const aktifEkipler = await EkipAtama.find({ Kategori: katKey, Active: true });
    if (aktifEkipler.length === 0) {
        return { error: 'Aktif atama bulunamadı. Önce "Yeni Dönem Başlat" kullanın.' };
    }

    let atilanlar = 0, eklenenler = 0;

    // Rolunu kaybedenler threaddan cikarilir
    for (const ekip of aktifEkipler) {
        const cikacaklar = ekip.Uyeler.filter(uid => !mevcutSorumlular.has(uid));
        if (cikacaklar.length > 0) {
            if (ekip.ThreadId) {
                const t = guild.channels.cache.get(ekip.ThreadId);
                if (t) {
                    for (const uid of cikacaklar) {
                        await t.members.remove(uid).catch(() => { });
                    }
                }
            }
            await EkipAtama.updateOne({ _id: ekip._id }, { $pull: { Uyeler: { $in: cikacaklar } } });
            atilanlar += cikacaklar.length;
        }
    }

    // Rol kazanip atamasiz kalanlar esit dagitilir
    const guncellenmisEkipler = await EkipAtama.find({ Kategori: katKey, Active: true });
    const atananIds = new Set(guncellenmisEkipler.flatMap(e => e.Uyeler));
    const yeniGelecekler = [...mevcutSorumlular].filter(uid => !atananIds.has(uid));

    for (const uid of yeniGelecekler) {
        guncellenmisEkipler.sort((a, b) => a.Uyeler.length - b.Uyeler.length);
        const hedef = guncellenmisEkipler[0];
        hedef.Uyeler.push(uid);
        await EkipAtama.updateOne({ _id: hedef._id }, { $push: { Uyeler: uid } });
        if (hedef.ThreadId) {
            const t = guild.channels.cache.get(hedef.ThreadId);
            if (t) await t.members.add(uid).catch(() => { });
        }
        eklenenler++;
    }

    return { atilanlar, eklenenler };
}

// Bot emojisi çözümleyici
function emojiData(guild, emojiName) {
    if (!emojiName || !guild) return null;
    const e = guild.emojiGöster(emojiName);
    return e ? { id: e.id, name: e.name } : null;
}

function emojiStr(guild, emojiName, fallback) {
    const e = guild.emojiGöster(emojiName);
    return e ? (e.animated ? '<a:' + e.name + ':' + e.id + '>' : '<:' + e.name + ':' + e.id + '>') : (fallback || '');
}

// Components V2 panel oluştur
function buildPanel(guild) {
    const em = global.emojiler || {};

    const syncBtn = new ButtonBuilder().setCustomId('ekp_b_sync').setLabel('Senkronize Et').setStyle(ButtonStyle.Primary);
    const viewBtn = new ButtonBuilder().setCustomId('ekp_b_view').setLabel('Ekipler').setStyle(ButtonStyle.Secondary);
    const yeniBtn = new ButtonBuilder().setCustomId('ekp_b_yeni').setLabel('Yeni Dönem Başlat').setStyle(ButtonStyle.Success);
    const kapatBtn = new ButtonBuilder().setCustomId('ekp_b_kapat').setLabel('Kapat').setStyle(ButtonStyle.Danger);

    const eSync = emojiData(guild, em.loading || 'loading');
    const eView = emojiData(guild, em.staff || 'staff');
    const eYeni = emojiData(guild, em.Onay || 'wortex_Onay');
    const eKapat = emojiData(guild, em.Iptal || 'wortex_Iptal');

    if (eSync) syncBtn.setEmoji(eSync);
    if (eView) viewBtn.setEmoji(eView);
    if (eYeni) yeniBtn.setEmoji(eYeni);
    if (eKapat) kapatBtn.setEmoji(eKapat);

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                '### ⚙️ Ekipler Sistemi\n' +
                '**Senkronize Et** — Tüm kategorilerdeki rol değişikliklerini threadlara yansıtır.\n' +
                '**Ekipler** — Belirli bir kategorinin mevcut ekiplerini görüntüler.\n' +
                '**Yeni Dönem Başlat** — Tüm kategorilerde 14 günlük yeni dönem başlatır, threadları yeniler.'
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(new ActionRowBuilder().addComponents(syncBtn, viewBtn, yeniBtn, kapatBtn));
}

// Kategori seçme menüsü (sadece view için)
function buildKatSelect(guild) {
    const em = global.emojiler || {};
    const eChat = emojiData(guild, em.mesaj || 'BgulMessage');
    const eStream = emojiData(guild, em.ses || 'BgulMicrophone');
    const ePublic = emojiData(guild, em.uye || 'uye');

    const opts = [
        new StringSelectMenuOptionBuilder().setLabel('Chat').setValue('chat'),
        new StringSelectMenuOptionBuilder().setLabel('Streamer').setValue('stream'),
        new StringSelectMenuOptionBuilder().setLabel('Public').setValue('public'),
    ];
    if (eChat) opts[0].setEmoji(eChat);
    if (eStream) opts[1].setEmoji(eStream);
    if (ePublic) opts[2].setEmoji(ePublic);

    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ekp_s_view')
            .setPlaceholder('Görüntülenecek kategoriyi seçin...')
            .addOptions(opts)
    );
}

module.exports = {
    Isim: "ekipler",
    Komut: ["ekipler"],
    Kullanim: "ekipler",
    Aciklama: "Ekip atama ve senkronizasyon panelini açar. (Yetkili Kullanıcılar)",
    Kategori: "kurucu",
    Extend: true,

    onLoad: function (client) {

        // Otomatik 14-gunluk rotasyon kontrolu
        const autoKontrol = async () => {
            const guildId = global.sistem && global.sistem.SERVER && global.sistem.SERVER.ID;
            if (!guildId) return;
            const guild = client.guilds.cache.get(guildId);
            if (!guild) return;

            for (const katKey of Object.keys(KAT)) {
                const sonEkip = await EkipAtama
                    .findOne({ Kategori: katKey, Active: true })
                    .sort({ BitisTarihi: 1 })
                    .catch(() => null);

                if (sonEkip && sonEkip.BitisTarihi && sonEkip.BitisTarihi < new Date()) {
                    console.log('[Ekipler] ' + katKey + ' kategorisi icin otomatik rotasyon baslatiliyor...');
                    await ekipAtaYap(client, guild, katKey)
                        .catch(err => console.error('[Ekipler AutoRotasyon ' + katKey + ']', err));
                }
            }
        };

        // Baslangictan 15 sn sonra kontrol et, sonra her saat
        setTimeout(() => {
            autoKontrol();
            setInterval(autoKontrol, 60 * 60 * 1000);
        }, 15000);

        // Interaction handler
        client.on('interactionCreate', async (interaction) => {
            try {
                if (!interaction.guild) return;
                const cid = interaction.customId;
                if (!cid || !cid.startsWith('ekp_')) return;

                // Yetki kontrolu
                if (!YETKILI_USERS.has(interaction.user.id)) {
                    return interaction.reply({ content: 'Bu işlemi yapmak için yetkiniz yok.', flags: MessageFlags.Ephemeral });
                }

                // Kapat
                if (cid === 'ekp_b_kapat') {
                    return interaction.message.delete().catch(() => { });
                }

                // ── Senkronize Et (tüm kategoriler) ──────────────────────────────
                if (cid === 'ekp_b_sync') {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const satirlar = [];
                    for (const katKey of Object.keys(KAT)) {
                        const kat = KAT[katKey];
                        const result = await senkronizeEt(client, interaction.guild, katKey).catch(err => ({ error: String(err) }));
                        if (result.error) {
                            satirlar.push('❌ **' + kat.label + ':** ' + result.error);
                        } else {
                            satirlar.push('✅ **' + kat.label + ':** Çıkarılan `' + result.atilanlar + '` · Eklenen `' + result.eklenenler + '`');
                        }
                    }
                    return interaction.editReply({ content: '**' + (appEmoji("restore") || "🔄") + ' Tüm Kategoriler Senkronize Edildi**\n' + satirlar.join('\n') });
                }

                // ── Ekipler (görüntüle) → kategori seç ───────────────────────────
                if (cid === 'ekp_b_view') {
                    return interaction.reply({
                        components: [buildKatSelect(interaction.guild)],
                        flags: MessageFlags.Ephemeral
                    });
                }

                // ── Yeni Dönem Başlat (tüm kategoriler) ──────────────────────────
                if (cid === 'ekp_b_yeni') {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const satirlar = [];
                    for (const katKey of Object.keys(KAT)) {
                        const kat = KAT[katKey];
                        const result = await ekipAtaYap(client, interaction.guild, katKey).catch(err => ({ error: String(err) }));
                        if (result.error) {
                            satirlar.push('❌ **' + kat.label + ':** ' + result.error);
                        } else {
                            const bitisUnix = Math.floor(result.bitis.getTime() / 1000);
                            satirlar.push('✅ **' + kat.label + ':** `' + result.sonuclar.length + '` takım · Bitiş <t:' + bitisUnix + ':R>');
                        }
                    }
                    return interaction.editReply({ content: '**♻️ Tüm Kategoriler için Yeni Dönem Başlatıldı**\n' + satirlar.join('\n') });
                }

                // ── Ekipler görüntüleme: kategori seçildi ────────────────────────
                if (interaction.isStringSelectMenu() && cid === 'ekp_s_view') {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const katKey = interaction.values[0];
                    const kat = KAT[katKey];
                    if (!kat) return interaction.editReply({ content: 'Geçersiz kategori.' });

                    const aktifEkipler = await EkipAtama.find({ Kategori: katKey, Active: true }).catch(() => []);
                    if (!aktifEkipler || aktifEkipler.length === 0) {
                        return interaction.editReply({ content: '**' + kat.label + '** için aktif ekip ataması yok.' });
                    }

                    const bitisDate = aktifEkipler[0].BitisTarihi;
                    const bitisUnix = bitisDate ? Math.floor(bitisDate.getTime() / 1000) : 0;

                    let desc = '**' + kat.label + ' Ekipler** — Bitiş: <t:' + bitisUnix + ':R>\n──────────────────────────────\n';
                    for (let i = 0; i < aktifEkipler.length; i++) {
                        const e = aktifEkipler[i];
                        const pre = i < aktifEkipler.length - 1 ? '├─' : '└─';
                        desc += '`' + pre + '` <@' + e.Lider + '> — **' + e.Uyeler.length + ' üye**';
                        if (e.ThreadId) desc += ' — <#' + e.ThreadId + '>';
                        desc += '\n';
                        if (e.Uyeler.length > 0) {
                            desc += '  ' + e.Uyeler.map(uid => '<@' + uid + '>').join(', ') + '\n';
                        }
                    }
                    return interaction.editReply({ content: desc, allowedMentions: { parse: [] } });
                }

            } catch (err) {
                console.error('[Ekipler Handler]', err);
            }
        });
    },

    onRequest: async function (client, message, args) {
        if (!YETKILI_USERS.has(message.author.id)) {
            return message.reply({ content: 'Bu komutu kullanma yetkiniz yok.', allowedMentions: { repliedUser: false } })
                .then(s => setTimeout(() => s.delete().catch(() => { }), 4000));
        }

        const panel = await message.channel.send({
            components: [buildPanel(message.guild)],
            flags: MessageFlags.IsComponentsV2
        }).catch(() => null);

        message.delete().catch(() => { });

        // 5 dakika sonra paneli sil
        if (panel) setTimeout(() => panel.delete().catch(() => { }), 300000);
    }
};
