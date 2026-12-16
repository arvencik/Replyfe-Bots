const { Client, Message, EmbedBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Invite = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');

module.exports = {
    Isim: "invite",
    Komut: ["davet", "davetlerim"],
    Kullanim: "invite <@arven/ID>",
    Aciklama: "Belirtilen üye veya komutu kullanan üyenin davet bilgilerini görüntüler.",
    Kategori: "stat",
    Extend: true,

    onLoad: function (client) { },

    onRequest: async function (client, message, args) {
        const member = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || message.member;
        const data = await Invite.findOne({ guildID: message.guild.id, userID: member.user.id });

        const total = data?.total || 0;
        const regular = data?.regular || 0;
        const bonus = data?.bonus || 0;
        const leave = data?.leave || 0;
        const fake = data?.fake || 0;

        const invMember = await Invite.find({ Inviter: member.user.id });
        const bazıları = invMember
            ? invMember
                .filter(v => message.guild.members.cache.get(v.userID))
                .slice(0, 7)
                .map(v => message.guild.members.cache.get(v.userID))
                .join(", ")
            : undefined;

        const daily = invMember
            ? message.guild.members.cache.filter(usr => invMember.some(x => x.userID === usr.user.id) && Date.now() - usr.joinedTimestamp < 1000 * 60 * 60 * 24).size
            : 0;

        const weekly = invMember
            ? message.guild.members.cache.filter(usr => invMember.some(x => x.userID === usr.user.id) && Date.now() - usr.joinedTimestamp < 1000 * 60 * 60 * 24 * 7).size
            : 0;

        const tagged = invMember
            ? message.guild.members.cache.filter(usr => invMember.some(x => x.userID === usr.user.id) && usr.user.username.includes(ayarlar.tag)).size
            : 0;

        message.reply({
            embeds: [
                new genEmbed()
                    .setAuthor({ name: member.user.username, iconURL: member.user.avatarURL({}) })
                    .setDescription(`${member} isimli üye toplam **${total + bonus}** (**Bonus**: \`+${bonus}\`) davete sahip. (**${regular}** giren, ${ayarlar.type ? ` **${tagged}** taglı, ` : ``}**${leave}** ayrılmış, **${fake}** sahte, **${daily}** günlük, **${weekly}** haftalık)

${bazıları ? `Davet ettiği bazı kişiler: ${bazıları}` : ''}`)
            ],
            allowedMentions: { parse: [] }
        });
    }
};
