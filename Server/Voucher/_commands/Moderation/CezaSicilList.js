const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ContainerBuilder, SectionBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ThumbnailBuilder } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');
const moment = require('moment');

module.exports = {
    Isim: "cezasicil",
    Komut: ["sicillistesi", "cezalılar", "topceza", "sicilliste", "siciltop", "topsicil"],
    Kullanim: "cezasicil",
    Aciklama: "Sunucudaki en yüksek sicil puanına sahip üyeleri listeler.",
    Kategori: "yetkili",
    Extend: true,

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        try {
            if (!roller || !ayarlar) return message.reply(cevaplar.notSetup);
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator) &&
                !(ayarlar.staff && ayarlar.staff.includes(message.member.id)) &&
                !(roller.üstYönetimRolleri && roller.üstYönetimRolleri.some(rol => message.member.roles.cache.has(rol))) &&
                !(roller.kurucuRolleri && roller.kurucuRolleri.some(rol => message.member.roles.cache.has(rol)))) {
                return message.reply(cevaplar.noyt).then(mesaj => setTimeout(() => mesaj.delete().catch(hata => { }), 5000));
            }
            const sicilVerileri = await Punitives.aggregate([
                {
                    $group: {
                        _id: "$Member",
                        Mute: { $sum: { $cond: [{ $eq: ["$Type", "Metin Susturulma"] }, 1, 0] } },
                        VMute: { $sum: { $cond: [{ $eq: ["$Type", "Ses Susturulma"] }, 1, 0] } },
                        Jail: { $sum: { $cond: [{ $eq: ["$Type", "Cezalandırılma"] }, 1, 0] } },
                        Ban: { $sum: { $cond: [{ $eq: ["$Type", "Yasaklama"] }, 1, 0] } },
                        Underworld: { $sum: { $cond: [{ $eq: ["$Type", "Underworld"] }, 1, 0] } },
                        TeyitYasakli: { $sum: { $cond: [{ $eq: ["$Type", "Teyit Yasaklı"] }, 1, 0] } },
                        ForceBan: { $sum: { $cond: [{ $eq: ["$Type", "Kalkmaz Yasaklama"] }, 1, 0] } },
                        Warn: { $sum: { $cond: [{ $eq: ["$Type", "Uyarılma"] }, 1, 0] } },
                    }
                },
                {
                    $project: {
                        _id: 1,
                        puan: {
                            $add: [
                                { $multiply: ["$Mute", 8] },
                                { $multiply: ["$VMute", 8] },
                                { $multiply: ["$Jail", 18] },
                                { $multiply: ["$Ban", 30] },
                                { $multiply: ["$Underworld", 20] },
                                { $multiply: ["$TeyitYasakli", 20] },
                                { $multiply: ["$ForceBan", 50] },
                                { $multiply: ["$Warn", 2] }
                            ]
                        }
                    }
                },
                { $sort: { puan: -1 } },
                { $limit: 200 }
            ]);

            if (sicilVerileri.length === 0) return message.reply("Sunucuda herhangi bir ceza kaydı bulunamadı.");

            const sayfalar = [];
            for (let i = 0; i < sicilVerileri.length; i += 10) {
                sayfalar.push(sicilVerileri.slice(i, i + 10));
            }

            let mevcutSayfa = 0;

            const sayfaOlustur = (sayfaIndeksi) => {
                const veriler = sayfalar[sayfaIndeksi];
                const liste = veriler.map((kullanici, sira) => {
                    const genelSira = sayfaIndeksi * 10 + sira + 1;
                    return `**${genelSira}.** <@${kullanici._id}> (\`${kullanici._id}\`) - Puan: \`${kullanici.puan}\``;
                });

                const icerikKutusu = new ContainerBuilder();

                let ikonEmoji = "🚫";
                if (typeof emojiler !== 'undefined' && emojiler.Cezalandırıldı) {
                    const bulunanEmoji = message.guild.emojiGöster(emojiler.Cezalandırıldı);
                    if (bulunanEmoji) ikonEmoji = bulunanEmoji;
                }

                const bolum = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${ikonEmoji} En Yüksek Sicil Puanlı Üyeler\nSunucudaki ceza puanı en yüksek olan üyeler aşağıda listelenmektedir.\n\n${liste.join("\n")}`)
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(String(message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }))));

                icerikKutusu.addSectionComponents(bolum);
                icerikKutusu.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

                const butonlar = new ActionRowBuilder();

                const geriButonu = new ButtonBuilder()
                    .setCustomId("geri")
                    .setLabel("Geri")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(sayfaIndeksi === 0);

                const ileriButonu = new ButtonBuilder()
                    .setCustomId("ileri")
                    .setLabel("İleri")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(sayfaIndeksi === sayfalar.length - 1);

                const sayfaSayaci = new ButtonBuilder()
                    .setCustomId("sayac")
                    .setLabel(`Sayfa: ${sayfaIndeksi + 1} / ${sayfalar.length}`)
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(true);

                butonlar.addComponents(geriButonu, sayfaSayaci, ileriButonu);
                icerikKutusu.addActionRowComponents(butonlar);

                return { content: "", components: [icerikKutusu], flags: 32768, allowedMentions: { parse: [] } };
            };

            const ilkSayfa = sayfaOlustur(0);
            const anaMesaj = await message.reply(ilkSayfa);

            const filtre = i => i.user.id === message.author.id;
            const toplayici = anaMesaj.createMessageComponentCollector({ filter: filtre, time: 60000 });

            toplayici.on("collect", async interaction => {
                if (interaction.customId === "ileri") {
                    mevcutSayfa++;
                } else if (interaction.customId === "geri") {
                    mevcutSayfa--;
                }

                const yeniSayfa = sayfaOlustur(mevcutSayfa);
                await interaction.update(yeniSayfa);
            });

            toplayici.on("end", () => {
                anaMesaj.edit({ components: [] }).catch(hata => { });
            });

        } catch (hata) {
            console.error(`[CezaSicil] Hata:`, hata);
            message.channel.send(`Komut çalıştırılırken bir hata oluştu: \`${hata.message}\``).then(m => setTimeout(() => m.delete().catch(() => { }), 5000));
        }
    }
};
