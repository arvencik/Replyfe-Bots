const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const { pageEmbed } = require('../../../../Global/Plugins/Verifed/test');
const mongoose = require('mongoose');
const { Modal, TextInputComponent, showModal } = require('discord-modals');

let PrivateCommand = require('../../../../Global/Databases/Schemas/Plugins/Client.Guilds.Private.Commands');

module.exports = {
    Isim: "private-commands",
    Komut: ["pc", "pcmd", "private-commands", "private-command", "privatecommand", "privatecommands"],
    Kullanim: "pc Arven",
    Aciklama: "Sunucudaki üyeler içerisinde tagı olmayanları kayıtsıza at.",
    Kategori: "-",
    Extend: false,

    onLoad: function (client) {
        client.on('messageCreate', async (message) => {
            if (message.author.bot || !message.channel || message.channel.type === ChannelType.DM) return;
            let args = message.content.split(" ");
            let komutcuklar = args[0].toLowerCase();
            let command = await PrivateCommand.findOne({ name: komutcuklar, prefix: false });
            if (!command) {
                if (!global.sistem.botSettings.Prefixs.some(x => message.content.startsWith(x))) return;
                komutcuklar = args[0].toLowerCase();
                args = args.splice(1);
                command = await PrivateCommand.findOne({ name: komutcuklar, prefix: true });
            }

            if (command) {
                const allowedCommandChannels = (Array.isArray(kanallar.izinliKanallar) ? kanallar.izinliKanallar : [])
                    .map((item) => {
                        if (typeof item === "string") return item.replace(/[<#>]/g, "").trim();
                        if (item && typeof item.id === "string") return item.id;
                        return null;
                    })
                    .filter((id) => /^\d{5,25}$/.test(String(id || "")));

                if (command.prefix && (allowedCommandChannels.length === 0 || !allowedCommandChannels.includes(message.channel.id)) &&
                    !message.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(message.member.id) &&
                    !["temizle", "sil", "booster", "b", "snipe", "afk", "kilit", "spo"].includes(komutcuklar)
                ) {
                    const suggestedChannel = allowedCommandChannels.map((id) => message.guild.channels.cache.get(id)).find(Boolean);
                    const retryText = suggestedChannel ? `${suggestedChannel} kanalında` : "izinli bir kanalda";
                    return message.reply(`${cevaplar.prefix} Belirtilen komut bu kanalda kullanıma izin verilemiyor, lütfen ${retryText} tekrar deneyin.`)
                        .then(x => setTimeout(() => { x.delete().catch(() => { }); message.delete().catch(() => { }); }, 10000));
                }

                if (command.allowed.length > 0 && !command.allowed.some(x => {
                    if (message.author.id === x) return true;
                    if (message.member.roles.cache.has(x)) return true;
                    const permissionMap = {
                        "ADMINISTRATOR": PermissionFlagsBits.Administrator,
                        "MANAGE_GUILD": PermissionFlagsBits.ManageGuild,
                        "MANAGE_CHANNELS": PermissionFlagsBits.ManageChannels,
                        "MANAGE_MESSAGES": PermissionFlagsBits.ManageMessages,
                        "MANAGE_NICKNAMES": PermissionFlagsBits.ManageNicknames,
                        "MANAGE_ROLES": PermissionFlagsBits.ManageRoles,
                        "MANAGE_WEBHOOKS": PermissionFlagsBits.ManageWebhooks,
                        "MANAGE_EMOJIS": PermissionFlagsBits.ManageEmojisAndStickers,
                        "KICK_MEMBERS": PermissionFlagsBits.KickMembers,
                        "BAN_MEMBERS": PermissionFlagsBits.BanMembers,
                        "CREATE_INSTANT_INVITE": PermissionFlagsBits.CreateInstantInvite
                    };
                    if (permissionMap[x]) return message.member.permissions.has(permissionMap[x]);
                    return false;
                })) {
                    let allow_arr = [];
                    command.allowed.map(x => {
                        let role = message.guild.roles.cache.get(x);
                        if (role) return allow_arr.push(`<@&${x}>`);
                        let user = message.guild.members.cache.get(x);
                        if (user) return allow_arr.push(`<@${x}>`);
                        const yetkiler = ["ADMINISTRATOR", "MANAGE_GUILD", "MANAGE_CHANNELS", "MANAGE_MESSAGES", "MANAGE_NICKNAMES", "MANAGE_ROLES", "MANAGE_WEBHOOKS", "MANAGE_EMOJIS", "KICK_MEMBERS", "BAN_MEMBERS", "CREATE_INSTANT_INVITE"];
                        if (yetkiler.includes(x)) return allow_arr.push(`**${x}**`);
                    });
                    return message.reply({ embeds: [new genEmbed().setDescription(`Bu komutu kullanmak için yeterli yetkiye sahip değilsin. ${allow_arr.length > 0 ? allow_arr.join(", ") : ""} ${message.guild.emojiGöster(emojiler.Iptal)}`).setColor("Red")] })
                        .then(x => setTimeout(() => { x.delete().catch(() => { }); }, 10000));
                }

                if (command.type === "EMBED") return message.channel.send({ embeds: [new genEmbed().setDescription(command.content)] })
                    .then(x => setTimeout(() => x.delete().catch(() => { }), 30000));
                if (command.type === "MESSAGE") return message.channel.send({ content: command.content })
                    .then(x => setTimeout(() => x.delete().catch(() => { }), 30000));

                if (command.type === "CODE") {
                    // CODE tipi komutlar için allowed listesi ZORUNLUDUR — boşsa tamamen reddedilir (RCE güvenlik önlemi)
                    if (!command.allowed || command.allowed.length === 0) {
                        return message.reply({ content: '⛔ Bu komut çalıştırılamaz: CODE tipi komutlar için izin listesi tanımlanmamış.', allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(() => { }), 8000));
                    }
                    function maskSensitive(obj) {
                        const SENSITIVE_KEYS = ['id', 'token', 'tokens', 'password', 'url', 'webhook', 'secret', 'mongourl', 'voucher', 'clientid', 'callbackurl'];
                        if (Array.isArray(obj)) return obj.map(maskSensitive);
                        if (obj && typeof obj === 'object') {
                            const masked = {};
                            for (const key in obj) {
                                masked[key] = SENSITIVE_KEYS.some(s => key.toLowerCase().includes(s)) ? 'Yasaklı komut' : maskSensitive(obj[key]);
                            }
                            return masked;
                        }
                        return obj;
                    }

                    let evaled = await eval(command.content);
                    if (typeof evaled === "string") evaled = evaled.replace(client.token, "Yasaklı komut");
                    else evaled = require('util').inspect(maskSensitive(evaled), { depth: 2, colors: false }).replace(client.token, "Yasaklı komut");
                    return message.channel.send({ content: evaled });
                }
            }
        });

        client.on('modalSubmit', async (modal) => {
            let guild = client.guilds.cache.get(modal.guildId);
            if (!guild) return modal.deferReply({ flags: MessageFlags.Ephemeral }).then(() => modal.followUp({ content: `Sistemsel olarak bir hata oluştur`, flags: MessageFlags.Ephemeral }));

            let uye = guild.members.cache.get(modal.user.id);
            if (!uye) return modal.deferReply({ flags: MessageFlags.Ephemeral }).then(() => modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral }));

            if (modal.customId === "pcmd_remove") {
                let command = await PrivateCommand.findOne({ name: modal.getTextInputValue('pcmd_name') });
                if (!command) return modal.deferReply({ flags: MessageFlags.Ephemeral }).then(() => modal.followUp({ content: `Böyle bir komut bulunamadı. ${guild.emojiGöster(emojiler.Iptal)}`, flags: MessageFlags.Ephemeral }));
                await PrivateCommand.deleteOne({ name: modal.getTextInputValue('pcmd_name') });
                modal.deferReply({ flags: MessageFlags.Ephemeral });
                return modal.followUp({ content: `Başarıyla **${modal.getTextInputValue('pcmd_name')}** komutu silindi. ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral });
            }

            if (modal.customId === "pcmd_add") {
                let cmdName = modal.getTextInputValue('pcmd_name');
                let cmdType = modal.getTextInputValue('pcmd_type');
                let cmdContent = modal.getTextInputValue('pcmd_content');
                let cmdAllowed = modal.getTextInputValue('pcmd_allowed');
                let cmdPrefix = modal.getTextInputValue('pcmd_prefix') || false;

                await PrivateCommand.updateOne({ name: cmdName }, {
                    $set: {
                        name: cmdName,
                        type: cmdType,
                        prefix: cmdPrefix ? true : false,
                        content: cmdContent,
                        allowed: cmdAllowed && cmdAllowed.length > 0
                            ? cmdAllowed.split(/[\s,]+/).map(x => x.replace(/[<@!&>]/g, '').trim()).filter(Boolean)
                            : [],
                        created: uye.id,
                        date: Date.now()
                    }
                }, { upsert: true });

                modal.deferReply({ flags: MessageFlags.Ephemeral });
                return modal.followUp({ content: `${guild.emojiGöster(emojiler.Onay)} Başarıyla ${cmdName} (**${cmdType}**) komutu eklendi.`, flags: MessageFlags.Ephemeral });
            }
        });
    },

    onRequest: async function (client, message, args) {
        let Buttons = [new ButtonBuilder().setCustomId("add_pcmd").setLabel("Ekle/Güncelle").setStyle(ButtonStyle.Secondary)];
        let msg = await message.reply({ content: `Özelleştirilmiş komut sistemi yükleniyor...` });

        let Commands = await PrivateCommand.find({});
        if (Commands.length > 0) Buttons.push(new ButtonBuilder().setCustomId("delete_pcmd").setLabel("Sil").setStyle(ButtonStyle.Danger));

        let Listed_Commands = Commands.map((c, index) => `**${index + 1}.** ${c.name} • Oluşturan: <@${c.created}> • Kullanabilen: ${c.allowed.join(", ") || "Herkes"} • Tür: ${c.type}, ${c.prefix ? "Prefix" : "No-Prefix"}`);

        let Row = new ActionRowBuilder().addComponents(Buttons);
        await msg.edit({ content: null, embeds: [new genEmbed().setDescription(Listed_Commands.length > 0 ? Listed_Commands.join("\n") : "Henüz komut yok.").setFooter({ text: `2 dakika içinde otomatik kapanacak.` })], components: [Row] });

        const filter = i => i.user.id === message.author.id;
        let collector = msg.createMessageComponentCollector({ filter, time: 120000 });
        collector.on('collect', async (i) => {
            if (i.customId === "delete_pcmd" || i.customId === "add_pcmd") {
                message.react(message.guild.emojiGöster(emojiler.Onay) || "✅").catch(() => { });
                msg.delete().catch(() => { });

                const modal = new Modal()
                    .setCustomId(i.customId === "delete_pcmd" ? 'pcmd_remove' : 'pcmd_add')
                    .setTitle(i.customId === "delete_pcmd" ? 'Komut Kaldır' : 'Komut Ekle');

                if (i.customId === "delete_pcmd") {
                    modal.addComponents(
                        new TextInputComponent()
                            .setCustomId('pcmd_name')
                            .setLabel('Komut İsmi')
                            .setStyle('SHORT')
                            .setMinLength(3)
                            .setMaxLength(120)
                            .setPlaceholder('Örn: pong')
                            .setRequired(true)
                    );
                } else {
                    modal.addComponents(
                        new TextInputComponent().setCustomId('pcmd_name').setLabel('Komut İsmi').setStyle('SHORT').setMinLength(3).setMaxLength(120).setRequired(true),
                        new TextInputComponent().setCustomId('pcmd_allowed').setLabel('Kullanacaklar').setStyle('LONG').setMinLength(3).setMaxLength(250).setRequired(false),
                        new TextInputComponent().setCustomId('pcmd_prefix').setLabel('Prefix Olsun Mu?').setStyle('SHORT').setMinLength(1).setMaxLength(250).setRequired(false),
                        new TextInputComponent().setCustomId('pcmd_type').setLabel('Komut Türü').setStyle('SHORT').setMinLength(3).setMaxLength(250).setRequired(true),
                        new TextInputComponent().setCustomId('pcmd_content').setLabel('Komut İçeriği').setStyle('LONG').setMinLength(3).setMaxLength(2048).setRequired(true)
                    );
                }

                showModal(modal, { client, interaction: i });
            }
        });

        collector.on('end', async () => {
            msg.edit({ components: [] });
        });
    }
};
