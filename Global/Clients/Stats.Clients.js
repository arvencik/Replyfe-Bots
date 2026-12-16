const { Client, Collection, GatewayIntentBits, Partials, ActivityType } = require("discord.js");
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus } = require('@discordjs/voice')
const fs = require('fs')
const path = require('path')
const { bgBlue, black, green } = require("chalk");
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
global.sistem = global.system = _sistemCore;
const { GUILD } = require('../../Global/Init/Settings');
const { glob } = require("glob");
const { promisify } = require("util");
const globPromise = promisify(glob);
const EventEmitter = require('events');
const { ensureCommandHotReload } = require('./CommandHotReload.Helper');

class ARVEN extends Client {
    constructor(...options) {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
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
            presence: {
                status: "invisible"
            }
        });

        Object.defineProperty(this, "location", { value: process.cwd() });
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

        process.on("multipleResolves", (type, promise, reason) => {
            if (reason && typeof reason === 'object' && reason.toLocaleString && typeof reason.toLocaleString === 'function' && reason.toLocaleString() === "Error: Cannot perform IP discovery - socket closed") return;
        });

        this.logger = require('../Functions/Logger');
        this.genEmbed = global.genEmbed = require('../Init/Embed');
        this.Upstaffs = {}
        this._statSystem = global._statSystem = {}
        require('../Functions/Dates');
        require('../Functions/Numbers');
        require('../Functions/PrimaryGuild');
        require('../Prototypes/_sources');
        require('../Prototypes/_user');
        this.botName;
        this.commands = new Collection();
        this.slashcommands = new Collection();
        this.aliases = new Collection();
        ensureCommandHotReload(this, { colorHex: '#3498db' });
        this.eventEmitter = new EventEmitter();
        this.setMaxListeners(10000);
        this.Economy = require('../Plugins/Economy/_index');

        this.on("guildUnavailable", async (guild) => { console.log(`[UNAVAIBLE]: ${guild.name}`) })
            .on("disconnect", () => this.logger.log("Bot is disconnecting...", "disconnecting"))
            .on("reconnecting", () => this.logger.log("Bot reconnecting...", "reconnecting"))
            .on("error", (e) => this.logger.log(e, "error"))
            .on("warn", (info) => this.logger.log(info, "warn"));

        process.on("unhandledRejection", (err) => {
        // Silinmiş kaynak / zaten yanıtlanmış etkileşim gibi zararsız yarış durumları (Unknown Message, Channel, Member, Role, Guild, Interaction)
        if ([10003, 10004, 10007, 10008, 10011, 10062, 40060].includes(err?.code)) return;
            const errMsg = err?.message || err?.toString() || '';
            if (errMsg.includes('IP discovery') || errMsg.includes('socket closed')) return;
            this.logger.log(`Unhandled Promise Rejection: ${errMsg}`, "caution");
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
        this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} ${dirs.length} kategori başarıyla yüklendi.`, "category");
        await GUILD.fetch(this.sistem.SERVER.ID)

        await Promise.all(dirs.map(async (dir) => {
            let files = fs.readdirSync(`../../Server/${this.botName}/_commands/${dir}`, { encoding: "utf8" }).filter(file => file.endsWith(".js"));
            this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} | ${dir} kategorisinden ${files.length} komut yüklendi.`, "load");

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
                    this.on(referans.config.Event, referans);
                } catch (err) {
                    this.logger.log(`Error loading event ${file} in ${dir}: ${err.message}`, "error");
                }
            }));
        }));
    }

    connect(token) {
        if (!token) {
            this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} Tokeni girilmediğinden dolayı bot kapanıyor...`, "error");
            process.exit()
            return;
        }
        this.login(token).then(Arven => {
            this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} BOT kullanıma aktif edilmiştir.`, "botReady")
            require('../Init/Presence').start(this)
            this._isReady = false;
            this._isConnecting = false;
            this._lastReconnect = 0;
            this.on("clientReady", async () => {
                let guild = this.guilds.cache.get(global.sistem.SERVER.ID);
                if (!guild) {
                    console.log(`https://discord.com/api/oauth2/authorize?client_id=${this.user.id}&permissions=0&scope=bot%20applications.commands`)
                    return process.exit();
                }
                this.Upstaffs = require('../Plugins/Staff/_index');
                this._statSystem = global._statSystem = require('../../Global/Plugins/Staff/Sources/_settings');

                setTimeout(async () => {
                    this._isConnecting = true;
                    let kanal = this.channels.cache.get(global.ayarlar ? global.ayarlar.botSesKanalı : "1185119806052126740")
                    if (kanal) {
                        const voiceConnection = getVoiceConnection(kanal.guild.id);
                        if (!voiceConnection || voiceConnection.state.status === VoiceConnectionStatus.Disconnected) {
                            await this._connectToVoice(kanal);
                        }
                    }

                    setTimeout(() => {
                        this._isConnecting = false;
                        this._isReady = true;
                        require('../Init/BotVoice').izle(this);
                    }, 5000);
                }, 5000);
            })

            this.on("voiceStateUpdate", async (oldState, newState) => {
                if (!this._isReady || this._isConnecting) return;
                if (!oldState || !oldState.member || oldState.member.id !== this.user.id) return;

                const now = Date.now();
                if (now - this._lastReconnect < 10000) return;

                if (oldState.channelId && !newState.channelId && oldState.channel) {
                    this._lastReconnect = now;
                    let kanal = this.channels.cache.get(global.ayarlar ? global.ayarlar.botSesKanalı : "1185119806052126740")
                    if (kanal) {
                        await this._connectToVoice(kanal);
                        require('../Init/Presence').apply(this)
                        this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} Bot sesten düştü ve tekrardan giriş yaptı.`, "reconnecting")
                    }
                }
            })
        }).catch(Arven => {
            this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} Botun tokeni doğrulanamadı. 5 Saniye sonra tekrardan denenecektir...`, "reconnecting")
            setTimeout(() => {
                this.login(token).catch(Arven => {
                    this.logger.log(`${black.bgHex('#3498db')(this.botName.toUpperCase())} => Bot tokeni tamamiyle doğrulanamadı.. Bot kapanıyor...`, "error")
                    process.exit()
                })
            }, 5000)
        })
    }

    async _connectToVoice(kanal, retries = 3) {
        if (!kanal || !kanal.guild) return;
        try {
            const existingConnection = getVoiceConnection(kanal.guild.id);
            if (existingConnection) {
                try {
                    existingConnection.destroy();
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (err) {
                }
            }

            const connection = joinVoiceChannel({
                channelId: kanal.id,
                guildId: kanal.guild.id,
                adapterCreator: kanal.guild.voiceAdapterCreator
            });

            connection.on(VoiceConnectionStatus.Ready, () => {
            });

            connection.on(VoiceConnectionStatus.Disconnected, () => {
            });

            connection.on('error', (err) => {
                const errMsg = err?.message || err?.toString() || '';
                if (errMsg.includes('IP discovery') ||
                    errMsg.includes('socket closed') ||
                    errMsg.includes('No compatible encryption modes')) {
                    if (retries > 0) {
                        setTimeout(() => {
                            this._connectToVoice(kanal, retries - 1);
                        }, 2000);
                    }
                    return;
                }
            });

            return connection;
        } catch (err) {
            const errMsg = err?.message || err?.toString() || '';
            if (errMsg.includes('IP discovery') ||
                errMsg.includes('socket closed') ||
                errMsg.includes('No compatible encryption modes')) {
                if (retries > 0) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    return this._connectToVoice(kanal, retries - 1);
                }
                return;
            }

            throw err;
        }
    }

    async checkMember(id, type, process = "İşlem Bulunamadı.") {
        const GUARD_SETTINGS = require('../Databases/Schemas/Guards/Global.Guard.Settings');
        const GUILD_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');
        let guild = this.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return false;
        let uye = guild.members.cache.get(id)
        if (!uye) uye = await guild.members.fetch(id).catch(() => null);
        if (!uye) return false;
        let Whitelist = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        let Sunucu = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
        if (!Sunucu || !Whitelist) return false;
        let guildSettings = Sunucu.Ayarlar
        if (!guildSettings) return false;
        if (!Whitelist.guildProtection) return true;

        const botOwners = sistem.OWNERS || [];
        const botStaff = guildSettings.staff || [];

        if (uye.id === this.user.id ||
            uye.id === uye.guild.ownerId ||
            botOwners.includes(uye.id) ||
            botStaff.includes(uye.id) ||
            Whitelist.unManageable.some(g => uye.id === g || uye.roles.cache.has(g)) ||
            Whitelist.BOTS.some(g => uye.id === g || uye.roles.cache.has(g))) return true;

        if (!type) return false;
        switch (type) {
            case "guild": {
                if (Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.guildAccess.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
                return false;
            }
            case "emoji": {
                if (Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.emojiAccess.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
                return false;
            }
            case "bot": {
                if (Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.botAccess.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
                return false;
            }
            case "member":
                return Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.memberAccess.some(g => uye.id === g || uye.roles.cache.has(g));
            case "channels": {
                if (Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.channelsAccess.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
                return false;
            }
            case "roles": {
                if (Whitelist.fullAccess.some(g => uye.id === g || uye.roles.cache.has(g)) || Whitelist.rolesAccess.some(g => uye.id === g || uye.roles.cache.has(g))) return true;
                return false;
            }
        }
        return false;
    }

    async processGuard(opt) {
        const GUARD_SETTINGS = require('../Databases/Schemas/Guards/Global.Guard.Settings');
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
}

module.exports = { ARVEN }
