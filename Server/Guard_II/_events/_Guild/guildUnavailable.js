const { GuildMember, Message, Guild, EmbedBuilder } = require("discord.js");

 /**
 * @param {Guild} guild
 */


module.exports = async (guild) => {
    client.allPermissionClose(null, "Sunucu Kullanılmaz Hale Getirildi")
    const guildUnavailableEmbed = new EmbedBuilder()
        .setColor("Red")
        .setTitle("Sunucu Kullanılmaz Halde!")
        .setDescription(`Sunucu kullanılmaz hale getirildiği için otomatik olarak sunucu içerisindeki tüm yönetici, rol yönet, kanal yönet ve diğer izinleri tamamiyle kapattım.`);
    let loged = guild.kanalBul("guard-log");
    if(loged) await loged.send({embeds: [guildUnavailableEmbed]});
    const owner = await guild.fetchOwner();
    if(owner) owner.send({embeds: [guildUnavailableEmbed]}).catch(err => {})
}

module.exports.config = {
    Event: "guildUnavailable"
}
