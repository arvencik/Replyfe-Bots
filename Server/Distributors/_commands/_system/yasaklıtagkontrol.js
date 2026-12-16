const { Client, Message, PermissionFlagsBits } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require('../../../../Global/Init/Embed');
const fetch = globalThis.fetch || require("undici").fetch;
const { getPrimaryGuild } = require('../../../../Global/Functions/PrimaryGuild');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
    Isim: "yasaklıtagkontrol",
    Komut: ["yasaklıtagkontrol", "yasaklıtag-kontrol", "yasaklıtagkontrolü"],
    Kullanim: "yasaklıtagkontrol",
    Aciklama: "Yasaklı guild ID'lerini ve bu ID'lere sahip üyeleri kontrol eder.",
    Kategori: "Yönetim",
    Extend: true,

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!`)] }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let embed = new genEmbed();
        let data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
        if (!data) {
            return message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Sunucu ayarları bulunamadı!`)] }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let ayarlar = data.Ayarlar;
        let yasakliGuildIds = ayarlar.yasaklıguildid || [];

        if (yasakliGuildIds.length === 0) {
            return message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Yasaklı guild ID listesi boş!`)] }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let islemYapilanUyeler = 0; // İşlem yapılan üye sayısı
        let yasakliTagUyeler = [];
        let yasakliGuildStats = {};

        // Her yasaklı guild ID için istatistik oluştur
        yasakliGuildIds.forEach(guildId => {
            yasakliGuildStats[guildId] = {
                id: guildId,
                uyeler: [],
                sayi: 0
            };
        });

        let kontrolMesaj = await message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Yasaklı tag kontrolü başlatılıyor...\n\n${message.guild.emojiGöster(emojiler.miniicon)} Üyeler taranıyor...`)] });

        let allMembersData = [];
        let after = null;

        // Tüm üyeleri API'den topluca çek (primary_guild bilgisiyle)
        try {
            do {
                const query = after ? `?limit=1000&after=${after}` : `?limit=1000`;
                const fetchedMembers = await client.rest.get(`/guilds/${message.guild.id}/members${query}`);
                if (!fetchedMembers || fetchedMembers.length === 0) break;
                allMembersData = allMembersData.concat(fetchedMembers);
                after = fetchedMembers.length === 1000 ? fetchedMembers[fetchedMembers.length - 1].user.id : null;
            } while (after);
        } catch (err) {
            return client.logger.log(`Yasaklı tag kontrolü sırasında üye çekme hatası: ${err.message}`, "error");
        }

        const toplamUye = allMembersData.length;
        let kontrolEdilen = 0;

        for (let memberData of allMembersData) {
            kontrolEdilen++;

            try {
                if (memberData.user.bot) continue;

                const member = message.guild.members.cache.get(memberData.user.id);
                if (!member) continue;

                // Muafiyet Kontrolü (Rol + Kullanıcı ID + Yönetici)
                const muafRoller = ayarlar.yasaklıGuildMuafRoller || [];
                const muafKullanicilar = ayarlar.yasaklıGuildMuafKullanicilar || [];
                if (member.permissions.has(PermissionFlagsBits.Administrator) ||
                    muafKullanicilar.includes(member.id) ||
                    muafRoller.some(r => member.roles.cache.has(r))) {
                    continue;
                }

                // Primary guild bilgisini al
                const primaryGuildData = memberData.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? false;

                if (identityEnabled && primaryGuildId && yasakliGuildIds.includes(primaryGuildId)) {
                    // Eğer zaten yasaklı tag rolü varsa sadece listeye ekle
                    if (ayarlar.yasaklıTagRolü && member.roles.cache.has(ayarlar.yasaklıTagRolü)) {
                        yasakliTagUyeler.push({
                            member: member,
                            guildId: primaryGuildId
                        });

                        if (yasakliGuildStats[primaryGuildId]) {
                            yasakliGuildStats[primaryGuildId].uyeler.push(member);
                            yasakliGuildStats[primaryGuildId].sayi++;
                        }
                    } else {
                        // Yasaklı tag rolü yoksa işlem yap
                        if (ayarlar.yasaklıTagRolü) {
                            // Mevcut rolleri kaydet
                            const mevcutRoller = member.roles.cache
                                .filter(role => !role.managed && role.id !== ayarlar.yasaklıTagRolü)
                                .map(role => role.id);

                            await Users.updateOne(
                                { _id: member.id },
                                { $set: { "YasakliTagOncekiRolleri": mevcutRoller } },
                                { upsert: true }
                            ).catch(() => { });

                            // Yasaklı tag rolü ver
                            await member.setRoles(ayarlar.yasaklıTagRolü).catch(() => { });

                            // Kullanıcıya mesaj gönder
                            await member.send(`**${message.guild.name}** sunucumuzun yasaklı guild'lerinden birini primary guild olarak ayarladığın için yasaklı tag rolü verildi! Primary guild'i değiştirdiğinde bu durumdan çıkacaksın.`).catch(() => { });

                            // Log kanalına mesaj at
                            let kanalYasak = message.guild.kanalBul("yasaklı-tag-log");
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

                            islemYapilanUyeler++;
                        }

                        // Listeye ekle
                        yasakliTagUyeler.push({
                            member: member,
                            guildId: primaryGuildId
                        });

                        if (yasakliGuildStats[primaryGuildId]) {
                            yasakliGuildStats[primaryGuildId].uyeler.push(member);
                            yasakliGuildStats[primaryGuildId].sayi++;
                        }
                    }
                }

                // Her 50 üyede bir mesajı güncelle
                if (kontrolEdilen % 50 === 0 || kontrolEdilen === toplamUye) {
                    await kontrolMesaj.edit({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Yasaklı tag kontrolü devam ediyor...\n\n${message.guild.emojiGöster(emojiler.miniicon)} Kontrol edilen: \`${kontrolEdilen}/${toplamUye}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Bulunan: \`${yasakliTagUyeler.length}\`\n${message.guild.emojiGöster(emojiler.miniicon)} İşlem yapılan: \`${islemYapilanUyeler}\``)] }).catch(() => { });
                }
            } catch (error) {
                continue;
            }
        }

        // Sonuçları göster
        let sonucMetni = `**${message.guild.name}** sunucusunda yasaklı tag kontrolü tamamlandı!\n\n`;

        if (yasakliTagUyeler.length === 0) {
            sonucMetni += `${message.guild.emojiGöster(emojiler.Onay)} Yasaklı guild ID'lerine sahip üye bulunamadı!\n\n`;
            sonucMetni += `**Yasaklı Guild ID Listesi:**\n`;
            yasakliGuildIds.forEach((guildId, index) => {
                sonucMetni += `\`${index + 1}.\` \`${guildId}\` - \`0 üye\`\n`;
            });
        } else {
            sonucMetni += `${message.guild.emojiGöster(emojiler.Onay)} Toplam \`${yasakliTagUyeler.length}\` üye yasaklı guild ID'lerine sahip!\n`;
            if (islemYapilanUyeler > 0) {
                sonucMetni += `${message.guild.emojiGöster(emojiler.Onay)} \`${islemYapilanUyeler}\` üyeye yasaklı tag rolü verildi!\n`;
            }
            sonucMetni += `\n**Yasaklı Guild ID İstatistikleri:**\n`;

            // Her yasaklı guild ID için istatistik
            Object.values(yasakliGuildStats).forEach((stat, index) => {
                if (stat.sayi > 0) {
                    sonucMetni += `\`${index + 1}.\` \`${stat.id}\` - \`${stat.sayi} üye\`\n`;
                }
            });

            sonucMetni += `\n**Yasaklı Tag'a Sahip Üyeler:**\n`;
            yasakliTagUyeler.slice(0, 20).forEach((uye, index) => {
                sonucMetni += `\`${index + 1}.\` ${uye.member} (\`${uye.member.id}\`) - Guild ID: \`${uye.guildId}\`\n`;
            });

            if (yasakliTagUyeler.length > 20) {
                sonucMetni += `\n\`... ve ${yasakliTagUyeler.length - 20} üye daha\``;
            }
        }

        // Embed oluştur
        let sonucEmbed = new genEmbed()
            .setDescription(sonucMetni)
            .setColor(yasakliTagUyeler.length > 0 ? "Red" : "Green")
            .setFooter({ text: `${message.member.user.tag} tarafından kontrol edildi`, iconURL: message.member.user.avatarURL({}) })
            .setTimestamp();

        await kontrolMesaj.edit({ embeds: [sonucEmbed] }).catch(() => { });
    }
};

