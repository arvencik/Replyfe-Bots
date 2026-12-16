const { Client, Message, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const EconomyLog = require('../../../../Global/Databases/Schemas/Others/Economy.Transaction.Log');
const emojiler = require('../../../../Global/Settings/_emojis.json');

const CLAIM_COOLDOWN = 24 * 60 * 60 * 1000; // 24 saat
const BONUS_ORAN = 0.05; // %5

function buildPanel(guild, title, lines) {
    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${title}\n\n${lines.join("\n")}`)
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder({
                media: { url: guild.iconURL({ dynamic: true, size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png" }
            })
        );

    const container = new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

module.exports = {
    Isim: "kayipbonusu",
    Komut: ["discount", "kayıpbonusu", "kayipbonusu"],
    Kullanim: "kayipbonusu",
    Aciklama: "Son 24 saatte kaybettiğiniz coinin %5'i kadar bonus alırsınız.",
    Kategori: "eco",
    Extend: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     */
    onRequest: async function (client, message, args) {
        const guild = message.guild;
        const uye = guild.members.cache.get(message.author.id);
        const onay = guild.emojiGöster(emojiler.Onay);
        const iptal = guild.emojiGöster(emojiler.Iptal);
        const saat = guild.emojiGöster(emojiler.saat);
        const paraIcon = guild.emojiGöster(emojiler.Görev?.Para) || onay;
        const info = guild.emojiGöster(emojiler.info);

        let hesap = await Users.findOne({ _id: uye.id });
        if (!hesap) hesap = await Users.create({ _id: uye.id });

        // ── Cooldown kontrolü ──
        const sonAlim = hesap.LossBonusClaim || 0;
        if (sonAlim) {
            const yeniZaman = sonAlim + CLAIM_COOLDOWN;
            if (Date.now() < yeniZaman) {
                return message.reply(buildPanel(guild, "Kayıp Bonusu", [
                    `${iptal} Tekrardan kayıp bonusu alabilmen için **${kalanzaman(yeniZaman)}** beklemen gerekiyor.`
                ])).then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); });
            }
        }

        // ── Son 24 saatte kaybedilen coin miktarı ──
        const yirmiDortSaatOnce = new Date(Date.now() - CLAIM_COOLDOWN);
        const kayipLoglari = await EconomyLog.find({
            userID: uye.id,
            process: "remove",
            currencyType: 1,
            date: { $gte: yirmiDortSaatOnce }
        }).lean();

        const toplamKayip = kayipLoglari.reduce((acc, log) => acc + (Number(log.amount) || 0), 0);

        // ── Önceki bonus, bu dönemki kayıptan düşülür (bonusun kendisi tekrar bonus üretmesin diye) ──
        const oncekiBonus = hesap.LossBonusLastAmount || 0;
        const netKayip = Math.max(0, toplamKayip - oncekiBonus);
        const bonus = Math.floor(netKayip * BONUS_ORAN);

        if (bonus <= 0) {
            return message.reply(buildPanel(guild, "Kayıp Bonusu", [
                `${info} Son **24 saat** içinde bonus almanıza yetecek kadar bir kaybınız bulunmuyor.`,
                `${saat} Toplam Kayıp: \`${global.formatNumberComma(toplamKayip)}\` ${ayarlar.serverName || ""} Parası`,
                oncekiBonus > 0 ? `${paraIcon} Önceki Bonus Düşümü: \`${global.formatNumberComma(oncekiBonus)}\`` : ``
            ].filter(Boolean))).then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); });
        }

        await client.Economy.updateBalance(uye.id, bonus, "add", 1, "kayipbonusu");
        await Users.updateOne({ _id: uye.id }, { $set: { LossBonusClaim: Date.now(), LossBonusLastAmount: bonus } }, { upsert: true });

        await message.reply(buildPanel(guild, "Kayıp Bonusu", [
            `${onay} Kayıp bonusunuz başarıyla hesabınıza tanımlandı!`,
            ``,
            `${saat} Son 24 Saatte Kaybedilen: \`${global.formatNumberComma(toplamKayip)}\``,
            oncekiBonus > 0 ? `${paraIcon} Önceki Bonus Düşümü: \`-${global.formatNumberComma(oncekiBonus)}\`` : ``,
            `${info} Hesaplanan Net Kayıp: \`${global.formatNumberComma(netKayip)}\``,
            `${paraIcon} Kazanılan Bonus (%5): \`+${global.formatNumberComma(bonus)}\``,
            ``,
            `${saat} Bir sonraki kayıp bonusunu **24 saat** sonra alabilirsin.`
        ].filter(Boolean))).then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 12500); });
    }
};
