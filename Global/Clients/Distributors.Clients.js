const { Client, Collection, GatewayIntentBits, Partials, ActionRowBuilder, ButtonBuilder, EmbedBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags, ActivityType } = require("discord.js");
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus } = require('@discordjs/voice')
const fs = require('fs')
const path = require('path')
const Query = require("./Distributors.Query");
const { ensureCommandHotReload } = require('./CommandHotReload.Helper');
require('../Init/Env.Loader'); // .env kaldirildi, ayarlar _system.json'dan okunur
const _sistemCore = require("../Settings/_system.json");
require("../Settings/patchSistemOwners").applyOwnersPatch(_sistemCore);
if (process.env.TOKEN_ROLESYNC) _sistemCore.TOKENS.ROLESYNC = process.env.TOKEN_ROLESYNC;
if (process.env.TOKEN_VOUCHER) _sistemCore.TOKENS.Voucher = process.env.TOKEN_VOUCHER;
if (process.env.TOKEN_CONTROLLER) _sistemCore.TOKENS.CONTROLLER = process.env.TOKEN_CONTROLLER;
if (process.env.TOKEN_STATBOT) _sistemCore.TOKENS.STATBOT = process.env.TOKEN_STATBOT;
if (process.env.TOKEN_LOGGER) _sistemCore.TOKENS.LOGGER = process.env.TOKEN_LOGGER;
if (process.env.TOKEN_SECURITY_MAIN) _sistemCore.TOKENS.SECURITY.MAIN = process.env.TOKEN_SECURITY_MAIN;
if (process.env.TOKEN_SECURITY_ONE) _sistemCore.TOKENS.SECURITY.SEC_ONE = process.env.TOKEN_SECURITY_ONE;
if (process.env.TOKEN_SECURITY_TWO) _sistemCore.TOKENS.SECURITY.SEC_TWO = process.env.TOKEN_SECURITY_TWO;
if (process.env.TOKEN_SECURITY_DISTS) _sistemCore.TOKENS.SECURITY.DISTS = process.env.TOKEN_SECURITY_DISTS.split(',');
if (process.env.TOKEN_WELCOME_1) _sistemCore.TOKENS.WELCOME.WELCOMES[0] = process.env.TOKEN_WELCOME_1;
if (process.env.TOKEN_WELCOME_2) _sistemCore.TOKENS.WELCOME.WELCOMES[1] = process.env.TOKEN_WELCOME_2;
if (process.env.TOKEN_WELCOME_3) _sistemCore.TOKENS.WELCOME.WELCOMES[2] = process.env.TOKEN_WELCOME_3;
if (process.env.TOKEN_WELCOME_4) _sistemCore.TOKENS.WELCOME.WELCOMES[3] = process.env.TOKEN_WELCOME_4;
if (process.env.TOKEN_WELCOME_5) _sistemCore.TOKENS.WELCOME.WELCOMES[4] = process.env.TOKEN_WELCOME_5;
if (process.env.GEMINI_API_KEY) _sistemCore.GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const sistem = (global.sistem = global.system = _sistemCore);
const GUILD_ROLE_DATAS = require("../Databases/Schemas/Guards/Backup/Guild.Roles")
const { GUILD } = require('../../Global/Init/Settings');
// SENKRON
const GUARD_SETTINGS = require('../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const GUILD_SETTINGS = require('../../Global/Databases/Schemas/Global.Guild.Settings');
// SENKRON

// GUARD LİMİT
const ms = require('ms');
const dataLimit = new Map()
const GuardRateLimit = require('../Databases/Schemas/Guards/Guard.RateLimits');
// GUARD LİMİT
const request = require('request');
const { bgBlue, black, green } = require("chalk");
// const DISCORD_LOGS = require('discord-logs') // v14 ile uyumlu değil, yoruma alındı
const EventEmitter = require('events');

class ARVEN extends Client {
    constructor(...options) {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildBans,
                GatewayIntentBits.GuildEmojisAndStickers,
                GatewayIntentBits.GuildIntegrations,
                GatewayIntentBits.GuildWebhooks,
                GatewayIntentBits.GuildInvites,
                GatewayIntentBits.GuildVoiceStates,
                GatewayIntentBits.GuildPresences,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.GuildMessageReactions,
                GatewayIntentBits.GuildMessageTyping,
                GatewayIntentBits.DirectMessages,
                GatewayIntentBits.DirectMessageReactions,
                GatewayIntentBits.DirectMessageTyping,
                GatewayIntentBits.MessageContent,
            ],
            partials: [
                Partials.Message,
                Partials.Channel,
                Partials.GuildMember,
                Partials.Reaction,
                Partials.GuildScheduledEvent,
                Partials.User,
            ],
        });
        // DISCORD_LOGS(this) // v14 ile uyumlu değil, yoruma alındı
        Object.defineProperty(this, "location", { value: process.cwd() });
        global.client = this;
        this.sistem = this.system = require('../Settings/_system.json');
        GUILD.fetch(this.sistem.SERVER.ID)
        this.users.getUser = GetUser;
        this.getUser = GetUser;
        async function GetUser(id) { try { return await this.users.fetch(id); } catch (error) { return undefined; } };

        this.sureCevir = (duration) => {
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
        this.surecevir = this.sureCevir;

        this.logger = require('../Functions/Logger');
        this.genEmbed = global.genEmbed = require('../Init/Embed');
        require('../Functions/Dates');
        require('../Functions/Numbers');
        require('../Functions/PrimaryGuild');
        require('../Prototypes/_sources');
        this.Upstaffs = {}
        this._statSystem = global._statSystem = {}
        require('../Prototypes/_user');
        this.botName;
        this.commands = new Collection();
        this.aliases = new Collection();
        ensureCommandHotReload(this, { colorHex: '#D9A384' });
        this.setMaxListeners(10000);
        this.Distributors = global.Distributors = [];
        this.eventEmitter = new EventEmitter();
        this.Economy = require('../Plugins/Economy/_index');


        this.on("guildUnavailable", async (guild) => { console.log(`[UNAVAIBLE]: ${guild.name}`) })
            .on("disconnect", () => this.logger.log("Bot is disconnecting...", "disconnecting"))
            .on("reconnecting", () => this.logger.log("Bot reconnecting...", "reconnecting"))
            .on("error", (e) => {
                // Modal type 9 hatası discord-modals kütüphanesinden kaynaklanıyor
                // Bu hata kritik değil, sadece modal gösterilemediğini belirtiyor
                if (e?.code === 50035 && e?.rawError?.errors?.type) {
                    // Invalid Form Body - type hatası (discord-modals uyumsuzluğu)
                    return; // Sessizce görmezden gel
                }
                this.logger.log(e, "error");
            })
            .on("warn", (info) => this.logger.log(info, "warn"));

        process.on("unhandledRejection", (err) => {
        // Silinmiş kaynak / zaten yanıtlanmış etkileşim gibi zararsız yarış durumları (Unknown Message, Channel, Member, Role, Guild, Interaction)
        if ([10003, 10004, 10007, 10008, 10011, 10062, 40060].includes(err?.code)) return;
            const errMsg = err?.message || err?.toString() || '';
            // IP discovery, socket closed ve encryption mode hatalarını sessizce görmezden gel
            if (errMsg.includes('IP discovery') ||
                errMsg.includes('socket closed') ||
                errMsg.includes('No compatible encryption modes')) {
                return; // Sessizce görmezden gel
            }
            this.logger.log(`Unhandled Promise Rejection: ${errMsg}`, "caution");
            console.error(err);
        });
        process.on("warning", (warn) => { this.logger.log(warn, "varn") });
        process.on("beforeExit", () => { console.log('Sistem kapatılıyor...'); });
        process.on("uncaughtException", err => {
            const hata = err.stack.replace(new RegExp(`${__dirname}/`, "g"), "./");
            console.error("Beklenmedik Hata: ", hata);
            // process.exit(1);
        });

    }

    async fetchCommands(active = true) {
        if (!active) return;

        this.commands.clear();
        this.aliases.clear();
        this._commandFileIndex.clear();

        let dirs = fs.readdirSync("./_commands", { encoding: "utf8" });
        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} ${dirs.length} kategori başarıyla yüklendi.`, "category");
        await GUILD.fetch(sistem.SERVER.ID)

        await Promise.all(dirs.map(async (dir) => {
            let files = fs.readdirSync(`../../Server/${this.botName}/_commands/${dir}`, { encoding: "utf8" }).filter(file => file.endsWith(".js"));
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | ${dir} kategorisinden ${files.length} komut yüklendi.`, "load");

            await Promise.all(files.map(async (file) => {
                const commandPath = path.resolve(this.location, "_commands", dir, file);
                await this._loadCommandFromFile(commandPath, "startup");
            }));
        }));

        if (process.env.COMMAND_HOT_RELOAD !== "0") {
            const interval = Number(process.env.COMMAND_HOT_RELOAD_INTERVAL) || 1500;
            this.startCommandHotReload(interval);
        }
    }

    async fetchEvents(active = true) {
        if (!active) return;
        await GUILD.fetch(sistem.SERVER.ID)
        let dirs = fs.readdirSync('./_events', { encoding: "utf8" });

        await Promise.all(dirs.map(async (dir) => {
            let files = fs.readdirSync(`../../Server/${this.botName}/_events/${dir}`, { encoding: "utf8" }).filter(file => file.endsWith(".js"));
            await Promise.all(files.map(async (file) => {
                try {
                    let referans = require(`../../Server/${this.botName}/_events/${dir}/${file}`);
                    this.on(referans.config.Event, referans);
                } catch (err) {
                    this.logger.log(`Error loading event ${file} in ${dir}: ${err.message}`, "error");
                }
            }));
        }));
    }

    async startDistributors() {
        sistem.TOKENS.SECURITY.DISTS.forEach(async (token) => {
            let botClient = new Client({
                intents: [
                    GatewayIntentBits.Guilds,
                    GatewayIntentBits.GuildMembers,
                    GatewayIntentBits.GuildBans,
                    GatewayIntentBits.GuildEmojisAndStickers,
                    GatewayIntentBits.GuildIntegrations,
                    GatewayIntentBits.GuildWebhooks,
                    GatewayIntentBits.GuildInvites,
                    GatewayIntentBits.GuildVoiceStates,
                    GatewayIntentBits.GuildPresences,
                    GatewayIntentBits.GuildMessages,
                    GatewayIntentBits.GuildMessageReactions,
                    GatewayIntentBits.GuildMessageTyping,
                    GatewayIntentBits.DirectMessages,
                    GatewayIntentBits.DirectMessageReactions,
                    GatewayIntentBits.DirectMessageTyping,
                    GatewayIntentBits.MessageContent,
                ],
                presence: { status: "invisible" }
            });
            botClient.on("clientReady", async () => {
                let guild = botClient.guilds.cache.get(global.sistem.SERVER.ID);
                if (!guild) {
                    console.log(`https://discord.com/api/oauth2/authorize?client_id=${botClient.user.id}&permissions=0&scope=bot%20applications.commands`)
                    return
                }
                this.logger.log(`${botClient.user.tag} isimli dağıtıcı başarıyla aktif oldu.`, "dist")
                Distributors.push(botClient)
                botClient.sureCevir = this.sureCevir;
                botClient.surecevir = this.surecevir;
                botClient.queryTasks = new Query();
                botClient.queryTasks.init(1000);
            })
            await botClient.login(token).catch(err => {
                this.logger.log(`${black.bgHex('#D9A384')("Dağıtıcı Token Arızası" + ` : ${token}`)}`, "error")
            })
        })
    }

    closeDistributors() {
        if (this.Distributors && this.Distributors.length) {
            if (this.Distributors.length >= 1) {
                this.Distributors.forEach(x => {
                    x.destroy()
                })
            }
        }
    }

    async checkMember(id, type, process = "İşlem Bulunamadı.") {
        let guild = this.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return false;
        let uye = guild.members.cache.get(id)
        if (!uye) uye = await guild.members.fetch(id).catch(() => null);
        if (!uye) return false;
        let Whitelist = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        let Sunucu = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        if (!Sunucu) return false;
        if (!Whitelist) return false;
        let guildSettings = Sunucu.Ayarlar
        if (!guildSettings) return false;
        if (!Whitelist.guildProtection) return true;

        // Bot Owners ve Bot Staff her zaman true döner (Limitlere takılmaz)
        const botOwners = sistem.OWNERS || [];
        const botStaff = guildSettings.staff || [];

        if (uye.id === this.user.id ||
            uye.id === uye.guild.ownerId ||
            botOwners.includes(uye.id) ||
            botStaff.includes(uye.id) ||
            Whitelist.unManageable.some(g => uye.id === g || uye.roles.cache.has(g)) ||
            Whitelist.BOTS.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
        if (!type) return false;

        const isAuthorized = (accessList) => Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || (accessList || []).some(g => uye.id === g || uye.roles.cache.has(g));
        const getActionLimit = (actionType) => {
            if (!Whitelist.actionLimits || !Whitelist.actionLimits[actionType]) return null;
            const cfg = Whitelist.actionLimits[actionType];
            const limit = Number(cfg.count);
            const time = String(cfg.time || '').trim();
            if (!limit || limit < 1 || !time) return null;
            return { limit, time };
        };

        switch (type) {
            case "guild": if (isAuthorized(Whitelist.guildAccess)) { const al = getActionLimit("guild"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "guild"); } break;
            case "emoji": if (isAuthorized(Whitelist.emojiAccess)) { const al = getActionLimit("emoji"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "emoji"); } break;
            case "sticker": if (isAuthorized(Whitelist.stickerAccess || [])) { const al = getActionLimit("sticker"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "sticker"); } break;
            case "bot": if (isAuthorized(Whitelist.botAccess)) { const al = getActionLimit("bot"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "bot"); } break;
            case "member": if (isAuthorized(Whitelist.memberAccess)) { const al = getActionLimit("member"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "member"); } break;
            case "channels": if (isAuthorized(Whitelist.channelsAccess)) { const al = getActionLimit("channels"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "channels"); } break;
            case "roles": if (isAuthorized(Whitelist.rolesAccess)) { const al = getActionLimit("roles"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "roles"); } break;
            case "ban": if (isAuthorized(Whitelist.banAccess || [])) { const al = getActionLimit("ban"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "ban"); } break;
            case "kick": if (isAuthorized(Whitelist.kickAccess || [])) { const al = getActionLimit("kick"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "kick"); } break;
            case "rolegive": if (isAuthorized(Whitelist.roleGiveAccess || [])) { const al = getActionLimit("rolegive"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "rolegive"); } break;
        }
        return false;
    }


    async checkProcessLimit(uye, limit, zaman, process, actionType = 'global') {
        let Whitelist = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        let Sunucu = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        if (!Whitelist) return true;
        // Staff, owner, unManageable ve BOTS limit kontrolünden muaf
        if (Sunucu && Sunucu.Ayarlar && Sunucu.Ayarlar.staff) {
            if (uye.id === this.user.id || uye.id === uye.guild.ownerId ||
                Whitelist.unManageable.some(g => uye.id === g || uye.roles.cache.has(g)) ||
                Whitelist.BOTS.some(g => uye.id === g || uye.roles.cache.has(g)) ||
                Sunucu.Ayarlar.staff.includes(uye.id)) {
                return true;
            }
        }

        let id = uye.id

        // Üye/rol bazlı özel limit (memberLimits)
        const memberLimits = Whitelist.memberLimits || {};
        let customEntry = memberLimits[id];
        if (!customEntry) {
            const roleIds = [...(uye.roles?.cache?.keys() || [])].reverse();
            for (const rid of roleIds) {
                if (memberLimits[rid]) { customEntry = memberLimits[rid]; break; }
            }
        }

        const resolveCustomLimit = (entry, action) => {
            if (!entry || typeof entry !== 'object') return null;

            // Yeni format: { actionLimits: { roles: {count,time}, ... }, default: {count,time} }
            if (entry.actionLimits && typeof entry.actionLimits === 'object') {
                const actionCfg = entry.actionLimits[action];
                if (actionCfg && Number(actionCfg.count) > 0 && String(actionCfg.time || '').trim()) return actionCfg;
                if (entry.default && Number(entry.default.count) > 0 && String(entry.default.time || '').trim()) return entry.default;
            }

            // Eski format: { count, time }
            if (Number(entry.count) > 0 && String(entry.time || '').trim()) return entry;
            return null;
        };

        const cfg = resolveCustomLimit(customEntry, actionType);
        if (cfg) {
            limit = cfg.count || limit;
            zaman = cfg.time || zaman;
        }

        if (!limit || !zaman) return true;

        // Gece modu (Türkiye saati 02:00-12:00 arası limitleri yarıya indir)
        if (Whitelist.nightMode !== false) {
            const turkeyHour = (new Date().getUTCHours() + 3) % 24;
            if (turkeyHour >= 2 && turkeyHour < 12) {
                limit = Math.max(1, Math.ceil(limit / 2));
            }
        }

        // Her aksiyon tipi ayrı sayaç
        const mapKey = `${id}:${actionType}`;

        let limitController = dataLimit.get(mapKey);
        if (!limitController) {
            let dbRecord = await GuardRateLimit.findOne({ userID: id, guildID: sistem.SERVER.ID, actionType });
            limitController = dbRecord ? dbRecord.actions.filter(a => Date.now() - a.date < ms(zaman)) : [];
        }

        limitController.push({ proc: process, date: Date.now() });
        dataLimit.set(mapKey, limitController);

        // DB'ye persist
        const expiresAt = new Date(Date.now() + ms(zaman));
        GuardRateLimit.updateOne(
            { userID: id, guildID: sistem.SERVER.ID, actionType },
            { $set: { actions: limitController, expiresAt } },
            { upsert: true }
        ).catch(err => console.error('[DIST_RATE_LIMIT] DB yazma hatası:', err));

        setTimeout(() => {
            if (dataLimit.has(mapKey)) dataLimit.delete(mapKey);
            GuardRateLimit.deleteOne({ userID: id, guildID: sistem.SERVER.ID, actionType }).catch(() => { });
        }, ms(zaman));

        if (limitController.length >= limit) {
            let loged = uye.guild.kanalBul("guard-log");
            let taslak = `${uye} (\`${uye.id}\`) isimli güvenli listesinde ki yönetici işlem sınırını aştığı için "__${process}__" zoruyla cezalandırıldı.
\`\`\`fix
Son Yapılan işlemleri;
${limitController.sort((a, b) => b.date - a.date).map((x, index) => `${index + 1}. | ${x.proc} | ${tarihsel(x.date)}`).join("\n")}
\`\`\``;
            if (loged) loged.send(taslak);
            if (Sunucu && Sunucu.Ayarlar) {
                (Sunucu.Ayarlar.staff || []).forEach(x => {
                    let staf = uye.guild.members.cache.get(x);
                    if (staf) staf.send(taslak).catch(() => { });
                });
            }
            let owner = uye.guild.members.cache.get(uye.guild.ownerId);
            if (owner) owner.send(taslak).catch(() => { });
            dataLimit.delete(mapKey);
            GuardRateLimit.deleteOne({ userID: id, guildID: sistem.SERVER.ID, actionType }).catch(() => { });
            return false;
        }
        return true;
    }

    async queryManage(oldData, newData) {
        const guildSettings = require('../Databases/Schemas/Global.Guild.Settings');
        // lean() ile daha hızlı sorgu
        let veriData = await guildSettings.findOne({ guildID: sistem.SERVER.ID }).lean();
        let sunucuData = veriData?.Ayarlar;
        if (!sunucuData) return;

        // Batch update için $set objesi
        let setUpdate = {};
        let pullUpdate = {};
        let pushUpdate = {};
        let needsUpdate = false;

        // Tekil alanlar için mapping
        const singleFields = {
            'tagRolü': sunucuData.tagRolü,
            'muteRolü': sunucuData.muteRolü,
            'jailRolü': sunucuData.jailRolü,
            'şüpheliRolü': sunucuData.şüpheliRolü,
            'yasaklıTagRolü': sunucuData.yasaklıTagRolü,
            'vipRolü': sunucuData.vipRolü,
            'Katıldı': sunucuData.Katıldı,
            'altilkyetki': sunucuData.altilkyetki,
            'etkinlikKatılımcısı': sunucuData.etkinlikKatılımcısı,
            'cekilisKatılımcısı': sunucuData.cekilisKatılımcısı,
            'TerfiLog': sunucuData.TerfiLog,
            'kurallarKanalı': sunucuData.kurallarKanalı,
            'hoşgeldinKanalı': sunucuData.hoşgeldinKanalı,
            'chatKanalı': sunucuData.chatKanalı,
            'toplantıKanalı': sunucuData.toplantıKanalı,
            'davetKanalı': sunucuData.davetKanalı,
            'publicKategorisi': sunucuData.publicKategorisi,
            'registerKategorisi': sunucuData.registerKategorisi,
            'streamerKategorisi': sunucuData.streamerKategorisi,
            'photoChatKanalı': sunucuData.photoChatKanalı,
            'rphotoChatKanalı': sunucuData.rphotoChatKanalı,
            'sleepRoom': sunucuData.sleepRoom,
            'başlangıçYetki': sunucuData.başlangıçYetki
        };

        // Tekil alan kontrolleri
        for (const [field, value] of Object.entries(singleFields)) {
            if (oldData === value) {
                setUpdate[`Ayarlar.${field}`] = newData;
                needsUpdate = true;
            }
        }

        // Dizi alanlar için mapping
        const arrayFields = [
            'erkekRolleri', 'kadınRolleri', 'kayıtsızRolleri', 'Yetkiler',
            'teyitciRolleri', 'kurucuRolleri', 'ayrıkKanallar', 'izinliKanallar',
            'rolPanelRolleri', 'üstYönetimRolleri', 'altYönetimRolleri', 'yönetimRolleri',
            'banHammer', 'jailHammer', 'voiceMuteHammer', 'muteHammer', 'warnHammer', 'coinChat'
        ];

        for (const field of arrayFields) {
            if (sunucuData[field] && sunucuData[field].includes(oldData)) {
                pullUpdate[`Ayarlar.${field}`] = oldData;
                pushUpdate[`Ayarlar.${field}`] = newData;
                needsUpdate = true;
            }
        }

        // Rozet sistemi rol eşlemesi / bildirim ayarları
        const rozetSet = require('../Config/Rozet.Config').rozetIdGuncellemesi(sunucuData, oldData, newData);
        if (Object.keys(rozetSet).length) {
            Object.assign(setUpdate, rozetSet);
            needsUpdate = true;
        }

        // Tek batch update işlemi
        if (needsUpdate) {
            const updateQuery = { $set: setUpdate };
            if (Object.keys(pullUpdate).length > 0) {
                updateQuery.$pull = pullUpdate;
            }
            if (Object.keys(pushUpdate).length > 0) {
                updateQuery.$push = pushUpdate;
            }
            await guildSettings.updateOne({ guildID: sistem.SERVER.ID }, updateQuery, { upsert: true });
        }
    }
    rolVer(sunucu, role) {
        let length = (sunucu.members.cache.filter(member => member && !member.roles.cache.has(role.id) && !member.user.bot).array().length + 5);

        let sayı = Math.floor(length / Distributors.length);
        if (sayı < 1) sayı = 1

        let Dists = Distributors.length;
        let countUser = length % Dists;
        let uyelercik = []
        sunucu.members.cache.filter(member => member && !member.roles.cache.has(role.id) && !member.user.bot).map(x => {
            uyelercik.push(x.id)
        })
        Distributors.forEach((guard, _index) => {
            const members = uyelercik.splice(0, (_index == 0 ? sayı + countUser : sayı));
            if (members.length <= 0) return client.logger.log(`[${role}] Olayında kayıtlı üye olmadığından veya rol üyelerine dağıtıldığından dolayı rol dağıtımı gerçekleştirmedim.`, "log");
            guard.queryTasks.query(async () => {
                return new Promise(async (resolve) => {
                    for (let index = 0; index < members.length; index++) {
                        if (!role) {
                            client.logger.log(`[${role}] - ${guard.user.tag} - Rol Silindi Dağıtım İptal`, "log");
                            break;
                        }
                        let uyeid = members[index];
                        let uye = guard.guilds.cache.get(global.sistem.SERVER.ID)?.members.cache.get(uyeid)
                        if (!uye || (uye && uye.roles.cache.has(role.id))) continue;
                        await uye.roles.add(role.id).catch(() => {
                            client.logger.log(`${uye.user.tag} - Üyesine rol verilemedi.`, "log");
                        })
                    }
                    resolve();
                })
            })
            function sleep(ms) {
                return new Promise(resolve => setTimeout(resolve, ms));
            }
        })
    }

    rolKur(role, newRole) {
        GUILD_ROLE_DATAS.findOne({ roleID: role }, async (err, data) => {
            if (err || !data || !Distributors.length) return;
            let length = data.members.length
            const sayı = Math.floor(length / Distributors.length);
            if (sayı < 1) {
                const channelPerm = data.channelOverwrites.filter(e => client.guilds.cache.get(sistem.SERVER.ID).channels.cache.get(e.id))
                for await (const perm of channelPerm) {
                    const bott = Distributors[0]
                    const guild2 = bott.guilds.cache.get(sistem.SERVER.ID)
                    let kanal = guild2.channels.cache.get(perm.id);
                    let newPerm = {};
                    perm.allow.forEach(p => {
                        newPerm[p] = true;
                    });
                    perm.deny.forEach(p => {
                        newPerm[p] = false;
                    });
                    if (kanal) kanal.permissionOverwrites.create(newRole, newPerm).catch(error => client.logger.log(error?.message || error, "error"));
                }
                return
            }
            const channelPerm = data.channelOverwrites.filter(e => client.guilds.cache.get(sistem.SERVER.ID).channels.cache.get(e.id))
            for await (const perm of channelPerm) {
                const bott = Distributors[0]
                const guild2 = bott.guilds.cache.get(sistem.SERVER.ID)
                let kanal = guild2.channels.cache.get(perm.id);
                let newPerm = {};
                perm.allow.forEach(p => {
                    newPerm[p] = true;
                });
                perm.deny.forEach(p => {
                    newPerm[p] = false;
                });
                if (kanal) kanal.permissionOverwrites.create(newRole, newPerm).catch(error => client.logger.log(error?.message || error, "error"));
            }

            let Dists = Distributors.length;
            let countUser = length % Dists;
            Distributors.forEach((guard, _index) => {
                const members = data.members.splice(0, (_index == 0 ? sayı + countUser : sayı));
                if (members.length <= 0) return client.logger.log(`[${role}] Olayında kayıtlı üye olmadığından veya rol üyelerine dağıtıldığından dolayı rol dağıtımı gerçekleştirmedim.`, "log");
                guard.queryTasks.query(async () => {
                    return new Promise(async (resolve) => {
                        for (let index = 0; index < members.length; index++) {
                            if (!newRole) {
                                client.logger.log(`[${role}] - ${guard.user.tag} - Rol Silindi Dağıtım İptal`, "log");
                                break;
                            }
                            let uyeid = members[index];
                            let uye = guard.guilds.cache.get(global.sistem.SERVER.ID)?.members.cache.get(uyeid)
                            if (!uye || (uye && uye.roles.cache.has(newRole.id))) continue;
                            await uye.roles.add(newRole.id).catch(() => {
                                client.logger.log(`${uye.user.tag} - Üyesine rol verilemedi.`, "log");
                            })
                        }
                        resolve();
                    })
                })
                function sleep(ms) {
                    return new Promise(resolve => setTimeout(resolve, ms));
                }
            })


            const newData = new GUILD_ROLE_DATAS({
                roleID: newRole.id,
                name: newRole.name,
                color: newRole.hexColor,
                hoist: newRole.hoist,
                position: newRole.position,
                permissions: newRole.permissions.bitfield,
                mentionable: newRole.mentionable,
                time: Date.now(),
                members: data.members.filter(e => newRole.guild.members.cache.get(e)),
                channelOverwrites: data.channelOverwrites.filter(e => newRole.guild.channels.cache.get(e.id))
            });
            newData.save();
        })
    }

    async processGuard(opt) {
        await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, {
            $push: {
                "Process": {
                    date: Date.now(),
                    type: opt.type,
                    target: opt.target,
                    member: opt.member ? opt.member : undefined,
                }
            }
        }, { upsert: true });
    }

    async punitivesAdd(id, type) {
        let guild = client.guilds.cache.get(sistem.SERVER.ID);
        if (!guild) return;
        let uye = guild.members.cache.get(id);
        if (!uye) {
            try { uye = await guild.members.fetch(id); } catch (e) { }
        }
        if (!uye) return;
        if (type == "jail") {
            if (uye.voice.channel) await uye.voice.disconnect().catch(err => { })

            // Eski rolleri kaydet (sadece kullanıcı jailde değilse)
            const leftRoles = require('../Databases/Schemas/Users.Left.Roles');
            const alreadyJailed = uye.roles.cache.has(roller.jailRolü);

            if (!alreadyJailed) {
                // Kullanıcı jailde değilse, mevcut rolleri kaydet
                let rolleri = uye.roles.cache.filter(x => x.name !== "@everyone").map(x => x.id);
                if (rolleri.length > 0) await leftRoles.updateOne({ _id: uye.id }, { $set: { "_roles": rolleri } }, { upsert: true }).catch(() => { });
            }
            // Eğer zaten jaildeyse, eski rolleri koru (üzerine yazma)

            // Jail rolü ver
            if (!roller || !roller.jailRolü) {
                console.error(`[GUARD] Jail rolü ayarlanmamış! punitivesAdd iptal edildi. Üye: ${uye.id}`);
                return;
            }

            let jailRolesToSet = uye.roles.cache.has(roller.boosterRolü) ? [roller.boosterRolü, roller.jailRolü] : [roller.jailRolü];
            let jailSuccess = false;

            // Önce atomik işlem dene (hızlı yol)
            try {
                await uye.roles.set(jailRolesToSet);
                jailSuccess = true;
            } catch (err) {
                console.error(`[GUARD] roles.set başarısız (${err.message}), fallback deneniyor... Üye: ${uye.id}`);
            }

            // Atomik işlem başarısız olduysa, rolleri tek tek çıkar + jail rolü ekle
            if (!jailSuccess) {
                try {
                    // Bot hiyerarşisinde yönetilebilen rolleri tek tek kaldır
                    let kaldirilacakRoller = uye.roles.cache.filter(r =>
                        r.name !== "@everyone" &&
                        r.editable &&
                        r.id !== roller.boosterRolü &&
                        r.id !== roller.jailRolü
                    );
                    for (let [, role] of kaldirilacakRoller) {
                        await uye.roles.remove(role, "Guard Sistemi - Jail").catch(() => { });
                    }
                    // Jail rolü ekle
                    await uye.roles.add(roller.jailRolü, "Guard Sistemi - Jail").catch(err => {
                        console.error(`[GUARD] Jail rolü eklenemedi: ${err.message} | Üye: ${uye.id}`);
                    });
                } catch (fallbackErr) {
                    console.error(`[GUARD] Fallback de başarısız: ${fallbackErr.message} | Üye: ${uye.id}`);
                }
            }

            // Jail DB kaydı oluştur (.unjail ile açılabilmesi için)
            const Jails = require('../Databases/Schemas/Punitives.Jails');
            const Punitives = require('../Databases/Schemas/Global.Punitives');

            // Ceza numarası al
            let sonCeza = await Punitives.findOne({}).sort({ No: -1 }).catch(() => null);
            let cezaNo = sonCeza ? sonCeza.No + 1 : 1;

            // Punitives kaydı oluştur
            await new Punitives({
                No: cezaNo,
                Member: uye.id,
                Staff: client.user.id,
                Reason: "Guard Sistemi Tarafından Cezalandırıldı.",
                Type: "Cezalandırılma",
                Date: Date.now(),
                Active: true
            }).save().catch(() => { });

            // Jail kaydı oluştur
            await new Jails({
                No: cezaNo,
                _id: uye.id
            }).save().catch(() => { });

            return;
        }

        if (type == "ban") return await uye.ban({ reason: "Guard Tarafından Siki Tuttu." }).catch(err => { })
    };

    async allPermissionClose(executor = null, reason = "Otomatik Guard Sistemi") {
        const Roles = require('../Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
        const { AuditLogEvent } = require('discord.js');
        let sunucu = client.guilds.cache.get(sistem.SERVER.ID);
        if (!sunucu) return;

        // Executor null ise, audit log'dan almaya çalış
        if (!executor) {
            try {
                let auditEntry = await sunucu.fetchAuditLogs({
                    limit: 10
                }).then(audit => {
                    const now = Date.now();
                    return audit.entries.find(entry =>
                        entry &&
                        entry.executor &&
                        !entry.executor.bot &&
                        entry.executor.id !== client.user.id &&
                        (now - entry.createdTimestamp) < 5000
                    );
                });

                if (auditEntry && auditEntry.executor && !auditEntry.executor.bot && auditEntry.executor.id !== client.user.id) {
                    executor = auditEntry.executor;
                }
            } catch (err) {
                // Audit log'dan executor alınamadı, sessizce devam et
            }
        }

        const perms = [PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.ManageEmojisAndStickers, PermissionFlagsBits.ManageWebhooks];
        let roller = sunucu.roles.cache.filter(rol => rol.editable).filter(rol => perms.some(yetki => rol.permissions.has(yetki)))
        roller.forEach(async (rol) => {
            await Roles.updateOne({ Role: rol.id }, { $set: { "guildID": sunucu.id, Reason: "Guard Tarafından Devre-Dışı Kaldı!", "Permissions": rol.permissions.bitfield } }, { upsert: true })
            await rol.setPermissions(0n)
        });

        if (roller) {
            let Rows = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel("Rol İzinleri Aktif Et")
                    .setStyle(ButtonStyle.Secondary)
                    .setCustomId("proc_off")
                    .setEmoji(sunucu.emojiGöster(emojiler.Onay)?.id || "✅")

            )
            let kanal = sunucu.kanalBul("guard-log")
            const owner = await sunucu.fetchOwner();

            // İşlemi yapan kişi ve zaman bilgisi
            const executorText = executor ? `**İşlem Yapan:** ${executor} (\`${executor.id}\`)\n` : '';
            const reasonText = `**İşlem Sebebi:** ${reason || "Otomatik Guard Sistemi"}\n`;
            const timestamp = `<t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`;
            const zamanText = `**Zaman:** ${timestamp}\n\n`;

            if (owner) {
                try {
                    await owner.send({
                        embeds: [new EmbedBuilder().setColor(0xFEE75C).setDescription(`**Merhaba!** ${sunucu.name}
Aşağı da listelenmekte olan rol(lerin) önemli izinleri başarıyla kapatıldı. ${sunucu.emojiGöster(emojiler.Onay) ? sunucu.emojiGöster(emojiler.Onay) : ":white_check_mark:"}

${executorText}${reasonText}${zamanText}\` ••❯ \`**İzinleri Kapatılan Rol(ler)**
${roller.size >= 1 ? roller.map(x => `\` • \` ${x} (\`${x.id}\`)`).join("\n ") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}

Yukarda bulunan rol(lerin) izinlerini tekrardan aktif etmek için, ${sunucu.name} sunucusunda bulunan \`#guard-log\` kanalında ki düğmeden aktif edebilirsin.`)]
                    });
                } catch (err) {
                    // 50007: Cannot send messages to this user (DM kapalı) - Bu normal bir durum, sessizce yakala
                }
            }

            if (kanal) kanal.send({
                content: `@everyone`, embeds: [new EmbedBuilder().setColor(0xFEE75C).setDescription(`**Merhaba!** ${sunucu.name}
Aşağı da listelenmekte olan rol(lerin) önemli izinleri başarıyla kapatıldı. ${sunucu.emojiGöster(emojiler.Onay) ? sunucu.emojiGöster(emojiler.Onay) : ":white_check_mark:"}

${executorText}${reasonText}${zamanText}\` ••❯ \`**İzinleri Kapatılan Rol(ler)**
${roller.size >= 1 ? roller.map(x => `\` • \` ${x} (\`${x.id}\`)`).join("\n ") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}

Aşağıda bulunan düğme ile tekrardan aktif edebilirsin. Bunun için sunucu sahibi veya bot sahibi olmalısın.`)], components: [Rows]
            }).then(async (msg) => {
                let tacsahip = await sunucu.fetchOwner();
                var filter = i => i.customId == "proc_off" && (ayarlar.staff.includes(i.user.id) || i.user.id === tacsahip.id)
                let collector = msg.createMessageComponentCollector({ filter, max: 1 })
                collector.on('collect', async (i) => {
                    let checkRoles = await Roles.find({})
                    if (checkRoles) checkRoles.filter(x => msg.guild.roles.cache.get(x.Role)).forEach(async (data) => {
                        let rolgetir = msg.guild.roles.cache.get(data.Role)
                        if (rolgetir) rolgetir.setPermissions(data.Permissions).catch(err => { });
                    })
                    Rows.components[0].setStyle(ButtonStyle.Success).setLabel("Başarıyla Rol İzinleri Aktif Edildi").setDisabled(true)
                    msg.edit({ components: [Rows] })
                    i.reply({
                        embeds: [new EmbedBuilder().setColor(0x57F287).setDescription(`
Başarıyla ${sunucu.name} sunucusunun **${checkRoles ? checkRoles.length >= 1 ? checkRoles.length : 0 : 0}** rolünün izinleri tekrardan aktif edildi. ${sunucu.emojiGöster(emojiler.Onay) ? sunucu.emojiGöster(emojiler.Onay) : ":white_check_mark:"}

${checkRoles.length >= 1 ? `\` ••❯ \` **İzinleri Tekrardan Açılan Rol(ler)**:\n` + checkRoles.map(x => `\` • \` ${sunucu.roles.cache.get(x.Role)} (\`${x.Role}\`)`).join("\n") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}`)],

                        flags: MessageFlags.Ephemeral
                    })
                    await Roles.deleteMany({ guildID: sunucu.id })
                })
            })
        }
    }

    connect(token) {
        if (!token) {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} Tokeni girilmediğinden dolayı bot kapanıyor...`, "error");
            process.exit()
            return;
        }
        this.login(token).then(Arven => {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} BOT kullanıma aktif edilmiştir.`, "botReady")
            require('../Init/Presence').start(this)
            this.on("clientReady", async () => {
                this.Upstaffs = require('../Plugins/Staff/_index');
                this._statSystem = global._statSystem = require('../../Global/Plugins/Staff/Sources/_settings');
                await this.startDistributors()
                let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
                if (!guild) {
                    console.log(`https://discord.com/api/oauth2/authorize?client_id=${this.user.id}&permissions=0&scope=bot%20applications.commands`)
                    return
                }
                if (guild) await guild.members.fetch().then(fetchedMembers => { })
                this._isReady = false; // Bot hazır olma durumu
                this._isConnecting = false; // Voice bağlantısı kuruluyor mu?
                this._lastReconnect = 0; // Son reconnect zamanı (cooldown için)
                // Bot başlatıldıktan sonra daha uzun bir süre bekle, sonra voice bağlantısını kontrol et
                setTimeout(async () => {
                    this._isConnecting = true;
                    let kanal = this.channels.cache.get(global.ayarlar ? global.ayarlar.botSesKanalı : "1185119806052126740")
                    if (kanal) {
                        const voiceConnection = getVoiceConnection(kanal.guild.id);
                        // Eğer zaten bağlı değilse bağlan
                        if (!voiceConnection || voiceConnection.state.status === VoiceConnectionStatus.Disconnected) {
                            await this._connectToVoice(kanal);
                        }
                    }
                    // Bağlantı kurulduktan sonra 5 saniye daha bekle, sonra event'leri aktif et
                    setTimeout(() => {
                        this._isConnecting = false;
                        this._isReady = true;
                        require('../Init/BotVoice').izle(this);
                    }, 5000);
                }, 5000); // 5 saniye bekle

            })
            this.on("voiceStateUpdate", async (oldState, newState) => {
                // Bot hazır değilse, bağlantı kuruluyorsa veya cooldown süresindeyse görmezden gel
                if (!this._isReady || this._isConnecting) return;
                if (!oldState || !oldState.member || oldState.member.id !== this.user.id) return;

                // Cooldown kontrolü (son reconnect'ten 10 saniye geçmeli)
                const now = Date.now();
                if (now - this._lastReconnect < 10000) return;

                // Gerçekten sesten düştü mü kontrol et (oldState'de channel var, newState'de yok)
                // Ayrıca oldState'in gerçekten bir voice channel olduğundan emin ol
                if (oldState.channelId && !newState.channelId && oldState.channel) {
                    this._lastReconnect = now;
                    let kanal = this.channels.cache.get(global.ayarlar ? global.ayarlar.botSesKanalı : "1185119806052126740")
                    if (kanal) {
                        await this._connectToVoice(kanal);
                        require('../Init/Presence').apply(this)
                        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} Bot sesten düştü ve tekrardan giriş yaptı.`, "reconnecting")
                    }
                }
            })
        }).catch(Arven => {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} Botun tokeni doğrulanamadı. 5 Saniye sonra tekrardan denenecektir...`, "reconnecting")
            setTimeout(() => {
                this.login().catch(Arven => {
                    this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} => Bot tokeni tamamiyle doğrulanamadı.. Bot kapanıyor...`, "error")
                    process.exit()
                })
            }, 5000)
        })
    }

    async _connectToVoice(kanal, retries = 3) {
        if (!kanal || !kanal.guild) return;

        try {
            // Mevcut voice bağlantısını kontrol et ve kapat
            const existingConnection = getVoiceConnection(kanal.guild.id);
            if (existingConnection) {
                try {
                    existingConnection.destroy();
                    // Bağlantı kapatıldıktan sonra kısa bir bekleme
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (err) {
                    // Sessizce görmezden gel
                }
            }

            // Yeni bağlantıyı kur
            const connection = joinVoiceChannel({
                channelId: kanal.id,
                guildId: kanal.guild.id,
                adapterCreator: kanal.guild.voiceAdapterCreator
            });

            // Bağlantı durumunu dinle
            connection.on(VoiceConnectionStatus.Ready, () => {
                // Bağlantı başarılı - log yok
            });

            connection.on(VoiceConnectionStatus.Disconnected, () => {
                // Bağlantı kesildi - otomatik yeniden bağlanacak
            });

            connection.on('error', (err) => {
                const errMsg = err?.message || err?.toString() || '';
                // IP discovery ve encryption mode hatalarını sessizce görmezden gel
                if (errMsg.includes('IP discovery') ||
                    errMsg.includes('socket closed') ||
                    errMsg.includes('No compatible encryption modes')) {
                    // Bu hataları sessizce görmezden gel ve retry yap
                    if (retries > 0) {
                        setTimeout(() => {
                            this._connectToVoice(kanal, retries - 1);
                        }, 2000);
                    }
                    return;
                }
                // Diğer hatalar için log (sadece önemli hatalar)
            });

            return connection;
        } catch (err) {
            const errMsg = err?.message || err?.toString() || '';
            // IP discovery ve encryption mode hatalarını sessizce görmezden gel
            if (errMsg.includes('IP discovery') ||
                errMsg.includes('socket closed') ||
                errMsg.includes('No compatible encryption modes')) {
                // Retry mekanizması
                if (retries > 0) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    return this._connectToVoice(kanal, retries - 1);
                }
                return; // Sessizce başarısız ol
            }
            // Diğer hatalar için throw
            throw err;
        }
    }

}

module.exports = { ARVEN }