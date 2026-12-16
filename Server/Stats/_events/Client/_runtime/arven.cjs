const { Client: SelfClient } = require('discord.js-selfbot-v13');
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MessageFlags
} = require('discord.js');

const applySelfbotUserSettingsGuard = () => {
    try {
        const ClientUserSettingManager = require('discord.js-selfbot-v13/src/managers/ClientUserSettingManager');
        if (!ClientUserSettingManager?.prototype || ClientUserSettingManager.prototype.__WORTEXGuardPatched) return;

        const originalPatch = ClientUserSettingManager.prototype._patch;
        if (typeof originalPatch !== 'function') return;

        ClientUserSettingManager.prototype._patch = function guardedPatch(data = {}) {
            const safeData = data && typeof data === 'object' ? data : {};

            if ('friend_source_flags' in safeData && (!safeData.friend_source_flags || typeof safeData.friend_source_flags !== 'object')) {
                safeData.friend_source_flags = { all: false, mutual_friends: false, mutual_guilds: false };
            }

            if ('guild_folders' in safeData && !Array.isArray(safeData.guild_folders)) {
                safeData.guild_folders = [];
            }

            if ('restricted_guilds' in safeData && !Array.isArray(safeData.restricted_guilds)) {
                safeData.restricted_guilds = [];
            }

            try {
                return originalPatch.call(this, safeData);
            } catch (error) {
                const message = String(error?.message || '');
                if (message.includes("reading 'all'")) {
                    return this;
                }
                throw error;
            }
        };

        ClientUserSettingManager.prototype.__WORTEXGuardPatched = true;
    } catch (error) {
        console.error('[WORTEX] Selfbot user settings guard uygulanamadı:', error?.message || error);
    }
};

applySelfbotUserSettingsGuard();

const parseCsvList = (value, fallback = []) => {
    if (!value || typeof value !== 'string') return fallback;
    return value.split(',').map((x) => x.trim()).filter(Boolean);
};

const DEFAULT_GUILD_IDS = [
    "1492249218398552235",
    '1394433667794862100',
    '817463869487185980',
    '904188905736253500',
    '1402331193252384819',
    '815535767282516028',
    '816313032409612319',
    '1040239362639675472',
    '934422079418302495',
    '727881213406347282',
    '1257823510265462964',
    '1261046090376155238',
    '1417635543667441676',
    '1113099307227287552'
];

const DEFAULT_COMMANDS_ROLES = [
    "⭐⭐⭐",
    "⭐⭐",
    "⭐",
    'Commands',
    'yönetim',
    'Admin',
    'Commands',
    'Komutlar',
    'Escaper.',
    '☨☨',
    'Bot Command',
    'Bot Commands',
    'Command Access',
    'Komut Erişimi',
    'Commands Role'
];

const DEFAULT_MANAGEMENT_ROLES = [
    'yönetim',
    'Admin',
    'Administrator',
    'Moderator',
    'Mod',
    'Yönetici',
    'Manager',
    'Staff',
    'Yetkili',
    'Owner',
    'Sahip',
    'Co-Owner',
    'Kurucu',
    'Founder',
    'Head Admin',
    'Başyönetici',
    'Senior Admin',
    'Kıdemli Admin'
];

const DEFAULT_SYMBOL_ROLES = ['☨', '†', '☆', 'ヤ'];

class StatsWORTEXTracker {
    constructor(options = {}) {
        this.bot = options.botClient;
        this.logChannelResolver = typeof options.logChannelResolver === 'function' ? options.logChannelResolver : null;
        this.guildIds = Array.isArray(options.guildIds) && options.guildIds.length > 0
            ? options.guildIds
            : parseCsvList(process.env.WORTEX_GUILD_IDS || process.env.WORTEX_GUILD_IDS, DEFAULT_GUILD_IDS);

        this.commandsRoles = Array.isArray(options.commandsRoles) && options.commandsRoles.length > 0
            ? options.commandsRoles
            : parseCsvList(process.env.WORTEX_COMMANDS_ROLES || process.env.WORTEX_COMMANDS_ROLES, DEFAULT_COMMANDS_ROLES);

        this.managementRoles = Array.isArray(options.managementRoles) && options.managementRoles.length > 0
            ? options.managementRoles
            : parseCsvList(process.env.WORTEX_MANAGEMENT_ROLES || process.env.WORTEX_MANAGEMENT_ROLES, DEFAULT_MANAGEMENT_ROLES);

        this.symbolRoles = Array.isArray(options.symbolRoles) && options.symbolRoles.length > 0
            ? options.symbolRoles
            : parseCsvList(process.env.WORTEX_SYMBOL_ROLES || process.env.WORTEX_SYMBOL_ROLES, DEFAULT_SYMBOL_ROLES);

        this.pendingNameChanges = new Map();
        this.pendingRoleChanges = new Map();
        this.self = new SelfClient({
            checkUpdate: false,
            partials: ['MESSAGE', 'CHANNEL', 'REACTION', 'GUILD_MEMBER', 'USER'],
            makeCache: require('discord.js-selfbot-v13').Options.cacheWithLimits({
                MessageManager: 0,
                ChannelManager: Infinity,
                GuildManager: Infinity,
                RoleManager: Infinity,
                UserManager: Infinity,
                GuildMemberManager: Infinity
            })
        });
    }

    resolveSelfToken() {
        const candidates = [
            process.env.WORTEX_SELF_TOKEN, process.env.WORTEX_SELFBOT_TOKEN, process.env.WORTEX_DISCORD_TOKEN,
            process.env.WORTEX_SELF_TOKEN, process.env.WORTEX_SELFBOT_TOKEN, process.env.WORTEX_DISCORD_TOKEN,
            process.env.KUVARS_SELF_TOKEN, process.env.KUVARS_SELFBOT_TOKEN,
            global.sistem?.TOKENS?.SELFBOT, this.bot?.sistem?.TOKENS?.SELFBOT
        ];
        // Öncelik sırası korunur: ilk tanımlı değer "YOUR_TOKEN" gibi bir yer tutucuysa tracker devre dışı sayılır
        const first = candidates.find(value => typeof value === 'string' && value.trim());
        if (!first) return '';
        const token = first.trim();
        if (/^your|placeholder|token_here/i.test(token) || token.split('.').length !== 3) return '';
        return token;
    }

    resolveLogChannelId() {
        if (this.logChannelResolver) {
            try {
                const resolved = this.logChannelResolver();
                if (resolved) return String(resolved);
            } catch (error) {
                console.error('[WORTEX] Log kanal resolver hatası:', error?.message || error);
            }
        }
        return process.env.WORTEX_LOG_CHANNEL_ID || process.env.WORTEX_LOG_CHANNEL_ID || null;
    }

    async init() {
        const token = this.resolveSelfToken();
        if (!token) throw new Error('Selfbot token ayarlanmamış! (.env: WORTEX_SELF_TOKEN)');

        this.self.on('ready', async () => {
            console.log(`[WORTEX] Selfbot hazır: ${this.self.user?.tag || 'unknown'}`);
            const sistem = global.sistem || require('../../../../../Global/Settings/_system.json');
            for (const guild of this.self.guilds.cache.values()) {
                if (guild.id === sistem?.SERVER?.ID) continue;
                await guild.members.fetch({ limit: 1000 }).catch(() => null);
            }
        });

        this.self.on('userUpdate', async (oldUser, newUser) => {
            await this.onUserUpdate(oldUser, newUser);
        });

        this.self.on('guildMemberUpdate', async (oldMember, newMember) => {
            await this.onGuildMemberUpdate(oldMember, newMember);
        });

        this.self.on('error', (error) => {
            console.error('[WORTEX] Selfbot hatası:', error?.message || error);
        });

        this.self.on('disconnect', () => {
            console.log('[WORTEX] Selfbot bağlantısı kesildi.');
        });

        await this.self.login(token);
    }

    async sendLogMessage(content) {
        const channelId = this.resolveLogChannelId();
        if (!channelId) {
            console.error('[WORTEX] Log kanalı ayarlı değil (yetkiSalmaKanalı / WORTEX_LOG_CHANNEL_ID).');
            return;
        }

        const logChannel = await this.bot.channels.fetch(channelId).catch(() => null);
        if (!logChannel) return;

        let payload;
        if (typeof content === 'string') {
            payload = { content };
        } else if (content && typeof content === 'object') {
            payload = content;
        } else {
            payload = { content: String(content || '') };
        }

        if (payload.content && payload.content.length > 1990) {
            payload.content = payload.content.slice(0, 1990);
        }

        try {
            await logChannel.send(payload);
        } catch (error) {
            console.error('[WORTEX] Log gönderme hatası:', error?.message || error);
            if (error?.stack) console.error(error.stack);
            console.error('Error Object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
        }
    }

    isCommandsRole(roleName) {
        if (!roleName) return false;
        if (this.commandsRoles.includes(roleName)) return true;
        const lower = roleName.toLowerCase();
        return lower.includes('command') || lower.includes('komut');
    }

    isSymbolRole(roleName) {
        if (!roleName) return false;
        return this.symbolRoles.includes(roleName);
    }

    getRemovedRoles(previousRoles, currentRoles) {
        const currentIds = new Set(currentRoles.map((r) => r.id));
        return previousRoles.filter((r) => !currentIds.has(r.id));
    }

    getRemovedSymbolsFromName(oldName, newName) {
        const removed = [];
        for (const symbol of this.symbolRoles) {
            if (!symbol) continue;
            if (oldName?.includes(symbol) && !newName?.includes(symbol)) removed.push(symbol);
        }
        return removed;
    }

    async getUserSymbolsInGuilds(userId) {
        const userSymbols = [];
        const sistem = global.sistem || require('../../../../../Global/Settings/_system.json');

        for (const guild of this.self.guilds.cache.values()) {
            if (guild.id === sistem?.SERVER?.ID) continue;

            const member = await guild.members.fetch(userId).catch(() => null);
            if (!member) continue;

            const symbols = member.roles.cache
                .filter((role) => this.isSymbolRole(role.name))
                .map((role) => ({ roleName: role.name, guildName: guild.name, guildId: guild.id }));

            userSymbols.push(...symbols);
        }

        return userSymbols;
    }

    async onUserUpdate(oldUser, newUser) {
        if (oldUser.globalName === newUser.globalName) return;

        const oldName = oldUser.globalName || '';
        const newName = newUser.globalName || '';
        const removedSymbolsFromName = this.getRemovedSymbolsFromName(oldName, newName);
        if (removedSymbolsFromName.length === 0) return;

        const userSymbols = await this.getUserSymbolsInGuilds(newUser.id);
        const nameData = {
            userId: newUser.id,
            username: newUser.tag,
            oldGlobalName: oldName,
            newGlobalName: newName,
            removedSymbolsFromName,
            userSymbols,
            timestamp: new Date().toISOString()
        };

        await this.handleNameChange(nameData);
    }

    isActualPermissionRole(roleName, permissions) {
        if (!permissions) return false;

        const hasAdmin = permissions.has('ADMINISTRATOR');
        const hasOtherPerms = (
            permissions.has('MANAGE_ROLES') ||
            permissions.has('MANAGE_CHANNELS') ||
            permissions.has('MANAGE_GUILD') ||
            permissions.has('MANAGE_MESSAGES') ||
            permissions.has('BAN_MEMBERS') ||
            permissions.has('KICK_MEMBERS') ||
            permissions.has('MODERATE_MEMBERS') ||
            permissions.has('MUTE_MEMBERS') ||
            permissions.has('DEAFEN_MEMBERS') ||
            permissions.has('MOVE_MEMBERS') ||
            permissions.has('MANAGE_NICKNAMES') ||
            permissions.has('VIEW_AUDIT_LOG')
        );

        if (!hasAdmin && !hasOtherPerms) return false;

        let isFakeStaff = false;
        const lowerName = roleName.toLowerCase();

        const ignoredKeywords = ['streamer', 'royal', 'vip', 'booster', 'doğdun', 'dogdun', 'attack', 'savunma', 'team', 'ekip', 'çekiliş', 'cekilis', 'davet'];
        if (ignoredKeywords.some(k => lowerName.includes(k))) {
            isFakeStaff = true;
        }

        const hasSymbol = this.symbolRoles.some(s => roleName.includes(s));
        const staffKeywords = ['yönet', 'yonet', 'yetki', 'admin', 'mod', 'kurucu', 'sahip', 'owner', 'staff', 'manager', 'sorumlu', 'başkan', 'baskan', 'lider', 'komut', 'command', 'guard', 'denetim', 'bot', 'founder', 'ceo'];

        if (hasSymbol && !staffKeywords.some(k => lowerName.includes(k))) {
            isFakeStaff = true;
        }

        if (isFakeStaff && !hasAdmin) {
            return false;
        }

        return true;
    }

    async onGuildMemberUpdate(oldMember, newMember) {
        const sistem = global.sistem || require('../../../../../Global/Settings/_system.json');
        if (newMember.guild.id === sistem?.SERVER?.ID) return;

        const oldRoles = oldMember.roles.cache.map((r) => ({ id: r.id, name: r.name }));
        const newRoles = newMember.roles.cache.map((r) => ({ id: r.id, name: r.name }));
        const removedRoles = this.getRemovedRoles(oldRoles, newRoles);
        if (removedRoles.length === 0) return;

        const removedSymbolRoles = removedRoles.filter((r) => this.isSymbolRole(r.name));
        if (removedSymbolRoles.length > 0) {
            const roleData = {
                userId: newMember.user.id,
                username: newMember.user.tag,
                guildId: newMember.guild.id,
                guildName: newMember.guild.name,
                removedSymbols: removedSymbolRoles,
                currentRoles: newRoles,
                timestamp: new Date().toISOString()
            };
            await this.handleRoleChange(roleData);
        }

        const removedCommandsRoles = removedRoles.filter((r) => this.isCommandsRole(r.name));
        const removedManagementRoles = removedRoles.filter((r) => this.managementRoles.includes(r.name));

        const removedPermissionRoles = [];
        for (const role of removedRoles) {
            const roleObj = newMember.guild.roles.cache.get(role.id);
            if (roleObj?.permissions && this.isActualPermissionRole(role.name, roleObj.permissions)) {
                removedPermissionRoles.push(role);
            }
        }

        const hasRemovedImportantRole = removedCommandsRoles.length > 0 || removedManagementRoles.length > 0 || removedPermissionRoles.length > 0;
        if (!hasRemovedImportantRole) return;

        const stillHasAuthority = await this.checkUserStillHasAuthority(newMember);

        const logData = {
            userId: newMember.user.id,
            username: newMember.user.tag,
            displayName: newMember.displayName,
            guildId: newMember.guild.id,
            guildName: newMember.guild.name,
            removedRoles,
            removedCommandsRoles,
            removedManagementRoles,
            removedPermissionRoles,
            stillHasAuthority,
            currentRoles: newRoles,
            timestamp: new Date().toISOString()
        };

        await this.sendRoleRemovalLog(logData);
    }

    async handleNameChange(nameData) {
        const userId = nameData.userId;
        if (this.pendingRoleChanges.has(userId)) {
            const roleData = this.pendingRoleChanges.get(userId).roleData;
            clearTimeout(this.pendingRoleChanges.get(userId).timeout);
            this.pendingRoleChanges.delete(userId);
            await this.sendCombinedLog(nameData, roleData);
            return;
        }

        const timeout = setTimeout(() => {
            this.pendingNameChanges.delete(userId);
        }, 10000);

        this.pendingNameChanges.set(userId, { nameData, timeout });
    }

    async handleRoleChange(roleData) {
        const userId = roleData.userId;
        if (!this.pendingNameChanges.has(userId)) return;

        const nameData = this.pendingNameChanges.get(userId).nameData;
        clearTimeout(this.pendingNameChanges.get(userId).timeout);
        this.pendingNameChanges.delete(userId);
        await this.sendCombinedLog(nameData, roleData);
    }

    async checkUserStillHasAuthority(member) {
        const currentRoles = member.roles.cache;

        for (const role of currentRoles.values()) {
            if (this.isCommandsRole(role.name)) return true;
        }

        for (const role of currentRoles.values()) {
            if (this.managementRoles.includes(role.name)) return true;
        }

        for (const role of currentRoles.values()) {
            if (role.permissions && this.isActualPermissionRole(role.name, role.permissions)) {
                return true;
            }
        }

        return false;
    }

    getPermissionLevel(member) {
        if (!member?.permissions) return 'Yetki Yok';
        const p = member.permissions;
        if (p.has('ADMINISTRATOR') || p.has('MANAGE_ROLES')) return 'Üst Yönetim';
        if (p.has('MANAGE_CHANNELS') || p.has('MANAGE_GUILD')) return 'Orta Yönetim';
        if (p.has('MANAGE_MESSAGES') || p.has('SEND_MESSAGES')) return 'Alt Yönetim';
        return 'Yetki Yok';
    }

    getRemovedRolePermissions(removedRoles, member) {
        if (!member?.guild) return [];
        const lost = new Set();

        for (const role of removedRoles) {
            const roleObj = member.guild.roles.cache.get(role.id);
            if (!roleObj?.permissions) continue;
            const p = roleObj.permissions;
            if (p.has('ADMINISTRATOR')) lost.add('Yönetici');
            if (p.has('MANAGE_GUILD')) lost.add('Sunucu Yönet');
            if (p.has('MANAGE_ROLES')) lost.add('Rol Yönet');
            if (p.has('MANAGE_CHANNELS')) lost.add('Kanal Yönet');
            if (p.has('MANAGE_MESSAGES')) lost.add('Mesaj Yönet');
            if (p.has('BAN_MEMBERS')) lost.add('Üye Banla');
            if (p.has('KICK_MEMBERS')) lost.add('Üye At');
            if (p.has('VIEW_AUDIT_LOG')) lost.add('Denetim Kaydı Görüntüle');
        }

        return Array.from(lost);
    }

    categorizeRemovedRoles(removedRoles, member) {
        const categories = { 'Üst Yönetim': [], 'Orta Yönetim': [], 'Alt Yönetim': [], 'Diğer': [] };
        for (const role of removedRoles) {
            const roleObj = member?.guild?.roles?.cache?.get(role.id);
            if (!roleObj?.permissions) {
                categories['Diğer'].push(role);
                continue;
            }
            const p = roleObj.permissions;
            if (p.has('ADMINISTRATOR') || p.has('MANAGE_ROLES')) categories['Üst Yönetim'].push(role);
            else if (p.has('MANAGE_CHANNELS') || p.has('MANAGE_GUILD')) categories['Orta Yönetim'].push(role);
            else if (p.has('MANAGE_MESSAGES') || p.has('SEND_MESSAGES')) categories['Alt Yönetim'].push(role);
            else categories['Diğer'].push(role);
        }
        return categories;
    }

    toSafe(value) {
        return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    }

    toDisplay(value) {
        return String(value ?? 'Yok').replace(/`/g, 'ˋ');
    }

    formatList(arr, key = 'name', max = 12) {
        const source = Array.isArray(arr) ? arr : [];
        const list = source.slice(0, max)
            .map((item) => (typeof item === 'object' ? item?.[key] : item))
            .filter(Boolean)
            .map((item) => `"${this.toSafe(item)}"`)
            .join(', ');
        const more = source.length > max ? ` ...(+${source.length - max})` : '';
        return `[${list}]${more}`;
    }

    async sendRoleRemovalLog(logData) {
        const botGuild = this.bot.guilds.cache.get(logData.guildId) || await this.bot.guilds.fetch(logData.guildId).catch(() => null);
        const emojiler = global.emojiler || require('../../../../../Global/Settings/_emojis.json');

        const getEmoji = (name) => {
            if (!name || !botGuild) return "";
            const emojiObj = botGuild.emojiGöster(name);
            return emojiObj === "#EmojiBulunamadı" ? "" : emojiObj;
        };

        const padLabel = (label, size = 16) => `\`${label.trim().padEnd(size, " ")}:\` `;

        const guild = this.self.guilds.cache.get(logData.guildId);
        const member = guild ? await guild.members.fetch(logData.userId).catch(() => null) : null;
        const userPermissionLevel = this.getPermissionLevel(member);
        const categorizedRoles = this.categorizeRemovedRoles(logData.removedRoles, member);
        const lostPermissions = this.getRemovedRolePermissions(logData.removedRoles, member);
        const unix = Math.floor(new Date(logData.timestamp).getTime() / 1000);

        const formatRoleNames = (roles) => {
            if (!roles || roles.length === 0) return "`Yok`";
            return roles.map(r => `\`${r.name || r.id}\``).join(", ");
        };

        const formatTextList = (list) => {
            if (!list || list.length === 0) return "`Yok`";
            return list.map(item => `\`${item}\``).join(", ");
        };

        const blocks = [
            `### ${getEmoji(emojiler?.Iptal)} <@${logData.userId}> — Yetki Bıraktı`,
            `**${getEmoji(emojiler?.Icon)} Kullanıcı Bilgileri;**\n${[
                `${padLabel("Kullanıcı ID")} \`${logData.userId}\``,
                `${padLabel("Kullanıcı")} <@${logData.userId}> (\`${logData.username}\`)`,
                `${padLabel("Görünen Ad")} \`${logData.displayName || 'Yok'}\``,
                `${padLabel("Sunucu")} **${logData.guildName}** (\`${logData.guildId}\`)`
            ].join('\n')}`,
            `**${getEmoji(emojiler?.Arrow)} Yetki & Rol Detayları;**\n${[
                `${padLabel("Mevcut Yetki")} \`${userPermissionLevel}\``,
                `${padLabel("Çekilen Roller")} ${formatRoleNames(logData.removedRoles)}`,
                `${padLabel("Komut Roller")} ${formatRoleNames(logData.removedCommandsRoles)}`,
                `${padLabel("Yönetim Roller")} ${formatRoleNames(logData.removedManagementRoles)}`,
                `${padLabel("Yetki Roller")} ${formatRoleNames(logData.removedPermissionRoles)}`,
                `${padLabel("Kalan Yetki")} \`${logData.stillHasAuthority ? 'Var (Yetkili)' : 'Yok (Yetkisi Alındı)'}\``
            ].join('\n')}`,
            `**${getEmoji(emojiler?.Iptal)} Kaybedilen İzinler;**\n${[
                `${padLabel("İzinler")} ${formatTextList(lostPermissions)}`
            ].join('\n')}`,
            `**${getEmoji(emojiler?.Arrow)} Rol Kategorileri;**\n${[
                `${padLabel("Üst Yönetim")} \`${categorizedRoles['Üst Yönetim'].length} adet\``,
                `${padLabel("Orta Yönetim")} \`${categorizedRoles['Orta Yönetim'].length} adet\``,
                `${padLabel("Alt Yönetim")} \`${categorizedRoles['Alt Yönetim'].length} adet\``,
                `${padLabel("Diğer Roller")} \`${categorizedRoles['Diğer'].length} adet\``
            ].join('\n')}`,
            `**${getEmoji(emojiler?.saat)} Zaman Bilgisi;**\n${[
                `${padLabel("İşlem Tarihi")} <t:${unix}:F> (<t:${unix}:R>)`
            ].join('\n')}`
        ];

        const container = new ContainerBuilder().setAccentColor(0xff0000);
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('<@&1445857410957836308> <@&1472272998609457265> <@&1435639662428291225>')
        );
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        const activeBlocks = blocks.filter(Boolean);
        activeBlocks.forEach((content, index) => {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
            if (index < activeBlocks.length - 1) {
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }
        });

        await this.sendLogMessage({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: ['roles'] }
        });

        console.log(`✅ [WORTEX] ROL ÇEKİLME LOGU GÖNDERİLDİ: ${logData.username} - ${logData.removedRoles.length} rol çekildi`);
    }

    async sendCombinedLog(nameData, roleData) {
        const botGuild = this.bot.guilds.cache.get(roleData.guildId) || await this.bot.guilds.fetch(roleData.guildId).catch(() => null);
        const emojiler = global.emojiler || require('../../../../../Global/Settings/_emojis.json');

        const getEmoji = (name) => {
            if (!name || !botGuild) return "";
            const emojiObj = botGuild.emojiGöster(name);
            return emojiObj === "#EmojiBulunamadı" ? "" : emojiObj;
        };

        const padLabel = (label, size = 16) => `\`${label.trim().padEnd(size, " ")}:\` `;
        const unix = Math.floor(new Date(nameData.timestamp).getTime() / 1000);

        const formatRoleNames = (roles) => {
            if (!roles || roles.length === 0) return "`Yok`";
            return roles.map(r => `\`${r.name || r.id}\``).join(", ");
        };

        const removedNameSymbols = (nameData.removedSymbolsFromName || []).join(', ') || 'Yok';

        const blocks = [
            `### ${getEmoji(emojiler?.info)} Koordine Yetki Takip Kaydı`,
            `**${getEmoji(emojiler?.Icon)} Kullanıcı Bilgileri;**\n${[
                `${padLabel("Kullanıcı ID")} \`${nameData.userId}\``,
                `${padLabel("Kullanıcı")} <@${nameData.userId}> (\`${nameData.username}\`)`,
                `${padLabel("Sunucu")} **${roleData.guildName}** (\`${roleData.guildId}\`)`
            ].join('\n')}`,
            `**${getEmoji(emojiler?.Arrow)} İsim Değişikliği;**\n${[
                `${padLabel("Eski Global Ad")} \`${nameData.oldGlobalName || 'Yok'}\``,
                `${padLabel("Yeni Global Ad")} \`${nameData.newGlobalName || 'Yok'}\``,
                `${padLabel("Kaldırılan Sembol")} \`${removedNameSymbols}\``
            ].join('\n')}`,
            `**${getEmoji(emojiler?.Arrow)} Rol Değişikliği;**\n${[
                `${padLabel("Kaldırılan Roller")} ${formatRoleNames(roleData.removedSymbols)}`,
                `${padLabel("Kayıt Türü")} \`İsimden tag kaldırma + rol çekilme koordinasyonu\``
            ].join('\n')}`,
            `**${getEmoji(emojiler?.saat)} Zaman Bilgisi;**\n${[
                `${padLabel("İşlem Tarihi")} <t:${unix}:F> (<t:${unix}:R>)`,
                `${padLabel("Takip Penceresi")} \`10 saniye\``
            ].join('\n')}`
        ];

        const container = new ContainerBuilder().setAccentColor(0x2f80ed);
        const activeBlocks = blocks.filter(Boolean);
        activeBlocks.forEach((content, index) => {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
            if (index < activeBlocks.length - 1) {
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }
        });

        await this.sendLogMessage({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

        console.log(`✅ [WORTEX] KOORDİNELİ LOG GÖNDERİLDİ: ${nameData.username} - İsim Tag & Rol Çekilme`);
    }
}

function createStatsARVENTracker(options = {}) {
    return new StatsWORTEXTracker(options);
}

module.exports = {
    StatsWORTEXTracker,
    createStatsARVENTracker
};
