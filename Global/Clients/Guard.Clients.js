const { Client, Collection, GatewayIntentBits, Partials, ActionRowBuilder, ButtonBuilder, EmbedBuilder, ButtonStyle, PermissionFlagsBits, MessageFlags, ActivityType } = require("discord.js");
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus } = require('@discordjs/voice')
const fs = require('fs')
const path = require('path')
const { glob } = require("glob");
const { promisify } = require("util");
const globPromise = promisify(glob);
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
let TAC = []
const { bgBlue, black, green } = require("chalk");
// const DISCORD_LOGS = require('discord-logs') // v14 ile uyumlu değil, yoruma alındı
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
        this.sistem = this.system = require('../Settings/_system.json');

        GUILD.fetch(this.sistem.SERVER.ID)
        this.users.getUser = GetUser;
        this.Upstaffs = {}
        this._statSystem = global._statSystem = {}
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
        require('../Prototypes/_user');
        this.botName;
        this.commands = new Collection();
        this.slashcommands = new Collection();
        this.aliases = new Collection();
        ensureCommandHotReload(this, { colorHex: '#D9A384' });
        this.setMaxListeners(10000);



        this.on("guildUnavailable", async (guild) => { })
            .on("disconnect", () => this.logger.log("Bot is disconnecting...", "disconnecting"))
            .on("reconnecting", () => this.logger.log("Bot reconnecting...", "reconnecting"))
            .on("error", (e) => {
                // "Received one or more errors" hatası Discord.js'in @sapphire/shapeshift validation'ından geliyor
                // Builder'lara beklenmeyen property'ler geçirildiğinde oluşur (guild, requiresColons, managed, available, _roles, author)
                // Bu hatalar kritik değil ve botun çalışmasını engellemez, sadece validation uyarılarıdır
                // Discord.js'in internal validation mekanizması builder'ların toJSON() metodunu çağırdığında bu hataları tespit eder
                if (e?.message && (e.message.includes('Received one or more errors') || e.message.includes('Received unexpected property'))) {
                    // Sessizce görmezden gel - bu hatalar kritik değil
                    return;
                }
                this.logger.log(e?.message || e?.toString() || e, "error");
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
        });
        process.on("warning", (warn) => { this.logger.log(warn, "varn") });
        process.on("beforeExit", () => { });
        process.on("uncaughtException", err => {
            const hata = err.stack.replace(new RegExp(`${__dirname}/`, "g"), "./");
            // process.exit(1);
        });

    }

    async fetchCommands(active = true, slash = false) {
        if (slash) {
            const slashcommands = await globPromise(`../../Server/${this.botName}/_slashcommands/*/*.js`);
            const arrSlash = [];
            slashcommands.forEach((value) => {
                const file = require(value);
                if (!file?.name) return;
                this.slashcommands.set(file.name, file);

                if (["MESSAGE", "USER"].includes(file.type)) delete file.description;
                arrSlash.push(file);

            });
            this.on("clientReady", async () => {
                let fetchGuild = await this.guilds.cache.get(global.sistem.SERVER.ID)
                if (fetchGuild) await fetchGuild.commands.set(arrSlash);
            })
        }
        if (!active) return;

        this.commands.clear();
        this.aliases.clear();
        this._commandFileIndex.clear();

        let dirs = fs.readdirSync("./_commands", { encoding: "utf8" });
        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} ${dirs.length} kategori başarıyla yüklendi.`, "category");
        await GUILD.fetch(this.sistem.SERVER.ID)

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
        await GUILD.fetch(this.sistem.SERVER.ID)
        let dirs = fs.readdirSync('./_events', { encoding: "utf8" });

        await Promise.all(dirs.map(async (dir) => {
            let files = fs.readdirSync(`../../Server/${this.botName}/_events/${dir}`, { encoding: "utf8" }).filter(file => file.endsWith(".js"));
            await Promise.all(files.map(async (file) => {
                try {
                    let referans = require(`../../Server/${this.botName}/_events/${dir}/${file}`);
                    // voiceChannelMute gibi özel eventler için config kontrolü yap
                    if (referans && referans.config && referans.config.Event) {
                        // Eğer referans bir fonksiyon değilse atla (client.on kullanılan dosyalar)
                        if (typeof referans !== 'function') {
                            console.log(`[${this.botName}] Event skipped (not a function): ${dir}/${file}`);
                            return;
                        }
                        console.log(`[${this.botName}] Event registered: ${referans.config.Event} from ${dir}/${file}`);
                        this.on(referans.config.Event, this._wrapGuardEvent(referans, `${dir}/${file}`));
                    } else {
                        console.log(`[${this.botName}] Event skipped (no config): ${dir}/${file}`);
                    }
                } catch (err) {
                    console.error(`[${this.botName}] Event load error ${dir}/${file}:`, err.message);
                }
            }));
        }));
    }

    // Guard eventleri yalnızca ana sunucuda çalışır (emoji sunucusu / çıkılan sunucular koruma tetiklemez);
    // async handler hataları yakalanır, silinmiş/çıkılmış kaynak hataları (Unknown Guild/Channel/Message/Member/Role) yutulur
    _wrapGuardEvent(handler, label) {
        const { Guild } = require('discord.js');
        const ignoredCodes = new Set([10003, 10004, 10007, 10008, 10011]);
        return (...args) => {
            for (const arg of args) {
                const guild = arg instanceof Guild ? arg : (arg && arg.guild instanceof Guild ? arg.guild : null);
                if (guild) {
                    if (guild.id !== this.sistem.SERVER.ID) return;
                    break;
                }
            }
            let result;
            try {
                result = handler(...args);
            } catch (err) {
                if (!ignoredCodes.has(err?.code)) this.logger.log(`[${label}] ${err?.message || err}`, "error");
                return;
            }
            if (result && typeof result.catch === 'function') {
                result.catch(err => {
                    if (!ignoredCodes.has(err?.code)) this.logger.log(`[${label}] ${err?.message || err}`, "error");
                });
            }
        };
    }

    async checkMember(id, type, process = "İşlem Bulunamadı.") {
        let guild = this.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return false;
        let uye = guild.members.cache.get(id)
        if (!uye) uye = await guild.members.fetch(id).catch(() => null);
        if (!uye) return false;

        // Cache kontrolü (5 saniyelik TTL - safe/whitelist değişikliklerinin hızlı yansıması için)
        const now = Date.now();
        if (!this._guardCache || (now - this._guardLastFetch > 5000)) {
            this._guardCache = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
            this._guardLastFetch = now;
        }
        if (!this._guildSettingsCache || (now - this._guildSettingsLastFetch > 5000)) {
            const Sunucu = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
            this._guildSettingsCache = Sunucu ? Sunucu.Ayarlar : null;
            this._guildSettingsLastFetch = now;
        }

        let Whitelist = this._guardCache;
        let guildSettings = this._guildSettingsCache;

        if (!Whitelist || !guildSettings) return false;

        // Whitelist belgesi var ama guildProtection alanı açıkça false ise guard kapalıdır —
        // undefined/null durumu güvenli tarafta kalır (guard aktif sayılır)
        if (Whitelist.guildProtection === false) return true;

        // Staff, owner, unManageable, BOTS kontrolü
        if (uye.id === this.user.id || uye.id === uye.guild.ownerId || (Whitelist.unManageable || []).some(g => uye.id === g || uye.roles.cache.has(g)) || (Whitelist.BOTS || []).some(g => uye.id === g || uye.roles.cache.has(g)) || (guildSettings.staff || []).includes(uye.id)) {
            return true;
        }
        if (!type) return false;

        const isAuthorized = (accessList) => (Whitelist.fullAccess || []).some(g => uye.id === g || uye.roles.cache.has(g)) || (accessList || []).some(g => uye.id === g || uye.roles.cache.has(g));

        const getActionLimit = (actionType) => {
            // Default değerler (veritabanında yoksa kullanılır)
            const defaults = {
                emoji: { count: 3, time: "3m" },
                sticker: { count: 3, time: "3m" },
                roles: { count: 5, time: "3m" },
                channels: { count: 3, time: "3m" },
                ban: { count: 3, time: "3m" },
                kick: { count: 3, time: "3m" },
                prune: { count: 3, time: "3m" },
                rolegive: { count: 5, time: "3m" },
                guild: { count: 2, time: "3m" },
                bot: { count: 2, time: "3m" },
                member: { count: 5, time: "3m" },
                webhook: { count: 3, time: "3m" },
            };

            // Veritabanındaki değer veya default
            const cfg = Whitelist.actionLimits?.[actionType] || defaults[actionType];
            if (!cfg) return null;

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
            case "prune": if (isAuthorized(Whitelist.kickAccess || [])) { const al = getActionLimit("prune"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "prune"); } break;
            case "rolegive": if (isAuthorized(Whitelist.roleGiveAccess || [])) { const al = getActionLimit("rolegive"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "rolegive"); } break;
            case "webhook": if (isAuthorized(Whitelist.webhookAccess || [])) { const al = getActionLimit("webhook"); return this.checkProcessLimit(uye, al?.limit, al?.time, process, "webhook"); } break;
        }
        return false;
    }

    async checkProcessLimit(uye, limit, zaman, process, actionType = 'global') {
        // Staff, owner, unManageable ve BOTS kontrolü - Bu kullanıcılar limit kontrolünden muaf
        let Whitelist = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        let Sunucu = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        if (Sunucu && Sunucu.Ayarlar && Sunucu.Ayarlar.staff && Array.isArray(Sunucu.Ayarlar.staff)) {
            if (uye.id === this.user.id || uye.id === uye.guild.ownerId || (Whitelist.unManageable || []).some(g => uye.id === g || uye.roles.cache.has(g)) || (Whitelist.BOTS || []).some(g => uye.id === g || uye.roles.cache.has(g)) || (Sunucu.Ayarlar.staff || []).includes(uye.id)) {
                return true; // Staff ve diğer korumalı kullanıcılar limit kontrolünden muaf
            }
        }

        let id = uye.id

        // Üye/rol bazlı özel limit kontrolü (memberLimits)
        const memberLimits = Whitelist.memberLimits || {};
        // Önce üyenin ID'sine bak, sonra rollerine bak
        let customEntry = memberLimits[id];
        if (!customEntry) {
            const roleIds = [...(uye.roles?.cache?.keys() || [])].reverse(); // en yüksek rol önce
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

        // Gece modu kontrolü (Türkiye saati 02:00-12:00 arası limitleri yarıya indir)
        if (Whitelist.nightMode !== false) {
            const turkeyHour = (new Date().getUTCHours() + 3) % 24;
            if (turkeyHour >= 2 && turkeyHour < 12) {
                limit = Math.max(1, Math.ceil(limit / 2));
            }
        }

        // Her aksiyon tipi ayrı sayaç için bileşik key
        const mapKey = `${id}:${actionType}`;

        // Önce Map'ten oku (hızlı), yoksa DB'den yükle
        let limitController = dataLimit.get(mapKey)
        if (!limitController) {
            let dbRecord = await GuardRateLimit.findOne({ userID: id, guildID: sistem.SERVER.ID, actionType })
            limitController = dbRecord ? dbRecord.actions.filter(a => Date.now() - a.date < ms(zaman)) : []
        }

        let type = { proc: process, date: Date.now() }
        limitController.push(type)
        dataLimit.set(mapKey, limitController)

        // DB'ye persist et (restart'ta kaybolmasın)
        let expiresAt = new Date(Date.now() + ms(zaman))
        GuardRateLimit.updateOne(
            { userID: id, guildID: sistem.SERVER.ID, actionType },
            { $set: { actions: limitController, expiresAt } },
            { upsert: true }
        ).catch(err => console.error('[GUARD_RATE_LIMIT] DB yazma hatası:', err))

        setTimeout(() => {
            if (dataLimit.has(mapKey)) { dataLimit.delete(mapKey) }
            GuardRateLimit.deleteOne({ userID: id, guildID: sistem.SERVER.ID, actionType }).catch(() => { })
        }, ms(zaman))

        if (limitController.length >= limit) {
            let loged = uye.guild.kanalBul("guard-log");
            let taslak = `${uye} (\`${uye.id}\`) isimli güvenli listesinde ki yönetici işlem sınırını aştığı için "__${process}__" zoruyla cezalandırıldı.
\`\`\`fix
Son Yapılan işlemleri;
${limitController.sort((a, b) => b.date - a.date).map((x, index) => `${index + 1}. | ${x.proc} | ${tarihsel(x.date)}`).join("\n")}
                \`\`\``
            if (loged) loged.send(taslak);
            let taç = uye.guild.members.cache.get(uye.guild.ownerId)
            if (taç) taç.send(taslak).catch(err => { })
            // Limit aşıldığında temizle
            dataLimit.delete(mapKey)
            GuardRateLimit.deleteOne({ userID: id, guildID: sistem.SERVER.ID, actionType }).catch(() => { })
            return false
        } else {
            return true
        }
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
    async queryManage(oldData, newData) {
        const guildSettings = require('../Databases/Schemas/Global.Guild.Settings');
        let veriData = await guildSettings.findOne({ guildID: sistem.SERVER.ID }).lean();
        let sunucuData = veriData?.Ayarlar;
        if (!sunucuData) return;

        let setUpdate = {};
        let pullUpdate = {};
        let pushUpdate = {};
        let needsUpdate = false;

        const singleFields = [
            'tagRolü', 'muteRolü', 'jailRolü', 'şüpheliRolü', 'yasaklıTagRolü',
            'vipRolü', 'Katıldı', 'altilkyetki', 'etkinlikKatılımcısı',
            'cekilisKatılımcısı', 'TerfiLog', 'kurallarKanalı', 'hoşgeldinKanalı',
            'chatKanalı', 'toplantıKanalı', 'davetKanalı', 'etiketKanalı',
            'publicKategorisi', 'registerKategorisi', 'streamerKategorisi',
            'photoChatKanalı', 'rphotoChatKanalı', 'sleepRoom', 'başlangıçYetki'
        ];

        for (const field of singleFields) {
            if (sunucuData[field] === oldData) {
                setUpdate[`Ayarlar.${field}`] = newData;
                needsUpdate = true;
            }
        }

        const arrayFields = [
            'erkekRolleri', 'kadınRolleri', 'kayıtsızRolleri', 'Yetkiler',
            'teyitciRolleri', 'kurucuRolleri', 'ayrıkKanallar', 'izinliKanallar',
            'rolPanelRolleri', 'üstYönetimRolleri', 'altYönetimRolleri', 'yönetimRolleri',
            'banHammer', 'jailHammer', 'voiceMuteHammer', 'muteHammer', 'warnHammer', 'coinChat'
        ];

        for (const field of arrayFields) {
            const values = Array.isArray(sunucuData[field]) ? sunucuData[field] : [];
            if (values.includes(oldData)) {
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

        if (!needsUpdate) return;

        let updateQuery = {};
        if (Object.keys(setUpdate).length) updateQuery.$set = setUpdate;
        if (Object.keys(pullUpdate).length) updateQuery.$pull = pullUpdate;
        if (Object.keys(pushUpdate).length) updateQuery.$push = pushUpdate;

        await guildSettings.updateOne({ guildID: sistem.SERVER.ID }, updateQuery, { upsert: true });
    }

    async punitivesAdd(id, type) {
        let guild = client.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return;
        let uye = guild.members.cache.get(id)
        if (!uye) {
            try { uye = await guild.members.fetch(id); } catch (e) { }
        }
        if (!uye) return;
        if (type == "jail") {
            if (uye.voice.channel) await uye.voice.disconnect().catch(err => { })

            // Eski rolleri kaydet
            const leftRoles = require('../Databases/Schemas/Users.Left.Roles');
            let rolleri = uye.roles.cache.filter(x => x.name !== "@everyone").map(x => x.id);
            if (rolleri.length > 0) await leftRoles.updateOne({ _id: uye.id }, { $set: { "_roles": rolleri } }, { upsert: true }).catch(() => { });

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
        if (type == "ban") return uye.ban({ reason: "Guard Tarafından Siki Tuttu." }).catch(async (err) => {

        })
    };

    async allPermissionClose(executor = null, reason = "Otomatik Guard Sistemi") {
        // Sonsuz döngü önleme: Eğer zaten bir allPermissionClose işlemi devam ediyorsa, yeni bir tane başlatma
        if (this._allPermissionCloseRunning) {
            return;
        }
        this._allPermissionCloseRunning = true;

        try {
            const Roles = require('../Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
            const GUILD_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');
            const { AuditLogEvent } = require('discord.js');
            let sunucu = this.guilds.cache.get(sistem.SERVER.ID);
            if (!sunucu) {
                this._allPermissionCloseRunning = false;
                return;
            }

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
                            entry.executor.id !== this.user.id &&
                            (now - entry.createdTimestamp) < 5000
                        );
                    });

                    if (auditEntry && auditEntry.executor && !auditEntry.executor.bot && auditEntry.executor.id !== this.user.id) {
                        executor = auditEntry.executor;
                    }
                } catch (err) {
                    // Audit log'dan executor alınamadı, sessizce devam et
                }
            }

            // Ayarlar değişkenini tanımla
            let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
            let ayarlar = guildSettings ? guildSettings.Ayarlar : { staff: [] };

            // Sadece belirli permissionları olan rolleri al
            const perms = [PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.ManageEmojisAndStickers, PermissionFlagsBits.ManageWebhooks];
            let roller = sunucu.roles.cache.filter(rol =>
                rol.editable &&
                perms.some(yetki => rol.permissions.has(yetki))
            );

            // Rolleri geri yükle (for...of ile async işlem için)
            let kapatılanRolSayısı = 0;
            let başarısızRolSayısı = 0;
            let rollerArray = Array.from(roller.values());

            for (let i = 0; i < rollerArray.length; i++) {
                let rol = rollerArray[i];
                try {
                    // Önce yedekle
                    await Roles.updateOne(
                        { Role: rol.id },
                        { $set: { "guildID": sunucu.id, Reason: "Guard Tarafından Devre-Dışı Kaldı!", "Permissions": rol.permissions.bitfield } },
                        { upsert: true }
                    );

                    // Sonra tüm yetkileri kapat (0n = hiçbir yetki yok)
                    await rol.setPermissions(0n);

                    kapatılanRolSayısı++;


                    // Rate limiting için kısa bir bekleme (Discord API rate limit)
                    if (i < rollerArray.length - 1) {
                        await new Promise(resolve => setTimeout(resolve, 100)); // 100ms bekle
                    }
                } catch (err) {
                    başarısızRolSayısı++;
                }
            }

            // Tüm rollerin kapatıldığını kontrol et
            let kapatılmamışRoller = [];
            for (let rol of rollerArray) {
                try {
                    let kontrolRol = sunucu.roles.cache.get(rol.id);
                    if (kontrolRol && kontrolRol.permissions.bitfield > 0n) {
                        kapatılmamışRoller.push(rol.id);
                    }
                } catch (err) {
                    // Rol silinmiş olabilir, atla
                }
            }

            if (kapatılmamışRoller.length > 0) {
                // Tekrar dene
                for (let rolId of kapatılmamışRoller) {
                    try {
                        let rol = sunucu.roles.cache.get(rolId);
                        if (rol) {
                            await rol.setPermissions(0n);
                        }
                    } catch (err) {
                        // Sessizce devam et
                    }
                }
            }

            if (roller && roller.size > 0) {
                const leftRoles = require('../Databases/Schemas/Users.Left.Roles');
                let eskiRolVerisi = executor ? await leftRoles.findOne({ _id: executor.id }).catch(() => null) : null;
                let eskiRolVar = !!(executor && eskiRolVerisi && Array.isArray(eskiRolVerisi._roles) && eskiRolVerisi._roles.length > 0);

                let Rows = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel("Rol İzinleri Aktif Et")
                        .setStyle(ButtonStyle.Secondary)
                        .setCustomId("proc_off")
                        .setEmoji(sunucu.emojiGöster(emojiler.Onay)?.id || "✅"),
                    new ButtonBuilder()
                        .setLabel("Eski Rolleri Ver")
                        .setStyle(ButtonStyle.Secondary)
                        .setCustomId(`guard_eskirol_${executor ? executor.id : 'none'}`)
                        .setEmoji(sunucu.emojiGöster(emojiler.staff)?.id || "🛡️")
                        .setDisabled(!eskiRolVar)

                )
                let kanal = sunucu.kanalBul("guard-log")
                const owner = await sunucu.fetchOwner();

                // İşlemi yapan kişi ve zaman bilgisi
                const executorText = executor ? `**İşlem Yapan:** ${executor} (\`${executor.id}\`)\n` : '';
                const reasonText = `**İşlem Sebebi:** ${reason || "Otomatik Guard Sistemi"}\n`;
                const timestamp = `<t:${String(Math.floor(Date.now() / 1000)).slice(0, 10)}:R>`;
                const zamanText = `**Zaman:** ${timestamp}\n\n`;

                // Owner'a mesaj gönder (await et)
                if (owner) {
                    try {
                        const onayEmojiOwner = sunucu.emojiGöster(emojiler.Onay) || ":white_check_mark:";
                        await owner.send({
                            embeds: [new EmbedBuilder().setColor(0xFEE75C).setDescription(`**Merhaba!** ${sunucu.name}
Aşağı da listelenmekte olan rol(lerin) önemli izinleri başarıyla kapatıldı. ${onayEmojiOwner}

${executorText}${reasonText}${zamanText}\` ••❯ \`**İzinleri Kapatılan Rol(ler)**
${roller.size >= 1 ? roller.map(x => `\` • \` ${x} (\`${x.id}\`)`).join("\n ") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}

Yukarda bulunan rol(lerin) izinlerini tekrardan aktif etmek için, ${sunucu.name} sunucusunda bulunan \`#guard-log\` kanalında ki düğmeden aktif edebilirsin.`)]
                        });
                    } catch (err) {
                        // 50007: Cannot send messages to this user (DM kapalı) - Bu normal bir durum, sessizce yakala
                    }
                }

                // Guard-log kanalına mesaj gönder (await et)
                if (kanal) {
                    try {
                        const onayEmoji = sunucu.emojiGöster(emojiler.Onay) || ":white_check_mark:";
                        let msg = await kanal.send({
                            content: `@everyone`, embeds: [new EmbedBuilder().setColor(0xFEE75C).setDescription(`**Merhaba!** ${sunucu.name}
Aşağı da listelenmekte olan rol(lerin) önemli izinleri başarıyla kapatıldı. ${onayEmoji}

${executorText}${reasonText}${zamanText}\` ••❯ \`**İzinleri Kapatılan Rol(ler)**
${roller.size >= 1 ? roller.map(x => `\` • \` ${x} (\`${x.id}\`)`).join("\n ") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}

Aşağıda bulunan düğme ile tekrardan aktif edebilirsin. Bunun için sunucu sahibi veya bot sahibi olmalısın.`)], components: [Rows]
                        });

                        // Button collector'ı ayarla (async olarak devam et, bot kapanmasını bekleme)
                        let tacsahip = await sunucu.fetchOwner();
                        var filter = i => i.customId == "proc_off" && ((ayarlar.staff && ayarlar.staff.includes(i.user.id)) || i.user.id === tacsahip.id)
                        let collector = msg.createMessageComponentCollector({ filter, max: 1, time: 600000 }) // 10 dakika timeout
                        collector.on('collect', async (i) => {
                            try {
                                await i.deferUpdate();
                                let checkRoles = await Roles.find({ guildID: sunucu.id })
                                if (checkRoles && checkRoles.length > 0) {
                                    // Rolleri geri yükle (for...of ile async işlem için)
                                    for (let data of checkRoles) {
                                        let rolgetir = msg.guild.roles.cache.get(data.Role)
                                        if (rolgetir) {
                                            await rolgetir.setPermissions(data.Permissions).catch(err => { });
                                        }
                                    }
                                }
                                Rows.components[0].setStyle(ButtonStyle.Success).setLabel("Başarıyla Rol İzinleri Aktif Edildi").setDisabled(true)
                                msg.edit({ components: [Rows] }).catch(err => { })
                                const onayEmojiFollowUp = sunucu.emojiGöster(emojiler.Onay) || ":white_check_mark:";
                                const iptalEmoji = sunucu.emojiGöster(emojiler.Iptal) || ":x:";
                                i.followUp({
                                    embeds: [new EmbedBuilder().setColor(0x57F287).setDescription(`
Başarıyla ${sunucu.name} sunucusunun **${checkRoles ? checkRoles.length >= 1 ? checkRoles.length : 0 : 0}** rolünün izinleri tekrardan aktif edildi. ${onayEmojiFollowUp}

${checkRoles && checkRoles.length >= 1 ? `\` ••❯ \` **İzinleri Tekrardan Açılan Rol(ler)**:\n` + checkRoles.map(x => `\` • \` ${sunucu.roles.cache.get(x.Role)} (\`${x.Role}\`)`).join("\n") : `\` • \` İzinleri Kapatılan Rol Bulunamadı!`}`)],

                                    flags: MessageFlags.Ephemeral
                                }).catch(err => { })
                                await Roles.deleteMany({ guildID: sunucu.id }).catch(err => { })
                            } catch (err) {
                                const iptalEmojiError = sunucu.emojiGöster(emojiler.Iptal) || ":x:";
                                i.followUp({ content: `${iptalEmojiError} İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            }
                        })
                        collector.on('end', (collected, reason) => {
                            // Collector sonlandı, hata yoksa log atma
                            if (reason === 'time' || reason === 'limit') {
                                // Normal sonlanma, sorun yok
                            }
                        })
                        collector.on('error', (err) => {
                            // Sessizce devam et
                        })

                        // "Eski Rolleri Ver" düğmesi - sadece .tester eklenen kişiler (ayarlar.staff) veya
                        // Discord üzerinde Administrator izni olan kişiler kullanabilir (kurucu rolleri dahil DEĞİL).
                        if (executor && eskiRolVar) {
                            let eskiRolFilter = i => i.customId === `guard_eskirol_${executor.id}` &&
                                ((ayarlar.staff && ayarlar.staff.includes(i.user.id)) || (i.member && i.member.permissions && i.member.permissions.has(PermissionFlagsBits.Administrator)))
                            let eskiRolCollector = msg.createMessageComponentCollector({ filter: eskiRolFilter, time: 600000 })

                            eskiRolCollector.on('collect', async (i) => {
                                try {
                                    let guncelVeri = await leftRoles.findOne({ _id: executor.id }).catch(() => null);
                                    if (!guncelVeri || !Array.isArray(guncelVeri._roles) || guncelVeri._roles.length === 0) {
                                        return i.reply({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} ${executor} isimli kişinin kayıtlı eski rolü bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                    }

                                    const formattedRoles = guncelVeri._roles.map(rid => {
                                        const rol = sunucu.roles.cache.get(rid);
                                        return rol ? `\` • \` ${rol} (\`${rol.name}\`)` : `\` • \` \`Silinmiş Rol\` (<@&${rid}>)`;
                                    }).join("\n");

                                    const onayRow = new ActionRowBuilder().addComponents(
                                        new ButtonBuilder().setCustomId(`guard_eskirol_onay_${executor.id}`).setLabel("Onayla ve Ver").setStyle(ButtonStyle.Success).setEmoji(sunucu.emojiGöster(emojiler.Onay)?.id || "✅"),
                                        new ButtonBuilder().setCustomId(`guard_eskirol_iptal_${executor.id}`).setLabel("İptal").setStyle(ButtonStyle.Danger).setEmoji(sunucu.emojiGöster(emojiler.Iptal)?.id || "❌")
                                    );

                                    const onayMsg = await i.reply({
                                        embeds: [new EmbedBuilder().setColor(0xFEE75C).setDescription(`${executor} isimli kişinin cezalandırılmadan/sunucudan atılmadan önceki rol(ler)i aşağıda listelenmiştir. Onaylarsan bu roller tekrardan üstüne tanımlanacaktır.\n\n**Rol(ler):**\n${formattedRoles}`)],
                                        components: [onayRow],
                                        flags: MessageFlags.Ephemeral,
                                        withResponse: true
                                    }).then(r => r.resource?.message).catch(() => null);
                                    if (!onayMsg) return;

                                    const onayFilter = (i2) => i2.user.id === i.user.id && (i2.customId === `guard_eskirol_onay_${executor.id}` || i2.customId === `guard_eskirol_iptal_${executor.id}`);
                                    const onayCollector = onayMsg.createMessageComponentCollector({ filter: onayFilter, max: 1, time: 60000 });

                                    onayCollector.on('collect', async (i2) => {
                                        if (i2.customId === `guard_eskirol_iptal_${executor.id}`) {
                                            return i2.update({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} İşlem iptal edildi.`, embeds: [], components: [] }).catch(() => { });
                                        }
                                        try {
                                            await i2.deferUpdate().catch(() => { });
                                            const hedefUye = await sunucu.members.fetch(executor.id).catch(() => null);
                                            if (!hedefUye) {
                                                return i2.followUp({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} Üye sunucuda bulunamadığı için roller verilemedi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                            }

                                            const verilecekRoller = guncelVeri._roles.filter(rid => sunucu.roles.cache.get(rid));
                                            if (verilecekRoller.length === 0) {
                                                return i2.followUp({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} Verilebilecek mevcut bir rol bulunamadı (tümü silinmiş olabilir).`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                            }

                                            // Hedef hâlâ jaildeyse cezasından da çıkar
                                            if (roller && roller.jailRolü && hedefUye.roles.cache.has(roller.jailRolü)) {
                                                const Jail = require('../Databases/Schemas/Punitives.Jails');
                                                const Punitives = require('../Databases/Schemas/Global.Punitives');
                                                const cezakontrol = await Jail.findById(hedefUye.id).catch(() => null);
                                                if (cezakontrol) {
                                                    await Jail.deleteOne({ _id: hedefUye.id }).catch(() => { });
                                                    await Punitives.updateOne({ No: cezakontrol.No }, { $set: { Active: false, Expried: Date.now(), Remover: i2.user.id } }, { upsert: true }).catch(() => { });
                                                }
                                            }

                                            await hedefUye.roles.set(verilecekRoller).catch(() => { });
                                            await leftRoles.deleteOne({ _id: executor.id }).catch(() => { });

                                            Rows.components[1].setStyle(ButtonStyle.Success).setLabel("Eski Roller Verildi").setDisabled(true);
                                            msg.edit({ components: [Rows] }).catch(() => { });

                                            i2.followUp({ content: `${sunucu.emojiGöster(emojiler.Onay) || "✅"} Başarıyla ${executor} isimli kişiye eski rolleri (**${verilecekRoller.length}**) tekrardan verildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                        } catch (err) {
                                            i2.followUp({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                        }
                                    });

                                    onayCollector.on('end', (collected) => {
                                        if (collected.size === 0) onayMsg.edit({ components: [] }).catch(() => { });
                                    });
                                } catch (err) {
                                    i.reply({ content: `${sunucu.emojiGöster(emojiler.Iptal) || "❌"} İşlem sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                }
                            });

                            eskiRolCollector.on('error', () => { });
                        }
                    } catch (err) {
                        // Sessizce devam et
                    }
                }
            }
        } finally {
            // Flag'i sıfırla (hata olsa bile)
            this._allPermissionCloseRunning = false;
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
            this.on("clientReady", async () => {
                let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
                if (!guild) {
                    return process.exit();
                }

                this.Upstaffs = require('../Plugins/Staff/_index');
                this._statSystem = global._statSystem = require('../../Global/Plugins/Staff/Sources/_settings');
                this._isReady = false; // Bot hazır olma durumu
                this._isConnecting = false; // Voice bağlantısı kuruluyor mu?
                this._lastReconnect = 0; // Son reconnect zamanı (cooldown için)
                if (this.botName == "Sync") {
                    // Bot başlatıldıktan sonra kısa bir süre bekle, sonra voice bağlantısını kontrol et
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
                        require('../Init/Presence').start(this)
                        // Bağlantı kurulduktan sonra 5 saniye daha bekle, sonra event'leri aktif et
                        setTimeout(() => {
                            this._isConnecting = false;
                            this._isReady = true;
                        }, 5000);
                    }, 5000);
                } else {
                    this._isReady = true;
                    // Guard_I ve Guard_II: açılıştan kısa süre sonra görünmez yap ve seste kalmasını engelle
                    if (this.botName == "Guard_I" || this.botName == "Guard_II") {
                        setTimeout(() => {
                            try {
                                if (this.user) this.user.setPresence({ status: "invisible" });
                            } catch (_) { }
                        }, 3000); // birkaç saniye sonra invisible
                        try {
                            const vc = getVoiceConnection(guild.id);
                            if (vc) vc.destroy();
                        } catch (_) { }

                        // Periyodik olarak voice bağlantısını ve presence'ı kontrol et
                        setInterval(() => {
                            try {
                                const vc = getVoiceConnection(guild.id);
                                if (vc) vc.destroy();
                            } catch (_) { }
                            try {
                                if (this.user && this.user.presence?.status !== "invisible") {
                                    this.user.setPresence({ status: "invisible" });
                                }
                            } catch (_) { }
                        }, 10000); // 10 saniye
                    }
                }
                if (guild) await guild.members.fetch().then(fetchedMembers => { })
                let Whitelist = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                if (!Whitelist) await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $setOnInsert: { guildID: sistem.SERVER.ID } }, { upsert: true })
            })
            this.on("voiceStateUpdate", async (oldState, newState) => {
                // Bot hazır değilse, bağlantı kuruluyorsa veya cooldown süresindeyse görmezden gel
                if (!this._isReady || this._isConnecting) return;
                if (!oldState || !oldState.member || oldState.member.id !== this.user.id) return;

                // Cooldown kontrolü (son reconnect'ten 10 saniye geçmeli)
                const now = Date.now();
                if (now - this._lastReconnect < 10000) return;

                // Guard_I ve Guard_II voice'a bağlanmamalı, sadece Sync bağlanmalı
                if (this.botName == "Guard_I" || this.botName == "Guard_II") {
                    // Her ihtimale karşı ses bağlantısını kapat
                    try {
                        const vc = getVoiceConnection(newState.guild.id);
                        if (vc) vc.destroy();
                        if (newState?.member?.voice?.disconnect) newState.member.voice.disconnect().catch(() => { });
                    } catch (_) { }
                    return;
                }

                // Gerçekten sesten düştü mü kontrol et (oldState'de channel var, newState'de yok)
                // Ayrıca oldState'in gerçekten bir voice channel olduğundan emin ol
                if (oldState.channelId && !newState.channelId && oldState.channel) {
                    this._lastReconnect = now;
                    let kanal = this.channels.cache.get(global.ayarlar ? global.ayarlar.botSesKanalı : "1185119806052126740")
                    if (kanal) {
                        try {
                            joinVoiceChannel({ channelId: kanal.id, guildId: kanal.guild.id, adapterCreator: kanal.guild.voiceAdapterCreator }).catch(err => {
                                const errMsg = err?.message || err?.toString() || '';
                                if (errMsg.includes('IP discovery') ||
                                    errMsg.includes('socket closed') ||
                                    errMsg.includes('No compatible encryption modes')) {
                                    return; // Bu hataları görmezden gel
                                }
                                // Diğer hatalar için log (sadece önemli hatalar)
                            });
                        } catch (err) {
                            const errMsg = err?.message || err?.toString() || '';
                            if (errMsg.includes('IP discovery') ||
                                errMsg.includes('socket closed') ||
                                errMsg.includes('No compatible encryption modes')) {
                                return; // Bu hataları görmezden gel
                            }
                            // Diğer hatalar için log (sadece önemli hatalar)
                        }
                        // Guard_I ve Guard_II görünmez kalmalı; sadece Sync statüsünü güncellesin
                        if (this.botName == "Sync") {
                            require('../Init/Presence').apply(this)
                        } else if (this.botName == "Guard_I" || this.botName == "Guard_II") {
                            try {
                                this.user.setPresence({ status: "invisible" });
                            } catch (_) { }
                        }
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