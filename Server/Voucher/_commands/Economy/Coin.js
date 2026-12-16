const { Client, Message, ActionRowBuilder, ButtonBuilder, AttachmentBuilder, ButtonStyle, ComponentType, MessageFlags } = require("discord.js");
const Canvas = require('canvas')
const path = require('path');

// Font kayıt işlemlerini güvenilir hale getir
function registerFonts() {
    try {
        const fontsPath = path.join(__dirname, '../../Assets/fonts');
        Canvas.registerFont(path.join(fontsPath, 'theboldfont.ttf'), { family: "Bold" });
        Canvas.registerFont(path.join(fontsPath, 'SketchMatch.ttf'), { family: "SketchMatch" });
        Canvas.registerFont(path.join(fontsPath, 'LuckiestGuy-Regular.ttf'), { family: "luckiest guy" });
        Canvas.registerFont(path.join(fontsPath, 'KeepCalm-Medium.ttf'), { family: "KeepCalm" });
    } catch (err) {
        console.error('[Coin] Font kayıt hatası:', err);
    }
}

// İlk yüklemede fontları kaydet
registerFonts();

// applyText yardımcı fonksiyonu
function applyText(canvas, text, defaultFontSize, width, font) {
    const ctx = canvas.getContext("2d");
    let fontSize = defaultFontSize;
    let fontString = `${fontSize}px ${font}`;
    ctx.font = fontString;
    while (ctx.measureText(text).width > width && fontSize > 10) {
        fontSize -= 1;
        fontString = `${fontSize}px ${font}`;
        ctx.font = fontString;
    }
    return fontString;
}

const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const { renderBankCard } = require('./Helpers/BankCard');

module.exports = {
    Isim: "coin",
    Komut: ["coinim", "c"],
    Kullanim: "coin Arven ",
    Aciklama: "Bir üyenin coin bilgisini görüntüler.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {
        // Chat etkinlikleri ChatEvents.js dosyasına taşındı (Puppeteer tasarımı ile).
    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        if (ayarlar.staff.includes(message.member.id) && args[0] == "forcedelete") {
            let uye = args[1]
            if (!uye) return;
            await Users.deleteOne({ _id: uye })
            return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        }
        let embed = new genEmbed()
        let kullanici = message.mentions.users.first() || client.guilds.cache.get(sistem.SERVER.ID).members.cache.get(args[0]) || message.member;
        if (!kullanici) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = client.guilds.cache.get(sistem.SERVER.ID).members.cache.get(kullanici.id)
        let para = await client.Economy.viewBalance(uye.id, 1)
        let altın = await client.Economy.viewBalance(uye.id, 0)
        let guild = client.guilds.cache.get(sistem.SERVER.ID);
        const bankCard = await renderBankCard({
            serverName: ayarlar.serverName,
            username: uye.displayName || uye.user.username,
            userId: uye.id,
            para,
            altin: altın,
            kur: Number(client.dovizAltın) || 0,
            avatarUrl: uye.user.displayAvatarURL({ extension: "png", forceStatic: true, size: 256 }),
            serverIconUrl: guild?.iconURL({ extension: "png", forceStatic: true, size: 128 }) || null,
        });

        let ekonomiPanel = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel("Mağaza")
                .setCustomId("magaza")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("dinar"),
            new ButtonBuilder()
                .setLabel("Satın Aldıklarım")
                .setCustomId("harcamalar")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("sandik"),
            new ButtonBuilder()
                .setLabel("Doviz İşlemleri")
                .setCustomId("dovizislem")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("Chart"),
            new ButtonBuilder()
                .setLabel("Transferlerim")
                .setCustomId("işlemler")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("para"),
            new ButtonBuilder()
                .setLabel("Günlük Al")
                .setCustomId("günlük")
                .setStyle(ButtonStyle.Success)
                .setEmoji("gift"),

        )
        let Hesap = await Users.findById({ _id: uye.id })
        if (Hesap && Hesap.Daily) {
            let yeniGün = Hesap.Daily + (1 * 24 * 60 * 60 * 1000);
            if (Date.now() < yeniGün) {
                ekonomiPanel.components[4].setLabel(`${kalanzaman(yeniGün)}`)
                ekonomiPanel.components[4].setStyle(ButtonStyle.Secondary)
                ekonomiPanel.components[4].setDisabled(true)
            }
        }
        const attachment = new AttachmentBuilder(bankCard, { name: 'arven_economy.png' });

        message.reply({ content: `${appEmoji("para") || "💳"} | ${uye.id == message.member.id ? `${kullanici}` : `${kullanici} üyesinin`} **${ayarlar.serverName} Parası** ve **Altın** ${uye.id == message.member.id ? "hesabın" : "hesabı"} aşağıda görüntülenmektedir.`, files: [attachment], components: message.member.id == uye.id ? [ekonomiPanel] : null, allowedMentions: { parse: [] } }).then(async (x) => {
            var filter = (i) => i.user.id == message.member.id
            let collector = await x.createMessageComponentCollector({ filter: filter, max: 1, time: 60000 })
            collector.on('collect', async (i) => {
                collector.stop()
                if (i.customId == "magaza") {
                    let kom = client.commands.find(x => x.Isim == "mağaza")
                    if (kom) kom.onRequest(client, message, args)
                    x.delete().catch(err => { })
                    i.deferUpdate().catch(err => { })
                }
                if (i.customId == "harcamalar") {
                    let kom = client.commands.find(x => x.Isim == "envanter")
                    if (kom) kom.onRequest(client, message, args)
                    x.delete().catch(err => { })
                    i.deferUpdate().catch(err => { })
                }
                if (i.customId == "işlemler") {
                    let kom = client.commands.find(x => x.Isim == "transferler")
                    if (kom) kom.onRequest(client, message, args)
                    x.delete().catch(err => { })
                    i.deferUpdate().catch(err => { })
                }
                if (i.customId == "dovizislem") {
                    let kom = client.commands.find(x => x.Isim == "bozdur")
                    if (kom) kom.onRequest(client, message, args)
                    x.delete().catch(err => { })
                    i.deferUpdate().catch(err => { })
                }
                if (i.customId == "günlük") {
                    let kom = client.commands.find(x => x.Isim == "günlük")
                    if (kom) kom.onRequest(client, message, args)
                    x.delete().catch(err => { })
                    i.deferUpdate().catch(err => { })
                }
            })
            collector.on('end', async (i) => x.delete().catch(err => { }))
        })
    }
};
