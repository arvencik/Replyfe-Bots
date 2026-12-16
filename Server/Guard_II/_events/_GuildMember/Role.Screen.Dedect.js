const { MessageFlags } = require("discord.js");
const { GuildMember, EmbedBuilder, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ChannelType } = require("discord.js");
const fs = require('fs');
const { genEmbed } = require("../../../../Global/Init/Embed");
const Roles = require('../../../../Global/Databases/Schemas/Guards/GuildMember.Roles.Backup');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const sistem = require('../../../../Global/Settings/_system.json');

// Web presence cache - global olarak tanımla
let webPresenceCache = new Map();
// Offline cache - aynı kullanıcı için tekrar işlem yapılmasını engellemek için
let offlineCache = new Map();
// Web çıkışından sonra çevrimdışı olma durumu için flag
let webExitToOfflineFlag = new Map();

/**
 * @param {Guild} guild
 * @param {GuildMember} user
 */

module.exports = async (oldPresence, newPresence) => {
    if(!newPresence) return;
    if(!newPresence.member) return;
    
    // Bot kontrolü - botlar web'den giriş yaparsa umursama
    if(!newPresence.member.user || newPresence.member.user.bot) return;
    
    let embed = new genEmbed()
    let uye = newPresence.guild.members.cache.get(newPresence.member.user.id)
    if(!uye) return;
    if(uye.guild.id != global.sistem.SERVER.ID) return;
    
    const Guard = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    const DangerousPermissions = [PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageEmojisAndStickers, PermissionFlagsBits.ManageWebhooks];
    
    // Tüm veritabanı sorgularını başta bir kez yap (optimizasyon)
    const [guardData, rolesDbRecord, guildSettings] = await Promise.all([
        Guard.findOne({guildID: uye.guild.id}),
        Roles.findOne({_id: uye.id}),
        GUILD_SETTINGS.findOne({guildID: sistem.SERVER.ID})
    ]);
    
    // Ayarlar değişkenini tanımla
    const ayarlar = guildSettings ? guildSettings.Ayarlar : { staff: [] };
    
    // Emojiler global olarak kullanılacak
    const emojiler = global.emojiler || {};
    
    // Guard fullAccess kontrolü - Full Yönetim ve Limitli Full Yönetim (hem web hem offline için geçerli)
    if(guardData && guardData.fullAccess && guardData.fullAccess.length > 0) {
        const hasFullAccess = guardData.fullAccess.some(id => uye.id === id || uye.roles.cache.has(id));
        if(hasFullAccess) return;
    }
    
    // Bot başladığında veritabanından cache'i doldur (ilk presenceUpdate'te)
    if (!oldPresence && rolesDbRecord) {
        if (rolesDbRecord.Reason === "Web tarayıcı girişi için kaldırıldı.") {
            webPresenceCache.set(uye.id, true);
        } else if (rolesDbRecord.Reason === "Çevrimdışı") {
            offlineCache.set(uye.id, true);
        }
    }
    
    // Emoji helper fonksiyonu - v14 uyumlu
    const getEmojiForButton = (emojiValue) => {
        if (!emojiValue) return null;
        const emoji = newPresence.guild.emojiGöster(emojiValue);
        if (!emoji) return null;
        
        if (typeof emoji === 'string') {
            const match = emoji.match(/:(\d+)>/);
            if (match) return { id: match[1] };
            if (/^\d+$/.test(emoji)) return { id: emoji };
            return null;
        }
        if (typeof emoji === 'object' && emoji.id) {
            return { id: emoji.id };
        }
        return null;
    };
    
    const onayEmojiData = getEmojiForButton(emojiler.Onay);
    let verButton = new ButtonBuilder()
        .setCustomId('ver')
        .setLabel('Rolleri Geri Ver!')
        .setStyle(ButtonStyle.Secondary);
    if (onayEmojiData) {
        verButton.setEmoji(onayEmojiData);
    }
    let Row = new ActionRowBuilder().addComponents(verButton);
    
    // v14 uyumlu presence kontrolü
    let Dedection = newPresence.member?.presence?.clientStatus ? Object.keys(newPresence.member.presence.clientStatus) : [];
    let oldDedection = (oldPresence?.member?.presence?.clientStatus) ? Object.keys(oldPresence.member.presence.clientStatus) : [];
    let CheckWeb = Dedection.find(x => x == "web");
    let OldCheckWeb = oldDedection.find(x => x == "web");
    
    // Rolleri topla
    let arr = []
    let memberSafeRoles =  uye.roles.cache.filter((e) => e.editable && e.name !== "@everyone" && DangerousPermissions.some((a) => e.permissions.has(a)));
    if(memberSafeRoles) memberSafeRoles.forEach(rol => {
            arr.push(rol.id)
    })
    
    // Web giriş algılama - sadece web guard açıksa çalışır
    if(CheckWeb && DangerousPermissions.some(x => uye.permissions.has(x)) && !webPresenceCache.has(uye.id) && guardData && guardData.webGuard) {
        if(await client.checkMember(uye.id)) return; 
        
        webPresenceCache.set(uye.id, true);
        await Roles.updateOne({_id: uye.id}, {$set: {"Roles": arr, Reason: "Web tarayıcı girişi için kaldırıldı."}}, {upsert: true})
        if(arr && arr.length >= 1) await uye.roles.remove(arr, `Web üzerinden sunucuyu görüntülediği için.`).catch(err => {})
        
        embed.setFooter("aşağıda ki düğmeyi sadece sunucu sahibi kullanabilir.").setTitle("Bir Yönetici Sunucuya Webden Giriş Sağladı!").setDescription(`${uye} (\`${uye.id}\`) isimli yönetici Web tarayıcısından **Sunucu** ekranına giriş yaptığı için yetkisi çekildi.\n\`\`\`fix
Üzerinden Alınan Roller \`\`\`\
${arr.length >= 1 ? `\` ••❯ \` Çekilen Roller: ${arr.filter(x => uye.guild.roles.cache.get(x)).map(x => uye.guild.roles.cache.get(x).name).join(", ")}` : `\` ••❯ \` Üzerinden herhangi bir rol alınmadı.` } `)
        
        let loged = newPresence.guild.kanalBul("guard-log");
        if(loged) await loged.send({embeds: [embed], components: [Row]}).then(async (msg) => {
            const tacsahip = await newPresence.guild.fetchOwner();
            const filter = i =>  i.customId == "ver" && (ayarlar.staff.includes(i.user.id) || i.user.id === tacsahip.id)
            const collector = msg.createMessageComponentCollector({ filter, max: 1 })
         
            collector.on('collect', async i => { 
                if(i.customId == "ver") {
                    // Veritabanı kaydını tekrar kontrol et (buton tıklaması sırasında değişmiş olabilir)
                    const currentRecord = await Roles.findOne({_id: uye.id})
                    if(currentRecord && currentRecord.Roles && currentRecord.Roles.length) {
                        i.reply({content: `${uye.guild.emojiGöster(emojiler.Onay)} ${uye}, üyesinin çekilen rolleri başarıyla geri verildi.`, flags: MessageFlags.Ephemeral})
                        if(currentRecord.Roles) uye.roles.add(currentRecord.Roles, `${i.user.tag} tarafından tekrardan verildi.`).catch(err => {})
                        await Roles.findByIdAndDelete(uye.id)
                        webPresenceCache.delete(uye.id);
                    } else {
                        i.reply({content: `${uye.guild.emojiGöster(emojiler.Iptal)} ${uye}, üyesinin rolleri veritabanında bulunamadığından işlem sonlandırıldı.`, flags: MessageFlags.Ephemeral})
                    }
                }
            })
            collector.on('end', c => {
                msg.edit({embeds: [embed], components: []}).catch(err => {})
            })
        });
        
        const owner = await newPresence.guild.fetchOwner();
        if(owner) owner.send({embeds: [embed]}).catch(err => {})
        
        client.processGuard({
            type: "Tarayıcı Girişi!",
            target: uye.id,
        })
    }
    
    // Web çıkış algılama - daha esnek kontrol
    if(webPresenceCache.has(uye.id) && !CheckWeb && rolesDbRecord && rolesDbRecord.Reason === "Web tarayıcı girişi için kaldırıldı.") {
        if(rolesDbRecord.Roles && rolesDbRecord.Roles.length) {
            uye.roles.add(rolesDbRecord.Roles, `Web tarayıcıdan çıkış yaptığından dolayı çekilen yetkileri tekrardan verildi.`).catch(err => {})
            await Roles.findByIdAndDelete(uye.id)
            webPresenceCache.delete(uye.id);
            // Web'den çıkış yaptıktan sonra çevrimdışı olursa tekrar yetkileri çekilebilmesi için offline cache'i temizle
            offlineCache.delete(uye.id);
            // Web çıkışından sonra çevrimdışı olma durumu için flag set et
            webExitToOfflineFlag.set(uye.id, true);
            
            let loged = newPresence.guild.kanalBul("guard-log");
            if(loged) await loged.send({
                embeds: [new genEmbed()
                    .setTitle("Bir Yönetici Web Tarayıcısından Çıkış Yaptı!")
                    .setDescription(`${uye} (\`${uye.id}\`) isimli yönetici Web tarayıcısından çıkış yaptığı için yetkileri geri verildi.`)]
            });
        }
    }
    
    // Offline algılama - ayrı guard kontrolü
    // v14 uyumlu: presence.status kontrolü
    const currentStatus = uye?.presence?.status;
    const isOffline = currentStatus === "offline" || !currentStatus;
    
    // Eski durum kontrolü - bot yeni başladığında oldPresence undefined olabilir
    const oldStatus = oldPresence?.member?.presence?.status;
    const wasOnline = oldStatus ? (oldStatus !== "offline") : null; // null = bilinmiyor (bot yeni başladı)
    const justWentOffline = wasOnline === true && isOffline; // Kesin olarak online'dan offline'a geçti
    
    // Web'den çıkış yaptıktan sonra çevrimdışı olma durumu için kontrol
    const hasWebExitFlag = webExitToOfflineFlag.has(uye.id);
    const hasDbRecord = rolesDbRecord && rolesDbRecord.Roles && rolesDbRecord.Roles.length > 0;
    
    // Offline koruma kontrolü: 
    // 1. Cache'de yoksa VEYA 
    // 2. Web çıkışından sonra çevrimdışı olmuşsa VEYA
    // 3. Online'dan offline'a geçiş yapılmışsa (kesin biliniyorsa)
    // 4. Bot yeni başladıysa ve kullanıcı offline ise VE veritabanında kayıt YOKSA (yoksa tekrar çek)
    const shouldCheckOffline = (!offlineCache.has(uye.id) || hasWebExitFlag || justWentOffline || (wasOnline === null && isOffline && !hasDbRecord));
    
    if(uye && isOffline && DangerousPermissions.some(x => uye.permissions.has(x)) && shouldCheckOffline) {
        // Offline guard kontrolü (guardData zaten yukarıda alındı)
        if(guardData && !guardData.offlineGuard) {
            // Guard kapalıysa flag'i temizle
            if(hasWebExitFlag) webExitToOfflineFlag.delete(uye.id);
            return;
        }
        
        // Guard fullAccess kontrolü - Full Yönetim ve Limitli Full Yönetim (offline için)
        if(guardData && guardData.fullAccess && guardData.fullAccess.length > 0) {
            const hasFullAccessOffline = guardData.fullAccess.some(id => uye.id === id || uye.roles.cache.has(id));
            if(hasFullAccessOffline) {
                // Guard kapalıysa flag'i temizle
                if(hasWebExitFlag) webExitToOfflineFlag.delete(uye.id);
                return;
            }
        }
        
        if(await client.checkMember(uye.id)) {
            // Kullanıcı korunuyorsa flag'i temizle
            if(hasWebExitFlag) webExitToOfflineFlag.delete(uye.id);
            return;
        }
        
        // Web çıkışından sonra çevrimdışı olma durumunda cache'i temizle
        if(hasWebExitFlag) {
            offlineCache.delete(uye.id);
            webExitToOfflineFlag.delete(uye.id); // Flag'i temizle
        }
        
        // Online'dan offline'a geçiş durumunda cache'i temizle (bot başladıktan sonra online'dan offline'a geçiş)
        if(justWentOffline && offlineCache.has(uye.id)) {
            offlineCache.delete(uye.id);
        }
        
        // Offline kontrolü için rolleri tekrar topla (web çıkışından sonra rolleri geri verildiği için)
        let offlineArr = [];
        let offlineMemberSafeRoles = uye.roles.cache.filter((e) => e.editable && e.name !== "@everyone" && DangerousPermissions.some((a) => e.permissions.has(a)));
        if(offlineMemberSafeRoles) offlineMemberSafeRoles.forEach(rol => {
            offlineArr.push(rol.id)
        });
        
        // Eğer çekilecek rol yoksa işlem yapma
        if(offlineArr.length === 0) {
            if(hasWebExitFlag) webExitToOfflineFlag.delete(uye.id);
            return;
        }
        
        // Cache'e ekle - tekrar işlem yapılmasını engelle
        offlineCache.set(uye.id, true);
        
        await Roles.updateOne({_id: uye.id}, {$set: {"Roles": offlineArr, Reason: "Çevrimdışı"}}, {upsert: true})
        if(offlineArr && offlineArr.length >= 1) await uye.roles.remove(offlineArr, `Çevrimdışı alındığından dolayı yetkisi çekildi.`).catch(err => {})
        
        embed.setFooter("aşağıda ki düğmeyi sadece sunucu sahibi kullanabilir.").setTitle("Sunucuda Bir Yönetici Çevrim-Dışı Aldı!").setDescription(`${uye} (\`${uye.id}\`) isimli yönetici Çevrim-Dışı oldu özel mesajları kapalı olduğundan dolayı bu kanala bilgilendirme atıldı.\n\`\`\`fix
Üzerinden Alınan Roller \`\`\`\
${offlineArr.length >= 1 ? `\` ••❯ \` Çekilen Roller: ${offlineArr.filter(x => uye.guild.roles.cache.get(x)).map(x => uye.guild.roles.cache.get(x).name).join(", ")}` : `\` ••❯ \` Üzerinden herhangi bir rol alınmadı.` } `)
        
        let loged = newPresence.guild.kanalBul("guard-log");
        if(loged) await loged.send({embeds: [embed], components: [Row]}).then(async (msg) => {
            const tacsahip = await newPresence.guild.fetchOwner();
            const filter = i =>  i.customId == "ver" && (ayarlar.staff.includes(i.user.id) || i.user.id === tacsahip.id)
            const collector = msg.createMessageComponentCollector({ filter, max: 1 })
         
            collector.on('collect', async i => { 
                if(i.customId == "ver") {
                    // Veritabanı kaydını tekrar kontrol et (buton tıklaması sırasında değişmiş olabilir)
                    const currentRecord = await Roles.findOne({_id: uye.id})
                    if(currentRecord && currentRecord.Roles && currentRecord.Roles.length) {
                        i.reply({content: `${uye.guild.emojiGöster(emojiler.Onay)} ${uye}, üyesinin çekilen rolleri başarıyla geri verildi.`, flags: MessageFlags.Ephemeral})
                        if(currentRecord.Roles) uye.roles.add(currentRecord.Roles, `${i.user.tag} tarafından tekrardan verildi.`).catch(err => {})
                        await Roles.findByIdAndDelete(uye.id)
                        offlineCache.delete(uye.id);
                    } else {
                        i.reply({content: `${uye.guild.emojiGöster(emojiler.Iptal)} ${uye}, üyesinin rolleri veritabanında bulunamadığından işlem sonlandırıldı.`, flags: MessageFlags.Ephemeral})
                    }
                }
            })
            collector.on('end', c => {
                msg.edit({embeds: [embed], components: []}).catch(err => {})
            })
        });
        
        const owner = await newPresence.guild.fetchOwner();
        if(owner) owner.send({embeds: [embed]}).catch(err => {})
    } else if(uye && !isOffline && rolesDbRecord && rolesDbRecord.Roles && rolesDbRecord.Roles.length) {
        // Kullanıcı aktif oldu - veritabanını kontrol et (cache'de olmasa bile)
        // Cache kontrolü veya veritabanı kontrolü - her iki durumda da geri ver
        const shouldRestore = offlineCache.has(uye.id) || 
                             webPresenceCache.has(uye.id) || 
                             (rolesDbRecord.Reason === "Çevrimdışı" || rolesDbRecord.Reason === "Web tarayıcı girişi için kaldırıldı.");
        
        if(shouldRestore && (rolesDbRecord.Reason === "Çevrimdışı" || (OldCheckWeb && !CheckWeb && rolesDbRecord.Reason === "Web tarayıcı girişi için kaldırıldı."))) {
            uye.roles.add(rolesDbRecord.Roles, `${rolesDbRecord.Reason === "Çevrimdışı" ? "Aktif olduğundan" : "Web tarayıcıdan çıkış yaptığından"} dolayı çekilen yetkileri tekrardan verildi.`).catch(err => {})
                await Roles.findByIdAndDelete(uye.id)
                offlineCache.delete(uye.id);
                webExitToOfflineFlag.delete(uye.id);
                
                // Offline'dan online'a geçiş logu
            if(rolesDbRecord.Reason === "Çevrimdışı") {
                    let onlineEmbed = new genEmbed()
                        .setTitle("Bir Yönetici Çevrim-Dışından Aktif Oldu!")
                        .setDescription(`${uye} (\`${uye.id}\`) isimli yönetici Çevrim-Dışından Aktif olduğu için çekilen yetkileri geri verildi.\n\`\`\`fix
Geri Verilen Roller \`\`\`\
${rolesDbRecord.Roles.length >= 1 ? `\` ••❯ \` Geri Verilen Roller: ${rolesDbRecord.Roles.filter(x => uye.guild.roles.cache.get(x)).map(x => uye.guild.roles.cache.get(x).name).join(", ")}` : `\` ••❯ \` Üzerinden herhangi bir rol geri verilmedi.` } `)
                    
                    let loged = newPresence.guild.kanalBul("guard-log");
                    if(loged) await loged.send({embeds: [onlineEmbed]}).catch(err => {});
                }
                
            if(rolesDbRecord.Reason === "Web tarayıcı girişi için kaldırıldı.") {
                    webPresenceCache.delete(uye.id);
            }
        }
    }
}

module.exports.config = {
    Event: "presenceUpdate"
}

