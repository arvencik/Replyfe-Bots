const { GuildMember, Guild, TextChannel, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, Collection } = require("discord.js");
const moment = require('moment');
require('moment-duration-format');
require('moment-timezone');
const ms = require('ms');
const GUILDS_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings')
const Upstaff = require('../Databases/Schemas/Plugins/Client.Users.Staffs');
const Stats = require('../Databases/Schemas/Plugins/Client.Users.Stats')
// Schema's
const Users = require('../Databases/Schemas/Client.Users');
const Punitives = require('../Databases/Schemas/Global.Punitives');
const Forcebans = require('../Databases/Schemas/Punitives.Forcebans');
const Jails = require('../Databases/Schemas/Punitives.Jails');
const Vmutes = require('../Databases/Schemas/Punitives.Vmutes');
const Mutes = require('../Databases/Schemas/Punitives.Mutes');
const Leaders = require('../Databases/Schemas/Plugins/Guild.Responsibility');
const USERS_COMPONENTS = require('../Databases/Schemas/Users.Components')
const { VK, DC, STREAM, ETKINLIK } = require('../Databases/Schemas/Punitives.Activitys');
const Unleash = require('../Databases/Schemas/Plugins/Guıild.Remove.Staffs');
const leftRoles = require('../Databases/Schemas/Users.Left.Roles');
const { genEmbed } = require("../Init/Embed");
// Schema's

// Cache sistemi - sık kullanılan verileri bellekte tut
const userCache = new Map();
const punitiveCache = new Map();
const CACHE_DURATION = 2 * 60 * 1000; // 2 dakika cache süresi

// Cache yardımcı fonksiyonları
function getCachedUser(userId) {
    const cached = userCache.get(userId);
    if (cached && (Date.now() - cached.timestamp) < CACHE_DURATION) {
        return cached.data;
    }
    return null;
}

function setCachedUser(userId, data) {
    userCache.set(userId, { data, timestamp: Date.now() });
}

function getCachedPunitives(userId) {
    const cached = punitiveCache.get(userId);
    if (cached && (Date.now() - cached.timestamp) < 30000) { // 30 saniye
        return cached.data;
    }
    return null;
}

function setCachedPunitives(userId, data) {
    punitiveCache.set(userId, { data, timestamp: Date.now() });
}

// Periyodik cache temizleme
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of userCache.entries()) {
        if ((now - value.timestamp) > CACHE_DURATION) {
            userCache.delete(key);
        }
    }
    for (const [key, value] of punitiveCache.entries()) {
        if ((now - value.timestamp) > 30000) {
            punitiveCache.delete(key);
        }
    }
}, 60000);

/**
 * @param {Array} roles 
 * @returns {GuildMember} 
 */

GuildMember.prototype.setRoles = function (roles = []) {
    let rol = this.roles.cache.clone().filter(e => e.managed).map(e => e.id).concat(roles);
    return this.roles.set(rol).catch(err => { });
}

/**
* @param {Array} roles 
* @returns {GuildMember} 
*/

GuildMember.prototype.recordSetRoles = function (roles = [], age = undefined) {
    let rol = []
    this.roles.cache.clone().filter(e => e.managed).map(e => rol.push(e.id))
    rol.push(...roles)
    if (roller.vipRolü && this.roles.cache.has(roller.vipRolü)) rol.push(roller.vipRolü);
    if (ayarlar.type && roller.tagRolü && !this.roles.cache.has(roller.tagRolü) && this.user.username.includes(ayarlar.tag)) rol.push(roller.tagRolü);
    if (ayarlar.type && roller.tagRolü && this.roles.cache.has(roller.tagRolü)) rol.push(roller.tagRolü)
    if (roller.Buttons && roller.Buttons.vk && this.roles.cache.has(roller.Buttons.vk)) rol.push(roller.Buttons.vk)
    if (roller.Buttons && roller.Buttons.dc && this.roles.cache.has(roller.Buttons.dc)) rol.push(roller.Buttons.dc)
    if (roller.etkinlikKatılımcısı && this.roles.cache.has(roller.etkinlikKatılımcısı)) rol.push(roller.etkinlikKatılımcısı)
    if (roller.cekilisKatılımcısı && this.roles.cache.has(roller.cekilisKatılımcısı)) rol.push(roller.cekilisKatılımcısı)
    if (roller.onsekizRolü && age && parseInt(age) >= 18) rol.push(roller.onsekizRolü);
    return this.roles.set(rol).catch(err => { });
}

/**
* @param {String} name
* @param {String} gender 
* @param {String} registrant
* @param {String} state
* @returns {GuildMember} 
*/

GuildMember.prototype.Register = async function (name, gender = undefined, registrant = undefined, age = undefined) {
    let userData = await Users.findOne({ _id: this.id })
    // Fiziksel Kayıt Mantığımız
    let rol;
    let rolver;
    if (gender == "Erkek") {
        rol = roller.erkekRolleri.map(x => this.guild.roles.cache.get(x)).join(",")
        rolver = roller.erkekRolleri
    } else if (gender == "Kadın") {
        rol = roller.kadınRolleri.map(x => this.guild.roles.cache.get(x)).join(",")
        rolver = roller.kadınRolleri
    }
    await this.recordSetRoles(rolver, age)
    await GUILDS_SETTINGS.updateOne({ guildID: this.guild.id }, { $set: { [`Caches.lastRecord`]: this.id } }, { upsert: true })

    // Filtreleme mantığını düzelt: musicRooms içinde OLMAYAN kanalları al
    const filteredChannels = registrant.guild.channels.cache.filter(x => {
        const isPublicCategory = x.parentId == kanallar.publicKategorisi;
        const isVoiceChannel = x.type == ChannelType.GuildVoice;
        const isNotSleepRoom = x.id != kanallar.sleepRoom;
        const isNotMusicRoom = !_statSystem.musicRooms || !_statSystem.musicRooms.some(kanal => x.id == kanal);

        return isPublicCategory && isVoiceChannel && isNotSleepRoom && isNotMusicRoom;
    });

    // En az kişi olan kanala taşı (dengeli dağılım için)
    let seskanal = null;
    if (filteredChannels.size > 0) {
        const channelsArray = Array.from(filteredChannels.values());
        // Her kanaldaki üye sayısına göre sırala (en az kişi olan önce)
        channelsArray.sort((a, b) => {
            const aMembers = a.members ? a.members.size : 0;
            const bMembers = b.members ? b.members.size : 0;
            return aMembers - bMembers;
        });
        // En az kişi olan kanalı seç (eğer birden fazla en az kişi olan varsa random seç)
        const minMembers = channelsArray[0].members ? channelsArray[0].members.size : 0;
        const leastPopulatedChannels = channelsArray.filter(ch => (ch.members ? ch.members.size : 0) === minMembers);
        seskanal = leastPopulatedChannels[Math.floor(Math.random() * leastPopulatedChannels.length)];
    }
    let chatkanalı = registrant.guild.channels.cache.get(kanallar.chatKanalı)
    let otomatikTaşıma = ayarlar.otomatikTaşıma || false

    // Otomatik taşıma kontrolü - kayıt edildikten sonra kullanıcı ses kanalındaysa pub odalarına taşı
    if (otomatikTaşıma && seskanal) {
        // this context'ini korumak için değişkenlere atama
        const memberId = this.id;
        const guild = this.guild;
        const targetChannel = seskanal;
        setTimeout(async () => {
            try {
                // Kayıt edildikten sonra kullanıcıyı tekrar fetch et ve ses kanalını kontrol et
                const member = await guild.members.fetch(memberId).catch(() => null);

                if (member && member.voice && member.voice.channel) {
                    const konfetiEmoji = member.guild.emojiGöster(emojiler.Konfeti) || "🎉";
                    const onayEmoji = member.guild.emojiGöster(emojiler.Onay) || "✅";
                    const yildizEmoji = member.guild.emojiGöster(emojiler.sarıYıldız) || "⭐";
                    const iconEmoji = member.guild.emojiGöster(emojiler.Icon) || member.guild.emojiGöster(emojiler.rubyBit) || "";

                    const welcomeContent = `## ${konfetiEmoji} Sunucumuza Hoşgeldiniz! ${konfetiEmoji}

${iconEmoji} **${ayarlar.serverName}** sunucusuna kayıt olduğunuz için teşekkür ederiz! ${onayEmoji}

${yildizEmoji} Kayıt işleminiz tamamlandıktan sonra ses kanalında bulunduğunuzdan dolayı **Bot** tarafından otomatik olarak <#${targetChannel.id}> odasına taşındınız.

${konfetiEmoji} Sana iyi sohbetler dilerim! ${konfetiEmoji}${konfetiEmoji}`;

                    const welcomeSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(welcomeContent)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: member.guild.iconURL({ size: 512 }) || member.client.user.displayAvatarURL({ size: 512 })
                                }
                            })
                        );

                    const welcomeContainer = new ContainerBuilder()
                        .addSectionComponents(welcomeSection)
                        .addSeparatorComponents(
                            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                        );

                    member.send({
                        components: [welcomeContainer],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    }).catch(() => { })

                    await member.voice.setChannel(targetChannel).catch(() => { });
                }
            } catch (err) {
                // Hata durumunda sessizce devam et
            }
        }, 3000);
    }
    if (kanallar.chatKanalı) {
        let kanal = this.guild.channels.cache.get(kanallar.chatKanalı);
        if (kanal) {
            const memberCount = this.guild.memberCount;
            const serverName = ayarlar.serverName || this.guild.name;

            let welcomeText;
            if (ayarlar.type && ayarlar.tag && !this.user.username.includes(ayarlar.tag)) {
                welcomeText = `Merhaba ${this}, aramıza katıldın! Sen de bizden biri olmak ister misin? O zaman **${serverName}** tagı (\` ${ayarlar.tag} \`) almalısın.\nKeyifli vakit geçirmeni dileriz.`;
            } else {
                welcomeText = `Merhaba ${this}, **${serverName}** ailesine katıldın. Seninle birlikte **${global.sayılıEmoji ? global.sayılıEmoji(memberCount) : memberCount}** kişiye ulaştık! ${appEmoji("Heart") || "♥"}\nKeyifli vakit geçirmeni dileriz.`;
            }

            const welcomeSection = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`# Aramıza Yeni Bir Üye Katıldı!\n${welcomeText}`)
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder({ media: { url: this.user.displayAvatarURL({ size: 256 }) } })
                );

            const selamButton = new ButtonBuilder()
                .setCustomId(`selam_ver_${this.id}`)
                .setLabel('Selam Ver')
                .setEmoji(appEmoji("hello") || "👋")
                .setStyle(ButtonStyle.Success);

            const row = new ActionRowBuilder().addComponents(selamButton);

            const container = new ContainerBuilder()
                .addSectionComponents(welcomeSection)
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(row);

            kanal.send({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { users: [this.id] }
            }).then(x => { setTimeout(() => { x.delete().catch(() => { }) }, 15000) }).catch(() => { });
        }
    }
    // Fiziksel Kayıt Mantığımız

    await Users.updateOne({ _id: this.id },
        { $set: { "Name": name, "Gender": gender, "Registrant": registrant.id }, $push: { "Names": { Staff: registrant.id, Name: name, State: rol, Date: Date.now() } } },
        { upsert: true })
    await Users.updateOne({ _id: registrant.id }, { $push: { "Records": { User: this.id, Gender: gender, Date: Date.now() } } }, { upsert: true })

    registrant.Leaders("register", 1, { type: "REGISTER", user: this.id })
    registrant.Leaders("teyit", 1, { type: "REGISTER", user: this.id })
    registrant.Leaders("kayıt", 1, { type: "REGISTER", user: this.id })

    let kayıtLog = this.guild.kanalBul("kayıt-log")
    if (kayıtLog) kayıtLog.send({ embeds: [new genEmbed().setDescription(`${this} isimli üye ${registrant} yetkili tarafından <t:${String(Date.now()).slice(0, 10)}:R> **${gender}** olarak \`${this.guild.name}\` sunucusuna kayıt edildi.`)] })

}

/**
* @param {String} name 
* @param {String} registrant
* @param {String} state
* @returns {GuildMember} 
*/

GuildMember.prototype.Rename = async function (name, registrant = undefined, state = undefined) {
    let userData = await Users.findOne({ _id: this.id })

    // Veritabanı güncellemesi
    await Users.updateOne({ _id: this.id }, { $set: { "Name": name }, $push: { "Names": { Staff: registrant?.id, Name: name, State: state, Date: Date.now() } } },
        { upsert: true })

    // Nickname değişikliği - yeni tag mantığı ile
    try {
        let tagPrefix = "";
        const _set = global.ayarlar || ayarlar;

        if (!_set) {
            // Ayarlar yoksa sadece isim
            if (this.manageable) {
                await this.setNickname(name);
            }
            return;
        }

        // Type açıkken tag kontrolü yap
        if (_set.type) {
            // Tag ayarlı değilse direkt tagsız ekle
            if (!_set.tag) {
                if (_set.tagsiz) {
                    tagPrefix = _set.tagsiz;
                }
            } else {
                // Username'de tag var mı veya tag rolü var mı kontrol et
                const hasTagInUsername = this.user.username.includes(_set.tag);
                const _roller = global.roller || roller;
                const hasTagRole = _roller?.tagRolü && this.roles.cache.has(_roller.tagRolü);

                // Guildtag açıksa primary guild kontrolü de yap
                let hasPrimaryGuild = false;
                if (_set.guildtag) {
                    try {
                        const _client = global.client || client;
                        const memberData = await _client.rest.get(`/guilds/${this.guild.id}/members/${this.id}`);
                        const primaryGuildData = memberData?.user?.primary_guild || {};
                        const primaryGuildId = primaryGuildData.identity_guild_id || null;
                        const identityEnabled = primaryGuildData.identity_enabled ?? null;
                        hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                    } catch (err) {
                        // Hata olursa devam et
                    }
                }

                if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
                    // Tag varsa taglı ekle
                    tagPrefix = _set.tag;
                } else {
                    // Tag yoksa tagsız ekle (Tagsızsistem açık olmasa bile, type açıksa tagsız olmalı)
                    if (_set.tagsiz) {
                        tagPrefix = _set.tagsiz;
                    }
                }
            }
        } else {
            // Type kapalıysa
            // Guildtag açıksa primary guild kontrolü yap
            let hasPrimaryGuild = false;
            if (_set.guildtag) {
                try {
                    const _client = global.client || client;
                    const memberData = await _client.rest.get(`/guilds/${this.guild.id}/members/${this.id}`);
                    const primaryGuildData = memberData?.user?.primary_guild || {};
                    const primaryGuildId = primaryGuildData.identity_guild_id || null;
                    const identityEnabled = primaryGuildData.identity_enabled ?? null;
                    hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
                } catch (err) {
                    // Hata olursa devam et
                }
            }

            if (hasPrimaryGuild) {
                // Primary guild varsa tag ekle
                tagPrefix = _set.tag || "";
            } else if (_set.Tagsızsistem && _set.tagsiz) {
                // Primary guild yoksa ve tagsızsistem açıksa tagsız ekle
                tagPrefix = _set.tagsiz;
            }
        }

        // Final nickname oluştur
        let finalNickname = tagPrefix ? `${tagPrefix} ${name}` : name;

        // Nickname'i güncelle
        if (this.manageable) {
            await this.setNickname(finalNickname);
        }
    } catch (err) {
        console.error(`[RENAME] Nickname değiştirilemedi:`, err);
    }

    if (userData && userData.Name) {

    }
}

GuildMember.prototype.removeStaff = async function (lastRole, manuel) {
    // Rolleri en başta yakala, async işlemler sırasında cache değişebilir
    if (!lastRole) lastRole = new Collection(this.roles.cache);
    let Row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId("onukap")
                .setLabel("İlgilen!")
                .setEmoji("support")
                .setStyle(ButtonStyle.Secondary)
        )
    let userData = await Users.findOne({ _id: this.id })
    await Users.updateOne({ _id: this.id }, { $set: { Responsibilitys: {} } }, { upsert: true })
    if (userData && userData.Staff && userData.StaffGiveAdmin) {
        let Yetkili = await Users.findOne({ _id: userData.StaffGiveAdmin })
        if (Yetkili && Yetkili.Staffs) {
            const LanYarramBakSikildiler = this.guild.members.cache.get(userData.StaffGiveAdmin)
            if (LanYarramBakSikildiler && !manuel) LanYarramBakSikildiler.send({
                content: `
${this} (**${this.user.username}**)
ID: ${this.id}`, embeds: [new genEmbed()
                    .setDescription(`Merhaba ${LanYarramBakSikildiler} sunucumuza ${this} kullanıcısını yetkili olarak başlatmışsınız fakat <t:${String(Date.now()).slice(0, 10)}:R> yetkiyi bıraktı.`)
                    .setFooter("bu bilgilendirmeye mesajına uyarak, lütfen eski yetkilini sunucuya tekrardan davet et.")]
            }).catch(err => { })
            const findUser = Yetkili.Staffs.find(Arven => Arven.id == this.id);
            await Users.updateOne({ _id: userData.StaffGiveAdmin }, { $pull: { "Staffs": findUser } }, { upsert: true })
            client.Upstaffs.removePoint(userData.StaffGiveAdmin, -_statSystem.points.staff, "Yetkili")
        }
    }
    if (userData && userData.Staff) {
        await Users.updateOne({ _id: this.id }, { $set: { "Staff": false, "StaffGiveAdmin": new String() } }, { upsert: true })
        let Data = await Upstaff.findOne({ _id: this.id })
        await Upstaff.deleteOne({ _id: this.id })
        await Stats.updateOne({ guildID: this.guild.id, userID: this.id }, { upstaffVoiceStats: new Map(), upstaffChatStats: new Map(), taskVoiceStats: new Map() }, { upsert: true });

        // Yetki bırakınca kayıtlı isimlerden ilkine geri dön
        let updatedUserData = await Users.findOne({ _id: this.id })
        if (updatedUserData && updatedUserData.Names && updatedUserData.Names.length > 0) {
            let firstName = updatedUserData.Names[0].Name;
            await this.Rename(firstName);
        }
        if (!manuel) {
            let altYetki = this.guild.roles.cache.get(roller.altilkyetki)
            let arr = []
            lastRole.filter(rol => altYetki.position <= rol.position).forEach(async (rol) => {
                await arr.push(rol.id)
            })
            if (arr.length <= 0) {
                lastRole.forEach(rol => {
                    arr.push(rol.id)
                })
            }
            await Unleash.updateOne({ _id: this.id }, { $set: { "unleashRoles": arr }, $inc: { "unleashPoint": 1 } }, { upsert: true })
            let yetkiyiBırakan = this.guild.kanalBul("yetki-bırakan")
            let embeds = new genEmbed()
                .setDescription(`${this} isimli kullanıcı yetkiyi <t:${String(Date.now()).slice(0, 10)}:R> saldı.`);
            if (Data) {
                let sorumlusu = this.guild.members.cache.get(userData.StaffGiveAdmin)
                embeds.addField(`Detaylar`,
                    `
Yetkiye Başlatan: ${userData.StaffGiveAdmin ? sorumlusu ? `${sorumlusu} (\`${sorumlusu.displayName}\`)` : `<@${userData.StaffGiveAdmin}> (\`Sunucudan Ayrılmış!\`)` : `\` Tespit Edilemedi! \``}
Yetkide Kalma Süresi: \` ${Data.Baslama ? sureCevir(Date.now() - Date.parse(Data.Baslama)) : `Tespit Edilemedi!`} \` 
Yetkiye Başlama Tarihi: ${Data.Baslama ? ` <t:${String(Date.parse(Data.Baslama)).slice(0, 10)}:R> (<t:${String(Date.parse(Data.Baslama)).slice(0, 10)}:F>)` : `\` Tespit Edilemedi! \``}
                    
                    `
                );
            }


            embeds.addField("Son rolleri şunlardır", `${arr.map(x => this.guild.roles.cache.get(x)).join(", ")}`)
            const returnRolAdlari = ["return denetleyicisi", "return lideri", "return sorumlusu"];
            const returnRolMentions = returnRolAdlari
                .map(ad => this.guild.roles.cache.find(r => r.name.toLowerCase() === ad.toLowerCase()))
                .filter(Boolean)
                .map(r => `${r}`)
                .join(" ");
            if (yetkiyiBırakan) yetkiyiBırakan.send({
                content: `${this} [**\` ${this.id} \`**]
${(roller.returnRolleri && roller.returnRolleri.length ? roller.returnRolleri : roller.kurucuRolleri || []).filter(x => this.guild.roles.cache.get(x)).map(x => this.guild.roles.cache.get(x))}${returnRolMentions ? `\n${returnRolMentions}` : ""}`, embeds: [
                    embeds
                ], components: [Row]
            }).then((msg) => {
                let collector = msg.createMessageComponentCollector({ max: 1 })
                collector.on('collect', async (i) => {
                    let kapan = this.guild.members.cache.get(i.user.id)
                    if (kapan) {
                        Row.components[0].setDisabled(true)
                        Row.components[0].setLabel(`${kapan.user.username}`)
                        Row.components[0].setStyle(ButtonStyle.Success)
                        msg.edit({ components: [Row] })
                        this.send({
                            content: `Merhaba! ${this}
Sunucumuz da yetkiyi bıraktığınız için çok üzgünüz. Neden bıraktığınızı bilmiyoruz bizlere belirtmek ister misiniz?
O zaman bana ${kapan} (${kapan.user.username} | ${kapan.id}) yazarsanız derdinize deva olabiliriz.`
                        }).then(a => {
                            i.reply({ content: `Başarıyla ${this} üyesine yetkiyi bıraktığı için DM üzerinden mesaj ile bildirildi. Yine de sen yazmak ister misin?`, flags: MessageFlags.Ephemeral })
                        }).catch(async (err) => {
                            if (yetkiyiBırakan) yetkiyiBırakan.send(`Merhaba! ${kapan},
İlgilenmeye çalıştığınız kullanıcının **DM** kapalı olduğu için ben mesaj gönderemedim. Arkadaş ekleyip sen atmak ister misin?`).catch(() => { });
                            await i.deferUpdate().catch(err => { });
                        })
                        kapan.Leaders("Yetkili", 5.00, { type: "STAFF_CHECK", user: this.id })
                        await USERS_COMPONENTS.updateOne({ _id: kapan.id }, {
                            $push: {
                                "Checks": {
                                    target: this.id,
                                    date: Date.now(),
                                    type: "STAFF"
                                }
                            }
                        }, { upsert: true })

                    }
                })
            });
        }
    }
}
function sureCevir(duration) {
    let arr = []
    if (duration / 3600000 > 1) {
        let val = parseInt(duration / 3600000)
        let durationn = parseInt((duration - (val * 3600000)) / 60000)

        arr.push(`${val} Saat`)
        arr.push(`${durationn} Dk.`)
    } else {
        let durationn = parseInt(duration / 60000)
        arr.push(`${durationn} Dk.`)
    }
    return arr.join(", ")
};
GuildMember.prototype.removeTagged = async function () {
    let userData = await Users.findOne({ _id: this.id })
    if (userData && userData.Tagged && userData.TaggedGiveAdmin) {
        let Yetkili = await Users.findOne({ _id: userData.TaggedGiveAdmin })
        if (Yetkili && Yetkili.Taggeds) {
            const koşKoşBabanıSikiyorlar = this.guild.members.cache.get(userData.TaggedGiveAdmin)
            const findUser = Yetkili.Taggeds.find(Arven => Arven.id == this.id);
            await Users.updateOne({ _id: userData.TaggedGiveAdmin }, { $pull: { "Taggeds": findUser } }, { upsert: true })
            client.Upstaffs.removePoint(userData.TaggedGiveAdmin, -_statSystem.points.tagged, "Taglı")
        }
        await Users.updateOne({ _id: this.id }, { $set: { "Tagged": false, "TaggedGiveAdmin": new String() } }, { upsert: true })
    }
}

GuildMember.prototype.dangerRegistrant = async function () {
    let userData = await Users.findOne({ _id: this.id })
    if (userData && userData.Name && userData.Registrant) {
        let Yetkili = await Users.findOne({ _id: userData.Registrant })
        if (Yetkili && Yetkili.Records) {
            const koşAnanıSikiyorlar = this.guild.members.cache.get(userData.Registrant)
            if (koşAnanıSikiyorlar) koşAnanıSikiyorlar.send({
                content: `Kayıt ettiğiniz ${this} (${this.user.tag}) (**Ceza Puanı**: \`${await this.cezaPuan()}\`) üyesi sunucuda **Kural Dışı** eylem sergiledi ve cezalandırıldı.
Bunun sonucunda sana düşen kayıt ettiğiniz üyenin sorumluluğunu almalısın ve uyarmalısın.`}).catch(err => { })
        }
    }
}

GuildMember.prototype._views = async function () {
    return new Promise(async (resolve, reject) => {
        await Users.updateOne({ _id: this.id }, { $inc: { "Views": 1 } }, { upsert: true }).catch(err => {
            reject(err)
        })
        let _cached = await Users.findOne({ _id: this.id })
        resolve(`Başarıyla ${this.user.username} üyesinin görüntülemesi ${_cached.Views || 0} oldu.`)
    })
}

/**
* @returns {GuildMember} 
*/
GuildMember.prototype.Delete = async function (type = "default") {
    let userData = await Users.findOne({ _id: this.id })
    if (userData && userData.Name && userData.Registrant) {
        let Yetkili = await Users.findOne({ _id: userData.Registrant }) || {}
        if (Yetkili && Yetkili.Records) {
            const koşAnanıSikiyorlar = this.guild.members.cache.get(userData.Registrant)
            const findUser = Yetkili.Records.find(Arven => Arven.User == this.id);
            await Users.updateOne({ _id: userData.Registrant }, { $pull: { "Records": findUser } }, { upsert: true })
            await client.Upstaffs.removePoint(userData.Registrant, -_statSystem.points.record, "Kayıt")
        }
    }
}

/**
 * @returns {GuildMember} 
 */
GuildMember.prototype.yetkiliCezaPuan = async function (action, number) {
    // Cache kontrol - sadece okuma işlemleri için
    let data = getCachedUser(this.id);
    if (!data || action) { // Güncelleme işlemi varsa cache bypass
        data = await Users.findOne({ _id: this.id }).lean();
        if (data && !action) setCachedUser(this.id, data);
    }

    if (!data) {
        await Users.updateOne({ _id: this.id }, { $set: { "staffCriminalPoint": 200 } }, { upsert: true })
        return "200";
    }

    const currentPoint = Number(data.staffCriminalPoint) || 0;

    if (!action) {
        return currentPoint <= 0 ? "BITTI" : `${currentPoint}`;
    }

    if (action === "reset") {
        await Users.updateOne({ _id: this.id }, { $set: { "staffCriminalPoint": 200 } });
        // Cache invalidate
        userCache.delete(this.id);
        return "reset";
    }

    if (action === "process") {
        if (currentPoint <= 0) {
            await Users.updateOne({ _id: this.id }, { $set: { "staffCriminalPoint": 0 } });
            userCache.delete(this.id);
            return "BITTI";
        }
        const newPoint = Math.max(0, currentPoint - (number || 0));
        await Users.updateOne({ _id: this.id }, { $set: { "staffCriminalPoint": newPoint } });
        // Cache invalidate
        userCache.delete(this.id);
        return `${newPoint}`;
    }

    return `${currentPoint}`;
}


/**
 * @returns {GuildMember}
 */

GuildMember.prototype.cezaPuan = async function (check, güm) {
    // Cache kontrol
    let res = getCachedPunitives(this.id);
    if (!res) {
        res = await Punitives.find({ Member: this.id }).lean(); // lean() ile daha hızlı sorgu
        if (res) setCachedPunitives(this.id, res);
    }
    if (!res || res.length === 0) return 0;

    // Tek pass ile tüm cezaları say - filter chain yerine reduce kullan
    const counts = res.reduce((acc, x) => {
        acc[x.Type] = (acc[x.Type] || 0) + 1;
        return acc;
    }, {});

    const Mute = counts["Metin Susturulma"] || 0;
    const VMute = counts["Ses Susturulma"] || 0;
    const Jail = counts["Cezalandırılma"] || 0;
    const Ban = counts["Yasaklama"] || 0;
    const Underworld = counts["Underworld"] || 0;
    const TeyitYasakli = counts["Teyit Yasaklı"] || 0;
    const kalkamayanAmcıkBan = counts["Kalkmaz Yasaklama"] || 0;
    const Warn = counts["Uyarılma"] || 0;

    const cezaPuanı = (Mute * 8) + (VMute * 8) + (Jail * 18) + (Ban * 30) + (Underworld * 20) + (TeyitYasakli * 20) + (kalkamayanAmcıkBan * 50) + (Warn * 2);
    // NOT: Otomatik "şüpheli hesap" işaretleme / yetkili çekme sistemi kaldırıldı
    // (ceza alan üyeler artık otomatik olarak şüpheli role düşürülmüyor). `check`/`güm`
    // parametreleri geriye dönük uyumluluk için duruyor ama artık hiçbir işlev üstlenmiyor.
    // Ceza puanı hesaplaması, onu görüntüleyen diğer komutlar (Ceza.Puan.js, User.Profile.js,
    // Staff.Stats.js, cezaPuanim butonu) için hâlâ döndürülüyor.
    return cezaPuanı;
}

/**
 * @returns {GuildMember}
 */

GuildMember.prototype.Left = async function (lastRole) {
    // Rolleri en başta yakala
    if (!lastRole) lastRole = new Collection(this.roles.cache);
    let userData = await Users.findOne({ _id: this.id })
    if (userData && userData.Name) {
        await Users.updateOne({ _id: this.id },
            { $push: { "Names": { Name: userData.Name, State: "Sunucudan Ayrılma", Date: Date.now() } } },
            { upsert: true })
    }
    await Users.updateOne({ _id: this.id }, { $set: { Responsibilitys: {} } }, { upsert: true })
    if (userData && userData.Tagged && userData.TaggedGiveAdmin) {
        let Yetkili = await Users.findOne({ _id: userData.TaggedGiveAdmin }) || {}
        if (Yetkili && Yetkili.Taggeds) {
            const koşKoşBabanıSikiyorlar = this.guild.members.cache.get(userData.TaggedGiveAdmin)
            const findUser = Yetkili.Taggeds.find(Arven => Arven.id == this.id);
            await Users.updateOne({ _id: userData.TaggedGiveAdmin }, { $pull: { "Taggeds": findUser } }, { upsert: true })
            await client.Upstaffs.removePoint(userData.StaffGiveAdmin, -_statSystem.points.tagged, "Taglı")
        }
        await Users.updateOne({ _id: this.id }, { $set: { "Tagged": false, "TaggedGiveAdmin": new String() } }, { upsert: true })
    }

    // Yetkiliyse Yetkili Sisteminden Çıkartma
    if (userData && userData.Staff && userData.StaffGiveAdmin) {
        let Yetkili = await Users.findOne({ _id: userData.StaffGiveAdmin }) || {}
        if (Yetkili && Yetkili.Staffs) {
            const BabanıSikeyim = this.guild.members.cache.get(userData.StaffGiveAdmin)
            if (BabanıSikeyim) BabanıSikeyim.send({ embeds: [new genEmbed().setDescription(`${BabanıSikeyim} Merhaba, ${this} (\`${this.id}\`) isimli çektiğin yetkili yetkiyi sunucudan çıkarak <t:${String(Date.now()).slice(0, 10)}:R> bıraktı.`).setFooter("bu bilgilendirmeye mesajına uyarak, lütfen eski yetkilini sunucuya tekrardan davet et.")] }).catch(err => { })
            const findUser = Yetkili.Staffs.find(Arven => Arven.id == this.id);
            await Users.updateOne({ _id: userData.StaffGiveAdmin }, { $pull: { "Staffs": findUser } }, { upsert: true })
            client.Upstaffs.removePoint(userData.StaffGiveAdmin, -_statSystem.points.staff, "Yetkili")
        }
    }
    if (userData && userData.Staff) {
        await Users.updateOne({ _id: this.id }, { $set: { "Staff": false, "StaffGiveAdmin": new String() } }, { upsert: true })
        await Upstaff.deleteOne({ _id: this.id })
        await Stats.deleteOne({ userID: this.id })
        let altYetki = this.guild.roles.cache.get(roller.altilkyetki)
        let arr = []
        lastRole.filter(rol => altYetki.position <= rol.position).forEach(async (rol) => {
            await arr.push(rol.id)
        })
        if (arr.length <= 0) {
            lastRole.forEach(rol => {
                arr.push(rol.id)
            })
        }
        await Unleash.updateOne({ _id: this.id }, { $set: { "unleashRoles": arr }, $inc: { "unleashPoint": 1 } }, { upsert: true })
        let yetkiyiBırakan = this.guild.kanalBul("yetki-bırakan")
        if (yetkiyiBırakan) yetkiyiBırakan.send({
            content: `${this} [**\` ${this.id} \`**]
${(roller.returnRolleri && roller.returnRolleri.length ? roller.returnRolleri : roller.kurucuRolleri || []).filter(x => this.guild.roles.cache.get(x)).map(x => this.guild.roles.cache.get(x))}`, embeds: [new genEmbed().setFooter("bu bilgilendirme mesajına uyarak, lütfen eski yetkilimizi sunucumuza davet edin.").setDescription(`${this} isimli eski yetkili, yetkiyi sunucudan ayrılarak **<t:${String(Date.now()).slice(0, 10)}:R>** yetkisini saldı.`).addField("Son rolleri şunlardır", `${arr.map(x => this.guild.roles.cache.get(x)).join(", ")}`)]
        })
    }
}


GuildMember.prototype.Leaders = async function (text, point, option = {
    type: "MORE",
}) {
    let log = this.guild.channels.cache.get(kanallar.sorumlulukLog)
    let leaders = await Leaders.find({})
    let roles = leaders.filter(x => {
        let name = String(x.name).toLocaleLowerCase()
        return this.guild.roles.cache.has(x.role) && name.includes(text)

    }).map(x => x)
    if (roles && roles.length > 0 && roles.some(b => this.roles.cache.has(b.role))) {
        let Data = await Users.findOne({ _id: this.id })
        if (!Data) return;
        let detay = {}
        if (option.type == "VOICE") detay = {
            type: "SES",
            channel: option.channel
        }
        if (option.type == "MESSAGE") detay = {
            type: "MESAJ",
            channel: option.channel
        }
        if (option.type == "TAGGED") detay = {
            type: "TAGLI",
            channel: option.user
        }
        if (option.type == "TAG_CHECK") detay = {
            type: "TAG SALAN İLE İLGİLENME",
            channel: option.user
        }
        if (option.type == "STAFF_CHECK") detay = {
            type: "YETKİ SALAN İLE İLGİLENME",
            channel: option.user
        }
        if (option.type == "STAFF") detay = {
            type: "YETKİLİ",
            user: option.user
        }
        if (option.type == "INVITE") detay = {
            type: "DAVET",
            user: option.user
        }
        if (option.type == "REGISTER") detay = {
            type: "KAYIT",
            user: option.user
        }
        if (option.type == "ROLE") detay = {
            type: "ROL DENETİM",
            role: option.role,
            channel: option.channel
        }
        if (option.type == "CEZA") detay = {
            type: "CEZA"
        }
        if (option.type == "MORE") detay = {
            type: "DİĞER"
        }
        if (option.type == "ETKINLIK") detay = {
            type: "ETKİNLİK BAŞLATMA"
        }
        if (option.type == "KONSER") detay = {
            type: "KONSER BAŞLATMA"
        }
        let totalPoint = 0;
        let respsQuery = {};
        for (let index = 0; index < roles.length; index++) {
            let sorumluluk = roles[index];
            let rol = this.guild.roles.cache.get(sorumluluk.role)
            if (!rol) continue;
            if (!this.roles.cache.has(rol.id)) continue;
            totalPoint += point;
            respsQuery[sorumluluk.role] = point;
            await Users.updateOne({ _id: this.id }, { $inc: { [`Responsibilitys.${sorumluluk.role}`]: point } })
            console.log(`[LEADERS] ${this.user.username} (ID: ${this.id}) earned ${point} points for responsibility role ${sorumluluk.role} (${rol.name})`);
            Data = await Users.findOne({ _id: this.id })
            let isimne = String(rol.name).toLocaleLowerCase();
            let uyarlama = '';
            let header = '';
            if (isimne.includes("lider")) {
                uyarlama = `Liderliğinde`
                header = `Lider`
            } else if (isimne.includes("sorumlu") || isimne.includes("sorumluluğu") || isimne.includes("sorum")) {
                uyarlama = `Sorumluluğunda`
                header = `Sorumluluk`
            } else {
                uyarlama = `Rolünde`
                header = `Lider/Sorumluluk`
            }
            let embed = new genEmbed()
                .setAuthor(`${this.displayName} ${header} Puan'ı Kazandı!`, this.user.displayAvatarURL({}))
                .setDescription(`
Bu İşlemden **${point.toFixed(2)} Puan** Kazandı. Toplamda ${rol} ${uyarlama} **${Data.Responsibilitys[rol.id].toFixed(2)} Puan** Kazandı.
Bu İşlem <t:${String(Date.now()).slice(0, 10)}:R> / <t:${String(Date.now()).slice(0, 10)}:F> Tarihinde Yapıldı.
Yapılan İşlem Türü İse "**${detay.type}**" Olarak Tespit Edildi.`).setFooter(this.guild.name, this.guild.iconURL({}))
            if (option.user) {
                let target = this.guild.members.cache.get(option.user)
                embed.addField(`İşlem Yapılan Kullanıcı`, `${target ? `${target} (\`${target.id}\`)` : `<@${option.user}> (\`Sunucudan Ayrılmış\`)`}`)
            }
            if (option.channel) {
                let target = this.guild.channels.cache.get(option.channel) || this.guild.channels.cache.get(option.channel.id)
                embed.addField(`İşlem Yapılan Kanal`, `${target ? `${target}` : `@deleted-channel`}`)
            }
            if (option.role) {
                let target = this.guild.roles.cache.get(option.role)
                embed.addField(`İşlem Yapılan Rol`, `${target ? `${target}` : `@deleted-roles`}`)
            }

            if (log) log.send({ embeds: [embed] })
        }
        if (totalPoint > 0) await client.Upstaffs.addPoint(this.id, totalPoint, "Sorumluluk", null, respsQuery)
    }
}

/**
 * 
 * @param {String} type 
 * @param {GuildMember} staff 
 * @param {String} reason 
 * @param {String} message 
 * @param {Date} duration 
 * @returns 
 */


GuildMember.prototype.addPunitives = async function (type, staff, reason = "Sebep belirtilmedi.", message, duration, muteFlood, rulesFlood, nofi = 1) {
    // ── ADIM 1: Tip dönüşümü ──
    if (type == 1) type = "Kalkmaz Yasaklama"
    if (type == 2) type = "Yasaklama"
    if (type == 3) type = "Cezalandırılma"
    if (type == 4) type = "Ses Susturulma"
    if (type == 5) type = "Metin Susturulma"
    if (type == 6) type = "Uyarılma"
    if (type == 7) type = "Teyit Yasaklı"
    if (type == 8) type = "Underworld"
    if (type == 9) type = "Streamer Cezalandırma"
    if (type == 10) type = "VK Cezalandırma"
    if (type == 11) type = "DC Cezalandırma"
    if (type == 12) type = "Etkinlik Cezalandırma"

    // ── ADIM 2: ROL/AKSİYON — ANINDA, fire-and-forget ──
    switch (type) {
        case "Metin Susturulma":
            if (this?.manageable && roller.muteRolü) this.roles.add(roller.muteRolü).catch(() => { });
            break;
        case "Ses Susturulma":
            if (this?.voice) this.voice.setMute(true).catch(() => { });
            break;
        case "Kalkmaz Yasaklama":
        case "Yasaklama":
            this.guild.members.ban(this.id, { reason: `(${reason})` }).catch(() => { });
            break;
        case "Streamer Cezalandırma":
            this.voice?.disconnect().catch(() => { });
            if (this?.manageable && roller.streamerCezalıRolü) this.roles.add(roller.streamerCezalıRolü).catch(() => { });
            break;
        case "VK Cezalandırma":
            this.voice?.disconnect().catch(() => { });
            if (this?.manageable && roller.vkCezalıRolü) this.roles.add(roller.vkCezalıRolü).catch(() => { });
            break;
        case "DC Cezalandırma":
            this.voice?.disconnect().catch(() => { });
            if (this?.manageable && roller.dcCezalıRolü) this.roles.add(roller.dcCezalıRolü).catch(() => { });
            break;
        case "Etkinlik Cezalandırma":
            this.voice?.disconnect().catch(() => { });
            if (this?.manageable && roller.etkinlikCezalıRolü) this.roles.add(roller.etkinlikCezalıRolü).catch(() => { });
            break;
        case "Cezalandırılma": {
            this.voice?.disconnect().catch(() => { });
            const punishRoleIds = [roller.jailRolü, roller.muteRolü, roller.şüpheliRolü, roller.underworldRolü].filter(Boolean);
            const _rolleri = this.roles.cache.filter(x => x.name !== "@everyone" && !punishRoleIds.includes(x.id)).map(x => x.id);
            if (_rolleri.length > 0) await leftRoles.updateOne({ _id: this.id }, { $set: { "_roles": _rolleri } }, { upsert: true }).catch(() => { });
            if (this?.manageable) this.setRoles(roller.jailRolü).catch(() => { });
            break;
        }
        case "Teyit Yasaklı": {
            this.voice?.disconnect().catch(() => { });
            const _rolleri = this.roles.cache.filter(x => x.name !== "@everyone").map(x => x.id);
            if (_rolleri.length > 0) leftRoles.updateOne({ _id: this.id }, { $set: { "_roles": _rolleri } }, { upsert: true }).catch(() => { });
            if (this) this.setRoles(roller.şüpheliRolü).catch(() => { });
            break;
        }
        case "Underworld": {
            this.voice?.disconnect().catch(() => { });
            const _rolleri = this.roles.cache.filter(x => x.name !== "@everyone").map(x => x.id);
            if (_rolleri.length > 0) leftRoles.updateOne({ _id: this.id }, { $set: { "_roles": _rolleri } }, { upsert: true }).catch(() => { });
            if (this) this.setRoles(roller.underworldRolü).catch(() => { });
            break;
        }
    }

    // ── ADIM 3: DB LOG KAYDI ──
    let cezano = await Punitives.countDocuments()
    cezano = cezano == 0 ? 1 : cezano + 1;

    let ceza;
    let islem;
    if (duration) {
        ceza = new Punitives({
            No: cezano,
            Member: this.id,
            Staff: staff.id,
            Type: type,
            Reason: reason,
            Duration: Date.now() + ms(duration),
            Date: Date.now()
        })
    } else {
        ceza = new Punitives({
            No: cezano,
            Member: this.id,
            Staff: staff.id,
            Type: type,
            Reason: reason,
            Date: Date.now()
        })
    }
    ceza.save().catch(e => console.error(e));

    // ── ADIM 3.5: RİSK SKORU SİSTEMİ (fire-and-forget) ──
    const _riskKey = {
        "Uyarılma": "warn", "Metin Susturulma": "mute", "Ses Susturulma": "voiceMute",
        "Cezalandırılma": "timeout", "Atılma": "kick", "Yasaklama": "ban", "Kalkmaz Yasaklama": "ban"
    }[type];
    if (_riskKey) require('../Functions/RiskScore.Helper').addRiskPoint(this, _riskKey, staff, reason).catch(() => { });

    // ── ADIM 4: LOG KANALI ──
    const logKanal = [
        { type: "Kalkmaz Yasaklama", channel: "forceban-log" },
        { type: "Yasaklama", channel: "ban-log" },
        { type: "Underworld", channel: "underworld-log" },
        { type: "Cezalandırılma", channel: "jail-log" },
        { type: "Ses Susturulma", channel: "sesmute-log" },
        { type: "Metin Susturulma", channel: "mute-log" },
        { type: "Uyarılma", channel: "uyarı-log" },
        { type: "Teyit Yasaklı", channel: "teyit-yasaklı-log" },
    ]
    const _findLogChannel = logKanal.find(x => x.type == type)
    if (_findLogChannel) {
        const findedChannel = message.guild.kanalBul(_findLogChannel.channel)
        if (findedChannel) findedChannel.send({ embeds: [new genEmbed().setFooter(`${ayarlar ? ayarlar.embedSettings ? ayarlar.embedSettings.Footer ? `${ayarlar.embedSettings.Footer}` : message.guild.name : message.guild.name : message.guild.name} • Ceza Numarası: #${cezano}`, this.user.avatarURL({})).setDescription(`${this.toString()} üyesine <t:${String(Date.now()).slice(0, 10)}:F> tarihinde ${duration ? `${moment.duration(ms(duration)).format('Y [Yıl,] M [Ay,] d [Gün,] h [Saat,] m [Dakika]')} boyunca` : ``} \`${reason}\` nedeniyle ${staff.toString()} tarafından "${type}" türünde ceza işlemi uygulandı.`)] }).catch(() => { });
    }

    // ── ADIM 5: KANAL BİLDİRİMİ (yetkili komutu) ──
    if (nofi == 1 && !muteFlood && !rulesFlood) await message.reply(`${type == "Metin Susturulma" ? message.guild.emojiGöster(emojiler.chatSusturuldu) : type == "Ses Susturulma" ? message.guild.emojiGöster(emojiler.sesSusturuldu) : type == "Yasaklama" ? message.guild.emojiGöster(emojiler.Yasaklandı) : type == "Cezalandırılma" ? message.guild.emojiGöster(emojiler.Cezalandırıldı) : type == "Kalkmaz Yasaklama" ? message.guild.emojiGöster(emojiler.Yasaklandı) : type == "Uyarılma" ? message.guild.emojiGöster(emojiler.Onay) : message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${this.toString()} isimli kullanıcıya "__${type}__" işlemi uygulandı. (\`Ceza Numarası: #${cezano}\`)`).then((a) => {
        setTimeout(() => { a.delete().catch(() => { }) }, 7500)
    }).catch(() => { })

    staff.Leaders("sorun", 1, { type: "CEZA", user: this.id })
    staff.Leaders("criminal", 1, { type: "CEZA", user: this.id })
    staff.Leaders("ceza", 1, { type: "CEZA", user: this.id })

    if (nofi == 0 && !muteFlood && !rulesFlood) {
        const userTag = this.user?.username || this.user?.tag || "Bilinmiyor";
        const onayEmoji = message.guild?.emojiGöster?.(emojiler?.Onay) || "✅";
        const embed = new genEmbed().setDescription(`${this.toString()} isimli üyeye **${reason}** sebebiyle ${duration ? `\`${moment.duration(ms(duration)).format('Y [Yıl,] M [Ay,] d [Gün,] h [Saat,] m [Dakika]')}\` boyunca` : ``} ${type == "Kalkmaz Yasaklama" ? "tamamiyle kalkmaz yasaklamaya tabi tutuldu." : type == "Yasaklama" ? "yasaklandı." : type == "Cezalandırılma" ? "cezalıya gönderildi." : type == "Ses Susturulma" ? "seste susturuldu." : type == "Metin Susturulma" ? "metin kanallarında susturuldu." : type == "Underworld" ? "Underworld'e gönderildi." : type == "Uyarılma" ? "uyarıldı." : `"${type}" türünde ceza-i işlem uygulandı.`} ${onayEmoji}`).setFooter(`${userTag} • Ceza Numarası: #${cezano} • ${type}`, this.user?.avatarURL({}) || null);
        if (type == "Underworld") embed.setImage("https://media1.tenor.com/m/YtfLrdlYnRgAAAAd/yikil-abd%C3%BClhami%CC%87d.gif");
        if (type == "Kalkmaz Yasaklama") embed.setImage("https://media1.tenor.com/m/WfcquLvv6O0AAAAd/mehmet-karahanli.gif");
        if (type == "Yasaklama") embed.setImage("https://media1.tenor.com/m/lF4FP0wTyuYAAAAd/ottoman-slap-payitaht-abdulhamid.gif");
        if (message.editReply) {
            await message.editReply({ embeds: [embed], components: [] }).catch(() => { });
        } else {
            await message.reply({ embeds: [embed] }).catch(() => { });
        }
    }

    // ── ADIM 6: KULLANICIYA DM — EN SON ──
    await this.send({
        content: `Sunucumuz da **${reason}** sebebi ile ${type == "Kalkmaz Yasaklama" ? "tamamiyle kalkmaz yasaklamaya tabi tutuldun." : type == "Yasaklama" ? "yasaklandın." : type == "Cezalandırılma" ? "cezalıya gönderildin." : type == "Ses Susturulma" ? "seste susturuldun." : type == "Metin Susturulma" ? "metin kanallarında susturuldun." : type == "Underworld" ? "Underworld'e gönderildin." : type == "Uyarılma" ? "uyarıldın." : `"${type}" türünde ceza-i işlem uygulandı.`} ${duration ? `Ceza bitiş tarihi \`${tarihsel(Date.now() + ms(duration))}\`. Eğer bu konu hakkında bir itirazın var ise üst yetkililerimize ulaşmaktan çekinme!` : "Eğer bu konu hakkında bir itirazın var ise üst yetkililerimize ulaşmaktan çekinme!"} (**Ceza Numarası**: \` #${cezano} \`)`
    }).catch(() => { })

    // ── ADIM 7: STAT GÜNCELLEMELERİ + İŞLEM KAYITLARI ──
    switch (type) {
        case "Kalkmaz Yasaklama": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Forceban": 1 } })
            islem = new Forcebans({ No: ceza.No, _id: this.id })
            return await islem.save(), this.cezaPuan(true);
        }
        case "Yasaklama": {
            return await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Ban": 1 } }), this.cezaPuan(true)
        }
        case "Atılma": {
            return await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Kick": 1 } });
        }
        case "Streamer Cezalandırma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Stream": 1 } })
            islem = new STREAM(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save();
        }
        case "VK Cezalandırma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Vk": 1 } })
            islem = new VK(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save();
        }
        case "Etkinlik Cezalandırma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Etkinlik": 1 } })
            islem = new ETKINLIK(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save();
        }
        case "DC Cezalandırma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Dc": 1 } })
            islem = new DC(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save();
        }
        case "Cezalandırılma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Jail": 1 } })
            islem = new Jails(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save(), this.cezaPuan(true);
        }
        case "Ses Susturulma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.VoiceMute": 1 } })
            islem = new Vmutes(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save(), this.cezaPuan(true, true);
        }
        case "Metin Susturulma": {
            await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Mutes": 1 } })
            islem = new Mutes(duration ? { No: ceza.No, _id: this.id, Duration: Date.now() + ms(duration) } : { No: ceza.No, _id: this.id })
            return await islem.save(), this.cezaPuan(true, true);
        }
        case "Teyit Yasaklı": {
            return this.cezaPuan(true)
        }
        case "Underworld": {
            return await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Underworld": 1 } }), this.cezaPuan(true)
        }
        case "Uyarılma": {
            return await Users.updateOne({ _id: staff.id }, { $inc: { "Uses.Warns": 1 } }), this.cezaPuan(true, true)
        }
    }
}



