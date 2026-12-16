const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const { getPrimaryGuild } = require('../../../../Global/Functions/PrimaryGuild');

/**
 * Raw event handler for GUILD_MEMBER_UPDATE to detect primary guild (badge) changes
 * @param {Object} packet - Raw packet from Discord
 */

// Cache için son işlem zamanlarını tut (çift mesaj önleme)
const lastProcessed = new Map();
// Badge durumunu hatırla (aynı state tekrar gelirse işlem yapma)
const lastIdentityState = new Map();
// Yasaklı tag durumunu hatırla (çift log önleme)
const lastYasakliTagState = new Map();
const badgeMembers = new Set();

/**
 * Gateway paketindeki primary_guild bilgisi stale/gecikmeli olabildiği için
 * (Discord tarafında bilinen bir davranış), tag rolünü VERMEDEN önce REST ile
 * gerçek durumu doğrular. Böylece bot, güncel olmayan bir pakete bakıp
 * kullanıcıya sebepsiz yere tag rolü vermez.
 */
const verifyPrimaryGuildViaRest = async (client, guildId, userId) => {
    try {
        const memberData = await client.rest.get(`/guilds/${guildId}/members/${userId}`);
        const primaryGuildData = memberData?.user?.primary_guild || {};
        const identityEnabled = primaryGuildData.identity_enabled ?? null;
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        return identityEnabled === true && global.isGuildTagPrimaryGuildId(primaryGuildId);
    } catch (err) {
        return false;
    }
};

const createEngageRow = () =>
    new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("onukap")
            .setLabel("İlgilen!")
            .setEmoji("support")
            .setStyle(ButtonStyle.Secondary)
    );

const attachEngageCollector = (message, rowBuilder, targetMember) => {
    if (!message) return;
    const collector = message.createMessageComponentCollector({
        filter: (i) => i.customId === "onukap",
        time: 1000 * 60 * 10,
        max: 1
    });

    collector.on("collect", async (interaction) => {
        try {
            await interaction.deferUpdate().catch(() => { });
            const handlerTag = interaction.user?.tag || interaction.user?.id;
            const button = rowBuilder.components[0];
            button.setDisabled(true).setLabel(handlerTag || "İlgilenildi").setStyle(ButtonStyle.Success);
            await message.edit({ components: [rowBuilder] }).catch(() => { });

            if (targetMember) {
                await targetMember
                    .send(
                        `Merhaba ${targetMember}, sunucumuzdaki yetkililerimiz durumu inceledi ve seninle ilgilenecekler. Bir sorunun varsa lütfen ${interaction.user
                        } ile iletişime geç.`
                    )
                    .catch(() => { });
            }

            await interaction
                .followUp({
                    content: "Kullanıcıyla ilgilenmek için işaretledin.",
                    flags: MessageFlags.Ephemeral
                })
                .catch(() => { });
        } catch (err) {
            console.error("[ENGAGE BUTTON ERROR]", err?.message);
        }
    });

    collector.on("end", (_, reason) => {
        if (reason === "limit" || reason === "handled") return;
        const button = rowBuilder.components[0];
        button.setDisabled(true).setLabel("Süre Doldu").setStyle(ButtonStyle.Secondary);
        message.edit({ components: [rowBuilder] }).catch(() => { });
    });
};

module.exports = async (packet) => {
    // Sadece GUILD_MEMBER_UPDATE eventlerini işle
    if (packet.t !== 'GUILD_MEMBER_UPDATE') return;

    try {
        const client = global.client;
        if (!client) return;

        const guild = client.guilds.cache.get(sistem.SERVER.ID);
        if (!guild) return;

        // User ID'yi packet'ten al
        const userId = packet.d.user?.id;
        if (!userId) return;

        // Member'ı fetch et
        let member;
        try {
            member = guild.members.cache.get(userId);
            if (!member) {
                member = await guild.members.fetch(userId);
            }
        } catch (error) {
            return;
        }

        if (!member || member.user.bot) return;

        // Yönetici kontrolü - yöneticileri atla
        if (member.permissions.has(require("discord.js").PermissionFlagsBits.Administrator)) {
            return;
        }

        // Settings yükle
        const _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID });
        if (!_findServer) return;

        const ayarlar = _findServer.Ayarlar;
        const roller = _findServer.Ayarlar;
        const kanallar = _findServer.Ayarlar;

        // Badge bilgisi değişmediyse işlemi atla (çift log ve gereksiz işlem önleme)
        const hasPrimaryGuildInfo = packet.d.user && Object.prototype.hasOwnProperty.call(packet.d.user, 'primary_guild');
        if (!hasPrimaryGuildInfo) return;

        // Primary guild bilgisini al (global helper fonksiyon)
        const { primaryGuildData, primaryGuildId } = getPrimaryGuild(packet);
        const badge = primaryGuildData.badge || null;
        const identityEnabled = primaryGuildData.identity_enabled ?? null;

        // Yasaklı guild ID kontrolü
        if (primaryGuildId && ayarlar.yasaklıguildid && Array.isArray(ayarlar.yasaklıguildid) && ayarlar.yasaklıguildid.includes(primaryGuildId)) {
            // guildMemberAdd zaten işlediyse tekrar işleme (çift DM önleme)
            if (global._yasakliJoinCooldown && global._yasakliJoinCooldown.has(userId)) return;

            // Muafiyet kontrolü
            const muafRoller = ayarlar.yasaklıGuildMuafRoller || [];
            const muafKullanicilar = ayarlar.yasaklıGuildMuafKullanicilar || [];
            if (muafKullanicilar.includes(member.id) || muafRoller.some(r => member.roles.cache.has(r))) return;

            // Eğer zaten yasaklı tag rolü varsa işlem yapma
            if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
                return;
            }

            // Çift log önleme: Aynı kullanıcı için aynı durum tekrar gelirse işlem yapma
            const yasakliTagStateKey = `${userId}_yasakli`;
            const previousYasakliState = lastYasakliTagState.get(userId);
            if (previousYasakliState === yasakliTagStateKey) {
                return;
            }
            lastYasakliTagState.set(userId, yasakliTagStateKey);

            // Yasaklı tag rolü ver
            if (roller.yasaklıTagRolü) {
                // Mevcut rolleri kaydet (bot rolleri hariç, yasaklı tag rolü hariç)
                const mevcutRoller = member.roles.cache
                    .filter(role => !role.managed && role.id !== roller.yasaklıTagRolü)
                    .map(role => role.id);

                // Rolleri veritabanına kaydet
                await Users.updateOne(
                    { _id: member.id },
                    { $set: { "YasakliTagOncekiRolleri": mevcutRoller } },
                    { upsert: true }
                ).catch(() => { });

                let success = false;
                await member.setRoles(roller.yasaklıTagRolü)
                    .then(() => { success = true; })
                    .catch((err) => {
                        success = false;
                        console.error(`[YASAKLI_GUILD] Rol verme başarısız: ${member.id}`, err.message);
                    });

                if (!success) return;

                // İsmi "Yasaklı Tag" olarak ayarla
                if (member.manageable) await member.setNickname("Yasaklı Tag").catch(() => { });

                // Kullanıcıya mesaj gönder
                await member.send(`**${guild.name}** sunucumuzda yasaklı olan bir guild tagını aldığın için cezalıya atıldın. Tagı bıraktığında cezalıdan çıkacaksın.`).catch(() => { });

                // Log kanalına mesaj at
                let kanalYasak = guild.kanalBul("yasaklı-tag-log");
                if (kanalYasak) {
                    let yasakliTagEmbed = new genEmbed();
                    await kanalYasak.send({
                        embeds: [
                            yasakliTagEmbed
                                .setDescription(`${member} adlı üye <t:${String(Date.now()).slice(0, 10)}:R> yasaklı guild ID'si (${primaryGuildId}) primary guild olarak ayarladığı için yasaklı tag rolü verildi.`)
                                .setColor("Red")
                        ]
                    }).catch(() => { });
                }
            }
            return; // Yasaklı guild kontrolü yapıldı, devam etme
        }

        // Yasaklı tag'dan çıkma kontrolü (yasaklı tag rolü var ama artık yasaklı guild değil)
        if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
            // jailRolü ile yasaklıTagRolü aynıysa, kullanıcının gerçekten yasaklıTag'lı olup olmadığını kontrol et
            // (Sadece jail'de olan ama yasaklıTag olmayan kullanıcıları yanlışlıkla çıkarmamak için)
            const yasakliCheckData = await Users.findOne({ _id: member.id }).catch(() => null);
            if (roller.jailRolü === roller.yasaklıTagRolü && (!yasakliCheckData || !yasakliCheckData.YasakliTagOncekiRolleri)) {
                return; // Bu kullanıcı cezalı, yasaklıTag değil — dokunma
            }
            // Primary guild yasaklı değil veya yoksa yasaklı tag'dan çık
            let isBannedGuild = primaryGuildId && ayarlar.yasaklıguildid && Array.isArray(ayarlar.yasaklıguildid) && ayarlar.yasaklıguildid.includes(primaryGuildId);

            // Paketteki primary_guild bilgisi eksik/null olabilir (rol değişikliği paketi vb.)
            // REST API ile doğrula
            if (!isBannedGuild && ayarlar.yasaklıguildid && Array.isArray(ayarlar.yasaklıguildid) && ayarlar.yasaklıguildid.length > 0) {
                try {
                    const memberData = await client.rest.get(`/guilds/${guild.id}/members/${member.id}`);
                    const realPrimaryGuild = memberData?.user?.primary_guild || {};
                    const realPrimaryGuildId = realPrimaryGuild.identity_guild_id || null;
                    const realIdentityEnabled = realPrimaryGuild.identity_enabled ?? null;
                    if (realIdentityEnabled === true && realPrimaryGuildId && ayarlar.yasaklıguildid.includes(realPrimaryGuildId)) {
                        isBannedGuild = true;
                    }
                } catch (err) { }
            }

            // Username'de yasaklı tag varsa da kaldırma
            if (!isBannedGuild && ayarlar.yasakTaglar && ayarlar.yasakTaglar.some(tag => member.user.username.includes(tag))) {
                isBannedGuild = true;
            }

            if (!isBannedGuild) {
                // Çift log önleme: Aynı kullanıcı için aynı durum tekrar gelirse işlem yapma
                const yasakliTagCikisStateKey = `${userId}_cikis`;
                const previousYasakliCikisState = lastYasakliTagState.get(userId);
                if (previousYasakliCikisState === yasakliTagCikisStateKey) {
                    return;
                }
                lastYasakliTagState.set(userId, yasakliTagCikisStateKey);
                // Kaydedilmiş eski rolleri kontrol et
                const userData = await Users.findOne({ _id: member.id }).catch(() => null);
                const oncekiRoller = userData?.YasakliTagOncekiRolleri;

                let success = false;
                // Yasaklı tag rolünü kaldır
                await member.roles.remove(roller.yasaklıTagRolü)
                    .then(() => { success = true; })
                    .catch((err) => {
                        success = false;
                        console.error(`[YASAKLI_GUILD] Rol alma başarısız: ${member.id}`, err.message);
                    });

                if (!success) return;

                // Eski rolleri geri ver veya kayıtsız rolleri ver
                if (oncekiRoller && Array.isArray(oncekiRoller) && oncekiRoller.length > 0) {
                    // Eski rolleri geri ver (bot rolleri ile birlikte)
                    await member.setRoles(oncekiRoller).catch(() => { });
                } else {
                    // Eski rolleri yoksa kayıtsız rolleri ver
                    if (roller.kayıtsızRolleri && Array.isArray(roller.kayıtsızRolleri)) {
                        await member.setRoles(roller.kayıtsızRolleri).catch(() => { });
                    }
                }

                // İsmi sıfırla (kayıtsız veya İsim | Yaş)
                if (member.manageable) {
                    if (ayarlar.isimyas) {
                        await member.setNickname("İsim | Yaş").catch(() => { });
                    } else {
                        await member.setNickname("Kayıtsız").catch(() => { });
                    }
                }

                // Veritabanından eski rolleri temizle
                await Users.updateOne(
                    { _id: member.id },
                    { $unset: { "YasakliTagOncekiRolleri": "" } }
                ).catch(() => { });

                // Kullanıcıya mesaj gönder
                await member.send(`**${guild.name}** sunucumuzun yasaklı taglarından birine sahip olduğun için cezalıdaydın ve şimdi bu yasaklı tagı çıkardığın için cezalıdan çıkarıldın!`).catch(() => { });

                // Log kanalına mesaj at
                let kanalYasak = guild.kanalBul("yasaklı-tag-log");
                if (kanalYasak) {
                    let yasakliTagCikisEmbed = new genEmbed();
                    await kanalYasak.send({
                        embeds: [
                            yasakliTagCikisEmbed
                                .setDescription(`${member} adlı üye <t:${String(Date.now()).slice(0, 10)}:R> yasaklı tag durumundan çıktı. Primary guild'i artık yasaklı listede değil.`)
                                .setColor("Green")
                        ]
                    }).catch(() => { });
                }
            }
        }

        const hasTagRole = roller.tagRolü ? member.roles.cache.has(roller.tagRolü) : false;

        // Guild tag sistemi kapalıysa geri kalan tag işlemlerini yapma
        if (!ayarlar.guildtag) return;

        const isIdentityActive = identityEnabled === true;
        const matchesGuild = global.isGuildTagPrimaryGuildId(primaryGuildId);

        // buildTaggedSet ve getTaggedCount fonksiyonlarını önce tanımla
        let embed = new genEmbed();
        const buildTaggedSet = () => {
            const uniqueIds = new Set(badgeMembers);

            guild.members.cache.forEach(m => {
                // tagRolü varsa kontrol et
                if (roller.tagRolü && m.roles.cache.has(roller.tagRolü)) uniqueIds.add(m.id);
                // tag varsa kontrol et
                if (ayarlar.tag && (m.user?.username?.includes(ayarlar.tag) || m.displayName?.includes(ayarlar.tag))) {
                    uniqueIds.add(m.id);
                }
            });

            return uniqueIds;
        };

        const getTaggedCount = ({ includeId, excludeId } = {}) => {
            const uniqueIds = buildTaggedSet();
            if (excludeId) uniqueIds.delete(excludeId);
            if (includeId) uniqueIds.add(includeId);
            return uniqueIds.size;
        };

        // tagRolü yoksa (family rolu yok), sadece guildtag kontrolü yap
        if (!roller.tagRolü && ayarlar.guildtag) {
            // Primary guild eşleşiyorsa ekle, eşleşmiyorsa çıkar
            // shouldRemoveTag: primary guild yoksa veya eşleşmiyorsa, ve kullanıcı yetkiliyse veya badgeMembers'da varsa işlem yap
            const shouldAddTag = isIdentityActive && matchesGuild && !badgeMembers.has(userId);
            // Kullanıcının yetkili olup olmadığını kontrol et
            const userData = await Users.findOne({ _id: member.id }).catch(() => null);
            const isStaff = userData && userData.Staff;
            // shouldRemoveTag: primary guild yoksa veya eşleşmiyorsa, ve (badgeMembers'da varsa veya yetkiliyse)
            const shouldRemoveTag = (!isIdentityActive || !matchesGuild || !primaryGuildId) && (badgeMembers.has(userId) || isStaff);
            const identityStateKey = isIdentityActive && matchesGuild ? 'tagged' : 'untagged';

            // Primary guild aldı (badge aktif ve guild eşleşiyor) - tagRolü yok
            if (shouldAddTag) {
                const previousState = lastIdentityState.get(userId);
                if (previousState === identityStateKey) {
                    return;
                }

                // Paketteki bilgi stale olabilir, vermeden önce REST ile doğrula
                const restConfirmed = await verifyPrimaryGuildViaRest(client, guild.id, userId);
                if (!restConfirmed) return;

                lastIdentityState.set(userId, identityStateKey);

                lastProcessed.set(userId, Date.now());
                badgeMembers.add(userId);

                // Cezalı kontrolleri
                if (roller.jailRolü && member.roles.cache.has(roller.jailRolü)) {
                    return;
                }
                if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
                    return;
                }
                if (roller.underworldRolü && member.roles.cache.has(roller.underworldRolü)) {
                    return;
                }

                let badgeKanal = guild.kanalBul("tag-log");
                if (badgeKanal) {
                    let badgeImage = null;
                    if (badge) {
                        badgeImage = `https://cdn.discordapp.com/clan-badges/${sistem.SERVER.ID}/${badge}.png?size=4096`;
                    } else {
                        try {
                            badgeImage = member.displayAvatarURL({ size: 4096 });
                        } catch (err) {
                            badgeImage = null;
                        }
                    }

                    // Sayıyı hesapla - tagRolü yoksa buildTaggedSet kullan
                    const taggedCount = roller.tagRolü ? guild.members.cache.filter(x => x.roles.cache.has(roller.tagRolü)).size : getTaggedCount({ includeId: userId });
                    let authorIconURL = null;
                    try {
                        authorIconURL = member.displayAvatarURL({});
                    } catch (err) {
                        authorIconURL = null;
                    }

                    const welcomeEmbed = embed
                        .setTitle("Bizi Desteklediğin İçin Teşekkürler!")
                        .setDescription(`> Sunucumuzun rozetini (badge) primary guild olarak ayarladığın için teşekkürler! Artık topluluğumuzu temsil ediyorsun.\n\nAnlık badge sayımız: **${taggedCount}** üye.`)
                        .setColor("Green");

                    if (member.user.displayName) {
                        welcomeEmbed.setAuthor({ name: `Hoşgeldin ${member.user.displayName}!`, iconURL: authorIconURL || undefined });
                    }

                    if (badgeImage) {
                        welcomeEmbed.setThumbnail(badgeImage);
                    }

                    await badgeKanal.send({
                        content: `${member}`,
                        embeds: [welcomeEmbed]
                    }).catch(() => { });
                }

                await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { [`Caches.lastTagged`]: member.id } }, { upsert: true });
                return;
            }

            // Primary guild eşleşmiyor veya yok - tagRolü yok
            if (shouldRemoveTag) {
                const previousState = lastIdentityState.get(userId);
                if (previousState === identityStateKey) {
                    return;
                }
                lastIdentityState.set(userId, identityStateKey);

                lastProcessed.set(userId, Date.now());
                badgeMembers.delete(userId);

                let badgeKanal = guild.kanalBul("tag-log");
                if (badgeKanal) {
                    // Sayıyı hesapla - tagRolü yoksa buildTaggedSet kullan, kullanıcıyı çıkar
                    const taggedCount = roller.tagRolü ? guild.members.cache.filter(x => x.id !== userId && x.roles.cache.has(roller.tagRolü)).size : getTaggedCount({ excludeId: userId });
                    const engageRow = createEngageRow();

                    let authorIconURL = null;
                    try {
                        authorIconURL = member.displayAvatarURL({});
                    } catch (err) {
                        authorIconURL = null;
                    }

                    const goodbyeEmbed = embed
                        .setTitle("Seni Özleyeceğiz.")
                        .setDescription(`> Sunucu rozetini (badge) primary guild'den çıkardığın için ailemizden ayrıldın!\nAnlık olarak üzerinden ${roller.altilkyetki ? `<@&${roller.altilkyetki}>` : 'yetki'} üzerinde ki tüm roller kaldırıldı.\n\nAnlık badge sayımız: **${taggedCount}** üye.`)
                        .setColor("Red");

                    if (member.user.displayName) {
                        goodbyeEmbed.setAuthor({ name: `Görüşürüz ${member.user.displayName}!`, iconURL: authorIconURL || undefined });
                    }

                    const sendOptions = {
                        content: `${member}`,
                        embeds: [goodbyeEmbed]
                    };

                    if (engageRow && engageRow.components && engageRow.components.length > 0) {
                        sendOptions.components = [engageRow];
                    }

                    await badgeKanal
                        .send(sendOptions)
                        .then((sentMessage) => {
                            if (engageRow && engageRow.components && engageRow.components.length > 0) {
                                attachEngageCollector(sentMessage, engageRow, member);
                            }
                        })
                        .catch(() => { });
                }

                if (roller.jailRolü && member.roles.cache.has(roller.jailRolü)) {
                    return;
                }
                if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
                    return;
                }
                if (roller.underworldRolü && member.roles.cache.has(roller.underworldRolü)) {
                    return;
                }

                if (ayarlar.yetkiliTaglıAlım === true) {
                    member.removeStaff();

                    // type kapalıyken ve guildtag açıkken, yetkili kontrolü yap
                    if (!ayarlar.type && ayarlar.guildtag) {
                        const userData = await Users.findOne({ _id: member.id }).catch(() => null);
                        if (userData && userData.Staff) {
                            // Tüm yetki rollerini çek
                            var reload = require('require-reload')(require);
                            let _statSystem = reload('../../../../Global/Plugins/Staff/Sources/_settings.js');
                            let checkRoles = [];

                            if (_statSystem && _statSystem.staffs) {
                                _statSystem.staffs.forEach(staff => {
                                    if (staff.rol) checkRoles.push(staff.rol);
                                    if (staff.exrol && Array.isArray(staff.exrol)) {
                                        checkRoles.push(...staff.exrol);
                                    }
                                });
                            }

                            // Yetki rollerini de ekle
                            if (roller.Yetkiler && Array.isArray(roller.Yetkiler)) {
                                checkRoles.push(...roller.Yetkiler);
                            }

                            // Alt yetki rolünü de ekle
                            if (roller.altilkyetki) {
                                checkRoles.push(roller.altilkyetki);
                            }

                            // Başlangıç yetki rolünü de ekle
                            if (roller.başlangıçYetki) {
                                checkRoles.push(roller.başlangıçYetki);
                            }

                            // Duplicate'leri kaldır
                            checkRoles = [...new Set(checkRoles)];

                            // Kullanıcının sahip olduğu yetki rollerini kaldır
                            const rolesToRemove = member.roles.cache.filter(role => checkRoles.includes(role.id));
                            if (rolesToRemove.size > 0) {
                                await member.roles.remove(rolesToRemove).catch(() => { });
                            }
                        }
                    }
                }

                if (ayarlar.taglıalım && !member.roles.cache.has(roller.boosterRolü)) {
                    await member.voice.disconnect().catch(() => { });
                    await member.setRoles(roller.kayıtsızRolleri).catch(() => { });
                    return;
                }

                if (roller.altilkyetki) {
                    let altYetki = guild.roles.cache.get(roller.altilkyetki);
                    await member.roles.remove(member.roles.cache.filter(rol => altYetki.position <= rol.position && rol.id != roller.boosterRolü)).catch(() => { });
                }
                return;
            }

            return; // tagRolü yok, işlem yapıldı
        }

        // tagRolü varsa normal mantık
        const shouldAddTag = isIdentityActive && matchesGuild && !hasTagRole;
        const shouldRemoveTag = (!isIdentityActive || !matchesGuild || !primaryGuildId) && hasTagRole;
        const identityStateKey = isIdentityActive && matchesGuild ? 'tagged' : 'untagged';

        const previousState = lastIdentityState.get(userId);
        if (previousState === identityStateKey) {
            return;
        }

        // Primary guild aldı (badge aktif ve guild eşleşiyor)
        if (shouldAddTag) {
            // Paketteki bilgi stale olabilir, rol vermeden önce REST ile doğrula.
            // Doğrulanamazsa state'i işaretlemeden çık ki bir sonraki gerçek
            // güncelleme paketi tekrar denenebilsin.
            const restConfirmed = await verifyPrimaryGuildViaRest(client, guild.id, userId);
            if (!restConfirmed) return;

            lastIdentityState.set(userId, identityStateKey);
            // İşlem zamanını kaydet (çift mesaj önleme)
            lastProcessed.set(userId, Date.now());
            badgeMembers.add(userId);

            // Cezalı kontrolleri
            if (roller.jailRolü && member.roles.cache.has(roller.jailRolü)) {
                return;
            }
            if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
                return;
            }
            if (roller.underworldRolü && member.roles.cache.has(roller.underworldRolü)) {
                return;
            }

            await member.roles.add(roller.tagRolü).catch(() => { });
            // Cache'i güncelle
            await member.fetch(true).catch(() => { });
            guild.members.cache.set(member.id, member);

            let badgeKanal = guild.kanalBul("tag-log");

            if (badgeKanal) {
                const badgeImage = badge ?
                    `https://cdn.discordapp.com/clan-badges/${sistem.SERVER.ID}/${badge}.png?size=4096` :
                    member.displayAvatarURL({ size: 4096 });
                // Rol eklendikten sonra sayıyı hesapla
                const taggedCount = guild.members.cache.filter(x => x.roles.cache.has(roller.tagRolü)).size;

                await badgeKanal.send({
                    content: `${member}`,
                    embeds: [
                        embed
                            .setAuthor({ name: `Hoşgeldin ${member.user.displayName}!`, iconURL: member.displayAvatarURL({}) })
                            .setTitle("Bizi Desteklediğin İçin Teşekkürler!")
                            .setThumbnail(badgeImage)
                            .setDescription(`> Sunucumuzun rozetini (badge) primary guild olarak ayarladığın için teşekkürler! Artık topluluğumuzu temsil ediyorsun. Bu rozeti taşıdığın sürece <@&${roller.tagRolü}> ailemize katıldın!\n\nAnlık taglı sayımız: **${taggedCount}** üye.`)
                            .setColor("Green")
                    ]
                }).catch(() => { });
            }

            // Nick düzenleme (eğer tag sistemi aktifse)
            if (ayarlar.tag && member.manageable) {
                let currentName = member.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                let yeniNick = `${ayarlar.tag} ${cleanName}`;
                yeniNick = yeniNick.replace(/\s{2,}/g, ' ').trim();
                if (member.displayName !== yeniNick) {
                    await member.setNickname(yeniNick).catch(() => { });
                }
            }

            await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { [`Caches.lastTagged`]: member.id } }, { upsert: true });
            return; // İşlem tamamlandı, devam etme
        }

        // Primary guild eşleşmiyor veya yok ANCAK tag rolü var - ROL ÇEK
        if (shouldRemoveTag) {
            // Eğer normal tag sistemi açıksa ve kullanıcının normal tag'ı varsa, hiçbir işlem yapılmayacak
            if (ayarlar.type && ayarlar.tag && member.user.username.includes(ayarlar.tag)) {
                return; // Normal tag var, rol alınmayacak ve isim değiştirilmeyecek
            }

            // İşlem zamanını kaydet (çift mesaj önleme)
            lastProcessed.set(userId, Date.now());
            badgeMembers.delete(userId);

            let badgeKanal = guild.kanalBul("tag-log");

            // Rol kaldırma işlemini önce yap
            if (roller.tagRolü) {
                await member.roles.remove(roller.tagRolü).catch(() => { });
                // Cache'i güncelle
                await member.fetch(true).catch(() => { });
                // Guild cache'ini de güncelle
                guild.members.cache.set(member.id, member);
            }

            if (badgeKanal) {
                // Rol kaldırıldıktan sonra sayıyı hesapla
                let taggedCount;
                if (roller.tagRolü) {
                    // tagRolü varsa, rol kaldırıldıktan sonra sayıyı hesapla
                    // Kullanıcıyı sayıdan çıkar (rol kaldırıldı ama cache güncellenmemiş olabilir)
                    taggedCount = guild.members.cache.filter(x => x.id !== userId && x.roles.cache.has(roller.tagRolü)).size;
                } else {
                    // tagRolü yoksa, buildTaggedSet kullan
                    taggedCount = getTaggedCount({ excludeId: userId });
                }
                const engageRow = createEngageRow();

                // tagRolü yoksa (family rolu yok) özel mesaj
                let descriptionText;
                if (!roller.tagRolü) {
                    // tagRolü yok, sadece guildtag açık
                    descriptionText = `> Sunucu rozetini (badge) primary guild'den çıkardığın için ailemizden ayrıldın!\nAnlık olarak üzerinden ${roller.altilkyetki ? `<@&${roller.altilkyetki}>` : 'yetki'} üzerinde ki tüm roller kaldırıldı.\n\nAnlık badge sayımız: **${taggedCount}** üye.`;
                } else {
                    // tagRolü var
                    descriptionText = `> Sunucu rozetini (badge) primary guild'den çıkardığın için <@&${roller.tagRolü}> ailemizden ayrıldın!\nAnlık olarak üzerinden ${roller.altilkyetki ? `<@&${roller.altilkyetki}>` : 'yetki'} üzerinde ki tüm roller kaldırıldı.\n\nAnlık taglı sayımız: **${taggedCount}** üye.`;
                }

                await badgeKanal
                    .send({
                        content: `${member}`,
                        embeds: [
                            embed
                                .setAuthor({ name: `Görüşürüz ${member.user.displayName}!`, iconURL: member.displayAvatarURL({}) })
                                .setTitle("Seni Özleyeceğiz.")
                                .setDescription(descriptionText)
                                .setColor("Red")
                        ],
                        components: [engageRow]
                    })
                    .then((sentMessage) => attachEngageCollector(sentMessage, engageRow, member))
                    .catch(() => { });
            }

            // Nick düzenleme (eğer tagsiz sistemi aktifse ve normal tag yoksa)
            if (ayarlar.tagsiz && member.manageable) {
                let currentName = member.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                let newName = `${ayarlar.tagsiz} ${cleanName}`;
                newName = newName.replace(/\s{2,}/g, ' ').trim();
                if (member.displayName !== newName) {
                    await member.setNickname(newName).catch(() => { });
                }
            }

            if (roller.jailRolü && member.roles.cache.has(roller.jailRolü)) {
                return;
            }
            if (roller.yasaklıTagRolü && member.roles.cache.has(roller.yasaklıTagRolü)) {
                return;
            }
            if (roller.underworldRolü && member.roles.cache.has(roller.underworldRolü)) {
                return;
            }

            if (ayarlar.yetkiliTaglıAlım === true) {
                member.removeStaff();

                // type kapalıyken ve guildtag açıkken, yetkili kontrolü yap
                if (!ayarlar.type && ayarlar.guildtag) {
                    const userData = await Users.findOne({ _id: member.id }).catch(() => null);
                    if (userData && userData.Staff) {
                        // Tüm yetki rollerini çek
                        var reload = require('require-reload')(require);
                        let _statSystem = reload('../../../../Global/Plugins/Staff/Sources/_settings.js');
                        let checkRoles = [];

                        if (_statSystem && _statSystem.staffs) {
                            _statSystem.staffs.forEach(staff => {
                                if (staff.rol) checkRoles.push(staff.rol);
                                if (staff.exrol && Array.isArray(staff.exrol)) {
                                    checkRoles.push(...staff.exrol);
                                }
                            });
                        }

                        // Yetki rollerini de ekle
                        if (roller.Yetkiler && Array.isArray(roller.Yetkiler)) {
                            checkRoles.push(...roller.Yetkiler);
                        }

                        // Alt yetki rolünü de ekle
                        if (roller.altilkyetki) {
                            checkRoles.push(roller.altilkyetki);
                        }

                        // Başlangıç yetki rolünü de ekle
                        if (roller.başlangıçYetki) {
                            checkRoles.push(roller.başlangıçYetki);
                        }

                        // Duplicate'leri kaldır
                        checkRoles = [...new Set(checkRoles)];

                        // Kullanıcının sahip olduğu yetki rollerini kaldır
                        const rolesToRemove = member.roles.cache.filter(role => checkRoles.includes(role.id));
                        if (rolesToRemove.size > 0) {
                            await member.roles.remove(rolesToRemove).catch(() => { });
                        }
                    }
                }
            }

            if (ayarlar.taglıalım && !member.roles.cache.has(roller.boosterRolü)) {
                await member.voice.disconnect().catch(() => { });
                await member.setRoles(roller.kayıtsızRolleri).catch(() => { });
                return;
            }

            // Rol kaldırma işlemi zaten yukarıda yapıldı, sadece diğer rolleri kaldır
            let tagRol = guild.roles.cache.get(roller.tagRolü);
            if (tagRol) {
                await member.roles.remove(member.roles.cache.filter(rol => tagRol.position <= rol.position && rol.id != roller.boosterRolü)).catch(() => { });
            }
            return; // İşlem tamamlandı
        }

    } catch (error) {
        console.error('[RAW BADGE DEBUG] ❌ HATA:', error.message);
    }
};

module.exports.config = {
    Event: "raw"
};

