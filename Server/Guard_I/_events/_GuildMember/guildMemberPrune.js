const { GuildMember, Message, AuditLogEvent, EmbedBuilder } = require("discord.js");
const fs = require('fs');

 /**
 * @param {GuildMember} member
 */


module.exports = async (member) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({guildID: member.guild.id})
    if(Data && !Data.pruneGuard) return;
    let entry = await member.guild.fetchAuditLogs({ type: AuditLogEvent.MemberPrune }).then(audit => audit.entries.first());
    if(!entry || !entry.executor || Date.now() - entry.createdTimestamp > 5000 || await client.checkMember(entry.executor.id, "prune", "Sunucudan Üye Çıkartma!")) return;
    client.punitivesAdd(entry.executor.id, "ban")
    client.allPermissionClose(entry.executor, "Üye Çıkartıldı")
    
    const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
    const guardEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuda Üye Çıkar Atıldı!")
        .setDescription(`${member} (\`${member.id}\`) üyesi, ${entry.executor} (\`${entry.executor.id}\`) tarafından sunucuda üye çıkartıldı! atan kişi ise yasaklandı.\n\n---\n\`\`\`\n${timestamp}\n\`\`\``);
    
    let loged = member.guild.kanalBul("guard-log");
    if(loged) await loged.send({embeds: [guardEmbed]}).catch(err => {});
    const owner = await member.guild.fetchOwner();
    if(owner) owner.send({embeds: [guardEmbed]}).catch(err => {});
    client.processGuard({
        type: "Üye Çıkartma!",
        target: entry.executor.id,
    })
}

module.exports.config = {
    Event: "guildMemberRemove"
}
