const { AuditLogEvent, EmbedBuilder } = require("discord.js");
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = async (oldState, newState) => {
    // Sadece server mute değişikliklerini kontrol et (self mute değil)
    if(oldState.serverMute === newState.serverMute) {
        // Mute durumu değişmemiş, çık
        return;
    }
    
    // Eğer mute açıldıysa (false -> true) kontrol et
    if(!oldState.serverMute && newState.serverMute) {
        const member = newState.member;
        if(!member || !member.user || member.user.bot) return;
        
        const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
        let Data = await Guard.findOne({guildID: member.guild.id})
        
        if(Data && !Data.muteGuard) {
            return;
        }
        
        // Ayarlar değişkenini tanımla
        let guildSettings = await GUILD_SETTINGS.findOne({guildID: sistem.SERVER.ID});
        let ayarlar = guildSettings ? guildSettings.Ayarlar : {};
        let kanallar = guildSettings ? guildSettings.Ayarlar : {};
        
        // Kısa bir gecikme ekle (audit log'un güncellenmesi için)
        await new Promise(resolve => setTimeout(resolve, 500));
        
        let entry = await member.guild.fetchAuditLogs({
            limit: 5,
            type: AuditLogEvent.MemberUpdate
        }).then(audit => {
            // En son geçerli entry'yi bul (5 saniye içinde olan)
            const now = Date.now();
            return audit.entries.find(e => 
                e.target && 
                e.executor && 
                e.executor.id &&
                e.target.id === member.id &&
                (now - e.createdTimestamp) < 5000
            ) || audit.entries.first();
        });
        
        // Audit log entry kontrolü - entry yoksa veya geçersizse log atma
        if(!entry || !entry.target || !entry.executor || !entry.executor.id || entry.createdTimestamp <= Date.now() - 5000) {
            return;
        }
        
        // Audit log'dan doğru hedef üyeyi al
        let targetMember = member.guild.members.cache.get(entry.target.id) || await member.guild.members.fetch(entry.target.id).catch(() => null);
        
        if(!targetMember || !targetMember.id) {
            return;
        }
        
        // Sadece server mute işlemlerini kontrol et (self mute değil) ve gerçekten mute edilmiş mi kontrol et
        if(!targetMember.voice || !targetMember.voice.serverMute) {
            return;
        }
        
        // Executor'ın geçerli olduğundan emin ol
        if(!entry.executor || entry.executor.bot) {
            return;
        }
        
        // Kendi kendine mute etmiş mi kontrol et
        if(entry.executor.id === targetMember.id) {
            return;
        }
        
        let checkRegister = targetMember.guild.channels.cache.get(targetMember.voice.channelId)
        
        if(checkRegister && checkRegister.parentId) {
            if(checkRegister.parentId == kanallar.registerKategorisi || checkRegister.parentId == kanallar.streamerKategorisi || checkRegister.parentId == kanallar.sorunCozmeKategorisi) {
                const muteEmbed = new EmbedBuilder()
                    .setColor("Yellow")
                    .setDescription(`${targetMember} (__${targetMember.id}__) üyesine ${entry.executor} (__${entry.executor.id}__) tarafından ${checkRegister} kanalında Sağ-tık susturma işlemi yapıldı!`);
                let muted = targetMember.guild.kanalBul("sesmute-log");
                if(muted) return muted.send({embeds: [muteEmbed]}).catch(err => {});
            }
        }
        let kanalcık = targetMember.guild.channels.cache.get(targetMember.voice.channelId)
        
        if(ayarlar && ayarlar.özelOda) {
            let guild = targetMember.guild 
            if(guild) {
                let kanalgetir = guild.channels.cache.get(kanallar.özelOdaOluştur)
                if(kanalgetir && kanalcık && kanalgetir.id && kanalcık.parentId == kanalgetir.id) {
                    return;
                }
            }
        } 

        let isProtected = await client.checkMember(entry.executor.id, "member" ,"Sağ-Tık Susturma İşlemi!");
        
        if(isProtected) return;
        
        client.punitivesAdd(entry.executor.id, "jail")
        
        const guardEmbed = new EmbedBuilder()
            .setColor("Yellow")
            .setTitle("Sunucuda Susturma İşlemi!")
            .setDescription(`**Hedef Üye:** ${targetMember} (__${targetMember.id}__)\n**İşlem Yapan:** ${entry.executor} (__${entry.executor.id}__)\n**İşlem:** Sağ-Tık Susturma\n**Kanal:** ${kanalcık ? kanalcık : 'Bilinmeyen Kanal'}\n\n**Sonuç:** İşlem yapan kişi cezalandırıldı.\n\n---\n**${global.tarihsel(Date.now())}**`);
        
        let loged = targetMember.guild.kanalBul("guard-log");
        if(loged) await loged.send({embeds: [guardEmbed]}).catch(err => {});
        const owner = await targetMember.guild.fetchOwner();
        if(owner) owner.send({embeds: [guardEmbed]}).catch(err => {});
        client.processGuard({
            type: "Sağ-tık Susturma!",
            target: entry.executor.id,
            member: targetMember.id,
        })
    }
}

module.exports.config = {
    Event: "voiceStateUpdate"
}
