const { Message, EmbedBuilder, ChannelType } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');

/**
* @param {Message} message
*/

module.exports = async (message) => {

    // Sync Data's
    const { GUILD } = require('../../../../Global/Init/Settings');
    await GUILD.fetch(message.guild.id);

    let Data = global.Data
    if (!Data) {
        Data = await GUILDS_SETTINGS.findOne({ _id: "1" })
        if (!Data) Data = await GUILDS_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID });
        if (!Data) Data = { Ayarlar: {} };
    }

    ayarlar = client._settings = global.ayarlar = global._settings = kanallar = client._channels = global.kanallar = global.channels = roller = client._roles = global.roller = global._roles = (Data.Ayarlar || {})
    const adapter = new FileSync("../../Global/Settings/_emojis.json")
    const db = low(adapter)
    emojiler = client._emojis = global.emojiler = global._emojis = db.value();
    cevaplar = client._reply = global.cevaplar = global._reply = require('../../../../Global/Settings/_reply');
    // Sync Data's

    if (!global.sistem.botSettings.Prefixs.some(x => message.content.startsWith(x)) || !message.channel || message.channel.type === ChannelType.DM) return;
    const prefix = global.sistem.botSettings.Prefixs.find(x => message.content.startsWith(x)) || "";
    let args = message.content.substring(prefix.length).trim().split(" ");
    let komutcuklar = args[0].toLocaleLowerCase()
    let wortex = message.client;
    args = args.splice(1);
    let calistirici;

    if (wortex.commands.has(komutcuklar) || wortex.aliases.has(komutcuklar)) {
        calistirici = wortex.commands.get(komutcuklar) || wortex.aliases.get(komutcuklar);
        if (calistirici) {
            const isOwner = Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(message.member.id);
            if (!isOwner && !(ayarlar && ayarlar.staff && ayarlar.staff.includes(message.member.id)) && message.guild.ownerId != message.member.id && client.user.id != message.member.id && !calistirici.Everyone) return;
            calistirici.onRequest(wortex, message, args);
        }
    }

};

module.exports.config = {
    Event: "messageCreate"
};
