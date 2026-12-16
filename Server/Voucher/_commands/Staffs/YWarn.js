const { Client, Message, PermissionFlagsBits, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "yetkiliuyarı",
    Komut: ["ywarn"],
    Kullanim: "ywarn <@yetkili/ID> <sebep>",
    Aciklama: "Belirlenen yetkiliyi uyarır ve yetkili siciline işler.",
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
        // Yetki kontrolü — yönetim rolleri kullanabilir
        const yetkili = (
            hasRole(message.member, roller.altYönetimRolleri) ||
            hasRole(message.member, roller.yönetimRolleri) ||
            hasRole(message.member, roller.üstYönetimRolleri) ||
            hasRole(message.member, roller.kurucuRolleri) ||
            message.member.permissions.has(PermissionFlagsBits.Administrator)
        );
        if (!yetkili) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));

        // Üye bul
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            uye = await message.guild.members.fetch(args[0]).catch(() => null);
        }
        if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));

        // Sebep
        let sebep = args.splice(1).join(" ");
        if (!sebep) return message.reply(cevaplar.sebep).then(s => setTimeout(() => s.delete().catch(() => {}), 5000));

        // Uyarı-1 ve Uyarı-2 rollerini bul
        const uyari1Rol = message.guild.roles.cache.find(r => r.name.toLowerCase() === "uyarı-1");
        const uyari2Rol = message.guild.roles.cache.find(r => r.name.toLowerCase() === "uyarı-2");

        if (!uyari1Rol || !uyari2Rol) {
            const hataContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${message.guild.emojiGöster(emojiler.Iptal)} Sunucuda **Uyarı-1** veya **Uyarı-2** rolü bulunamadı. Lütfen rollerin doğru isimlendirildiğinden emin olun.`
                    )
                );
            return message.reply({ components: [hataContainer], flags: MessageFlags.IsComponentsV2 })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 7000));
        }

        // Mevcut aktif yetkili uyarılarını say
        const mevcutUyarilar = await Punitives.find({ Member: uye.id, Type: "Yetkili Uyarısı", Active: true });

        if (mevcutUyarilar.length >= 2) {
            const hataContainer = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${message.guild.emojiGöster(emojiler.Iptal)} İşlem Başarısız\n` +
                                `${uye.toString()} isimli yetkilinin zaten **2 aktif yetkili uyarısı** bulunuyor.\n` +
                                `Yeni uyarı vermek için önce mevcut uyarıların kaldırılması gerekiyor.`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(uye.user.displayAvatarURL({ size: 128 })))
                );
            return message.reply({ components: [hataContainer], flags: MessageFlags.IsComponentsV2 })
                .then(s => setTimeout(() => s.delete().catch(() => {}), 8000));
        }

        // Verilecek uyarı numarası (1 veya 2)
        const uyariNo = mevcutUyarilar.length + 1;
        const verilecekRol = uyariNo === 1 ? uyari1Rol : uyari2Rol;

        // DB'ye kaydet
        let cezano = await Punitives.countDocuments();
        cezano = cezano === 0 ? 1 : cezano + 1;
        const ceza = new Punitives({
            No: cezano,
            Member: uye.id,
            Staff: message.author.id,
            Type: "Yetkili Uyarısı",
            Reason: sebep,
            Date: Date.now()
        });
        await ceza.save().catch(e => console.error(e));

        // Rolü ver
        await uye.roles.add(verilecekRol).catch(() => {});

        // Log
        const logEmbed = new genEmbed().setDescription(
            `${uye.toString()} isimli yetkili, ${message.member.toString()} tarafından **${sebep}** sebebiyle **Yetkili Uyarısı** aldı. (Uyarı-${uyariNo}) \`Ceza #${cezano}\``
        );
        sendLog({ guildID: message.guild.id, channelName: "yetkili-uyarı-log", content: { embeds: [logEmbed] }, type: "embed" }).catch(() => {});
        sendLog({ guildID: message.guild.id, channelName: "uyarı-log", content: { embeds: [logEmbed] }, type: "embed" }).catch(() => {});

        // DM
        uye.send({
            content: `Sunucumuzda **${message.author.username || message.author.tag}** tarafından **${sebep}** sebebiyle **Yetkili Uyarısı** aldınız. (Uyarı-${uyariNo}) (**Ceza Numarası**: \`#${cezano}\`) Eğer bu konu hakkında bir itirazınız varsa üst yetkililerimize ulaşmaktan çekinmeyin!`
        }).catch(() => {});

        // Components v2 yanıt
        const container = new ContainerBuilder()
            .addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${message.guild.emojiGöster(emojiler.staff)} Yetkili Uyarısı\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Yetkili:** ${uye.toString()}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **İşlemi Yapan:** ${message.member.toString()}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Sebep:** ${sebep}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Verilen Rol:** ${verilecekRol.toString()}\n` +
                            `${message.guild.emojiGöster(emojiler.AsagiList)} **Ceza No:** \`#${cezano}\``
                        )
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(uye.user.displayAvatarURL({ size: 128 })))
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# ${message.guild.emojiGöster(emojiler.info)} ${uye.displayName} isimli yetkilinin aktif yetkili uyarı sayısı: **${uyariNo}/2**`
                )
            );

        await message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => {});
    }
};
