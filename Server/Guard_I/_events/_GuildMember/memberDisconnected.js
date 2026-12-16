const { AuditLogEvent, EmbedBuilder } = require("discord.js");
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = async (oldState, newState) => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({guildID: oldState.guild.id})
    if(Data && !Data.disconnectGuard) return;
    
    // Ayarlar değişkenini tanımla
    let guildSettings = await GUILD_SETTINGS.findOne({guildID: sistem.SERVER.ID});
    let ayarlar = guildSettings ? guildSettings.Ayarlar : {};
    let kanallar = guildSettings ? guildSettings.Ayarlar : {};
    
    let kanalcık = newState.channel
    
    if(ayarlar && ayarlar.özelOda) {
        let guild = newState.guild 
        if(guild) {
            let olur = guild.channels.cache.get(kanallar.registerKategorisi)
            if(olur && kanalcık && (kanalcık.parentId == olur.id  || kanalcık.parentId == kanallar.streamerKategorisi || kanalcık.parentId == kanallar.sorunCozmeKategorisi)) return;
            let kanalgetir = guild.channels.cache.get(kanallar.özelOdaOluştur)
            if(kanalgetir && kanalcık && kanalgetir.id && kanalcık.parentId == kanalgetir.id) return;
        }
    } 
    if (kanalcık === null) {
        let entry = await oldState.guild.fetchAuditLogs({ type: AuditLogEvent.MemberDisconnect }).then(audit => audit.entries.first());
        if(!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000 || await client.checkMember(entry.executor.id, "member" ,"Sunucuda Bağlantı Kesme!")) return;
            client.punitivesAdd(entry.executor.id, "jail")
            //client.allPermissionClose()
            
            const timestamp = `<t:${Math.floor(Date.now() / 1000)}:R>`;
            const guardEmbed = new EmbedBuilder()
                .setColor("Yellow")
                .setTitle("Sunucuda Bağlantı Kesildi!")
                .setDescription(`**Hedef Üye:** ${oldState.member} (\`${oldState.member.id}\`)\n**İşlem Yapan:** ${entry.executor} (\`${entry.executor.id}\`)\n**İşlem:** Sağ-Tık Bağlantı Kesme\n\n**Sonuç:** İşlem yapan kişi cezalandırıldı.\n\n---\n\`\`\`\n${timestamp}\n\`\`\``);
            
            let loged = oldState.guild.kanalBul("guard-log");
            if(loged) await loged.send({embeds: [guardEmbed]}).catch(err => {});
            const owner = await oldState.guild.fetchOwner();
            if(owner) owner.send({embeds: [guardEmbed]}).catch(err => {});
            client.processGuard({
                type: "Sağ-tık Bağlantı Kesme!",
                target: entry.executor.id,
                member: oldState.member.id,
            })
    }
}

module.exports.config = {
    Event: "voiceStateUpdate"
}
