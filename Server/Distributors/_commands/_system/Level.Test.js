const { Client, Message, EmbedBuilder } = require("discord.js");
const Stats = require("../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats");
const { messageXP } = require("../../_events/LevelUp/messageLevelUp");
const { voiceXP } = require("../../_events/LevelUp/voiceLevelUp");

module.exports = {
    Isim: "leveltest",
    Komut: ["levelupsim", "forceselevel", "xpekle"],
    Kullanim: "leveltest <id> <voice/message> <level_amount_to_add>",
    Aciklama: "Specific user level up trigger test",
    Kategori: "-",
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
        let owners = sistem.botSettings && sistem.botSettings.Owners ? sistem.botSettings.Owners : [];
        if (!owners.includes(message.member.id) && message.member.id !== "485837416670953484") return message.reply("Sadece bot sahibi kullanabilir.");

        let target = message.mentions.users.first() || client.users.cache.get(args[0]);
        if (!target) return message.reply("Kullanıcı belirt!");

        let type = args[1];
        if (!type || !["voice", "message", "ses", "mesaj"].includes(type)) return message.reply("Tip belirt: voice/ses veya message/mesaj");

        let data = await Stats.findOne({ guildID: message.guild.id, userID: target.id });
        if (!data) {
            await Stats.create({ guildID: message.guild.id, userID: target.id });
            data = await Stats.findOne({ guildID: message.guild.id, userID: target.id });
        }

        if (type === "voice" || type === "ses") {
            let currentLevel = data.voiceLevel || 1;
            let requiredXP = currentLevel * 447;
            let currentXP = data.voiceXP || 0;

            let diff = requiredXP - currentXP;
            if (diff > 0) {
                await Stats.updateOne({ guildID: message.guild.id, userID: target.id }, { $inc: { voiceXP: diff + 50 } });
            }

            // Trigger check
            await voiceXP(target.id, 100);
            message.reply(`${target.tag} kullanıcısına ses XP eklendi ve level atlama kontrolü tetiklendi.`);
        } else {
            let currentLevel = data.messageLevel || 1;
            let requiredXP = currentLevel * 647;
            let currentXP = data.messageXP || 0;

            let diff = requiredXP - currentXP;
            if (diff > 0) {
                await Stats.updateOne({ guildID: message.guild.id, userID: target.id }, { $inc: { messageXP: diff + 10 } });
            }

            // Mock message
            const mockMsg = {
                guild: message.guild,
                author: target,
                channel: message.channel,
                reply: (opts) => message.channel.send(opts),
                content: "SYSTEM_LEVELUP_TEST",
                member: message.guild.members.cache.get(target.id) || { user: target, id: target.id }
            };

            await messageXP(target.id, mockMsg);
            message.reply(`${target.tag} kullanıcısına mesaj XP eklendi ve level atlama kontrolü tetiklendi.`);
        }
    }
};
