const system = require('./_system.json');

module.exports = {
    get prefix() {
        if (global.client && global.emojiler && global.emojiler.Iptal) {
            let guild = global.client.guilds.cache.get(system.SERVER.ID);
            if (guild) {
                let emoji = guild.emojiGöster(global.emojiler.Iptal);
                if (emoji && emoji !== '#EmojiBulunamadı') return emoji.toString();
            }
        }
        return "❌";
    },

    get _error() {
        if (global.client && global.emojiler && global.emojiler.Iptal) {
            let guild = global.client.guilds.cache.get(system.SERVER.ID);
            if (guild) {
                let emoji = guild.emojiGöster(global.emojiler.Iptal);
                if (emoji && emoji !== '#EmojiBulunamadı') return emoji.toString();
            }
        }
        return "❌";
    },

    get _onay() {
        if (global.client && global.emojiler && global.emojiler.Onay) {
            let guild = global.client.guilds.cache.get(system.SERVER.ID);
            if (guild) {
                let emoji = guild.emojiGöster(global.emojiler.Onay);
                if (emoji && emoji !== '#EmojiBulunamadı') return emoji.toString();
            }
        }
        return "✅";
    },

    get _yasak() {
        if (global.client && global.emojiler && global.emojiler.Yasaklandı) {
            let guild = global.client.guilds.cache.get(system.SERVER.ID);
            if (guild) {
                let emoji = guild.emojiGöster(global.emojiler.Yasaklandı);
                if (emoji && emoji !== '#EmojiBulunamadı') return emoji.toString();
            }
        }
        return "🚫";
    },

    get noyt() { return `Bu komutu kullanabilmek için herhangi bir yetkiye sahip değilsin. ${this._error}`; },
    get bot() { return `Belirtilen kullanıcı bot olduğu için işlem iptal edildi. ${this._error}`; },
    get üye() { return `Lütfen bir kullanıcı etiketleyin veya ID'sini giriniz. ${this._error}`; },
    get süre() { return `İşleme devam edebilmeniz için bir süre belirtiniz. ${this._error}`; },
    get sebep() { return `İşleme devam edebilmeniz için bir sebep belirtiniz. ${this._error}`; },
    get yetkiust() { return `İşlem yapmaya çalıştığın kulanıcı senle aynı yetkide veya senden üstün. ${this._error}`; },
    get dokunulmaz() { return `Bot'un erişimi olmadığı için işleme devam edilemiyor. ${this._error}`; },
    get kayıtlı() { return `Belirtiğiniz kullanıcı zaten kayıtlı olduğu için işleme devam edilemiyor. ${this._error}`; },
    get kayıtsız() { return `Kayıtsız kullanıcıyı tekrardan kayıtsıza atamazsınız. ${this._error}`; },
    get kendi() { return `Kendi üzerinde işlem uygulayamazsın. ${this._error}`; },
    get bulunamadi() { return `Belirttiğiniz ID sunucu veya da sistem içerisinde bulunamadı. ${this._error}`; },
    get üyeyok() { return `Belirtilen kullanıcı sunucu içerisinde veya sistem içerisinde bulunamadı. ${this._error}`; },
    get yenihesap() { return `Belirtilen kullanıcı bir haftadan önce hesabı kurulduğu için işleme devam edilemiyor. ${this._error}`; },
    get cezaliuye() { return `Belirtilen kullanıcı cezalı olduğu için işleme devam edilemiyor. ${this._error}`; },
    get yetersizyaş() { return `Belirtilen kullanıcının yaşı ${(global.ayarlar && global.ayarlar.minYaş) ? global.ayarlar.minYaş : 0}'den küçük olduğu için kayıt işlemi yapılamıyor. ${this._error}`; },
    get argümandoldur() { return `Belirtilen argümanlar geçersiz olduğu için devam edilemiyor. ${this._error}`; },
    get taglıalım() { return `Belirtilen kullanıcının isminde **${(global.ayarlar && global.ayarlar.tag) ? global.ayarlar.tag : ""}** bulunmadığından işleme devam edilemiyor. ${this._error}`; },
    get isimapi() { return `Belirtilen isim 32 karakterden uzun olduğu için işleme devam edilemiyor. ${this._error}`; },
    get cezavar() { return `Belirtilen kullanıcının aktif bir cezalandırılması bulunduğundan işlem yapılamaz. ${this._yasak}`; },
    get cezayok() { return `Belirtilen kullanıcının aktif bir cezası bulunamadı. ${this._error}`; },
    get yetkilinoban() { return `Belirtilen kullanıcı yetkili olduğundan işlem yapılamıyor. ${this._yasak}`; },
    get yasaklamayok() { return `Sunucuda herhangi bir yasaklama bulunamadı. ${this._error}`; },
    get ayarlamayok() { return `Belirtilen komutun ayarları yapılmadığından dolayı işlem iptal edildi. Sistem yöneticisine başvurun! ${this._error}`; },
    get notSetup() { return `Lütfen kullanılan komut ayarlarını tamamlayın. \`${(global.sistem && global.sistem.botSettings) ? global.sistem.botSettings.Prefixs[0] : "."}setup\` komutundan kurulumunu yapınız. ${this._error}`; },
    get data() { return `Belirtilen kullanıcının geçmişi bulunamadı. ${this._error}`; },
    get bokyolu() { return `Kullanım hakkınız dolduğu için işleminiz iptal edildi. ${this._error}`; }
}