const { Client, Collection, GatewayIntentBits, Partials, ActivityType } = require("discord.js");
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus } = require('@discordjs/voice')
const fs = require('fs')
const path = require('path')
const { bgBlue, black, green } = require("chalk");
require('../Init/Env.Loader'); // .env kaldirildi, ayarlar _system.json'dan okunur
const _sistemCore = require("../Settings/_system.json");
require("../Settings/patchSistemOwners").applyOwnersPatch(_sistemCore);
// Tokenleri .env'den yükle (_system.json'daki değerleri geçersiz kılar)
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
// const DISCORD_LOGS = require('discord-logs') // v14 ile uyumlu değil, yoruma alındı
const { GUILD } = require('../../Global/Init/Settings');
const { glob } = require("glob");
const { promisify } = require("util");
const globPromise = promisify(glob);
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

        this.splitMessage = (text, maxLength = 2000) => {
            if (text.length <= maxLength) return [text];
            let messages = [];
            while (text.length > 0) {
                let chunk = text.substring(0, maxLength);
                let lastNewLine = chunk.lastIndexOf('\n');
                if (lastNewLine !== -1 && text.length > maxLength) {
                    chunk = text.substring(0, lastNewLine);
                    text = text.substring(lastNewLine + 1);
                } else {
                    text = text.substring(maxLength);
                }
                messages.push(chunk);
            }
            return messages;
        };

        this.başHarfBüyült = (str) => {
            if (!str) return str;
            return str.charAt(0).toUpperCase() + str.slice(1);
        };
        process.on("multipleResolves", (type, promise, reason) => {
            if (reason && typeof reason === 'object' && reason.toLocaleString && typeof reason.toLocaleString === 'function' && reason.toLocaleString() === "Error: Cannot perform IP discovery - socket closed") return;
            if (reason && typeof reason === 'object' && reason.toLocaleString && typeof reason.toLocaleString === 'function' && reason.toLocaleString() === "Error: Unexpected server response: 521") return;
        });

        // Suppress deprecation warnings
        process.removeAllListeners('warning');
        process.on('warning', (warning) => {
            if (warning.name === 'DeprecationWarning') {
                // Suppress specific deprecation warnings
                if (warning.message.includes('User#tag') ||
                    warning.message.includes('MessageEmbed#addField') ||
                    warning.message.includes('multipleResolves') ||
                    warning.message.includes('The ready event has been renamed to clientReady')) {
                    return; // Sessizce görmezden gel
                }
            }
            if (warning.name === 'ExperimentalWarning') {
                // Suppress experimental warnings (buffer.File, etc.)
                if (warning.message.includes('buffer.File') ||
                    warning.message.includes('experimental feature')) {
                    return; // Sessizce görmezden gel
                }
            }
            console.warn(warning);
        });
        this.logger = require('../Functions/Logger');
        const { genEmbed } = require('../Init/Embed');
        this.genEmbed = global.genEmbed = genEmbed;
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
        this._commandFileIndex = new Map();
        this._commandFileState = new Map();
        this._commandHotReloadTimer = null;
        this._commandHotReloadRunning = false;
        this.eventEmitter = new EventEmitter();
        this.setMaxListeners(10000);

        // Plugins (Stat / Yetkili / Economy)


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
            // IP discovery, socket closed, encryption mode ve WebSocket timeout hatalarını sessizce görmezden gel
            if (errMsg.includes('IP discovery') ||
                errMsg.includes('socket closed') ||
                errMsg.includes('No compatible encryption modes') ||
                errMsg.includes('Opening handshake') ||
                errMsg.includes('has timed out') ||
                errMsg.includes('Shard') && errMsg.includes('not found') ||
                errMsg.includes('ECONNRESET')) {
                return; // Sessizce görmezden gel
            }
            this.logger.log(`Unhandled Promise Rejection: ${errMsg}`, "caution");
            console.error(err);
        });
        process.on("warning", (warn) => { this.logger.log(warn, "varn") });
        process.on("beforeExit", () => { console.log('Sistem kapatılıyor...'); });
        process.on("uncaughtException", err => {
            const errMsg = err?.message || err?.toString() || '';
            // WebSocket timeout ve benzeri hataları sessizce görmezden gel
            if (errMsg.includes('Opening handshake') ||
                errMsg.includes('has timed out') ||
                errMsg.includes('ECONNRESET') ||
                errMsg.includes('socket closed')) {
                return; // Sessizce görmezden gel
            }
            const hata = err.stack.replace(new RegExp(`${__dirname}/`, "g"), "./");
            console.error("Beklenmedik Hata: ", hata);
            // process.exit(1);
        });

    }

    _isCommentOnlyOrEmptyCommandFile(absolutePath) {
        try {
            const source = fs.readFileSync(absolutePath, 'utf8');
            const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
            const withoutLineComments = withoutBlockComments.replace(/^\s*\/\/.*$/gm, '');
            return withoutLineComments.trim().length === 0;
        } catch (err) {
            return false;
        }
    }

    _collectCommandFiles() {
        const commandRoot = path.resolve(this.location, "_commands");
        if (!fs.existsSync(commandRoot)) return [];

        const categories = fs.readdirSync(commandRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
        const files = [];

        for (const category of categories) {
            const categoryPath = path.join(commandRoot, category.name);
            const categoryFiles = fs.readdirSync(categoryPath, { withFileTypes: true });
            for (const file of categoryFiles) {
                if (file.isFile() && file.name.endsWith(".js")) {
                    files.push(path.join(categoryPath, file.name));
                }
            }
        }

        return files;
    }

    _getCommandFileSignature(filePath) {
        const stat = fs.statSync(filePath);
        return `${Math.floor(stat.mtimeMs)}-${stat.size}`;
    }

    _registerCommandByFile(filePath, referans) {
        const absolutePath = path.resolve(filePath);
        this.commands.set(referans.Isim, referans);
        if (Array.isArray(referans.Komut)) referans.Komut.forEach(alias => this.aliases.set(alias, referans));

        this._commandFileIndex.set(absolutePath, {
            name: referans.Isim,
            aliases: Array.isArray(referans.Komut) ? [...referans.Komut] : [],
            commandModule: referans
        });
    }

    _unregisterCommandByFile(filePath, reason = "removed") {
        const absolutePath = path.resolve(filePath);
        const current = this._commandFileIndex.get(absolutePath);
        if (!current) return;

        if (current.commandModule && typeof current.commandModule.onUnload == "function") {
            try {
                current.commandModule.onUnload(this, reason);
            } catch (err) {
                this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut onUnload hatası (${path.basename(absolutePath)}): ${err.message}`, "error");
            }
        }

        if (current.name) this.commands.delete(current.name);

        if (Array.isArray(current.aliases)) {
            current.aliases.forEach((alias) => {
                const aliasCommand = this.aliases.get(alias);
                if (!aliasCommand || aliasCommand.Isim === current.name) {
                    this.aliases.delete(alias);
                }
            });
        }

        this._commandFileIndex.delete(absolutePath);
    }

    async _loadCommandFromFile(filePath, reason = "reload") {
        const absolutePath = path.resolve(filePath);
        let referans;

        try {
            const resolvedPath = require.resolve(absolutePath);
            delete require.cache[resolvedPath];
            referans = require(resolvedPath);
        } catch (err) {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut yüklenemedi (${path.basename(absolutePath)} / ${reason}): ${err.message}`, "error");
            return false;
        }

        if (!referans?.Isim) {
            if (this._isCommentOnlyOrEmptyCommandFile(absolutePath)) {
                this._unregisterCommandByFile(absolutePath, reason);
                this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut pas geçildi (devre dışı): ${path.basename(absolutePath)}`, "load");
                return false;
            }
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Geçersiz komut exportu (${path.basename(absolutePath)})`, "error");
            return false;
        }

        try {
            const shouldRunOnLoad = reason === "startup" || reason === "added" || process.env.COMMAND_RUN_ONLOAD_ON_UPDATE === "1";
            if (shouldRunOnLoad && referans.onLoad != undefined && typeof referans.onLoad == "function") await referans.onLoad(this);

            this._unregisterCommandByFile(absolutePath, reason);
            this._registerCommandByFile(absolutePath, referans);
            return true;
        } catch (err) {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut aktif edilemedi (${path.basename(absolutePath)} / ${reason}): ${err.message}`, "error");
            return false;
        }
    }

    startCommandHotReload(intervalMs = 1500) {
        if (this._commandHotReloadTimer) return;

        const commandFiles = this._collectCommandFiles();
        commandFiles.forEach((filePath) => {
            try {
                this._commandFileState.set(filePath, this._getCommandFileSignature(filePath));
            } catch (err) { }
        });

        this._commandHotReloadTimer = setInterval(async () => {
            if (this._commandHotReloadRunning) return;
            this._commandHotReloadRunning = true;

            try {
                const currentFiles = this._collectCommandFiles();
                const currentSet = new Set(currentFiles);

                for (const knownFile of [...this._commandFileState.keys()]) {
                    if (!currentSet.has(knownFile)) {
                        this._commandFileState.delete(knownFile);
                        this._unregisterCommandByFile(knownFile);
                        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut kaldırıldı: ${path.basename(knownFile)}`, "load");
                    }
                }

                for (const filePath of currentFiles) {
                    let signature;
                    try {
                        signature = this._getCommandFileSignature(filePath);
                    } catch (err) {
                        continue;
                    }

                    const previousSignature = this._commandFileState.get(filePath);
                    if (!previousSignature) {
                        this._commandFileState.set(filePath, signature);
                        const added = await this._loadCommandFromFile(filePath, "added");
                        if (added) this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Yeni komut yüklendi: ${path.basename(filePath)}`, "load");
                        continue;
                    }

                    if (previousSignature !== signature) {
                        this._commandFileState.set(filePath, signature);
                        const updated = await this._loadCommandFromFile(filePath, "updated");
                        if (updated) this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut güncellendi: ${path.basename(filePath)}`, "load");
                    }
                }
            } finally {
                this._commandHotReloadRunning = false;
            }
        }, intervalMs);

        if (typeof this._commandHotReloadTimer.unref == "function") {
            this._commandHotReloadTimer.unref();
        }

        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} | Komut hot-reload aktif (${intervalMs}ms).`, "load");
    }

    stopCommandHotReload() {
        if (!this._commandHotReloadTimer) return;
        clearInterval(this._commandHotReloadTimer);
        this._commandHotReloadTimer = null;
        this._commandHotReloadRunning = false;
        this._commandFileState.clear();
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
                let fetchGuild = this.guilds.cache.get(global.sistem.SERVER.ID);
                if (fetchGuild) await fetchGuild.commands.set(arrSlash);
            });
        }
        if (!active) return;

        this.commands.clear();
        this.aliases.clear();
        this._commandFileIndex.clear();

        let dirs = fs.readdirSync("./_commands", { encoding: "utf8" });
        this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} ${dirs.length} kategori başarıyla yüklendi.`, "category");
        await GUILD.fetch(this.sistem.SERVER.ID);

        // Paralel komut yükleme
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
        await GUILD.fetch(this.sistem.SERVER.ID);
        let dirs = fs.readdirSync('./_events', { encoding: "utf8" });

        // Paralel event yükleme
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
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} Tokeni girilmediğinden dolayı bot kapanıyor...`, "error");
            process.exit()
            return;
        }
        this.login(token).then(Arven => {
            this.logger.log(`${black.bgHex('#D9A384')(this.botName.toUpperCase())} BOT kullanıma aktif edilmiştir.`, "botReady")
            require('../Init/Presence').start(this)
            this._isReady = false; // Bot hazır olma durumu
            this._isConnecting = false; // Voice bağlantısı kuruluyor mu?
            this._lastReconnect = 0; // Son reconnect zamanı (cooldown için)
            this.on("clientReady", async () => {
                let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
                if (!guild) {
                    console.log(`https://discord.com/api/oauth2/authorize?client_id=${this.user.id}&permissions=0&scope=bot%20applications.commands`)
                    return process.exit();
                }
                this.Upstaffs = require('../Plugins/Staff/_index');
                this._statSystem = global._statSystem = require('../../Global/Plugins/Staff/Sources/_settings');
                // if (guild) await guild.members.fetch().then(fetch => { })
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
                this.login(token).catch(Arven => {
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

    async checkMember(id, type, process = "İşlem Bulunamadı.") {
        // Base client için basit checkMember implementasyonu
        // Voucher ve diğer non-guard client'lar için
        let guild = this.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) {
            return false;
        }
        let uye = guild.members.cache.get(id)
        if (!uye) {
            return false;
        }
        // Base client'ta guard kontrolü yok, bu yüzden her zaman false döner
        // (korunmuyor demektir)
        return false;
    }

    async processGuard(opt) {

        return;
    }

}

module.exports = { ARVEN }