const { ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const SpecialRole = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Special.Roles");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");

module.exports = {
    Isim: "SpecialRoleControl",
    Komut: [],
    Kullanim: "(Arka plan gorevi)",
    Aciklama: "Ozel rol haftalik gorev kontrol ve takip sistemidir.",
    Kategori: "_system",
    Extend: true,

    onRequest: function(client, message, args) { },

    onLoad: function (client) {
        setInterval(async () => {
            const sunucu = client.guilds.cache.get(sistem.SERVER.ID);
            if (!sunucu) return;

            const tümÖzelVeriler = await SpecialRole.find({ guildID: sunucu.id });
            const şuan = Date.now();
            const birHafta = 7 * 24 * 60 * 60 * 1000;

            for (const veri of tümÖzelVeriler) {
                if (şuan - veri.date >= birHafta) {
                    const üye = sunucu.members.cache.get(veri.userID);
                    if (!üye || !üye.roles.cache.has(ayarlar.specialRol)) {
                        await SpecialRole.deleteOne({ _id: veri._id });
                        continue;
                    }

                    const istatistikVeri = await Stats.findOne({ guildID: sunucu.id, userID: üye.id });
                    const güncelSes = istatistikVeri ? istatistikVeri.totalVoiceStats : 0;
                    const güncelMesaj = istatistikVeri ? istatistikVeri.totalChatStats : 0;

                    const sesFarkı = güncelSes - veri.voiceStat;
                    const mesajFarkı = güncelMesaj - veri.chatStat;

                    const hedefSes = (Number(ayarlar.specialStask) || 0) * 1000 * 60 * 60;
                    const hedefMesaj = Number(ayarlar.specialMtask) || 0;

                    const sesYüzde = hedefSes > 0 ? Math.min(100, (sesFarkı / hedefSes) * 100) : 100;
                    const mesajYüzde = hedefMesaj > 0 ? Math.min(100, (mesajFarkı / hedefMesaj) * 100) : 100;

                    const progresBarYüzde = (yüzde, guild) => {
                        let doluluk = Math.floor(yüzde / 10);
                        let bar = "";
                        let progressStart = (yüzde > 0 ? guild.emojiGöster(emojiler.Terfi.başlamaBar) : guild.emojiGöster(emojiler.Terfi.başlangıçBar));

                        if (doluluk === 0) {
                            bar += progressStart;
                            bar += guild.emojiGöster(emojiler.Terfi.boşBar).repeat(8);
                            bar += guild.emojiGöster(emojiler.Terfi.boşBitişBar);
                        } else if (doluluk >= 10) {
                            bar += guild.emojiGöster(emojiler.Terfi.başlamaBar);
                            bar += guild.emojiGöster(emojiler.Terfi.doluBar).repeat(8);
                            bar += guild.emojiGöster(emojiler.Terfi.doluBitişBar);
                        } else {
                            bar += guild.emojiGöster(emojiler.Terfi.başlamaBar);
                            bar += guild.emojiGöster(emojiler.Terfi.doluBar).repeat(doluluk - 1);
                            bar += guild.emojiGöster(emojiler.Terfi.boşBar).repeat(9 - doluluk);
                            bar += guild.emojiGöster(emojiler.Terfi.boşBitişBar);
                        }
                        return bar;
                    };

                    if (sesYüzde < 100 || mesajYüzde < 100) {
                        await üye.roles.remove(ayarlar.specialRol).catch(() => { });

                        const verenYetkili = await client.users.fetch(veri.giverID).catch(() => null);
                        if (verenYetkili) {
                            const components = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`## ${sunucu.emojiGöster(emojiler.unlem)} Özel Rol Görev Başarısız\n${üye} (\`${üye.id}\`) kullanıcısına verdiğiniz özel rol görevleri tamamlanmadığı için geri alındı.`),
                                    )
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`### ${sunucu.emojiGöster(emojiler.ses)} Ses Aktifliği\n${progresBarYüzde(sesYüzde, sunucu)} %${sesYüzde.toFixed(1)}\n\`${(sesFarkı / (1000 * 60 * 60)).toFixed(1)} / ${ayarlar.specialStask || 0} Saat\``),
                                    )
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`### ${sunucu.emojiGöster(emojiler.mesaj)} Mesaj Aktifliği\n${progresBarYüzde(mesajYüzde, sunucu)} %${mesajYüzde.toFixed(1)}\n\`${mesajFarkı} / ${ayarlar.specialMtask || 0} Mesaj\``),
                                    )
                            ];

                            verenYetkili.send({
                                components: components,
                                flags: (MessageFlags.IsComponentsV2 || 32768)
                            }).catch(() => { });
                        }

                        let logKanalı = sunucu.kanalBul("rol-al-log");
                        if (logKanalı) {
                            logKanalı.send({
                                content: `${sunucu.emojiGöster(emojiler.unlem)} **Özel Rol Geri Alındı**\n\n${üye} kullanıcısının özel rolü görevlerini tamamlamadığı için geri alındı.\n\n**Ses Tamamlama:** %${sesYüzde.toFixed(1)}\n**Mesaj Tamamlama:** %${mesajYüzde.toFixed(1)}\n**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`
                            });
                        }

                        await SpecialRole.deleteOne({ _id: veri._id });
                    } else {
                        await SpecialRole.updateOne({ _id: veri._id }, {
                            $set: {
                                date: Date.now(),
                                voiceStat: güncelSes,
                                chatStat: güncelMesaj
                            }
                        });

                        let logKanalı = sunucu.kanalBul("rol-ver-log");
                        if (logKanalı) {
                            logKanalı.send({
                                content: `${sunucu.emojiGöster(emojiler.onay)} **Özel Rol Görevi Yenilendi**\n\n${üye} kullanıcısı haftalık özel rol görevlerini başarıyla tamamladığı için rolü bir hafta daha uzatıldı.\n\n**Ses Tamamlama:** %${sesYüzde.toFixed(1)}\n**Mesaj Tamamlama:** %${mesajYüzde.toFixed(1)}\n**Tarih:** <t:${Math.floor(Date.now() / 1000)}:F>`
                            });
                        }
                    }
                }
            }
        }, 1000 * 60 * 60);
    }
};
