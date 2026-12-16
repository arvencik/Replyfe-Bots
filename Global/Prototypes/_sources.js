const { Client, Collection, GuildMember, Guild, EmbedBuilder, TextChannel, Emoji, ButtonBuilder, StringSelectMenuOptionBuilder, Message, User } = require('discord.js');
const Webhooks = {}
const { genEmbed } = require("../Init/Embed");
const AppEmojis = require("../Functions/AppEmojis");
/*
* Sunucu içerisinde bulunan prototypelar
* İşe yarayanlar kıpss 
*/

Guild.prototype.rolBul = function (content) {

    let rol = this.roles.cache.find(r => r.name === content) || this.roles.cache.find(r => r.id === content)
    if (!rol) return client.logger.log(`${content} rolünü ${this.name} sunucusun da aradım fakat bulamadım.`, "error");
    return rol;
}

Guild.prototype.kanalBul = function (content) {
    if (!content) return null;

    // Önce tam eşleşme ara
    let kanal = this.channels.cache.find(k => k.name === content) || this.channels.cache.find(k => k.id === content) || this.client.channels.cache.find(e => e.id === content) || this.client.channels.cache.find(e => e.name === content)

    // Tam eşleşme bulunamazsa, kanal isminin içinde geçen kanalları ara (case-insensitive)
    if (!kanal && typeof content === 'string') {
        const contentLower = content.toLowerCase();
        kanal = this.channels.cache.find(k => k.name && typeof k.name === 'string' && k.name.toLowerCase().includes(contentLower)) ||
            this.client.channels.cache.find(e => e.name && typeof e.name === 'string' && e.name.toLowerCase().includes(contentLower))
    }

    if (!kanal) return null;
    return kanal;

}

// Emojiler botun kendi uygulama (Developer Portal) emojilerinden çözülür; sunucu emojisi kullanılmaz.
// İsim, _emojis.json anahtarı veya "<:isim:id>" verilebilir. Bulunamazsa boş döner, mesajda hiçbir şey görünmez.
Guild.prototype.emojiGöster = function (content) {
    return AppEmojis.resolve(this.client, content);
}

Client.prototype.emojiGöster = function (content) {
    return AppEmojis.resolve(this, content);
}

// Guild/client bağlamı olmayan yerler için: appEmoji("isim") → bu sürecin botunun uygulama emojisi
global.appEmoji = (content, client) => AppEmojis.resolve(client || global.client, content);

// Giriş yapan her client (ana bot, dağıtıcılar, geçici client'lar) uygulama emojilerini otomatik yükler
if (!Client.prototype.__appEmojiLoginPatched) {
    const login = Client.prototype.login;
    Client.prototype.login = function (...args) {
        AppEmojis.attach(this);
        return login.apply(this, args);
    };
    Client.prototype.__appEmojiLoginPatched = true;
}
if (global.client instanceof Client) AppEmojis.attach(global.client);

// Mesaj başka bir bot üzerinden gönderilse bile (web paneli, dağıtıcılar vb.) emojiler gönderen botun
// kendi uygulama emojilerine isimle eşlenir. send / reply / edit / followUp / update hepsi buradan geçer.
try {
    const { MessagePayload, MessageManager } = require('discord.js');
    if (!MessagePayload.prototype.__appEmojiRetarget) {
        const resolveBody = MessagePayload.prototype.resolveBody;
        MessagePayload.prototype.resolveBody = function (...args) {
            const already = Boolean(this.body);
            const result = resolveBody.apply(this, args);
            if (!already && this.body) {
                try {
                    const target = this.target;
                    const sender = this.isWebhook
                        ? (target?.applicationId && AppEmojis.clientForApplication(target.applicationId))
                        : target?.client;
                    if (sender) AppEmojis.retargetBody(this.body, sender);
                } catch (err) { }
            }
            return result;
        };
        MessagePayload.prototype.__appEmojiRetarget = true;
    }
    if (!MessageManager.prototype.__appEmojiRetarget) {
        const react = MessageManager.prototype.react;
        MessageManager.prototype.react = function (message, emoji) {
            try {
                const owned = AppEmojis.ownedIds(this.client);
                const parsed = typeof emoji === 'string' ? AppEmojis.parseCustomEmoji(emoji) : (emoji && typeof emoji === 'object' ? emoji : null);
                if (owned && parsed?.id) emoji = AppEmojis.retargetEmoji({ id: parsed.id, name: parsed.name, animated: parsed.animated }, this.client, owned);
            } catch (err) { }
            return react.call(this, message, emoji);
        };
        MessageManager.prototype.__appEmojiRetarget = true;
    }
} catch (err) {
    console.error('[Prototypes] Emoji yeniden eşleme yüklenemedi:', err?.message || err);
}

// Bulunamayan (boş) emoji verilirse buton/menü seçeneği emojisiz oluşturulur
for (const Builder of [ButtonBuilder, StringSelectMenuOptionBuilder]) {
    const setEmoji = Builder.prototype.setEmoji;
    Builder.prototype.setEmoji = function (emoji) {
        // "ayarlar" gibi isim, "<:isim:id>" veya emoji nesnesi → uygulama emojisi { id, name, animated }
        emoji = AppEmojis.toComponentEmoji(emoji);
        if (!emoji) return this;
        // Biçimi bozuk emoji bileşeni çökertmez, emojisiz devam edilir
        try {
            return setEmoji.call(this, emoji);
        } catch (err) {
            return this;
        }
    };
}

// Botun erişemediği özel emoji içeren bir buton/menü seçeneği Discord'a gönderilirse mesajın tamamı
// "COMPONENT_INVALID_EMOJI" ile reddedilir. Gönderimden hemen önce (toJSON) erişilemeyen emojiler çıkarılır.
// Temel @discordjs/builders sınıfları yamalanır; addOptions({ emoji }) ile oluşturulan seçenekler de kapsanır.
function canUseEmoji(id) {
    // Uygulama emojileri henüz alınmadıysa hiçbir emoji çıkarılmaz
    if (!AppEmojis.hasLoaded()) return true;
    return AppEmojis.isKnownId(id);
}

function sanitizeComponentEmoji(json) {
    if (!json || !json.emoji) return json;
    // İsimle verilmiş emoji (ör. setEmoji("ayarlar") veya { emoji: "ayarlar" }) burada uygulama emojisine çözülür
    const emoji = AppEmojis.toComponentEmoji(json.emoji);
    const valid = emoji && (emoji.id ? (/^\d{17,21}$/.test(String(emoji.id)) && canUseEmoji(String(emoji.id))) : Boolean(emoji.name));
    if (valid) return emoji === json.emoji ? json : { ...json, emoji };
    const { emoji: _removed, ...rest } = json;
    // Yalnızca emojili bir buton emojisi silinince ne yazı ne emoji kalır ve Discord mesajı reddeder (50035);
    // bu durumda butonun işlevine uygun bir unicode emoji konur.
    if (json.type === 2 && !rest.label) rest.emoji = { name: fallbackButtonEmoji(json.custom_id) };
    return rest;
}

function fallbackButtonEmoji(customId) {
    const id = String(customId || '').toLocaleLowerCase('tr-TR');
    if (/(geri|back|prev|önceki|onceki|sol|left)/.test(id)) return '◀️';
    if (/(ileri|next|sonraki|sağ|sag|right|forward)/.test(id)) return '▶️';
    if (/(ilk|first|başa|basa)/.test(id)) return '⏮️';
    if (/(son|last)/.test(id)) return '⏭️';
    if (/(kapat|close|iptal|cancel|sil|delete|red)/.test(id)) return '✖️';
    if (/(onay|accept|confirm|evet|yes|tamam)/.test(id)) return '✔️';
    if (/(yenile|refresh|reload)/.test(id)) return '🔄';
    return '🔘';
}
try {
    const builders = require(require.resolve('@discordjs/builders', { paths: [require.resolve('discord.js')] }));
    for (const Base of [builders.ButtonBuilder, builders.StringSelectMenuOptionBuilder]) {
        if (!Base || Base.prototype.__emojiSanitized) continue;
        const toJSON = Base.prototype.toJSON;
        Base.prototype.toJSON = function (...args) {
            return sanitizeComponentEmoji(toJSON.apply(this, args));
        };
        Base.prototype.__emojiSanitized = true;
    }
} catch (err) {
    console.error('[Prototypes] Bileşen emoji koruması yüklenemedi:', err?.message || err);
}

// ── Discord uzunluk/adet sınırları koruması ──
// Sınırı aşan yazı, 25'ten fazla menü seçeneği veya tekrarlayan seçenek değeri komutu çökertir ya da
// mesajı reddettirir (50035). Değerler atanırken ve gönderilmeden önce sınıra çekilir.
const clip = (value, max) => {
    const chars = [...String(value)];
    return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('');
};
const nonEmpty = (value, max, fallback = '•') => {
    const s = value === undefined || value === null ? '' : clip(value, max);
    return s.trim() ? s : fallback;
};
function sanitizeOptionData(option) {
    if (!option || typeof option !== 'object' || typeof option.toJSON === 'function') return option;
    const out = { ...option, label: nonEmpty(option.label, 100), value: nonEmpty(option.value, 100, '0') };
    if ('emoji' in out) {
        out.emoji = AppEmojis.toComponentEmoji(out.emoji);
        if (!out.emoji) delete out.emoji;
    }
    if (option.description === undefined || option.description === null || !String(option.description).trim()) delete out.description;
    else out.description = clip(option.description, 100);
    return out;
}
try {
    const builders = require(require.resolve('@discordjs/builders', { paths: [require.resolve('discord.js')] }));
    const B = builders;
    // İşaret miras alınmasın: BaseSelectMenuBuilder yamalanınca StringSelectMenuBuilder atlanmamalı
    const unpatched = (C) => Boolean(C) && !Object.prototype.hasOwnProperty.call(C.prototype, '__limitSafe');
    if (unpatched(B.ButtonBuilder)) {
        const setLabel = B.ButtonBuilder.prototype.setLabel;
        B.ButtonBuilder.prototype.setLabel = function (label) { return setLabel.call(this, nonEmpty(label, 80)); };
        B.ButtonBuilder.prototype.__limitSafe = true;
    }
    if (unpatched(B.StringSelectMenuOptionBuilder)) {
        const P = B.StringSelectMenuOptionBuilder.prototype;
        const { setLabel, setValue, setDescription } = P;
        P.setLabel = function (label) { return setLabel.call(this, nonEmpty(label, 100)); };
        P.setValue = function (value) { return setValue.call(this, nonEmpty(value, 100, '0')); };
        P.setDescription = function (description) {
            if (description === undefined || description === null || !String(description).trim()) { delete this.data.description; return this; }
            return setDescription.call(this, clip(description, 100));
        };
        P.__limitSafe = true;
    }
    if (unpatched(B.BaseSelectMenuBuilder)) {
        const setPlaceholder = B.BaseSelectMenuBuilder.prototype.setPlaceholder;
        B.BaseSelectMenuBuilder.prototype.setPlaceholder = function (placeholder) { return setPlaceholder.call(this, clip(placeholder ?? '', 150)); };
        B.BaseSelectMenuBuilder.prototype.__limitSafe = true;
    }
    if (unpatched(B.StringSelectMenuBuilder)) {
        const P = B.StringSelectMenuBuilder.prototype;
        const { spliceOptions, addOptions, toJSON } = P;
        const prepare = (options) => options.flat(Infinity).filter(Boolean).map(sanitizeOptionData);
        P.addOptions = function (...options) {
            const room = Math.max(0, 25 - this.options.length);
            return addOptions.call(this, prepare(options).slice(0, room));
        };
        P.spliceOptions = function (index, deleteCount, ...options) {
            const removed = Math.min(Math.max(0, deleteCount), this.options.length);
            const room = Math.max(0, 25 - (this.options.length - removed));
            return spliceOptions.call(this, index, deleteCount, ...prepare(options).slice(0, room));
        };
        P.toJSON = function (...args) {
            const json = toJSON.apply(this, args);
            if (Array.isArray(json.options)) {
                // Aynı değere sahip seçenekler mesajı reddettirir; ilki tutulur
                const seen = new Set();
                json.options = json.options.filter(o => !seen.has(o.value) && seen.add(o.value)).slice(0, 25);
                const count = json.options.length;
                if (count > 0) {
                    if (json.max_values !== undefined) json.max_values = Math.min(Math.max(1, json.max_values), count);
                    if (json.min_values !== undefined) json.min_values = Math.min(json.min_values, json.max_values ?? 1, count);
                    // Tek seçimli menüde birden fazla varsayılan seçenek olamaz
                    if ((json.max_values ?? 1) <= 1) {
                        let found = false;
                        json.options = json.options.map(o => {
                            if (!o.default) return o;
                            if (found) { const { default: _d, ...rest } = o; return rest; }
                            found = true; return o;
                        });
                    }
                }
            }
            return json;
        };
        P.__limitSafe = true;
    }
    if (unpatched(B.TextDisplayBuilder)) {
        const setContent = B.TextDisplayBuilder.prototype.setContent;
        B.TextDisplayBuilder.prototype.setContent = function (content) { return setContent.call(this, nonEmpty(content, 4000, '​')); };
        B.TextDisplayBuilder.prototype.__limitSafe = true;
    }
    if (unpatched(B.EmbedBuilder)) {
        const toJSON = B.EmbedBuilder.prototype.toJSON;
        B.EmbedBuilder.prototype.toJSON = function (...args) {
            const json = toJSON.apply(this, args);
            if (json.title) json.title = clip(json.title, 256);
            if (json.description !== undefined && json.description !== null) {
                if (String(json.description).trim()) json.description = clip(json.description, 4096); else delete json.description;
            }
            if (json.author?.name) json.author = { ...json.author, name: clip(json.author.name, 256) };
            if (json.footer?.text) json.footer = { ...json.footer, text: clip(json.footer.text, 2048) };
            if (Array.isArray(json.fields)) {
                json.fields = json.fields.slice(0, 25).map(f => ({ ...f, name: nonEmpty(f.name, 256, '​'), value: nonEmpty(f.value, 1024, '​') }));
            }
            return json;
        };
        // Alanlar eklenirken temizlenir ve 25 sınırında kesilir (aksi halde builder hata fırlatır)
        const cleanField = (f) => (f && typeof f === 'object')
            ? { ...f, name: nonEmpty(f.name, 256, '\u200b'), value: nonEmpty(f.value, 1024, '\u200b') }
            : f;
        const { addFields, spliceFields } = B.EmbedBuilder.prototype;
        B.EmbedBuilder.prototype.addFields = function (...fields) {
            const room = Math.max(0, 25 - (this.data.fields?.length ?? 0));
            return addFields.call(this, fields.flat(Infinity).filter(Boolean).map(cleanField).slice(0, room));
        };
        B.EmbedBuilder.prototype.spliceFields = function (index, deleteCount, ...fields) {
            const current = this.data.fields?.length ?? 0;
            const removed = Math.min(Math.max(0, deleteCount), current);
            const room = Math.max(0, 25 - (current - removed));
            return spliceFields.call(this, index, deleteCount, ...fields.flat(Infinity).filter(Boolean).map(cleanField).slice(0, room));
        };
        B.EmbedBuilder.prototype.__limitSafe = true;
    }
} catch (err) {
    console.error('[Prototypes] Bileşen sınır koruması yüklenemedi:', err?.message || err);
}


// User#tag discord.js v14'te kullanımdan kalktı (v15'te kaldırılıyor); aynı değeri uyarısız döndürür
Object.defineProperty(User.prototype, 'tag', {
    configurable: true,
    get() {
        if (typeof this.username !== 'string') return null;
        return !this.discriminator || this.discriminator === '0' ? this.username : `${this.username}#${this.discriminator}`;
    }
});

// Bulunamayan (boş) emoji ile tepki eklenmez; tepki hataları (silinmiş mesaj, engellenmiş kullanıcı vb.) yutulur
if (!Message.prototype.__safeReactPatched) {
    const react = Message.prototype.react;
    Message.prototype.react = function (emoji) {
        if (!emoji) return Promise.resolve(null);
        try {
            return Promise.resolve(react.call(this, emoji)).catch(() => null);
        } catch (err) {
            return Promise.resolve(null);
        }
    };

    // Zaten silinmiş mesajı silmeye çalışmak (Unknown Message - 10008) hata fırlatmaz
    const del = Message.prototype.delete;
    Message.prototype.delete = function (...args) {
        return del.apply(this, args).catch(err => {
            if (err && err.code === 10008) return this;
            throw err;
        });
    };
    Message.prototype.__safeReactPatched = true;
}


Collection.prototype.array = function () {
    return [...this.values()]
}



TextChannel.prototype.APIhookSend = async function (content, opt = {}) {
    const activeClient = this.client;
    if (typeof client !== 'undefined' && client.logger) {
        client.logger.log(`Web panel üzerinden ${opt.channel_name || this.name} kanalına "${content}" içeriği gönderildi.`, "log");
    } else if (activeClient && activeClient.logger) {
        activeClient.logger.log(`Web panel üzerinden ${opt.channel_name || this.name} kanalına "${content}" içeriği gönderildi.`, "log");
    }

    let entegrasyonlar = await this.fetchWebhooks();
    let webhookName = opt.name || (activeClient.user ? activeClient.user.username : (typeof client !== 'undefined' && client.user ? client.user.username : "System-Notification"));

    let webh = entegrasyonlar.find(e => e.name == webhookName),
        result;

    if (!webh) {
        webh = await this.createWebhook({
            name: webhookName,
            avatar: activeClient.user ? activeClient.user.displayAvatarURL() : (typeof client !== 'undefined' && client.user ? client.user.displayAvatarURL() : undefined),
        });

        Webhooks[this.id] = webh;

        if (opt.embed) {
            result = await webh.send({ embeds: [new genEmbed().setDescription(`${content}`)] })
        } else {
            result = await webh.send(content)
        }
    } else {
        Webhooks[this.id] = webh;

        if (opt.embed) {
            result = await webh.send({ embeds: [new genEmbed().setDescription(`${content}`)] })
        } else {
            result = await webh.send(content)
        }
    }
    return result;
};

TextChannel.prototype.wsend = async function (content, opt = {}) {
    if (Webhooks[this.id]) return (await Webhooks[this.id].send(content));
    let entegrasyonlar = await this.fetchWebhooks();
    const activeClient = this.client;
    let webhookName = opt.name || (activeClient.user ? activeClient.user.username : (typeof client !== 'undefined' && client.user ? client.user.username : "System-Notification"));

    let webh = entegrasyonlar.find(e => e.name == webhookName),
        result;

    if (!webh) {
        webh = await this.createWebhook({
            name: webhookName,
            avatar: activeClient.user ? activeClient.user.displayAvatarURL() : (typeof client !== 'undefined' && client.user ? client.user.displayAvatarURL() : undefined),
        });

        Webhooks[this.id] = webh;

        if (opt.embed) {
            result = await webh.send({ embeds: [new genEmbed().setDescription(`${content}`)] })
        } else {
            result = await webh.send(content)
        }
    } else {
        Webhooks[this.id] = webh;

        if (opt.embed) {
            result = await webh.send({ embeds: [new genEmbed().setDescription(`${content}`)] })
        } else {
            result = await webh.send(content)
        }
    }
    return result;
};

Array.prototype.last = function () {
    return this[this.length - 1];
};

Array.prototype.listRoles = function () {
    return this.length > 1 ? this.slice(0, -1).map((x) => `${x}`).join(", ") + " ve " + this.map((x) => `${x}`).slice(-1) : this.map((x) => `${x}`).join("");
};

// Uygulama ve sunucu emojilerinin ortak sınıfı (ilerleme çubuklarında emoji tekrarı için)
Emoji.prototype.repeat = function (count) {
    return this.toString().repeat(Math.max(0, count || 0));
};