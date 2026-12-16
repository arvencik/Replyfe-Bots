const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const USERS_COMPONENTS = require('../../../../Global/Databases/Schemas/Users.Components');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
/**
* @param {Client} client 
*/

module.exports = async (oldUser, newUser) => {

    let Row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId("onukap")
                .setLabel("İlgilen!")
                .setEmoji("support")
                .setStyle(ButtonStyle.Secondary)
        )

    const _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID })
    ayarlar = global.ayarlar = _findServer.Ayarlar
    roller = global.roller = _findServer.Ayarlar
    kanallar = global.kanallar = _findServer.Ayarlar
    let client = oldUser.client;
    let guild = client.guilds.cache.get(sistem.SERVER.ID);
    if (!guild) return;
    let user = guild.members.cache.get(oldUser.id);
    if (!user) return;
    let UserData = await Users.findOne({ _id: user.id });

    let embed = new genEmbed()
    if (oldUser.username == newUser.username || oldUser.bot || newUser.bot) return;

    // NOT: Badge (Primary Guild) kontrolü artık raw.js dosyasında yapılıyor
    // userUpdate eventi badge değişikliklerini görmediği için raw event kullanılıyor
    // Yasaklı tag kontrolü
    if ((ayarlar && ayarlar.yasakTaglar && ayarlar.yasakTaglar.some(tag => newUser.username.includes(tag) || newUser.discriminator.includes(tag))) && (roller.yasaklıTagRolü && !user.roles.cache.has(roller.yasaklıTagRolü))) {
        // Muafiyet kontrolü
        const muafRoller = ayarlar.yasaklıGuildMuafRoller || [];
        const muafKullanicilar = ayarlar.yasaklıGuildMuafKullanicilar || [];
        if (muafKullanicilar.includes(user.id) || muafRoller.some(r => user.roles.cache.has(r))) return;

        let success = false;
        await user.setRoles(roller.yasaklıTagRolü)
            .then(() => { success = true; })
            .catch((err) => {
                success = false;
                console.error(`[YASAKLI_TAG] Rol verme başarısız: ${user.id}`, err.message);
            });

        if (!success) return;

        user.send(`**${user.guild.name}** sunucumuzun yasaklı taglarından birini kullanıcı adına aldığın için jaile atıldın! Tagı geri bıraktığında jailden çıkacaksın.`).catch(() => { });
        let kanalYasak = guild.kanalBul("yasaklı-tag-log")
        if (kanalYasak) kanalYasak.send({ embeds: [embed.setDescription(`${user} adlı üye ismine <t:${String(Date.now()).slice(0, 10)}:R> yasaklı tag aldığı için jaile atıldı.`)] }).catch(() => { });
        return;
    };
    if ((ayarlar && ayarlar.yasakTaglar && !ayarlar.yasakTaglar.some(tag => newUser.username.includes(tag) || newUser.discriminator.includes(tag))) && (roller.yasaklıTagRolü && user.roles.cache.has(roller.yasaklıTagRolü))) {
        // Yasaklı guild badge kontrolü - guild badge ile yasaklıysa rolü kaldırma
        if (ayarlar.guildtag && ayarlar.yasaklıguildid && ayarlar.yasaklıguildid.length > 0) {
            try {
                const memberData = await client.rest.get(`/guilds/${guild.id}/members/${user.id}`);
                const primaryGuildData = memberData?.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? null;
                const isIdentityActive = identityEnabled === true;
                if (isIdentityActive && primaryGuildId && ayarlar.yasaklıguildid.includes(primaryGuildId)) {
                    // Guild badge hâlâ yasaklı, rolü kaldırma
                    return;
                }
            } catch (err) { }
        }

        user.send(`**${user.guild.name}** sunucumuzun yasaklı taglarından birine sahip olduğun için cezalıdaydın ve şimdi bu yasaklı tagı çıkardığın için cezalıdan çıkarıldın!`).catch();
        let yasakKanal = guild.kanalBul("yasaklı-tag-log")
        if (yasakKanal) yasakKanal.send({ embeds: [embed.setDescription(`${user} adlı üye ismine <t:${String(Date.now()).slice(0, 10)}:R> yasaklı tagı çıkarttığı için cezalıdan çıkartıldı!`).setColor("Green")] })
        if (!ayarlar.taglıalım && UserData && UserData.Name && UserData.Names && UserData.Gender) {
            // Tagsızsistem kontrolü
            let namePrefix = "";
            if (ayarlar.type && ayarlar.tag && user.user.username.includes(ayarlar.tag)) {
                namePrefix = ayarlar.tag + " ";
            } else if (ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                namePrefix = ayarlar.tagsiz + " ";
            } else if (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                namePrefix = ayarlar.tagsiz + " ";
            }
            if (user && user.manageable) await user.setNickname(`${namePrefix}${UserData.Name}`)
            if (UserData.Gender == "Erkek") await user.setRoles(roller.erkekRolleri)
            if (UserData.Gender == "Kadın") await user.setRoles(roller.kadınRolleri)
            if (UserData.Gender == "Kayıtsız") user.setRoles(roller.kayıtsızRolleri)
        } else {
            let namePrefix = "";
            if (ayarlar.type && ayarlar.tag && user.user.username.includes(ayarlar.tag)) {
                namePrefix = ayarlar.tag + " ";
            } else if (ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                namePrefix = ayarlar.tagsiz + " ";
            } else if (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                namePrefix = ayarlar.tagsiz + " ";
            }

            let success = false;
            if (user && user.manageable) await user.setNickname(`${namePrefix}Kayıtsız`).catch(() => { });
            await user.setRoles(roller.kayıtsızRolleri)
                .then(() => { success = true; })
                .catch((err) => {
                    success = false;
                    console.error(`[YASAKLI_TAG] Kayıtsız rolü verme başarısız: ${user.id}`, err.message);
                });

            if (!success) return;
        }

    };


    if ((ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(tag => newUser.username.includes(tag))) {
        let data = await Users.findOne({ _id: user.id })
        if (data && data.Staff) {
            user.removeStaff()
            let yetkiliRol = guild.roles.cache.get(roller.altilkyetki);
            await user.roles.remove(user.roles.cache.filter(rol => yetkiliRol.position <= rol.position && rol.id != roller.boosterRolü)).catch(err => { });
        }
    }


    if (ayarlar.type && newUser.username.includes(ayarlar.tag) && !user.roles.cache.has(roller.tagRolü)) {
        let addTagLog = guild.kanalBul("tag-log")
        if (addTagLog) addTagLog.send({
            embeds: [embed.setDescription(`${user} üyesi ismine **\` ${ayarlar.tag} \`** sembolünü <t:${String(Date.now()).slice(0, 10)}:R> aldı ve <@&${roller.tagRolü}> ailemize katıldı!
\nSon kazanılan taglıdan sonra anlık taglı sayımız **${user.guild.members.cache.filter(x => x.roles.cache.has(roller.tagRolü)).size}** üye oldu.`).setColor("Green")]
        });

        // İsim düzenleme
        if (user.manageable) {
            if (ayarlar.tag) {
                // Tag simgesi varsa tag ekle
                let currentName = user.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                let yeniNick = `${ayarlar.tag} ${cleanName}`;
                yeniNick = yeniNick.replace(/\s{2,}/g, ' ').trim();
                if (user.displayName !== yeniNick) {
                    try {
                        await user.setNickname(yeniNick);
                    } catch (err) {
                        console.error(`[TAG NICKNAME] Nickname değiştirilemedi:`, err);
                    }
                }
            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                let currentName = user.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
                let yeniNick = `${ayarlar.tagsiz} ${cleanName}`;
                yeniNick = yeniNick.replace(/\s{2,}/g, ' ').trim();
                if (user.displayName !== yeniNick) {
                    try {
                        await user.setNickname(yeniNick);
                    } catch (err) {
                        console.error(`[TAG NICKNAME] Nickname değiştirilemedi:`, err);
                    }
                }
            }
        }
        if (roller.jailRolü && user.roles.cache.has(roller.jailRolü)) return;
        if (roller.yasaklıTagRolü && user.roles.cache.has(roller.yasaklıTagRolü)) return;
        if (roller.underworldRolü && user.roles.cache.has(roller.underworldRolü)) return;
        await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { [`Caches.lastTagged`]: user.id } }, { upsert: true })
        user.roles.add(roller.tagRolü).catch();

    } else if (ayarlar.type && !newUser.username.includes(ayarlar.tag) && user.roles.cache.has(roller.tagRolü)) {
        // Eğer guildtag açıksa ve kullanıcının badge'i varsa, rol alma işlemini yapma
        if (ayarlar.guildtag) {
            try {
                const memberData = await client.rest.get(`/guilds/${guild.id}/members/${user.id}`);
                const primaryGuildData = memberData.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? false;
                const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

                if (hasPrimaryGuild) {
                    // Badge var, rol alınmayacak ve isim değiştirilmeyecek
                    return; // Badge var, hiçbir işlem yapılmayacak
                }
            } catch (err) {
                // Hata durumunda devam et
            }
        }

        let removeTagLog = guild.kanalBul("tag-log")
        if (removeTagLog) removeTagLog.send({
            embeds: [
                embed.setDescription(`${user} üyesi isminden **\` ${ayarlar.tag} \`** sembolünü <t:${String(Date.now()).slice(0, 10)}:R> kaldırdı ve <@&${roller.tagRolü}> ailemizden ayrıldı!
Anlık olarak üzerinden <@&${roller.altilkyetki}> üzerinde ki tüm roller kaldırıldı.

Son çıkartılan taglıdan sonra **${user.guild.members.cache.filter(x => x.roles.cache.has(roller.tagRolü)).size}** taglı kaldı.`).setColor("Red")],
            components: [
                Row
            ]
        })

        // Sadece başındaki tag/taglı sembolünü tagsiz ile değiştir, fazlasını temizle
        if (user && user.manageable) {
            if (ayarlar.tag && ayarlar.tagsiz) {
                // Tag simgesi varsa tagsız ekle
                let currentName = user.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                let newName = `${ayarlar.tagsiz} ${cleanName}`;
                newName = newName.replace(/\s{2,}/g, ' ').trim();
                if (user.displayName !== newName) {
                    await user.setNickname(newName);
                }
            } else if (!ayarlar.tag && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                let currentName = user.displayName;
                let cleanName = currentName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
                let newName = `${ayarlar.tagsiz} ${cleanName}`;
                newName = newName.replace(/\s{2,}/g, ' ').trim();
                if (user.displayName !== newName) {
                    await user.setNickname(newName);
                }
            }
        }

        if (roller.jailRolü && user.roles.cache.has(roller.jailRolü)) return;
        if (roller.yasaklıTagRolü && user.roles.cache.has(roller.yasaklıTagRolü)) return;
        if (roller.underworldRolü && user.roles.cache.has(roller.underworldRolü)) return;
        user.removeTagged()
        if (ayarlar.yetkiliTaglıAlım === true) {
            user.removeStaff()
            if (ayarlar.taglıalım && !user.roles.cache.has(roller.boosterRolü)) {
                await user.voice.disconnect().catch(err => { })
                return await user.setRoles(roller.kayıtsızRolleri)
            }
            let tagRol = guild.roles.cache.get(roller.tagRolü);
            await user.roles.remove(user.roles.cache.filter(rol => tagRol.position <= rol.position && rol.id != roller.boosterRolü)).catch(err => { });
        }

    }
}

module.exports.config = {
    Event: "userUpdate",
    eventGuildMemberRemove: async (member) => {
        if (!member || !member.guild) return;
        let guild = member.guild;
        const _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID });
        if (!_findServer) return;
        let ayarlar = _findServer.Ayarlar;
        let roller = _findServer.Ayarlar;

        if (ayarlar && ayarlar.tag && member.user.username.includes(ayarlar.tag)) {
            let removeTagLog = guild.kanalBul("tag-log");
            if (removeTagLog) {
                let Row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId("onukap")
                            .setLabel("İlgilen!")
                            .setEmoji("support")
                            .setStyle(ButtonStyle.Secondary)
                    );

                let embed = new genEmbed()
                    .setDescription(`${member} üyesi sunucudan ayrıldı ve <@&${roller.tagRolü}> ailemizden ayrıldı!
Anlık olarak sunucuda bulunan taglı sayımız: **${guild.members.cache.filter(x => x.roles.cache.has(roller.tagRolü)).size}**`)
                    .setColor("Red");

                removeTagLog.send({
                    embeds: [embed],
                    components: [Row]
                });
            }
        }
    }
};