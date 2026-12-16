const { Client, Message, PermissionFlagsBits, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "yetkiliunwarn",
    Komut: ["yunwarn"],
    Kullanim: "yunwarn <Ceza-ID>",
    Aciklama: "Belirtilen yetkili uyarısını kaldırır.",
    Kategori: "yetkili",
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {},

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        // Yetki kontrolü
        const yetkili = (
            hasRole(message.member, roller.altYönetimRolleri) ||
            hasRole(message.member, roller.yönetimRolleri) ||
            hasRole(message.member, roller.üstYönetimRolleri) ||
            hasRole(message.member, roller.kurucuRolleri) ||
            message.member.permissions.has(PermissionFlagsBits.Administrator)
        );
        if (!yetkili) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));

        if (!args[0] || isNaN(args[0])) {
            return message.reply({ content: `${cevaplar.prefix} Lütfen geçerli bir ceza ID'si belirtiniz. Örn: \`.yunwarn 123\`` })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        const ceza = await Punitives.findOne({ No: Number(args[0]) });
        if (!ceza) {
            return message.reply({ content: `${cevaplar.prefix} Belirtilen \`#${args[0]}\` numaralı ceza bulunamadı.` })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }
        if (ceza.Type !== "Yetkili Uyarısı") {
            return message.reply({ content: `${cevaplar.prefix} Belirtilen ceza bir **yetkili uyarısı** değildir. Bu komut yalnızca yetkili uyarılarını kaldırmak içindir.` })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }
        if (!ceza.Active) {
            return message.reply({ content: `${cevaplar.prefix} Belirtilen \`#${args[0]}\` numaralı uyarı zaten pasif durumda.` })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        }

        // Uyarıyı pasifleştir
        await Punitives.updateOne({ No: Number(args[0]) }, {
            $set: { Active: false, Expried: Date.now(), Remover: message.author.id }
        });

        // Üyeyi bul
        let uye = message.guild.members.cache.get(ceza.Member);
        if (!uye) {
            uye = await message.guild.members.fetch(ceza.Member).catch(() => null);
        }

        // Roller
        const uyari1Rol = message.guild.roles.cache.find(r => r.name.toLowerCase() === "uyarı-1");
        const uyari2Rol = message.guild.roles.cache.find(r => r.name.toLowerCase() === "uyarı-2");

        if (uye && uyari1Rol && uyari2Rol) {
            // Kalan aktif uyarıları say (bu uyarı zaten pasifleştirildi)
            const kalanUyarilar = await Punitives.find({ Member: ceza.Member, Type: "Yetkili Uyarısı", Active: true });
            const kalanSayi = kalanUyarilar.length;

            if (kalanSayi === 0) {
                // Hiç uyarı kalmadı → ikisini de kaldır
                await uye.roles.remove([uyari1Rol, uyari2Rol]).catch(() => {});
            } else {
                // 1 uyarı kaldı → sadece Uyarı-2'yi kaldır, Uyarı-1 kalır
                await uye.roles.remove(uyari2Rol).catch(() => {});
            }
        }

        // Log
        const logEmbed = new genEmbed().setDescription(
            `${uye ? uye.toString() : `<@${ceza.Member}>`} isimli yetkilinin \`#${ceza.No}\` numaralı yetkili uyarısı, <t:${String(Date.now()).slice(0, 10)}:R> ${message.member.toString()} tarafından kaldırıldı.`
        );
        sendLog({ guildID: message.guild.id, channelName: "yetkili-uyarı-log", content: { embeds: [logEmbed] }, type: "embed" }).catch(() => {});
        sendLog({ guildID: message.guild.id, channelName: "uyarı-log", content: { embeds: [logEmbed] }, type: "embed" }).catch(() => {});

        // DM
        if (uye) {
            uye.send({
                content: `Sunucumuzda aldığınız \`#${ceza.No}\` numaralı yetkili uyarısı, **${message.author.username || message.author.tag}** tarafından kaldırıldı.`
            }).catch(() => {});
        }

        // Components v2 yanıt
        const avatarURL = uye
            ? uye.user.displayAvatarURL({ size: 128 })
            : (message.guild.iconURL({ size: 128 }) || message.author.displayAvatarURL({ size: 128 }));

        const container = new ContainerBuilder()
            .addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${message.guild.emojiGöster(emojiler.Onay)} Yetkili Uyarısı Kaldırıldı\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Yetkili:** ${uye ? uye.toString() : `<@${ceza.Member}>`}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Kaldıran:** ${message.member.toString()}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Kaldırılan Ceza No:** \`#${ceza.No}\`\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Sebep:** ${ceza.Reason}`
                        )
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarURL))
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# ${message.guild.emojiGöster(emojiler.info)} Uyarı pasifleştirildi ve ilgili roller güncellendi.`
                )
            );

        await message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => {});
    }
};
