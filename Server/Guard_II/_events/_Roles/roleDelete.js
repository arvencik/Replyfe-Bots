const { Guild, AuditLogEvent, EmbedBuilder } = require("discord.js");
const deletedRoles = require('../../../../Global/Databases/Schemas/Guards/Backup/Guild.Deleted.Roles');
const { Roles: RoleSync } = require('../../../../Global/Databases/Schemas/Guards/Backup/Guild.Sync');
const sistem = global.sistem = require('../../../../Global/Settings/_system.json');
/**
 * @param {Guild} role 
 */

module.exports = async role => {
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    let Data = await Guard.findOne({guildID: role.guild.id})
    if(Data && !Data.roleGuard) return;
    let entry = await role.guild.fetchAuditLogs({ type: AuditLogEvent.RoleDelete }).then(audit => audit.entries.first());
    if(!entry || !entry.executor || entry.createdTimestamp <= Date.now() - 5000) return;
    
    // Rol bilgilerini silmeden önce kaydet (rol silindikten sonra erişilemez olabilir)
    const roleName = role.name;
    const roleId = role.id;
    const roleGuild = role.guild;
    const executorUser = entry.executor;
    const executorId = entry.executor.id;
    
    const isSafeMember = await client.checkMember(executorId, "roles", "Rol Silme!");

    if (isSafeMember) {
        const safeEmbed = new EmbedBuilder()
            .setColor("Blue")
            .setTitle("Sunucuda Rol Silindi (Güvenli Kullanıcı)")
            .setDescription(`${executorUser} (__${executorId}__) tarafından ${roleName} (__${roleId}__) rolü silindi.\n\n**Sonuç:** Kullanıcı güvenli listede olduğu için otomatik rol geri yükleme yapılmadı.\nSilinenleri geri yüklemek için \`.backup\` panelinden manuel geri yükleme kullanın.`);

        let safeLog = roleGuild.kanalBul("guard-log");
        if (safeLog) await safeLog.send({ embeds: [safeEmbed] }).catch(() => {});

        const owner = await roleGuild.fetchOwner().catch(() => null);
        if (owner) await owner.send({ embeds: [safeEmbed] }).catch(() => {});

        return;
    }

    // Cezalandırma sadece güvenli listede olmayan kullanıcı için
    client.punitivesAdd(executorId, "jail");
    client.allPermissionClose(entry.executor || null, "Rol Silindi");
    
    await deletedRoles.updateOne({"roleID": roleId}, { $set: { "Date": Date.now(), "Remover": executorId }}, {upsert: true}).catch(err => {
        console.error(`[GUARD_ROLE_DELETE] Database güncellemesi başarısız:`, err);
    });
    
    // Rolü otomatik geri yükle - Backup veritabanından bilgileri çek
    let restoredRole = null;
    let restoredPermissions = 0;
    let restoredMembers = 0;
    try {
        let backupRole = await RoleSync.findOne({ roleID: roleId });
        if (backupRole) {
            restoredRole = await roleGuild.roles.create({
                name: backupRole.name || roleName,
                color: backupRole.color ? parseInt(backupRole.color) : role.color,
                hoist: backupRole.hoist != null ? backupRole.hoist : role.hoist,
                permissions: backupRole.permissions ? BigInt(backupRole.permissions) : role.permissions,
                mentionable: backupRole.mentionable != null ? backupRole.mentionable : role.mentionable,
                position: backupRole.position || role.position,
                reason: `Guard Sistemi - Silinen rol geri yüklendi (Silen: ${executorId})`
            });
            // DB sync kaydını yeni rol ID'si ile güncelle
            await RoleSync.updateOne({ roleID: roleId }, { $set: { roleID: restoredRole.id } }).catch(() => {});
            
            // Guild settings'deki referansları güncelle
            if (client.queryManage) await client.queryManage(roleId, restoredRole.id);

            // Kanal izinlerini geri yükle
            const channelOverwrites = Array.isArray(backupRole.channelOverwrites) ? backupRole.channelOverwrites : [];
            for (const perm of channelOverwrites) {
                const channel = roleGuild.channels.cache.get(perm.id);
                if (!channel) continue;

                let newPerm = {};
                (perm.allow || []).forEach(p => {
                    newPerm[p] = true;
                });
                (perm.deny || []).forEach(p => {
                    newPerm[p] = false;
                });

                await channel.permissionOverwrites.create(restoredRole.id, newPerm).then(() => {
                    restoredPermissions++;
                }).catch(() => {});
            }
            
            // Eski üyelere rolü geri ver (backup'ta kayıtlıysa)
            if (backupRole.members && backupRole.members.length > 0) {
                for (let memberId of backupRole.members) {
                    let member = roleGuild.members.cache.get(memberId) || await roleGuild.members.fetch(memberId).catch(() => null);
                    if (member) {
                        await member.roles.add(restoredRole.id, "Guard - Silinen rol geri yüklendi").then(() => {
                            restoredMembers++;
                        }).catch(() => {});
                    }
                }
            }
        } else {
            // Backup yoksa, discord.js cache'indeki bilgilerden oluştur
            restoredRole = await roleGuild.roles.create({
                name: roleName,
                color: role.color,
                hoist: role.hoist,
                permissions: role.permissions,
                mentionable: role.mentionable,
                reason: `Guard Sistemi - Silinen rol geri yüklendi (Silen: ${executorId})`
            });
            if (client.queryManage) await client.queryManage(roleId, restoredRole.id);
        }
    } catch (err) {
        console.error(`[GUARD_ROLE_DELETE] Rol geri yüklenemedi:`, err);
    }
    
    const restoreInfo = restoredRole 
        ? `\n\n**Geri Yükleme:** ${restoredRole} (\`${restoredRole.id}\`) olarak başarıyla geri yüklendi.\n**Kanal İzinleri:** \`${restoredPermissions}\`\n**Üye Dağıtımı:** \`${restoredMembers}\``
        : `\n\n**Geri Yükleme:** Başarısız! \`${sistem.botSettings.Prefixs[0]}rolkur ${roleId}\` komutu ile manuel kurulum yapabilirsiniz.`;
    
    const roleDeleteEmbed = new EmbedBuilder()
        .setColor("Yellow")
        .setTitle("Sunucuda Rol Silindi!")
        .setDescription(`${executorUser} (__${executorId}__) tarafından ${roleName} (__${roleId}__) rolü silindi.${restoreInfo}`);
    
    // Guard-log kanalını bul
    let loged = roleGuild.kanalBul("guard-log");
    
    // Guard-log kanalına mesaj gönder
    if(loged) {
        try {
            await loged.send({embeds: [roleDeleteEmbed]});
        } catch(err) {
            console.error(`[GUARD_ROLE_DELETE] Guard-log kanalına mesaj gönderilemedi:`, err);
        }
    }
    
    // Owner'a da mesaj gönder
    const owner = await roleGuild.fetchOwner();
    if(owner) {
        try {
            await owner.send({embeds: [roleDeleteEmbed]});
        } catch(err) {
            console.error(`[GUARD_ROLE_DELETE] Owner'a mesaj gönderilemedi:`, err);
        }
    }
}

module.exports.config = {
    Event: "roleDelete"
}