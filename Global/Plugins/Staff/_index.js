const {ButtonBuilder,ActionRowBuilder, GuildMember} = require('discord.js')
const Upstaffs = require('../../Databases/Schemas/Plugins/Client.Users.Staffs');
const mongoose = require('mongoose');
let uPConf;
let uPConfCache = null;
let uPConfCacheTime = 0;
const UPCONF_CACHE_DURATION = 5000; // 5 saniye cache

const { genEmbed } = require('../../Init/Embed');
const Users = require('../../Databases/Schemas/Client.Users')
const Tasks = require('../../Databases/Schemas/Plugins/Client.Users.Tasks')
const Stats = require('../../Databases/Schemas/Plugins/Client.Users.Stats')
const InviteData = require('../../Databases/Schemas/Global.Guild.Invites')
const { getPrimaryGuild } = require('../../Functions/PrimaryGuild')

// Config cache yardımcı fonksiyonu
function getCachedUPConf() {
    const now = Date.now();
    if (!uPConfCache || (now - uPConfCacheTime) > UPCONF_CACHE_DURATION) {
        const reload = require('require-reload')(require);
        uPConfCache = reload('./Sources/_settings.js');
        uPConfCacheTime = now;
        global._statSystem = uPConfCache;
    }
    return uPConfCache;
}

const { yetkiYonetimDefaults } = require('../../Settings/_settings.js');
const STAFF_REQUIREMENT_DEFAULTS = Object.freeze({
    alt: Object.freeze({ ...yetkiYonetimDefaults.alt }),
    orta: Object.freeze({ ...yetkiYonetimDefaults.orta }),
    ust: Object.freeze({ ...yetkiYonetimDefaults.ust }),
    kurucu: Object.freeze({ ...yetkiYonetimDefaults.kurucu })
});

function normalizeRequirementBucket(raw, fallback) {
    const source = (raw && typeof raw === 'object') ? raw : (fallback && typeof fallback === 'object' ? fallback : {});
    const parsePositiveNumber = (value) => {
        const n = Number(value);
        return Number.isFinite(n) && n > 0 ? n : 0;
    };

    return {
        Ses: parsePositiveNumber(source.Ses),
        Yayın: parsePositiveNumber(source.Yayın),
        Davet: parsePositiveNumber(source.Davet),
        Mesaj: parsePositiveNumber(source.Mesaj),
        Gün: parsePositiveNumber(source.Gün)
    };
}

function hasAnyRequirement(requirements) {
    if (!requirements || typeof requirements !== 'object') return false;
    return Number(requirements.Ses) > 0 ||
        Number(requirements.Yayın) > 0 ||
        Number(requirements.Davet) > 0 ||
        Number(requirements.Mesaj) > 0 ||
        Number(requirements.Gün) > 0;
}

function getYetkiYonetimDefaults(settings) {
    const source = (settings && settings.yetkiYonetimDefaults && typeof settings.yetkiYonetimDefaults === 'object')
        ? settings.yetkiYonetimDefaults
        : {};

    return {
        alt: normalizeRequirementBucket(source.alt, STAFF_REQUIREMENT_DEFAULTS.alt),
        orta: normalizeRequirementBucket(source.orta, STAFF_REQUIREMENT_DEFAULTS.orta),
        ust: normalizeRequirementBucket(source.ust, STAFF_REQUIREMENT_DEFAULTS.ust),
        kurucu: normalizeRequirementBucket(source.kurucu, STAFF_REQUIREMENT_DEFAULTS.kurucu)
    };
}

function getStaffTierByRole(roleValue, settings) {
    const roleIds = Array.isArray(roleValue) ? roleValue : [roleValue];
    const hasRoleIn = (list) => Array.isArray(list) && roleIds.some((roleId) => list.includes(roleId));

    if (hasRoleIn(settings && settings.kurucuRolleri)) return 'kurucu';
    if (hasRoleIn(settings && settings.üstYönetimRolleri)) return 'ust';
    if (hasRoleIn(settings && settings.yönetimRolleri)) return 'orta';
    if (hasRoleIn(settings && settings.altYönetimRolleri)) return 'alt';
    return 'alt';
}

class Staff {

    static async showPoint(id) {
        uPConf = getCachedUPConf();
        let data = await Upstaffs.findOne({_id: id}).lean();
      return new Promise(function (resolve, reject) {
            if(data) {
              let _cached = {
                    Point: data.Point || 0,
                    ToplamPuan: data.ToplamPuan || 0,
                    Invite: data.Invite || 0,
                    Tag: data.Tag || 0,
                    Yetkili: data.Yetkili || 0,
                    Register: data.Register || 0    
                }
              resolve(_cached)
          } else {
              reject("ERR: Belirtilen üye yetkili olmadığı için işlem iptal edildi.");
          }
      })
    }

    static async removePoint(id, pnt, tip) {
        uPConf = getCachedUPConf();
        if(!uPConf.system) return client.logger.log(`UpStaff Sistemi Kapalı fakat kullanılmaya çalışılıyor.`, "ups");
        const guild = client.guilds.cache.get(sistem.SERVER.ID)
        let uye = guild.members.cache.get(id)
        if(!uye) {
            try {
                uye = await guild.members.fetch(id).catch(() => null);
            } catch(err) {
                return;
            }
        }
        if(!uye) return;
        // Rolleri güncelle (cache'de olmayabilir)
        if(!uye.roles.cache.size) {
            try {
                await uye.fetch(true).catch(() => {});
            } catch(err) {}
        }
        const uP = await Upstaffs.findOne({ _id: uye.id }).lean();
        if(ayarlar.type || ayarlar.guildtag) {
            const hasUsernameTag = ayarlar.type ? uye.user.username.includes(ayarlar.tag) : false;
            const hasDisplayNameTag = ayarlar.type ? uye.displayName.includes(ayarlar.tag) : false;
            let hasGuildTag = false;
            if(ayarlar.guildtag) {
                const { primaryGuildId } = getPrimaryGuild(uye);
                hasGuildTag = global.isGuildTagPrimaryGuildId(primaryGuildId);
            }
            if(!hasUsernameTag && !hasDisplayNameTag && !hasGuildTag) return;
        }
        if(uP) {
            if(tip == "Invite") {
                if(uP.Mission && !uP.Mission.CompletedInvite && uP.Mission.Invite-1 >= 0)  await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Invite": -1 } }, {upsert: true});
                if (uP && uP.Invite-1 >= 0)  await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Invite": pnt } }, {upsert: true});
                if(uP && uP.Point -1 >= 0) return await Upstaffs.updateOne({ _id: uye.id }, { $inc: {"Point": pnt, "ToplamPuan": pnt } }, {upsert: true});
            }
            if(tip == "Taglı") {
                if(uP.Mission && !uP.Mission.CompletedTagged && uP.Mission.Tagged-1 >= 0)  await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Tagged": -1 } }, {upsert: true});
                if (uP && uP.Tag-1 >= 0) await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Tag": pnt } }, {upsert: true});              
                if(uP && uP.Point -1 >= 0) return await Upstaffs.updateOne({ _id: uye.id }, { $inc: {"Point": pnt, "ToplamPuan": pnt } }, {upsert: true});
            }
            if(tip == "Kayıt") {
                if (uP && uP.Register-1 >= 0) await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Register": pnt } }, {upsert: true});
                if(uP && uP.Point -1 >= 0) return await Upstaffs.updateOne({ _id: uye.id }, { $inc: {"Point": pnt, "ToplamPuan": pnt } }, {upsert: true});
            }
            if(uP.Yönetim) {
                if(tip == "Yetkili") {
                    if(uP.Mission && !uP.Mission.CompletedStaff && uP.Mission.Staff-1 >= 0)  await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Staff": -1 } }, {upsert: true});
                    if (uP && uP.Yetkili-1 >= 0) await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Yetkili": pnt } }, {upsert: true});
                    if(uP && uP.Point -1 >= 0) return await Upstaffs.updateOne({ _id: uye.id }, { $inc: {"Point": pnt, "ToplamPuan": pnt } }, {upsert: true});
                }
                
                if(tip == "Görev") {
                    if (uP && uP.Görev-1 >= 0) await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Görev": pnt } }, {upsert: true});
                    if(uP && uP.Point -1 >= 0) return await Upstaffs.updateOne({ _id: uye.id }, { $inc: {"Point": pnt, "ToplamPuan": pnt } }, {upsert: true});
                }
              }
        } else {
            return client.logger.log(`[${id}] ID'li yetkilinin puanı silinemedi!`,"log");
        }
    }

    static async addPoint(id, pnt, tip, categoryID, resps) {
        uPConf = getCachedUPConf();
        if(!uPConf.system) {
            return client.logger.log(`UpStaff Sistemi Kapalı fakat kullanılmaya çalışılıyor.`, "ups");
        }
        const guild = client.guilds.cache.get(sistem.SERVER.ID) 
        let uye = guild.members.cache.get(id);
        if(!uye) {
            try {
                uye = await guild.members.fetch(id).catch(() => null);
            } catch(err) {
                return;
            }
        }
        if(!uye) {
            return;
        }
        // Rolleri güncelle (cache'de olmayabilir)
        if(!uye.roles.cache.size) {
            try {
                await uye.fetch(true).catch(() => {});
            } catch(err) {}
        }
        const uP = await Upstaffs.findOne({ _id: uye.id }).lean();
        // Type kapalı + guildtag açık + Tagsızsistem açık = kontrol yapma, herkese puan ver
        // Type açık + guildtag açık = tag veya guildtag kontrolü yap
        // Type kapalı + guildtag açık + Tagsızsistem kapalı = sadece guildtag kontrolü yap
        if(ayarlar.type || (ayarlar.guildtag && !ayarlar.Tagsızsistem)) {
            const hasUsernameTag = ayarlar.type ? uye.user.username.includes(ayarlar.tag) : false;
            const hasDisplayNameTag = ayarlar.type ? uye.displayName.includes(ayarlar.tag) : false;
            let hasGuildTag = false;
            if(ayarlar.guildtag && !ayarlar.Tagsızsistem) {
                try {
                    // GuildMember objesi için API'den primary guild bilgisini al
                    const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`).catch(() => null);
                    if(memberData && memberData.user) {
                        const primaryGuildData = memberData.user?.primary_guild || {};
                        const primaryGuildId = primaryGuildData.identity_guild_id || null;
                        const identityEnabled = primaryGuildData.identity_enabled ?? null;
                        hasGuildTag = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                    }
                } catch(err) {
                    // Hata durumunda devam et
                }
            }
            // Type açık: tag veya guildtag kontrolü yap
            if(ayarlar.type) {
                if(!hasUsernameTag && !hasDisplayNameTag && !hasGuildTag) return;
            } else if(ayarlar.guildtag && !ayarlar.Tagsızsistem) {
                // Type kapalı + guildtag açık + Tagsızsistem kapalı: sadece guildtag kontrolü yap
                if(!hasGuildTag) return;
            }
        }
        // Type kapalı + guildtag açık + Tagsızsistem açık = kontrol yapılmadı, herkese puan ver
        // Rol kontrolünü düzelt - highest rolü doğru şekilde al
        let highestRoleId = uye.roles.highest && uye.roles.highest.id ? uye.roles.highest.id : null;
        // Staff rollerinden birini bul
        let staffRoleId = null;
        const userRoleIds = uye.roles.cache.map(r => r.id);
        for (let staffRole of uPConf.staffs) {
            if (uye.roles.cache.has(staffRole.rol)) {
                staffRoleId = staffRole.rol;
                break;
            }
        }
        if (!staffRoleId) {
        }
        // Görev kontrolü - önce staff rolüne göre, sonra highest role göre, son olarak kullanıcıya özel
        let görevGetir = null;
        if (staffRoleId) {
            görevGetir = await Tasks.findOne({ roleID: staffRoleId });
        }
        if (!görevGetir && highestRoleId) {
            görevGetir = await Tasks.findOne({ roleID: highestRoleId });
        }
        if (!görevGetir) {
            görevGetir = await Tasks.findOne({ Users: uye.id });
        }
        if (!görevGetir) {
        }
        if(!uP && görevGetir) {
            if(pnt < 0) {
                return;
            }
            return await Upstaffs.updateOne({ _id: uye.id }, { $set: { "staffNo": 1, "staffExNo": 0, "Point": pnt, "ToplamPuan": pnt, "Baslama": Date.now(), "Rolde": Date.now(), "Responsibilitys": {}, "Mission": { Tagged: 0, Register: 0, Invite: 0, Staff: 0, Sorumluluk: 0, CompletedSorumluluk: false, completedMission: 0, CompletedStaff: false, CompletedInvite: false, CompletedAllVoice: false, CompletedPublicVoice: false, CompletedTagged: false, CompletedRegister: false } } }, {upsert: true}); 
        }
        if(!uP) {
            // Rol kontrolünü hem cache hem de direkt rol ID'leri ile yap
            // Önce cache'de kontrol et
            let hasStaffRole = uPConf.staffs.some(x => uye.roles.cache.has(x.rol));
            if(!hasStaffRole) {
                // Cache'de yoksa fetch et
                try {
                    await uye.fetch(true).catch(() => {});
                    hasStaffRole = uPConf.staffs.some(x => uye.roles.cache.has(x.rol));
                } catch(err) {
                    // Fetch başarısız oldu, tekrar dene
                }
            }
            // Hala yoksa, rolleri manuel kontrol et
            if(!hasStaffRole && uye._roles && Array.isArray(uye._roles)) {
                hasStaffRole = uPConf.staffs.some(x => uye._roles.includes(x.rol));
            }
            if(!hasStaffRole) {
                // Son bir deneme: Tüm rolleri kontrol et
                const allRoleIds = uye.roles.cache.map(r => r.id);
                hasStaffRole = uPConf.staffs.some(x => allRoleIds.includes(x.rol));
            }
            if(!hasStaffRole) {
                return;
            }
            if(pnt < 0) {
                return;
            }
            // Endstaff kontrolü de güncellendi
            const hasEndStaff = uye.roles.cache.has(uPConf.endstaff) || (uye._roles && uye._roles.includes(uPConf.endstaff));
            if(hasEndStaff) {
                return;
            }
            await Upstaffs.updateOne({ _id: uye.id }, { $set: { "staffNo": 1, "staffExNo": 0, "Point": pnt, "ToplamPuan": pnt, "Baslama": Date.now(), "Rolde": Date.now() } }, {upsert: true}); 
            if(tip == "Invite") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Invite": pnt } }, {upsert: true});
            if(tip == "Taglı") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Tag": pnt } }, {upsert: true});
            if(tip == "Kayıt") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Register": pnt } }, {upsert: true});
            if(tip == "Mesaj") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mesaj": pnt, "ToplamMesaj": pnt } }, {upsert: true});
            if(tip == "Bonus") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Bonus": pnt, "ToplamBonus": pnt } }, {upsert: true});
            if(tip == "Toplantı") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Toplantı": pnt, "ToplamToplantı": pnt } }, {upsert: true});        
            if(tip == "Etkinlik") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Etkinlik": pnt, "ToplamEtkinlik": pnt } }, {upsert: true});        
            if(tip == "Yetkili") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Yetkili": pnt } }, {upsert: true}); 
            if(tip == "Görev") await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Görev": pnt } }, {upsert: true});        
            if(tip == "Ses") {
                await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "ToplamSes": pnt} }, {upsert: true}); 
                await Upstaffs.findOne({_id: uye.id},  async (err, data) => {
                        let sespuan = data.Ses.get(categoryID) || 0;
                        let toplamsespuan = data.ToplamSesListe.get(categoryID) || 0;
                        var setle = Number(sespuan) + Number(pnt)
                        var setleiki = Number(toplamsespuan) + Number(pnt)
                        data.Ses.set(categoryID, Number(setle));
                        data.ToplamSesListe.set(categoryID, Number(setleiki));
                        data.save();
                }).catch(err => {})       
            }
            return;
        }
 
        if((uP.Yönetim || görevGetir) && uP.Mission && !uP.Mission.Completed) {
            let logEmbed = new genEmbed().setThumbnail("https://preview.redd.it/qlne8pqzf0301.png?auto=webp&s=70da263d61a6d13378ff2b4aaab10e0bfa233fcf")
            let exRoleYetki = uPConf.staffs.find(x => x.No == uP.staffExNo);
            // Rol kontrolünü düzelt
            let highestRoleId = uye.roles.highest && uye.roles.highest.id ? uye.roles.highest.id : null;
            let staffRoleId = null;
            for (let staffRole of uPConf.staffs) {
                if (uye.roles.cache.has(staffRole.rol)) {
                    staffRoleId = staffRole.rol;
                    break;
                }
            }
            let MissionData = null;
            if (exRoleYetki && exRoleYetki.rol) {
                MissionData = await Tasks.findOne({roleID: exRoleYetki.rol});
            }
            if (!MissionData && staffRoleId) {
                MissionData = await Tasks.findOne({ roleID: staffRoleId });
            }
            if (!MissionData && highestRoleId) {
                MissionData = await Tasks.findOne({ roleID: highestRoleId });
            } 
            let görevLog = uye.guild.kanalBul("görev-tamamlayan")
            if(MissionData) {
                if(MissionData.Active && MissionData.Time && MissionData.Time > 0 && Date.now() >= MissionData.Time) {
                    let amınakodumunKanalı = uye.guild.kanalBul("görev-bilgi")
    let tamamlayanlar = MissionData.Completed || []
    let tamamlamayanlar = []
    let rolGetir = uye.guild.roles.cache.get(MissionData.roleID)
    if(rolGetir) {
      rolGetir.members.forEach(x => {
        if(!MissionData.Completed.includes(x.id)) tamamlamayanlar.push(x.id)
      })
      if(amınakodumunKanalı) amınakodumunKanalı.send({content: `${rolGetir}`, embeds: [new genEmbed()
.setAuthor({ name: rolGetir.name, iconURL: rolGetir.guild.emojiGöster("uye")?.imageURL?.() || undefined })
.setDescription(`Görev tamamlama zamanınız <t:${String(Date.now()).slice(0, 10)}:R> doldu!

**İlk görevi tamamlayan**: ${uye.guild.members.cache.get(tamamlayanlar[0]) ? `${uye.guild.members.cache.get(tamamlayanlar[0])}` : `\` Tespit Edilmedi! \``}
**Görevi tamamlayan**: \` ${tamamlayanlar.length} Kişi \`
**Görevi tamamlamayanlar**: \` ${tamamlamayanlar.length} Kişi \`

Görevi tamamlamayanlar yönetici onayı ile otomatik olarak düşürülecektir.
Görevi tamamlayanlar ise yönetici onayı ile otomatik olarak yükseltilecektir veya yeni göreve tabi tutulacaktır.
`).setFooter(`Anlık güncelleme ile "${rolGetir.name}" rolüne ait görev tamamiyle bitmiştir.`)], 

})
    }
    await Tasks.updateOne({roleID: MissionData.roleID}, {$set: {"Active": false}}, {upsert: true});
    // return kaldırıldı - görev zamanı dolmuş olsa bile normal puan eklenmeye devam etmeli
          }
                if(!MissionData.Active) {
                    // return kaldırıldı - görev aktif değilse normal puan eklenmeye devam etmeli
                } else {
                }
                if(tip == "Invite" && MissionData.Invite >= 1 && !uP.Mission.CompletedInvite) {
                    await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Invite": 1 } }, {upsert: true});
                    if(uP.Mission.Invite + 1 >= MissionData.Invite) {
                        if(görevLog) görevLog.send({embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Davet** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}  Görev Puanı\` kazandı.`)]})
                        await Users.updateOne({_id: uye.id}, {$inc: {"Coin": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}}, {upsert: true})
                        await Upstaffs.updateOne({_id: uye.id}, {$set: {"Mission.CompletedInvite": true}},{upsert: true})
                        await Upstaffs.updateOne({ _id: uye.id }, { $inc: { 
                            "Mission.completedMission": 1,
                            "Görev": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "Point": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "ToplamPuan": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                        } }, {upsert: true}); 
                        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1) 
                    }
                }
                if(tip == "Taglı" && MissionData.Tagged >= 1 && !uP.Mission.CompletedTagged) {
                    await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Tagged": 1 } }, {upsert: true});
                    if(uP.Mission.Tagged + 1 >= MissionData.Tagged) {
                        if(görevLog) görevLog.send({embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Taglı** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}  Görev Puanı\` kazandı.`)]})
                        await Users.updateOne({_id: uye.id}, {$inc: {"Coin": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}}, {upsert: true})
                        await Upstaffs.updateOne({_id: uye.id}, {$set: {"Mission.CompletedTagged": true}},{upsert: true})
                        await Upstaffs.updateOne({ _id: uye.id }, { $inc: { 
                            "Mission.completedMission": 1,
                            "Görev": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "Point": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "ToplamPuan": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                        } }, {upsert: true}); 
                        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1) 
                    }
                }
                if(tip == "Kayıt" && MissionData.Register >= 1 && !uP.Mission.CompletedRegister) {
                    if(!roller.teyitciRolleri.some(x => uye.roles.cache.has(x))) return;
                    await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Register": 1 } }, {upsert: true});
                    if(uP.Mission.Register + 1 >= MissionData.Register) {
                        if(görevLog) görevLog.send({embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Kayıt** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}  Görev Puanı\` kazandı.`)]})
                        await Users.updateOne({_id: uye.id}, {$inc: {"Coin": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}}, {upsert: true})
                        await Upstaffs.updateOne({_id: uye.id}, {$set: {"Mission.CompletedRegister": true}},{upsert: true})
                        await Upstaffs.updateOne({ _id: uye.id }, { $inc: { 
                            "Mission.completedMission": 1,
                            "Görev": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "Point": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "ToplamPuan": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                        } }, {upsert: true}); 
                        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1) 
                    }
                }
                if(tip == "Yetkili" && MissionData.Staff >= 1 && !uP.Mission.CompletedStaff) {
                    await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Staff": 1 } }, {upsert: true});
                    if(uP.Mission.Staff + 1 >= MissionData.Staff) {
                        if(görevLog) görevLog.send({embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Yetkili** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}  Görev Puanı\` kazandı.`)]})
                        await Users.updateOne({_id: uye.id}, {$inc: {"Coin": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}}, {upsert: true})
                        await Upstaffs.updateOne({_id: uye.id}, {$set: {"Mission.CompletedStaff": true}},{upsert: true})
                        await Upstaffs.updateOne({ _id: uye.id }, { $inc: { 
                            "Mission.completedMission": 1,
                            "Görev": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "Point": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "ToplamPuan": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                        } }, {upsert: true});
                        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1) 
                    }
                }   
                if(tip == "Sorumluluk" && MissionData.Sorumluluk >= 1 && !uP.Mission.CompletedSorumluluk) {
                    await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Mission.Sorumluluk": pnt } }, {upsert: true});
                    if(uP.Mission.Sorumluluk + pnt >= MissionData.Sorumluluk) {
                        if(görevLog) görevLog.send({embeds: [logEmbed.setDescription(`${uye} isimli görev sahibi, **Liderlik/Sorumluluk** görevini <t:${String(Date.now()).slice(0, 10)}:R> tamamlayarak \`${MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}  Görev Puanı\` kazandı.`)]})
                        await Users.updateOne({_id: uye.id}, {$inc: {"Coin": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks}}, {upsert: true})
                        await Upstaffs.updateOne({_id: uye.id}, {$set: {"Mission.CompletedSorumluluk": true}},{upsert: true})
                        await Upstaffs.updateOne({ _id: uye.id }, { $inc: { 
                            "Mission.completedMission": 1,
                            "Görev": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "Point": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                            "ToplamPuan": MissionData.Reward ? MissionData.Reward  : uPConf.points.tasks,
                        } }, {upsert: true});
                        await client.Economy.updateBalance(uye.id, Number(MissionData.Reward), "add", 1) 
                    }
                }   
                let syncData = await Upstaffs.findOne({ _id: uye.id })
                if(MissionData.countTasks && Number(MissionData.countTasks) > 0 && Number(syncData.Mission.completedMission) && Number(syncData.Mission.completedMission) >= 1) {
                    if(Number(syncData.Mission.completedMission) >= Number(MissionData.countTasks)) {
                     if(MissionData.Completed && MissionData.Completed.length > 0 && MissionData.Completed.includes(uye.id)) return;
                     if(görevLog) görevLog.send({content:`${uye}`,embeds: [new genEmbed()
                      .setThumbnail("https://cdn.discordapp.com/attachments/985356878034911313/985361738813808700/unknown.png")
                      .setDescription(`${uye} (\`${uye.id}\`) isimli görev sahibi, görev gereksinimlerini başarıyla <t:${String(Date.now()).slice(0, 10)}:R> tamamladı. ${uye.guild.emojiGöster(emojiler.Onay)}
${MissionData.Completed.length > 0 ? `Onunla beraber <@&${MissionData.roleID}> rolünün görevini **${MissionData.Completed.filter(x => x != uye.id).length}** kişi tamamladı.` : `Tebrik Ederim İlk <@&${MissionData.roleID}> Rolünün Görevini Tamamladı!`}`)
                    ]})
                    await Tasks.updateOne({roleID: MissionData.roleID}, {$push: {"Completed": uye.id}}, {upsert: true})
                    }
                  }
               // return kaldırıldı - görev işlemi sonrası normal puan eklenmeye devam etmeli
            } 
            
        }

        // Endstaff kontrolü - cache ve direkt kontrol
        const hasEndStaff = uye.roles.cache.has(uPConf.endstaff) || (uye._roles && uye._roles.includes(uPConf.endstaff));
        if(hasEndStaff) {
            return;
        }
        // Görev kontrolü - sadece aktif görev varsa ve görev tamamlanmamışsa return et
        // Ama normal puan ekleme devam etmeli, bu yüzden bu kontrolü kaldırıyoruz
        // if(görevGetir) return; // BU SATIR KALDIRILDI - Görev olsa bile normal puan eklenmeli
        // Staff rol kontrolü - cache ve direkt kontrol
        // Önce cache'de kontrol et
        let hasStaffRole = uPConf.staffs.some(x => uye.roles.cache.has(x.rol));
        if(!hasStaffRole) {
            // Cache'de yoksa fetch et
            try {
                await uye.fetch(true).catch(() => {});
                hasStaffRole = uPConf.staffs.some(x => uye.roles.cache.has(x.rol));
            } catch(err) {
                // Fetch başarısız oldu, tekrar dene
            }
        }
        // Hala yoksa, rolleri manuel kontrol et
        if(!hasStaffRole && uye._roles && Array.isArray(uye._roles)) {
            hasStaffRole = uPConf.staffs.some(x => uye._roles.includes(x.rol));
        }
        if(!hasStaffRole) {
            // Son bir deneme: Tüm rolleri kontrol et
            const allRoleIds = uye.roles.cache.map(r => r.id);
            hasStaffRole = uPConf.staffs.some(x => allRoleIds.includes(x.rol));
        }
        if(!hasStaffRole) {
            return;
        }
        let updateQuery = { $inc: {"Point": pnt, "ToplamPuan": pnt } };
        if (resps && typeof resps === 'object') {
            for (let key in resps) {
                updateQuery.$inc[`Responsibilitys.${key}`] = resps[key];
            }
        }

        if(tip == "Invite") {
            updateQuery.$inc["Invite"] = pnt;
        }
		if(tip == "Taglı") {
            updateQuery.$inc["Tag"] = pnt;
        }
		if(tip == "Kayıt") {
            updateQuery.$inc["Register"] = pnt;
        }
        if(tip == "Mesaj") {
            updateQuery.$inc["Mesaj"] = pnt;
            updateQuery.$inc["ToplamMesaj"] = pnt;
        }
        if (tip == "Sorumluluk") {
            updateQuery.$inc["Mission.Sorumluluk"] = pnt;
        }
        
        await Upstaffs.updateOne({ _id: uye.id }, updateQuery, {upsert: true});
        if(tip == "Bonus") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Bonus": pnt, "ToplamBonus": pnt } }, {upsert: true});
        }
        if(tip == "Toplantı") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Toplantı": pnt, "ToplamToplantı": pnt } }, {upsert: true});
        }
        if(tip == "Etkinlik") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Etkinlik": pnt, "ToplamEtkinlik": pnt } }, {upsert: true});
        }
        if(uP.Yönetim && tip == "Yetkili") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Yetkili": pnt } }, {upsert: true});
        }
        if(uP.Yönetim && tip == "Görev") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "Görev": pnt } }, {upsert: true});
        }
        if(tip == "Ses") {
            await Upstaffs.updateOne({ _id: uye.id }, { $inc: { "ToplamSes": pnt} }, {upsert: true}); 
            await Upstaffs.findOne({_id: uye.id },  async (err, data) => {
                    let sespuan = data.Ses.get(categoryID) || 0;
                    let toplamsespuan = data.ToplamSesListe.get(categoryID) || 0;
                    var setle = Number(sespuan) + Number(pnt)
                    var setleiki = Number(toplamsespuan) + Number(pnt)
                    data.Ses.set(categoryID, Number(setle));
                    data.ToplamSesListe.set(categoryID, Number(setleiki));
                    data.save();
            }).catch(err => {})
        }

        let Yetki = uPConf.staffs.find(x => x.No == uP.staffNo)
        if(Yetki && Array.isArray(Yetki.exrol) && Yetki.exrol.length > 0) {
            if(!Yetki.exrol.some(x => uye.roles.cache.has(x))) uye.roles.add(Yetki.exrol).catch(() => {});
        }
        if(!Yetki) {
            return;
        }
        let yeniPuan = Yetki.Puan
        if(!yeniPuan) {
            return;
        }
        
        // Puan eklendikten sonra güncel veriyi al
        const güncelUP = await Upstaffs.findOne({ _id: uye.id });
        if(!güncelUP) return;
        
        // Ceza puanlarını hesapla (gerçek puan kontrolü için)
        let cezapuanoku = await uye.cezaPuan().catch(() => 0);
        let yetkilicezanotu = await uye.yetkiliCezaPuan().catch(() => 0);
        if(yetkilicezanotu === "BITTI") yetkilicezanotu = 0;
        yetkilicezanotu = Number(yetkilicezanotu) || 0;
        const cezaEtkisi = cezapuanoku > 5 ? cezapuanoku/2 : cezapuanoku;
        const yetkiliCezaEtkisi = cezapuanoku > 50 ? yetkilicezanotu/10/0.5 : 0;
        const toplamCezaEtkisi = cezaEtkisi + yetkiliCezaEtkisi;
        const gercekPuan = Math.max(0, Number(güncelUP.Point) - toplamCezaEtkisi);
        
        // Puanlı Yetki Sistemi kontrolü
        let yetkiGereksinimleriKarşılandı = false;
        let terfiBilgisi = '';

        if (ayarlar.puanliYetkiSistemi === false) {
            // Stat tabanlı yükselme kontrolü
            const defaults = getYetkiYonetimDefaults(ayarlar);
            const roleTier = getStaffTierByRole(Yetki.rol, ayarlar);
            const explicitRequirements = normalizeRequirementBucket(Yetki.Gereksinimler);
            const gereksinimler = hasAnyRequirement(explicitRequirements)
                ? explicitRequirements
                : (defaults[roleTier] || defaults.alt);
            const statData = await Stats.findOne({ guildID: sistem.SERVER.ID, userID: uye.id });

            // Toplam ses süresini hesapla (upstaffVoiceStats ms -> saat)
            let toplamSesSure = 0;
            if (statData && statData.upstaffVoiceStats) {
                statData.upstaffVoiceStats.forEach(v => toplamSesSure += Number(v));
            }
            let sesSaat = toplamSesSure / 1000 / 60 / 60;

            // Yayın süresini hesapla (upstaffStreamingStats ms -> saat)
            let yayınSaat = (statData && statData.upstaffStreamingStats) ? statData.upstaffStreamingStats / 1000 / 60 / 60 : 0;

            // Davet ve mesaj sayısını al (gerçek sayı, puan değil)
            let mesajSayı = 0;
            if (statData && statData.upstaffChatStats) {
                statData.upstaffChatStats.forEach(v => mesajSayı += Number(v));
            }
            const davetBilgisi = await InviteData.findOne({ userID: uye.id });
            let davetSayı = (davetBilgisi ? (davetBilgisi.total || 0) : 0) - (güncelUP.InviteBase || 0);
            if (davetSayı < 0) davetSayı = 0;

            // Tüm gereksinimleri kontrol et
            let karşılandı = true;
            let enAzBirGereksinimVar = false;
            if (Number(gereksinimler.Ses) > 0) { enAzBirGereksinimVar = true; if (sesSaat < Number(gereksinimler.Ses)) karşılandı = false; }
            if (Number(gereksinimler.Yayın) > 0) { enAzBirGereksinimVar = true; if (yayınSaat < Number(gereksinimler.Yayın)) karşılandı = false; }
            if (Number(gereksinimler.Davet) > 0) { enAzBirGereksinimVar = true; if (davetSayı < Number(gereksinimler.Davet)) karşılandı = false; }
            if (Number(gereksinimler.Mesaj) > 0) { enAzBirGereksinimVar = true; if (mesajSayı < Number(gereksinimler.Mesaj)) karşılandı = false; }

            // Gün gereksinimi: takvim günü farkı (gece 12'den sonra yeni gün)
            let roldeGun = 0;
            if (güncelUP && güncelUP.Rolde) {
                const _baslangic = new Date(güncelUP.Rolde); _baslangic.setHours(0,0,0,0);
                const _simdi = new Date(); _simdi.setHours(0,0,0,0);
                roldeGun = Math.floor((_simdi - _baslangic) / (1000 * 60 * 60 * 24));
            }
            if (Number(gereksinimler.Gün) > 0) { enAzBirGereksinimVar = true; if (roldeGun < Number(gereksinimler.Gün)) karşılandı = false; }

            // Hiçbir gereksinim ayarlanmamışsa (hepsi 0) yükselme yapılmaz
            if (!enAzBirGereksinimVar) karşılandı = false;

            yetkiGereksinimleriKarşılandı = karşılandı;
            let terfiDetaylar = [];
            if (Number(gereksinimler.Ses) > 0) terfiDetaylar.push(`Ses: ${sesSaat.toFixed(1)}/${gereksinimler.Ses}s`);
            if (Number(gereksinimler.Yayın) > 0) terfiDetaylar.push(`Yayın: ${yayınSaat.toFixed(1)}/${gereksinimler.Yayın}s`);
            if (Number(gereksinimler.Davet) > 0) terfiDetaylar.push(`Davet: ${davetSayı}/${gereksinimler.Davet}`);
            if (Number(gereksinimler.Mesaj) > 0) terfiDetaylar.push(`Mesaj: ${mesajSayı}/${gereksinimler.Mesaj}`);
            if (Number(gereksinimler.Gün) > 0) terfiDetaylar.push(`Gün: ${roldeGun}/${gereksinimler.Gün}g`);
            terfiBilgisi = `gereken istatistikleri (${terfiDetaylar.join(', ')}) tamamladı`;
        } else {
            // Puan bazlı yükselme (varsayılan)
            yetkiGereksinimleriKarşılandı = gercekPuan >= yeniPuan;
            terfiBilgisi = `gereken puana ulaştı`;
        }
        
        // Yükselme kontrolü
        if (güncelUP && yetkiGereksinimleriKarşılandı) {
          if(Yetki.Atlama === true) return;
          let yetkiIndex = uPConf.staffs.indexOf(Yetki);
          if(yetkiIndex === -1 || yetkiIndex >= uPConf.staffs.length - 1) return;
          let yeniYetki = uPConf.staffs[yetkiIndex + 1];
          if(!yeniYetki) return;
          const eskiYetki = Yetki;

          // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
          await Upstaffs.updateOne({_id: uye.id}, { $set: {"Yönetim": false }}, {upsert: true})
          await Upstaffs.updateOne({_id: uye.id}, { $set: {"Rolde": Date.now() }}, {upsert: true})
          let newRoles = []
          const eskiRol = Array.isArray(eskiYetki.rol) ? eskiYetki.rol : [eskiYetki.rol];
          const eskiExrol = Array.isArray(eskiYetki.exrol) ? eskiYetki.exrol : [];
          const kaldirilacakRoller = [...eskiRol, ...eskiExrol];
          uye.roles.cache.filter(x => !kaldirilacakRoller.includes(x.id)).map(x => newRoles.push(x.id))
          if(yeniYetki && yeniYetki.rol) {
            if(Array.isArray(yeniYetki.rol)) newRoles.push(...yeniYetki.rol)
            else newRoles.push(yeniYetki.rol)
            if(Array.isArray(yeniYetki.exrol) && yeniYetki.exrol.length >= 1) newRoles.push(...yeniYetki.exrol)
          }
          await uye.roles.set(newRoles).catch(err => console.error(`[STAFF] Terfi rol güncelleme hatası (${uye.id}):`, err))
          await Users.updateOne({ _id: uye.id }, { $push: { "StaffLogs": {
              Date: Date.now(),
              Process: "OTOMATİK YÜKSELME",
              Role: yeniYetki ? yeniYetki.rol : roller.başlangıçYetki,
              Author: uye.id
          }}}, { upsert: true }) 
          
          let embed = new genEmbed()
          let yetkiAtladınKanal = guild.kanalBul(kanallar.TerfiLog) || guild.kanalBul("terfi-log") || guild.kanalBul("yetki-atladın")
          if(yetkiAtladınKanal)  yetkiAtladınKanal.send({embeds: [embed.setDescription(`:tada: ${uye.toString()} üyesi ${terfiBilgisi} ve ${yeniYetki.exrol ? `<@&${yeniYetki.rol}>, `+ yeniYetki.exrol.map(x => uye.guild.roles.cache.get(x)).join(", ") : Array.isArray(yeniYetki.rol) ? yeniYetki.rol.map(x => `<@&${x}>`).join(", ") : `<@&${yeniYetki.rol}>`} isimli yetki rol(leri) verildi!`)]});
          await Upstaffs.updateOne({ _id: uye.id }, { $set: { 
            "Point": 0, 
            "staffNo": yeniYetki.No, 
            "staffExNo": Yetki.No, 
            "Invite": 0,  
            "Tag": 0, 
            "Yetkili": 0, 
            "Görev": 0, 
            "Register": 0, 
            "Ses": new Map(), 
            "Mesaj": 0, 
            "Bonus": 0, 
            "Toplantı": 0, 
            "Etkinlik": 0, 
            "Responsibilitys": {},
            "Mission": {
                Tagged: 0,
                Register: 0,
                Invite: 0,
                Staff: 0,
                Sorumluluk: 0,
                CompletedSorumluluk: false,
                completedMission: 0,
                CompletedStaff: false,
                CompletedInvite: false,
                CompletedAllVoice: false,
                CompletedPublicVoice: false,
                CompletedTagged: false,
                CompletedRegister: false,
            }
          }}, {upsert: true});
          const terfidavetBilgisi = await InviteData.findOne({ userID: uye.id });
          const yeniInviteBase = terfidavetBilgisi ? (terfidavetBilgisi.total || 0) : 0;
          await Upstaffs.updateOne({ _id: uye.id }, { $set: { "InviteBase": yeniInviteBase } }, { upsert: true });
          await Stats.updateOne({guildID: guild.id, userID: uye.id}, {$set: { "upstaffVoiceStats": new Map(), "upstaffChatStats": new Map(), "upstaffStreamingStats": 0}}, {upsert: true})
	  await client.Economy.updateBalance(uye.id, Number(yeniPuan), "add", 1)
	} 
        
    }

}

module.exports = Staff 