// Database(s)
const { ChannelType, PermissionsBitField } = require('discord.js');

const GUILD_ROLES    = require("../Databases/Schemas/Guards/Backup/Guild.Roles");
const GUILD_CATEGORY = require("../Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const GUILD_TEXT     = require("../Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const GUILD_VOICE    = require("../Databases/Schemas/Guards/Backup/Guild.Voice.Channels");
const GuildSnapshot  = require("../Databases/Schemas/Guards/Backup/Guild.Snapshot");

const sistem = require('../Settings/_system.json');

// Maksimum saklanacak snapshot sayısı
const MAX_SNAPSHOTS = 30;

class guildBackup {

    static async guildChannels() {
        const guild = client.guilds.cache.get(sistem.SERVER.ID)
        if (guild) {
            const channels = []
            await guild.channels.cache.forEach(ch => {
                channels.push(ch)
            })
            for (let index = 0; index < channels.length; index++) {
                const channel = channels[index];
                let ChannelPermissions = []
                if(channel.permissionOverwrites) channel.permissionOverwrites.cache.forEach(perm => {
                    ChannelPermissions.push({ id: perm.id, type: perm.type, allow: "" + perm.allow, deny: "" + perm.deny })
                });
                if ((channel.type === ChannelType.GuildText) || (channel.type === ChannelType.GuildAnnouncement)) {
                    try {
                        const kanalYedek = await GUILD_TEXT.findOne({ channelID: channel.id });
                        if (!kanalYedek) {
                            await new GUILD_TEXT({
                                channelID: channel.id,
                                name: channel.name,
                                nsfw: channel.nsfw,
                                parentID: channel.parentId,
                                position: channel.position,
                                rateLimit: channel.rateLimitPerUser,
                                overwrites: ChannelPermissions,
                            }).save();
                        } else {
                            kanalYedek.name = channel.name;
                            kanalYedek.nsfw = channel.nsfw;
                            kanalYedek.parentID = channel.parentId;
                            kanalYedek.position = channel.position;
                            kanalYedek.rateLimit = channel.rateLimitPerUser;
                            kanalYedek.overwrites = ChannelPermissions;
                            await kanalYedek.save();
                        }
                    } catch (err) {}
                }
                if (channel.type === ChannelType.GuildVoice) {
                    try {
                        const kanalYedek = await GUILD_VOICE.findOne({ channelID: channel.id });
                        if (!kanalYedek) {
                            await new GUILD_VOICE({
                                channelID: channel.id,
                                name: channel.name,
                                bitrate: channel.bitrate,
                                parentID: channel.parentId,
                                position: channel.position,
                                userLimit: channel.userLimit ? channel.userLimit : 0,
                                overwrites: ChannelPermissions,
                            }).save();
                        } else {
                            kanalYedek.name = channel.name;
                            kanalYedek.bitrate = channel.bitrate;
                            kanalYedek.parentID = channel.parentId;
                            kanalYedek.position = channel.position;
                            kanalYedek.userLimit = channel.userLimit ? channel.userLimit : 0;
                            kanalYedek.overwrites = ChannelPermissions;
                            await kanalYedek.save();
                        }
                    } catch (err) {}
                }
                if (channel.type === ChannelType.GuildCategory) {
                    try {
                        const kanalYedek = await GUILD_CATEGORY.findOne({ channelID: channel.id });
                        if (!kanalYedek) {
                            await new GUILD_CATEGORY({
                                channelID: channel.id,
                                name: channel.name,
                                position: channel.position,
                                overwrites: ChannelPermissions,
                            }).save();
                        } else {
                            kanalYedek.name = channel.name;
                            kanalYedek.position = channel.position;
                            kanalYedek.overwrites = ChannelPermissions;
                            await kanalYedek.save();
                        }
                    } catch (err) {}
                }
            }
            await client.logger.log(`${tarihsel(Date.now())} tarihinde Kanal güncelleme işlemleri tamamlandı.`, "backup");
        }
    }

    static async guildRoles() {
        const guild = client.guilds.cache.get(sistem.SERVER.ID);
        const roles = [] 
        await guild.roles.cache.filter(r => r.name !== "@everyone").forEach(rol => {
            roles.push(rol)
        })
        
        for (let index = 0; index < roles.length; index++) {
            const role = roles[index];
            let Overwrites = [];
            await guild.channels.cache.filter(channel => channel.permissionOverwrites && channel.permissionOverwrites.cache.has(role.id)).forEach(channel => {
                let channelPerm = channel.permissionOverwrites.cache.get(role.id);
                let perms = { id: channel.id, allow: channelPerm.allow.toArray(), deny: channelPerm.deny.toArray() };
                Overwrites.push(perms);
            });
            try {
                const data = await GUILD_ROLES.findOne({ roleID: role.id });
                if (!data) {
                    let newData;
                    if (role.icon) {
                        newData = new GUILD_ROLES({
                            roleID: role.id,
                            name: role.name,
                            color: role.hexColor,
                            hoist: role.hoist,
                            position: role.position,
                            icon: role.iconURL({ format: 'png' }),
                            permissions: role.permissions.bitfield,
                            mentionable: role.mentionable,
                            date: Date.now(),
                            members: role.members.map(m => m.id),
                            channelOverwrites: Overwrites
                        });
                    } else {
                        newData = new GUILD_ROLES({
                            roleID: role.id,
                            name: role.name,
                            color: role.hexColor,
                            hoist: role.hoist,
                            position: role.position,
                            permissions: role.permissions.bitfield,
                            mentionable: role.mentionable,
                            date: Date.now(),
                            members: role.members.map(m => m.id),
                            channelOverwrites: Overwrites
                        });
                    }
                    await newData.save();
                } else {
                    data.name = role.name;
                    data.color = role.hexColor;
                    data.hoist = role.hoist;
                    data.icon = role.iconURL({ format: 'png' });
                    data.position = role.position;
                    data.permissions = role.permissions.bitfield;
                    data.mentionable = role.mentionable;
                    data.date = Date.now();
                    data.members = role.members.map(m => m.id);
                    data.channelOverwrites = Overwrites;
                    await data.save();
                }
            } catch (err) {}
        }
        const allRoles = await GUILD_ROLES.find({}).catch(() => []);
        for (const r of allRoles.filter(r => !guild.roles.cache.has(r.roleID) && Date.now() - r.date > 1000 * 60 * 60 * 24 * 3)) {
            await r.deleteOne().catch(() => {});
        }
        await client.logger.log(`${tarihsel(Date.now())} tarihinde Rol güncelleme işlemleri tamamlandı.`, "backup");
    };

    /**
     * Anlık bir sunucu snapshot'ı alır ve MongoDB'ye kaydeder.
     * @param {'auto'|'manual'} label
     * @param {string|null} createdBy  - Manuel kayıtta kullanıcı ID'si
     */
    static async takeSnapshot(label = 'auto', createdBy = null) {
        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return null;

        // Ayarlardan erkek/kadın rol ID'lerini al
        const _roller = global.roller || global._roles || global.ayarlar || {};
        const erkekRolIDs  = Array.isArray(_roller.erkekRolleri)  ? _roller.erkekRolleri  : [];
        const kadinRolIDs  = Array.isArray(_roller.kadınRolleri)  ? _roller.kadınRolleri  : [];

        // Üye listesini çek
        let allMembers;
        try {
            allMembers = await guild.members.fetch();
        } catch { allMembers = guild.members.cache; }

        const erkekMembers = [];
        const kadinMembers = [];
        allMembers.forEach(member => {
            if (member.user.bot) return;
            const memberRoles = member.roles.cache.map(r => r.id);
            if (erkekRolIDs.some(rid => member.roles.cache.has(rid))) {
                erkekMembers.push({ id: member.id, username: member.user.username, roles: memberRoles });
            }
            if (kadinRolIDs.some(rid => member.roles.cache.has(rid))) {
                kadinMembers.push({ id: member.id, username: member.user.username, roles: memberRoles });
            }
        });

        // Rolleri topla
        const roles = [];
        guild.roles.cache.filter(r => r.name !== '@everyone').forEach(role => {
            const channelOverwrites = [];
            guild.channels.cache.forEach(ch => {
                if (ch.permissionOverwrites?.cache.has(role.id)) {
                    const p = ch.permissionOverwrites.cache.get(role.id);
                    channelOverwrites.push({ id: ch.id, allow: p.allow.toArray(), deny: p.deny.toArray() });
                }
            });
            roles.push({
                roleID: role.id,
                name: role.name,
                color: role.hexColor,
                hoist: role.hoist,
                position: role.position,
                permissions: String(role.permissions.bitfield),
                mentionable: role.mentionable,
                icon: role.iconURL?.({ extension: 'png' }) || null,
                members: role.members.map(m => m.id),
                channelOverwrites,
            });
        });

        // Kanalları topla
        const categories = [], textChannels = [], voiceChannels = [];
        guild.channels.cache.forEach(ch => {
            const overwrites = [];
            ch.permissionOverwrites?.cache.forEach(p => {
                overwrites.push({ id: p.id, type: p.type, allow: String(p.allow), deny: String(p.deny) });
            });

            if (ch.type === ChannelType.GuildCategory) {
                categories.push({ channelID: ch.id, name: ch.name, position: ch.position, overwrites });
            } else if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) {
                textChannels.push({ channelID: ch.id, name: ch.name, nsfw: ch.nsfw, parentID: ch.parentId, position: ch.position, rateLimit: ch.rateLimitPerUser, overwrites });
            } else if (ch.type === ChannelType.GuildVoice) {
                voiceChannels.push({ channelID: ch.id, name: ch.name, bitrate: ch.bitrate, parentID: ch.parentId, position: ch.position, userLimit: ch.userLimit || 0, overwrites });
            }
        });

        const snapshotId = `${label}-${Date.now()}`;
        const snap = new GuildSnapshot({
            snapshotId,
            label,
            createdBy,
            date: Date.now(),
            erkekMembers,
            kadinMembers,
            roles,
            categories,
            textChannels,
            voiceChannels,
        });

        await snap.save();

        // Eski snapshot'ları temizle (MAX_SNAPSHOTS aşılırsa)
        const total = await GuildSnapshot.countDocuments();
        if (total > MAX_SNAPSHOTS) {
            const oldest = await GuildSnapshot.find().sort({ date: 1 }).limit(total - MAX_SNAPSHOTS);
            for (const s of oldest) await s.deleteOne().catch(() => {});
        }

        client?.logger?.log(`[SNAPSHOT] ${label === 'auto' ? 'Otomatik' : 'Manuel'} yedek alındı. ID: ${snapshotId}`, 'backup');
        return snap;
    }

    /**
     * Mevcut snapshot listesini döner (yeniden eskiye)
     */
    static async listSnapshots() {
        return GuildSnapshot.find().sort({ date: -1 }).select('snapshotId label createdBy date erkekMembers kadinMembers roles categories textChannels voiceChannels').lean();
    }

    /**
     * Belirli bir snapshot'tan rolleri geri yükler
     */
    static async restoreRoles(snapshotId) {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return { success: false, error: 'Snapshot bulunamadı.' };

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

        let restored = 0, errors = 0, created = 0, updated = 0, remapped = 0;
        const roleIdMap = new Map();
        const remapPairs = [];
        const roles = Array.isArray(snap.roles) ? [...snap.roles].sort((a, b) => (a.position || 0) - (b.position || 0)) : [];

        for (const roleData of roles) {
            try {
                let targetRole = guild.roles.cache.get(roleData.roleID);
                if (targetRole) {
                    await targetRole.edit({
                        name: roleData.name,
                        color: roleData.color || null,
                        hoist: roleData.hoist,
                        permissions: BigInt(roleData.permissions || '0'),
                        mentionable: roleData.mentionable,
                    }).catch(() => {});
                    updated++;
                } else {
                    targetRole = await guild.roles.create({
                        name: roleData.name,
                        color: roleData.color || null,
                        hoist: roleData.hoist,
                        permissions: BigInt(roleData.permissions || '0'),
                        mentionable: roleData.mentionable,
                        reason: `Snapshot geri yükleme (${snapshotId})`,
                    }).catch(() => null);
                    if (!targetRole) throw new Error('role_create_failed');
                    created++;
                }

                roleIdMap.set(roleData.roleID, targetRole.id);
                if (roleData.roleID !== targetRole.id) {
                    remapPairs.push([roleData.roleID, targetRole.id]);
                }

                if (typeof roleData.position === 'number') {
                    await targetRole.setPosition(roleData.position).catch(() => {});
                }

                if (Array.isArray(roleData.members) && roleData.members.length > 0) {
                    for (const memberId of roleData.members) {
                        const member = guild.members.cache.get(memberId) || await guild.members.fetch(memberId).catch(() => null);
                        if (member && !member.roles.cache.has(targetRole.id)) {
                            await member.roles.add(targetRole.id).catch(() => {});
                        }
                    }
                }

                restored++;
            } catch { errors++; }
        }

        // Kanal overwrite'ları için rol eşlemelerini uygula
        for (const roleData of roles) {
            try {
                const mappedRoleId = roleIdMap.get(roleData.roleID) || roleData.roleID;
                const channelOverwrites = Array.isArray(roleData.channelOverwrites) ? roleData.channelOverwrites : [];
                for (const perm of channelOverwrites) {
                    const channel = guild.channels.cache.get(perm.id);
                    if (!channel) continue;

                    let newPerm = {};
                    (perm.allow || []).forEach(p => { newPerm[p] = true; });
                    (perm.deny || []).forEach(p => { newPerm[p] = false; });
                    await channel.permissionOverwrites.create(mappedRoleId, newPerm).catch(() => {});
                }
            } catch {}
        }

        // Setup/ayar eşleme güncellemesi
        if (client?.queryManage) {
            for (const [oldId, newId] of remapPairs) {
                try {
                    await client.queryManage(oldId, newId);
                    remapped++;
                } catch {}
            }
        }

        return { success: true, restored, errors, created, updated, remapped };
    }

    /**
     * Snapshot ile sunucunun mevcut durumunu karşılaştırır (diff)
     */
    static async diffSnapshot(snapshotId) {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return null;

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return null;

        // --- Rol diff ---
        const snapRoles = Array.isArray(snap.roles) ? snap.roles : [];
        const missingRoles = [];   // snapshot'ta var, sunucuda yok
        const extraRoles = [];     // sunucuda var, snapshot'ta yok
        const changedRoles = [];   // ikisinde de var ama farklı
        const snapRoleIds = new Set(snapRoles.map(r => r.roleID));

        for (const sr of snapRoles) {
            const gr = guild.roles.cache.get(sr.roleID);
            if (!gr) {
                missingRoles.push({ id: sr.roleID, name: sr.name });
                continue;
            }
            const diffs = [];
            if (gr.name !== sr.name) diffs.push(`isim: ${sr.name} → ${gr.name}`);
            if (gr.hexColor !== sr.color) diffs.push(`renk: ${sr.color} → ${gr.hexColor}`);
            if (gr.hoist !== sr.hoist) diffs.push(`hoist: ${sr.hoist} → ${gr.hoist}`);
            if (String(gr.permissions.bitfield) !== String(sr.permissions)) diffs.push('izinler değişmiş');
            if (diffs.length) changedRoles.push({ id: sr.roleID, name: sr.name, changes: diffs });
        }

        guild.roles.cache.filter(r => r.name !== '@everyone' && !snapRoleIds.has(r.id)).forEach(r => {
            extraRoles.push({ id: r.id, name: r.name });
        });

        // --- Kanal diff ---
        const snapChannels = [
            ...(snap.categories || []).map(c => ({ ...c, type: 'kategori' })),
            ...(snap.textChannels || []).map(c => ({ ...c, type: 'yazı' })),
            ...(snap.voiceChannels || []).map(c => ({ ...c, type: 'ses' })),
        ];
        const missingChannels = [];   // snapshot'ta var, sunucuda yok
        const extraChannels = [];     // sunucuda var, snapshot'ta yok
        const changedChannels = [];   // farklılıklar
        const snapChIds = new Set(snapChannels.map(c => c.channelID));

        for (const sc of snapChannels) {
            const gc = guild.channels.cache.get(sc.channelID);
            if (!gc) {
                missingChannels.push({ id: sc.channelID, name: sc.name, type: sc.type });
                continue;
            }
            const diffs = [];
            if (gc.name !== sc.name) diffs.push(`isim: ${sc.name} → ${gc.name}`);
            if (diffs.length) changedChannels.push({ id: sc.channelID, name: sc.name, type: sc.type, changes: diffs });
        }

        guild.channels.cache.forEach(ch => {
            if (snapChIds.has(ch.id)) return;
            let type = 'bilinmeyen';
            if (ch.type === ChannelType.GuildCategory) type = 'kategori';
            else if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) type = 'yazı';
            else if (ch.type === ChannelType.GuildVoice) type = 'ses';
            else return;
            extraChannels.push({ id: ch.id, name: ch.name, type });
        });

        // --- Üye diff ---
        const snapMemberRoles = new Map(); // memberId -> Set<roleId>
        for (const sr of snapRoles) {
            for (const mid of (sr.members || [])) {
                if (!snapMemberRoles.has(mid)) snapMemberRoles.set(mid, new Set());
                snapMemberRoles.get(mid).add(sr.roleID);
            }
        }
        let memberRoleDiffs = 0;
        for (const [mid, snapSet] of snapMemberRoles) {
            const member = guild.members.cache.get(mid);
            if (!member) { memberRoleDiffs++; continue; }
            for (const rid of snapSet) {
                const mappedId = guild.roles.cache.has(rid) ? rid : null;
                if (mappedId && !member.roles.cache.has(mappedId)) memberRoleDiffs++;
            }
        }

        return {
            roles: { missing: missingRoles, extra: extraRoles, changed: changedRoles },
            channels: { missing: missingChannels, extra: extraChannels, changed: changedChannels },
            memberRoleDiffs,
        };
    }

    /**
     * Restore önizleme (dry-run) — gerçek değişiklik yapmaz, sadece ne yapılacağını döner
     */
    static async previewRestore(snapshotId, mode = 'all') {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return null;

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return null;

        const preview = { roles: null, channels: null };

        if (mode === 'roles' || mode === 'all') {
            const snapRoles = Array.isArray(snap.roles) ? snap.roles : [];
            let toCreate = 0, toUpdate = 0, toRemap = 0, memberReassign = 0, upToDate = 0;
            for (const sr of snapRoles) {
                const gr = guild.roles.cache.get(sr.roleID);
                if (gr) {
                    const nameChanged = gr.name !== sr.name;
                    const colorChanged = gr.hexColor !== sr.color;
                    const permChanged = gr.permissions.bitfield.toString() !== sr.permissions;
                    if (nameChanged || colorChanged || permChanged) toUpdate++;
                    else upToDate++;
                } else { toCreate++; toRemap++; }
                for (const mid of (sr.members || [])) {
                    const m = guild.members.cache.get(mid);
                    if (m && gr && !m.roles.cache.has(gr.id)) memberReassign++;
                    else if (!gr) memberReassign++;
                }
            }
            preview.roles = { toCreate, toUpdate, toRemap, memberReassign, upToDate, total: snapRoles.length };
        }

        if (mode === 'channels' || mode === 'all') {
            const allCh = [
                ...(snap.categories || []),
                ...(snap.textChannels || []),
                ...(snap.voiceChannels || []),
            ];
            let toCreate = 0, toUpdate = 0, toRemap = 0, upToDate = 0;
            for (const ch of allCh) {
                const gc = guild.channels.cache.get(ch.channelID);
                if (gc) {
                    const nameChanged = gc.name !== ch.name;
                    if (nameChanged) toUpdate++;
                    else upToDate++;
                } else { toCreate++; toRemap++; }
            }
            preview.channels = { toCreate, toUpdate, toRemap, upToDate, total: allCh.length };
        }

        return preview;
    }

    /**
     * Seçili rolleri geri yükler (cherry-pick)
     * @param {string} snapshotId
     * @param {string[]} roleIds - geri yüklenecek rol ID listesi
     */
    static async restoreSelectedRoles(snapshotId, roleIds) {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return { success: false, error: 'Snapshot bulunamadı.' };

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

        const selectedSet = new Set(roleIds);
        const roles = (snap.roles || []).filter(r => selectedSet.has(r.roleID))
            .sort((a, b) => (a.position || 0) - (b.position || 0));

        let restored = 0, errors = 0, created = 0, updated = 0, remapped = 0;
        const roleIdMap = new Map();
        const remapPairs = [];

        for (const roleData of roles) {
            try {
                let targetRole = guild.roles.cache.get(roleData.roleID);
                if (targetRole) {
                    await targetRole.edit({
                        name: roleData.name,
                        color: roleData.color || null,
                        hoist: roleData.hoist,
                        permissions: BigInt(roleData.permissions || '0'),
                        mentionable: roleData.mentionable,
                    }).catch(() => {});
                    updated++;
                } else {
                    targetRole = await guild.roles.create({
                        name: roleData.name,
                        color: roleData.color || null,
                        hoist: roleData.hoist,
                        permissions: BigInt(roleData.permissions || '0'),
                        mentionable: roleData.mentionable,
                        reason: `Cherry-pick restore (${snapshotId})`,
                    }).catch(() => null);
                    if (!targetRole) throw new Error('role_create_failed');
                    created++;
                }

                roleIdMap.set(roleData.roleID, targetRole.id);
                if (roleData.roleID !== targetRole.id) remapPairs.push([roleData.roleID, targetRole.id]);

                if (typeof roleData.position === 'number') {
                    await targetRole.setPosition(roleData.position).catch(() => {});
                }

                if (Array.isArray(roleData.members)) {
                    for (const mid of roleData.members) {
                        const member = guild.members.cache.get(mid) || await guild.members.fetch(mid).catch(() => null);
                        if (member && !member.roles.cache.has(targetRole.id)) {
                            await member.roles.add(targetRole.id).catch(() => {});
                        }
                    }
                }

                restored++;
            } catch { errors++; }
        }

        if (client?.queryManage) {
            for (const [oldId, newId] of remapPairs) {
                try { await client.queryManage(oldId, newId); remapped++; } catch {}
            }
        }

        return { success: true, restored, errors, created, updated, remapped };
    }

    /**
     * Seçili kanalları geri yükler (cherry-pick)
     * @param {string} snapshotId
     * @param {string[]} channelIds - geri yüklenecek kanal ID listesi
     */
    static async restoreSelectedChannels(snapshotId, channelIds) {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return { success: false, error: 'Snapshot bulunamadı.' };

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

        const selectedSet = new Set(channelIds);
        const channelIdMap = new Map();
        const remapPairs = [];
        let restored = 0, errors = 0, created = 0, updated = 0, remapped = 0;

        // Role ID eşleme
        const roleIdMap = new Map();
        for (const r of (snap.roles || [])) {
            if (guild.roles.cache.has(r.roleID)) { roleIdMap.set(r.roleID, r.roleID); continue; }
            const matched = guild.roles.cache.find(gr => gr.name === r.name);
            if (matched) roleIdMap.set(r.roleID, matched.id);
        }

        const restoreOne = async (chData, type) => {
            let targetChannel = guild.channels.cache.get(chData.channelID);
            let targetParent = chData.parentID ? (channelIdMap.get(chData.parentID) || chData.parentID) : null;

            if (targetChannel) {
                const editData = { name: chData.name, position: chData.position, parent: targetParent };
                if (type === ChannelType.GuildText || type === ChannelType.GuildAnnouncement) {
                    editData.nsfw = !!chData.nsfw; editData.rateLimitPerUser = chData.rateLimit || 0;
                }
                if (type === ChannelType.GuildVoice) {
                    editData.bitrate = chData.bitrate; editData.userLimit = chData.userLimit || 0;
                }
                await targetChannel.edit(editData).catch(() => {});
                updated++;
            } else {
                const createData = { name: chData.name, type, position: chData.position, parent: targetParent, reason: `Cherry-pick restore (${snapshotId})` };
                if (type === ChannelType.GuildText || type === ChannelType.GuildAnnouncement) {
                    createData.nsfw = !!chData.nsfw; createData.rateLimitPerUser = chData.rateLimit || 0;
                }
                if (type === ChannelType.GuildVoice) {
                    createData.bitrate = chData.bitrate; createData.userLimit = chData.userLimit || 0;
                }
                targetChannel = await guild.channels.create(createData).catch(() => null);
                if (!targetChannel) throw new Error('channel_create_failed');
                created++;
            }

            channelIdMap.set(chData.channelID, targetChannel.id);
            if (chData.channelID !== targetChannel.id) remapPairs.push([chData.channelID, targetChannel.id]);

            const overwrites = (chData.overwrites || []).map(o => {
                const mid = roleIdMap.get(o.id) || channelIdMap.get(o.id) || o.id;
                return { id: mid, type: o.type, allow: BigInt(o.allow || '0'), deny: BigInt(o.deny || '0') };
            }).filter(o => guild.roles.cache.has(o.id) || guild.channels.cache.has(o.id) || o.id === guild.id);

            await targetChannel.permissionOverwrites.set(overwrites).catch(() => {});
            restored++;
        };

        // Kategori → Text → Voice sıralı, sadece seçilenleri
        for (const ch of (snap.categories || []).filter(c => selectedSet.has(c.channelID)).sort((a, b) => (a.position || 0) - (b.position || 0))) {
            try { await restoreOne(ch, ChannelType.GuildCategory); } catch { errors++; }
        }
        for (const ch of (snap.textChannels || []).filter(c => selectedSet.has(c.channelID)).sort((a, b) => (a.position || 0) - (b.position || 0))) {
            try { await restoreOne(ch, ChannelType.GuildText); } catch { errors++; }
        }
        for (const ch of (snap.voiceChannels || []).filter(c => selectedSet.has(c.channelID)).sort((a, b) => (a.position || 0) - (b.position || 0))) {
            try { await restoreOne(ch, ChannelType.GuildVoice); } catch { errors++; }
        }

        if (client?.queryManage) {
            for (const [oldId, newId] of remapPairs) {
                try { await client.queryManage(oldId, newId); remapped++; } catch {}
            }
        }

        return { success: true, restored, errors, created, updated, remapped };
    }

    /**
     * Eski snapshot'ları manuel temizler (belirli sayıda son snapshot kalır)
     * @param {number} keepCount - kaç tane kalacak (default: MAX_SNAPSHOTS)
     */
    static async cleanOldSnapshots(keepCount = MAX_SNAPSHOTS) {
        const total = await GuildSnapshot.countDocuments();
        if (total <= keepCount) return { deleted: 0, remaining: total };
        const toDelete = total - keepCount;
        const oldest = await GuildSnapshot.find().sort({ date: 1 }).limit(toDelete);
        for (const s of oldest) await s.deleteOne().catch(() => {});
        return { deleted: toDelete, remaining: keepCount };
    }

    static async restoreChannels(snapshotId) {
        const snap = await GuildSnapshot.findOne({ snapshotId }).lean();
        if (!snap) return { success: false, error: 'Snapshot bulunamadı.' };

        const guild = client?.guilds?.cache.get(sistem.SERVER.ID);
        if (!guild) return { success: false, error: 'Sunucu bulunamadı.' };

        let restored = 0, errors = 0, created = 0, updated = 0, remapped = 0;
        const channelIdMap = new Map();
        const remapPairs = [];

        const categories = Array.isArray(snap.categories) ? [...snap.categories].sort((a, b) => (a.position || 0) - (b.position || 0)) : [];
        const textChannels = Array.isArray(snap.textChannels) ? [...snap.textChannels].sort((a, b) => (a.position || 0) - (b.position || 0)) : [];
        const voiceChannels = Array.isArray(snap.voiceChannels) ? [...snap.voiceChannels].sort((a, b) => (a.position || 0) - (b.position || 0)) : [];

        // Snapshot role ID -> mevcut role ID (isim fallback)
        const roleIdMap = new Map();
        const roleSnap = Array.isArray(snap.roles) ? snap.roles : [];
        for (const r of roleSnap) {
            if (guild.roles.cache.has(r.roleID)) {
                roleIdMap.set(r.roleID, r.roleID);
                continue;
            }
            const matched = guild.roles.cache.find(gr => gr.name === r.name);
            if (matched) roleIdMap.set(r.roleID, matched.id);
        }

        const restoreOne = async (chData, type) => {
            let targetChannel = guild.channels.cache.get(chData.channelID);
            let targetParent = chData.parentID ? (channelIdMap.get(chData.parentID) || chData.parentID) : null;

            if (targetChannel) {
                const editData = {
                    name: chData.name,
                    position: chData.position,
                    parent: targetParent,
                };
                if (type === ChannelType.GuildText || type === ChannelType.GuildAnnouncement) {
                    editData.nsfw = !!chData.nsfw;
                    editData.rateLimitPerUser = chData.rateLimit || 0;
                }
                if (type === ChannelType.GuildVoice) {
                    editData.bitrate = chData.bitrate;
                    editData.userLimit = chData.userLimit || 0;
                }
                await targetChannel.edit(editData).catch(() => {});
                updated++;
            } else {
                const createData = {
                    name: chData.name,
                    type,
                    position: chData.position,
                    parent: targetParent,
                    reason: `Snapshot geri yükleme (${snapshotId})`,
                };
                if (type === ChannelType.GuildText || type === ChannelType.GuildAnnouncement) {
                    createData.nsfw = !!chData.nsfw;
                    createData.rateLimitPerUser = chData.rateLimit || 0;
                }
                if (type === ChannelType.GuildVoice) {
                    createData.bitrate = chData.bitrate;
                    createData.userLimit = chData.userLimit || 0;
                }
                targetChannel = await guild.channels.create(createData).catch(() => null);
                if (!targetChannel) throw new Error('channel_create_failed');
                created++;
            }

            channelIdMap.set(chData.channelID, targetChannel.id);
            if (chData.channelID !== targetChannel.id) {
                remapPairs.push([chData.channelID, targetChannel.id]);
            }

            const overwrites = (chData.overwrites || []).map(o => {
                const mappedRoleId = roleIdMap.get(o.id) || o.id;
                const mappedChannelId = channelIdMap.get(mappedRoleId) || mappedRoleId;
                return {
                    id: mappedChannelId,
                    type: o.type,
                    allow: BigInt(o.allow || '0'),
                    deny: BigInt(o.deny || '0'),
                };
            }).filter(o => guild.roles.cache.has(o.id) || guild.channels.cache.has(o.id) || o.id === guild.id);

            await targetChannel.permissionOverwrites.set(overwrites).catch(() => {});
            restored++;
        };

        for (const chData of categories) {
            try {
                await restoreOne(chData, ChannelType.GuildCategory);
            } catch { errors++; }
        }

        for (const chData of textChannels) {
            try {
                await restoreOne(chData, ChannelType.GuildText);
            } catch { errors++; }
        }

        for (const chData of voiceChannels) {
            try {
                await restoreOne(chData, ChannelType.GuildVoice);
            } catch { errors++; }
        }

        if (client?.queryManage) {
            for (const [oldId, newId] of remapPairs) {
                try {
                    await client.queryManage(oldId, newId);
                    remapped++;
                } catch {}
            }
        }

        return { success: true, restored, errors, created, updated, remapped };
    }

}

module.exports = { guildBackup, MAX_SNAPSHOTS }