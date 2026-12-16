const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails')
const { genEmbed } = require("../../../../Global/Init/Embed");
const getLimit = new Map();
module.exports = {
    Isim: "reklam",
    Komut: ["ads", "reklam-cezalandır"],
    Kullanim: "reklam <@arven/ID>",
    Aciklama: "Belirtilen üyeyi cezalandırır.",
    Kategori: "yetkili",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        if (!roller.jailHammer.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (uye.user.bot) return message.reply(cevaplar.bot).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable) return message.reply(cevaplar.dokunulmaz).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        // Emoji helper fonksiyonu
        const getEmojiForButton = (emojiValue) => {
            if (!emojiValue) return null;
            const emoji = message.guild.emojiGöster(emojiValue);
            if (!emoji) return null;
            if (typeof emoji === 'string') {
                const match = emoji.match(/:(\d+)>/);
                if (match) return { id: match[1] };
                if (/^\d+$/.test(emoji)) return { id: emoji };
                return emoji;
            }
            if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
            if (typeof emoji === 'object' && emoji.name) return { name: emoji.name };
            return null;
        };

        const cezaEmoji = getEmojiForButton(emojiler.Cezalandırıldı);
        const iptalEmoji = getEmojiForButton(emojiler.Iptal);

        let jailButton = new ButtonBuilder()
            .setCustomId(`onayla`)
            .setLabel(await Jail.findById(uye.id) ? `Aktif Cezalandırılması Mevcut!` : getLimit.get(message.member.id) >= ayarlar.reklamLimit ? `Limit Doldu (${getLimit.get(message.member.id) || 0} / ${ayarlar.reklamLimit})` : 'Cezalandırmayı Onaylıyorum!')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(await Jail.findById(uye.id) ? true : getLimit.get(message.member.id) >= ayarlar.reklamLimit ? true : false)
        if (cezaEmoji) jailButton.setEmoji(cezaEmoji);

        let iptalButton = new ButtonBuilder()
            .setCustomId(`iptal`)
            .setLabel('İşlemi İptal Et')
            .setStyle(ButtonStyle.Danger)
        if (iptalEmoji) iptalButton.setEmoji(iptalEmoji)
        let jailOptions = new ActionRowBuilder().addComponents(
            jailButton,
            iptalButton
        );

        let msg = await message.reply({ content: `Belirtilen ${uye} isimli üyeyi reklam gerekçesiyle kalıcı bir şekilde cezalandırmak istiyor musun?`, components: [jailOptions] }).catch(err => { })

        const filter = i => i.user.id == message.member.id
        const collector = msg.createMessageComponentCollector({ filter, errors: ["time"], max: 3, time: 30000 })

        collector.on('collect', async i => {
            if (i.customId === `onayla`) {
                i.deferUpdate()
                msg.delete().catch(err => { })
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                uye.removeStaff()
                uye.dangerRegistrant()
                if (Number(ayarlar.reklamLimit)) {
                    if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(message.member.id) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
                        getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) + 1)
                        setTimeout(() => {
                            getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) - 1)
                        }, 1000 * 60 * 5)
                    }
                }
                return uye.addPunitives(3, message.member, "Sunucu içerisinde reklam yapmak!", message)

            }
            if (i.customId === `iptal`) {
                return await i.update({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üyenin cezalandırılma işlemi başarıyla iptal edildi.`, components: [], embeds: [] });
            }
        });
        collector.on("end", async i => {
            msg.delete().catch(err => { })
        })

    }
};

