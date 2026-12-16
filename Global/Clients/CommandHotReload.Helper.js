const fs = require('fs');
const path = require('path');
const { black } = require('chalk');

function ensureCommandHotReload(client, options = {}) {
    if (!client || client.__commandHotReloadInitialized) return;

    const colorHex = options.colorHex || '#D9A384';

    const getPrefix = (self) => {
        const name = self?.botName ? String(self.botName).toUpperCase() : 'BOT';
        return black.bgHex(colorHex)(name);
    };

    const log = (self, message, type = 'load') => {
        if (self?.logger && typeof self.logger.log === 'function') {
            self.logger.log(message, type);
            return;
        }

        if (type === 'error') {
            console.error(message);
            return;
        }

        console.log(message);
    };

    const isCommentOnlyOrEmptyCommandFile = (absolutePath) => {
        try {
            const source = fs.readFileSync(absolutePath, 'utf8');
            const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
            const withoutLineComments = withoutBlockComments.replace(/^\s*\/\/.*$/gm, '');
            return withoutLineComments.trim().length === 0;
        } catch (err) {
            return false;
        }
    };

    client._commandFileIndex = new Map();
    client._commandFileState = new Map();
    client._commandHotReloadTimer = null;
    client._commandHotReloadRunning = false;

    client._collectCommandFiles = function () {
        const commandRoot = path.resolve(this.location, '_commands');
        if (!fs.existsSync(commandRoot)) return [];

        const categories = fs.readdirSync(commandRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
        const files = [];

        for (const category of categories) {
            const categoryPath = path.join(commandRoot, category.name);
            const categoryFiles = fs.readdirSync(categoryPath, { withFileTypes: true });
            for (const file of categoryFiles) {
                if (file.isFile() && file.name.endsWith('.js')) {
                    files.push(path.join(categoryPath, file.name));
                }
            }
        }

        return files;
    };

    client._getCommandFileSignature = function (filePath) {
        const stat = fs.statSync(filePath);
        return `${Math.floor(stat.mtimeMs)}-${stat.size}`;
    };

    client._registerCommandByFile = function (filePath, referans) {
        const absolutePath = path.resolve(filePath);
        this.commands.set(referans.Isim, referans);
        if (Array.isArray(referans.Komut)) referans.Komut.forEach((alias) => this.aliases.set(alias, referans));

        this._commandFileIndex.set(absolutePath, {
            name: referans.Isim,
            aliases: Array.isArray(referans.Komut) ? [...referans.Komut] : [],
            commandModule: referans
        });
    };

    client._unregisterCommandByFile = function (filePath, reason = 'removed') {
        const absolutePath = path.resolve(filePath);
        const current = this._commandFileIndex.get(absolutePath);
        if (!current) return;

        if (current.commandModule && typeof current.commandModule.onUnload === 'function') {
            try {
                current.commandModule.onUnload(this, reason);
            } catch (err) {
                log(this, `${getPrefix(this)} | Komut onUnload hatası (${path.basename(absolutePath)}): ${err.message}`, 'error');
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
    };

    client._loadCommandFromFile = async function (filePath, reason = 'reload') {
        const absolutePath = path.resolve(filePath);
        let referans;

        try {
            const resolvedPath = require.resolve(absolutePath);
            delete require.cache[resolvedPath];
            referans = require(resolvedPath);
        } catch (err) {
            log(this, `${getPrefix(this)} | Komut yüklenemedi (${path.basename(absolutePath)} / ${reason}): ${err.message}`, 'error');
            return false;
        }

        if (!referans?.Isim) {
            if (isCommentOnlyOrEmptyCommandFile(absolutePath)) {
                this._unregisterCommandByFile(absolutePath, reason);
                log(this, `${getPrefix(this)} | Komut pas geçildi (devre dışı): ${path.basename(absolutePath)}`, 'load');
                return false;
            }
            log(this, `${getPrefix(this)} | Geçersiz komut exportu (${path.basename(absolutePath)})`, 'error');
            return false;
        }

        try {
            const shouldRunOnLoad = reason === 'startup' || reason === 'added' || process.env.COMMAND_RUN_ONLOAD_ON_UPDATE === '1';
            if (shouldRunOnLoad && referans.onLoad != undefined && typeof referans.onLoad === 'function') await referans.onLoad(this);

            this._unregisterCommandByFile(absolutePath, reason);
            this._registerCommandByFile(absolutePath, referans);
            return true;
        } catch (err) {
            log(this, `${getPrefix(this)} | Komut aktif edilemedi (${path.basename(absolutePath)} / ${reason}): ${err.message}`, 'error');
            return false;
        }
    };

    client.startCommandHotReload = function (intervalMs = 1500) {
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
                        log(this, `${getPrefix(this)} | Komut kaldırıldı: ${path.basename(knownFile)}`, 'load');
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
                        const added = await this._loadCommandFromFile(filePath, 'added');
                        if (added) log(this, `${getPrefix(this)} | Yeni komut yüklendi: ${path.basename(filePath)}`, 'load');
                        continue;
                    }

                    if (previousSignature !== signature) {
                        this._commandFileState.set(filePath, signature);
                        const updated = await this._loadCommandFromFile(filePath, 'updated');
                        if (updated) log(this, `${getPrefix(this)} | Komut güncellendi: ${path.basename(filePath)}`, 'load');
                    }
                }
            } finally {
                this._commandHotReloadRunning = false;
            }
        }, intervalMs);

        if (typeof this._commandHotReloadTimer.unref === 'function') {
            this._commandHotReloadTimer.unref();
        }

        log(this, `${getPrefix(this)} | Komut hot-reload aktif (${intervalMs}ms).`, 'load');
    };

    client.stopCommandHotReload = function () {
        if (!this._commandHotReloadTimer) return;
        clearInterval(this._commandHotReloadTimer);
        this._commandHotReloadTimer = null;
        this._commandHotReloadRunning = false;
        this._commandFileState.clear();
    };

    client.__commandHotReloadInitialized = true;
}

module.exports = { ensureCommandHotReload };
