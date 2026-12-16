<div align="center">

# Replyfe Bots

**2026 Public Altyapı · arvenfx & bewrq**

**Discord toplulukları için kayıt, moderasyon, güvenlik, istatistik ve ekonomi botları.**

JavaScript · discord.js v14 · MongoDB · PM2

[Kurulum](#kurulum) · [Yapılandırma](#yapilandirma) · [Komutlar](#komutlar) · [Destek](#destek)

</div>

## Geliştiricilerin paylaşım notu

> Sağdan soldan bulduğunuz boklu altyapılarla uğraşmayın. **2026 yılında kullandığımız public altyapımızı size veriyoruz.** Bütün hataları ben **arvenfx** ve abim **bewrq** fixledik; altyapının içinde hiçbir şekilde hata yoktur.
>
> Alın, kurun, kullanın. Ama bize rakip olmaya kalkmayın; rakibimiz olamazsınız zaten. Sanala yeni yetme, türeme botçular da çıksın, “Ben botçuyum, bot benim.” diye gezsin, biraz name kassın diye bu botu public veriyoruz.
>
> **— arvenfx & bewrq · 2026**

<a id="destek"></a>

## Geliştiriciler ve destek

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="https://discord.com/users/491568292650024960">
        <img src="./docs/assets/arvenfx.png" width="128" height="128" alt="arvenfx Discord profil görseli">
      </a>
      <h3>arvenfx</h3>
      <p>Geliştirme · Düzeltmeler · Destek</p>
      <p><code>491568292650024960</code></p>
      <a href="https://discord.com/users/491568292650024960"><strong>Discord'dan ulaş ↗</strong></a>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="https://discord.com/users/817463869487185980">
        <img src="./docs/assets/bewrq.png" width="128" height="128" alt="bewrq Discord profil görseli">
      </a>
      <h3>bewrq</h3>
      <p>Geliştirme · Düzeltmeler · Destek</p>
      <p><code>817463869487185980</code></p>
      <a href="https://discord.com/users/817463869487185980"><strong>Discord'dan ulaş ↗</strong></a>
    </td>
  </tr>
</table>

Kurulumda takılırsanız veya bir sorun yaşarsanız yukarıdaki profil görsellerine ya da **Discord'dan ulaş** bağlantılarına tıklayarak **arvenfx** veya **bewrq** ile iletişime geçebilirsiniz. Destek isterken hangi adımda kaldığınızı, Node.js sürümünüzü ve ilgili hata çıktısını belirtin; token ve parolaları gizleyin.

---

Replyfe Bots, aynı Discord sunucusunda birlikte çalışan botlardan oluşan bir yönetim altyapısıdır. Üye kayıtları ve cezalar, yetkili görevleri, ses ve mesaj istatistikleri, sunucu korumaları, ekonomi ve topluluk özellikleri ayrı süreçlere dağıtılır. Botlar ortak MongoDB veritabanını ve paylaşılan ayarları kullanır.

Bu rehber depodaki kaynak kod, `package-lock.json` ve `ecosystem.config.js` incelenerek hazırlanmıştır. Özelliklerin kullanılabilmesi ilgili tokenların, rollerin, kanalların ve izinlerin yapılandırılmasına bağlıdır. Temiz kurulum ve canlı Discord testi bu belge hazırlanırken yapılmamıştır.

## İçindekiler

- [Geliştiriciler ve destek](#destek)
- [Özellikler](#ozellikler)
- [Bot mimarisi](#bot-mimarisi)
- [Gereksinimler](#gereksinimler)
- [Discord uygulamalarının hazırlanması](#discord-uygulamalari)
- [Kurulum](#kurulum)
- [Yapılandırma](#yapilandirma)
- [Başlatma ve PM2 yönetimi](#baslatma)
- [Discord üzerinde ilk kurulum](#ilk-kurulum)
- [Emoji kurulumu](#emoji-kurulumu)
- [Komut örnekleri](#komutlar)
- [Web arayüzü ve API](#web-api)
- [Yedekleme ve geri yükleme](#yedekleme)
- [Güncelleme ve bakım](#bakim)
- [Proje yapısı ve geliştirme](#proje-yapisi)
- [Sorun giderme](#sorun-giderme)
- [GitHub üzerinde paylaşım](#github-paylasimi)
- [Lisans bilgisi](#lisans)

<a id="ozellikler"></a>

## Özellikler

### Kayıt ve üye yönetimi

- Erkek/kadın kayıt işlemleri, isim düzenleme ve kayıtsıza alma.
- İsim geçmişi, kayıt istatistikleri ve teyit işlemleri.
- Taglı/tagsız sistemleri, yasaklı tag kontrolleri ve otomatik kayıt seçenekleri.
- Hoş geldin mesajları, butonlar ve ek botlarla sesli karşılama.
- Davet takibi, giriş/çıkış kayıtları ve rol geçmişi.

### Moderasyon ve güvenlik

- Menü üzerinden ceza verme; metin/ses susturma, jail, ban ve uyarı işlemleri.
- Ceza geçmişi, ceza puanları, itiraz ve risk skoru araçları.
- Reklam, küfür, spam, büyük harf ve diğer sohbet filtreleri.
- Rol, kanal, izin, webhook, emoji, sticker ve sunucu ayarları için koruma olayları.
- Güvenli kullanıcı/rol tanımları, işlem limitleri ve güvenlik yönetim paneli.
- Rol ve kanal yedekleri ile sunucu snapshot kayıtları.

### İstatistik ve yetkili sistemi

- Mesaj, ses, yayın, kamera, davet ve kayıt istatistikleri.
- Kullanıcı kartları, ses geçmişi, sunucu sağlık görünümü ve sıralamalar.
- Yetkili başlatma, yükseltme/düşürme, görev ve sorumluluk yönetimi.
- Puan, görev ve rozet temelli yetki sistemi seçenekleri.
- Oryantasyon, mazeret ve yetkili etkinlik takibi.

### Ekonomi ve topluluk

- Sanal bakiye, günlük ödül, transfer, mağaza ve alışveriş kayıtları.
- Coinflip, blackjack, slot, satranç ve farklı mini oyunlar.
- Battle Pass, evcil hayvan, evlilik, hediye ve klan özellikleri.
- AFK, profil, avatar/banner, çekiliş, itiraf ve hatırlatıcı araçları.
- Özel oda, loca ve yayıncı odası yönetimi.

### Yönetim altyapısı

- Yedi PM2 süreci ve isteğe bağlı ek dağıtıcı/karşılama botları.
- MongoDB üzerinden ortak ayarların süreçler arasında güncellenmesi.
- Desteklenen istemcilerde komut dosyalarının otomatik yeniden yüklenmesi.
- Uygulama emojisi yükleme aracı, log kuyruğu ve yedekleme modülleri.
- Express tabanlı yönetim API'si ve mevcut panel entegrasyonları.

<a id="bot-mimarisi"></a>

## Bot mimarisi

Varsayılan süreçler [ecosystem.config.js](./ecosystem.config.js) içinde `Berq` namespace'i altında tanımlıdır.

| PM2 adı | Çalışma klasörü | Token alanı | Görev |
| --- | --- | --- | --- |
| `Mainframe` | `Server/Voucher` | `TOKENS.Voucher` | Ana komutlar, kayıt, moderasyon, ekonomi, çekiliş ve web/API. |
| `Controller` | `Server/Controller` | `TOKENS.CONTROLLER` | Üye olayları, cezaların takibi, davetler ve sesli karşılama yönetimi. |
| `Security_I` | `Server/Guard_I` | `TOKENS.SECURITY.SEC_ONE` | Kanal/izin, webhook, üye ve sohbet koruma olayları. |
| `Security_II` | `Server/Guard_II` | `TOKENS.SECURITY.SEC_TWO` | Rol, sunucu, emoji, sticker ve diğer güvenlik olayları. |
| `Distributors` | `Server/Distributors` | `TOKENS.SECURITY.MAIN` | Kurulum ve güvenlik panelleri, yönetim araçları ve ek dağıtıcı istemciler. |
| `Stats` | `Server/Stats` | `TOKENS.STATBOT` | İstatistik toplama, sıralamalar ve yetkili görevleri. |
| `Logger` | `Server/Logger` | `TOKENS.LOGGER` | MongoDB log kuyruğundaki kayıtların Discord kanallarına gönderilmesi. |

**Tam varsayılan kurulum için yedi farklı bot tokenı gerekir.** `TOKENS.SECURITY.MAIN`, adına rağmen `Distributors` sürecinde kullanılır. `Mainframe` ise PM2 adıdır; kaynak klasörü ve istemci adı `Voucher` olarak kalır.

Ek istemciler:

- `TOKENS.SECURITY.DISTS`: Rol dağıtımı gibi işler için ek bot tokenları. Ayrı PM2 süreçleri yerine dağıtıcı istemciler tarafından kullanılır.
- `TOKENS.WELCOME.WELCOMES`: Kayıt kategorisindeki ses kanallarına dağıtılan karşılama botları. `Controller` olayları tarafından başlatılır.
- `RoleSync`: Ecosystem dosyasında yorum satırındadır; varsayılan kurulumun parçası değildir.

Tek sunucu kimliği ve süreç genelinde paylaşılan ayarlar kullanıldığı için bu yapı, her sunucuya bağımsız ayar sunan genel amaçlı bir çoklu sunucu botu olarak tasarlanmamıştır.

<a id="gereksinimler"></a>

## Gereksinimler

| Bileşen | Açıklama |
| --- | --- |
| Node.js | En az **22.12.0**. Bu alt sınır, kilit dosyasındaki `@discordjs/voice@0.19.2` paketinden gelir. |
| npm | Node.js ile gelen npm; bağımlılık kurulumu için kullanılır. |
| MongoDB | Ortak veritabanı. Bu rehberde Mongoose 6 ile uyumlu MongoDB 7.0 örneği kullanılır. |
| Discord botları | Tam kurulum için yedi bot; ek dağıtıcılar ve karşılama botları ayrıca eklenebilir. |
| FFmpeg | Sesli karşılama ve ses işleme için sistemin `PATH` değişkeninde bulunmalıdır. |
| Yerel derleme araçları | Canvas, Opus ve sodium gibi native paketlerin hazır ikilisi bulunamadığında gerekir. |
| MongoDB Database Tools | `mongodump` ve `mongorestore`; veritabanı yedekleme/geri yükleme için gerekir. |
| Git | Depoyu klonlamak ve güncellemek için; ZIP indirilirse ilk kurulumda zorunlu değildir. |

Kurulum örneklerinde, [Node.js 22.22.2](https://nodejs.org/en/download/archive/v22.22.2) kullanılır; aynı sürüm mevcut Ubuntu notlarında da yer alır. Bu bir canlı çalışma testi beyanı değildir. MongoDB sürüm seçiminin dayanağı [Mongoose 6 uyumluluk tablosudur](https://mongoosejs.com/docs/6.x/docs/compatibility.html).

`ecosystem.config.js` süreçlere farklı bellek sınırları verir. Bu sınırların toplamı ölçülmüş RAM ihtiyacı değildir; MongoDB, native görsel üretimi ve ek botlar ayrıca kaynak tüketir. Depoda bir yük testi veya doğrulanmış asgari donanım ölçümü bulunmaz.

### Kilit dosyasındaki başlıca sürümler

| Paket | `package-lock.json` sürümü |
| --- | --- |
| `discord.js` | `14.26.0` |
| `@discordjs/voice` | `0.19.2` |
| `@discordjs/opus` | `0.10.0` |
| `mongoose` | `6.13.9` |
| `express` | `4.22.1` |
| `canvas` | `3.2.3` |
| `@napi-rs/canvas` | `0.1.97` |
| `pm2` | `5.4.3` |
| `patch-package` | `8.0.1` |
| `gifendcoderv3` | `1.5.2`, GitHub arşivinden |

`package.json` sürüm aralıkları ile kurulan kesin sürümler farklı olabilir. Tekrarlanabilir kurulum için kilit dosyasını koruyun.

<a id="discord-uygulamalari"></a>

## Discord uygulamalarının hazırlanması

1. [Discord Developer Portal](https://discord.com/developers/applications) üzerinden her ana süreç için ayrı uygulama/bot hazırlayın.
2. Bot tokenlarını alın ve aşağıdaki token eşleştirmesine göre yapılandırın.
3. İlgili botlarda **Server Members Intent**, **Presence Intent** ve **Message Content Intent** seçeneklerini açın. İstemcilerin istediği intentlerin portalda da etkin olması gerekir. Ayrıntı: [Discord privileged intents rehberi](https://support-dev.discord.com/hc/en-us/articles/6207308062871-What-are-Privileged-Intents).
4. Uygulamaları `bot` ve `applications.commands` kapsamlarıyla hedef sunucuya ekleyin.
5. Discord'da geliştirici modunu açıp sunucu, kullanıcı, rol ve kanal kimliklerini kopyalayın.

Botlara görevlerinin gerektirdiği izinleri verin: kanal görüntüleme, mesaj gönderme, bağlantı yerleştirme, dosya ekleme, geçmişi okuma; ilgili modüller için rol/kanal yönetimi, denetim kaydı görüntüleme, üye banlama/atma, isim yönetimi, ses kanalına bağlanma/konuşma ve sesli üye yönetimi.

Bot rolü, işlem yapacağı rollerin ve üyelerin üzerinde olmalıdır. Yönetici izni rol hiyerarşisini aşmaz. Güvenlik botları etkinleştirildikten sonra diğer botların işlemlerinin engellenmemesi için güvenli tanımlarını da yapın.

<a id="kurulum"></a>

## Kurulum

### 1. Projeyi indirin

GitHub'daki **Code → HTTPS** bölümünden kendi depo adresinizi kopyalayın:

```bash
git clone <DEPO_URL> Replyfe-Bots
cd Replyfe-Bots
```

`<DEPO_URL>` bir yer tutucudur. ZIP ile indirdiyseniz terminali `package.json` ve `ecosystem.config.js` dosyalarının bulunduğu klasörde açın.

### 2. Ubuntu sistem paketlerini hazırlayın

Aşağıdaki MongoDB örneği **Ubuntu 22.04 LTS (Jammy)** içindir. Başka Ubuntu sürümlerine Jammy deposunu doğrudan eklemeyin.

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates gnupg python3 build-essential pkg-config ffmpeg zip unzip libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev librsvg2-dev
sudo timedatectl set-timezone Europe/Istanbul
```

Node.js için [nvm'nin resmi kurulum yönergesini](https://github.com/nvm-sh/nvm#installing-and-updating) kullanın. nvm kurulduktan ve yeni bir Bash oturumu açıldıktan sonra:

```bash
nvm install 22.22.2
nvm use 22.22.2
nvm alias default 22.22.2
node --version
npm --version
ffmpeg -version
```

Mevcut [ubuntukurulum.txt](./ubuntukurulum.txt), eski MongoDB 6.0 ve `apt-key` komutları da içerir. Bu dosya bir not dosyasıdır; tamamını kurulum betiği olarak çalıştırmak yerine işletim sisteminize uygun adımları uygulayın.

### 3. MongoDB'yi hazırlayın

Ubuntu 22.04 üzerinde MongoDB 7.0 için [resmi APT yönergesi](https://www.mongodb.com/docs/v7.0/tutorial/install-mongodb-on-ubuntu/) temel alınabilir:

```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg --dearmor -o /usr/share/keyrings/mongodb-server-7.0.gpg
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
sudo systemctl enable --now mongod
sudo systemctl status mongod --no-pager
```

Bağlantıyı ve yedekleme araçlarını kontrol edin:

```bash
mongosh "mongodb://127.0.0.1:27017/replyfe" --eval "db.runCommand({ ping: 1 })"
mongodump --version
mongorestore --version
```

`replyfe`, bu rehberin örnek veritabanı adıdır. Aynı adı `Database.MongoURL` içinde de kullanın. Uzak MongoDB veya Atlas kullanıyorsanız bağlantı dizesini, veritabanı kullanıcısını ve ağ erişimini buna göre ayarlayın; yerel servis kurulumuna gerek yoktur.

### Windows üzerinde kurulum

Ubuntu paket komutlarını atlayıp Node.js, Git, FFmpeg ve MongoDB'yi Windows için kurun. Native paket derlemesi gerekirse Python ve Visual Studio Build Tools içindeki C++ derleme araçları/Windows SDK gerekir. FFmpeg ile MongoDB Database Tools komutlarının terminalden erişilebilir olduğunu kontrol edin.

```powershell
node --version
npm --version
ffmpeg -version
mongodump --version
```

Bağımlılık ve yapılandırma adımları Windows'ta da proje kökünde uygulanır. Ubuntu'ya ait `systemctl`, `apt-get` ve PM2 `systemd` başlangıç adımları Windows'ta kullanılmaz. Ayrıca otomatik Mongo yedeğinin arşivleme komutları POSIX kabuk araçlarına dayanır; Windows'ta bu iş akışı ayrıca doğrulanmalıdır.

### 4. Bağımlılıkları kurun

Proje kökünde:

```bash
npm ci --include=dev
```

Kurulum sonundaki `postinstall` iki iş yapar:

1. `patch-package`, [patches](./patches) klasöründeki yamaları uygular.
2. `Global/Init/EnsurePm2.js`, global PM2'yi kontrol eder; bulunamazsa kurmayı dener. Bu adımın global kurulum yetkisi yoksa yerel PM2, `npx pm2` ile kullanılabilir.

`patch-package` bir geliştirme bağımlılığıdır; ilk kurulumda `--omit=dev` kullanmayın. `--ignore-scripts` ile atlanan yamalar ve native kurulum adımları tamamlanmadan botları başlatmayın.

**Bu revizyondaki sürüm farkı:** Discord yamasının adı `discord.js+14.24.2.patch`, kilit dosyasındaki Discord sürümü ise `14.26.0`'dır. Bu farkın temiz kurulumdaki sonucu burada test edilmemiştir. `npm ci` çıktısında yamaların gerçekten uygulandığını kontrol edin; hata varsa yamayı kurulan sürümle karşılaştırın. Sadece dosya adını değiştirmek, yamanın uyumlu olduğunu kanıtlamaz.

`gifendcoderv3`, npm kayıt deposu yerine `package.json` içindeki GitHub arşiv adresinden indirilir; kurulum sırasında GitHub'a da erişim gerekir.

<a id="yapilandirma"></a>

## Yapılandırma

### Ana ayar dosyası

Temel yapılandırma [Global/Settings/_system.json](./Global/Settings/_system.json) üzerinden yapılır. Ana istemciler `.env` dosyasını otomatik yüklemez. `Global/Init/Env.Loader.js`, web ve sistem alanlarını JSON'dan `process.env` içine aktarır; önceden verilmiş ortam değişkenleri önceliklidir.

Aşağıdaki JSON, düzenlenecek temel alanların **örneğidir**. Büyük harfle yazılmış değerler yer tutucudur; gerçek token veya kimlik içermez. Mevcut dosyada ilgili alanları düzenleyin; örnekle bütün dosyayı değiştirip diğer bölümleri kaybetmeyin.

```json
{
  "SERVER": {
    "ID": "SUNUCU_ID",
    "EMOJİGULD_ID": "EMOJI_SUNUCUSU_ID",
    "Name": "Sunucu Adı",
    "Install": false
  },
  "OWNERS": ["KULLANICI_ID"],
  "TOKENS": {
    "Voucher": "ANA_BOT_TOKEN",
    "CONTROLLER": "CONTROLLER_BOT_TOKEN",
    "STATBOT": "ISTATISTIK_BOT_TOKEN",
    "LOGGER": "LOGGER_BOT_TOKEN",
    "SECURITY": {
      "MAIN": "DISTRIBUTORS_BOT_TOKEN",
      "SEC_ONE": "GUARD_I_BOT_TOKEN",
      "SEC_TWO": "GUARD_II_BOT_TOKEN",
      "DISTS": []
    },
    "WELCOME": {
      "Active": false,
      "WELCOMES": []
    },
    "SELFBOT": ""
  },
  "botSettings": {
    "password": "",
    "urlwebhook": "",
    "Prefixs": [".", "+", "!", "/", "-", "?", "="]
  },
  "Database": {
    "Active": true,
    "MongoURL": "mongodb://127.0.0.1:27017/replyfe"
  },
  "WEB": {
    "ApiKey": "BENZERSIZ_API_ANAHTARI",
    "User": "PANEL_KULLANICI_ADI",
    "Pass": "BENZERSIZ_UZUN_PANEL_PAROLASI",
    "IpWhitelist": "127.0.0.1,::1",
    "Lockdown": false,
    "ProtectedRoles": ""
  },
  "SYSTEM": {
    "Pm2Logs": false,
    "Pm2Commands": false
  },
  "botStatus": {
    "Status": "online",
    "Name": "Sunucu Adı",
    "Extra": []
  },
  "GEMINI_API_KEY": ""
}
```

| Alan | Açıklama |
| --- | --- |
| `SERVER.ID` | Tüm botların çalışacağı Discord sunucusu. |
| `SERVER.EMOJİGULD_ID` | Sunucu emojisi kullanan ilgili araçlar için emoji sunucusu. Anahtarın yazımını aynen koruyun. |
| `OWNERS` | Bot sahiplerinin kullanıcı kimlikleri. Her kimliği ayrı bir dizi elemanı olarak yazın. |
| `TOKENS` | Bot mimarisi tablosundaki token eşleştirmeleri. Her ana süreçte farklı bot kullanın. |
| `botSettings.Prefixs` | Mesaj komutlarının ön ekleri. Örneklerde `.` kullanılır. |
| `Database.Active` | Veritabanı bağlantısını açar. Ana sistemler MongoDB gerektirdiğinden `true` olmalıdır. |
| `Database.MongoURL` | Veritabanı adını da içeren bağlantı dizesi. |
| `WEB` | Web/API erişim ayarları; ayrıca web bölümünü okuyun. |
| `SYSTEM` | Web katmanının PM2 işlemlerine erişimi gibi sistem seçenekleri. |
| `GEMINI_API_KEY` | Gemini kullanan isteğe bağlı özellikler. Temel kurulum için zorunlu değildir. |

Discord kimliklerini JSON'da sayı olarak değil, **metin olarak** saklayın. Kullanmadığınız ek token dizilerini `[]` bırakın; boş metin elemanları eklemeyin. Ana bot tokenlarının boş olması ilgili sürecin çalışmasını engeller.

`TOKENS.WELCOME.Active` alanı ayar dosyasında bulunsa da mevcut `voiceWelcome.js` doğrudan `WELCOMES` dizisini okur. Sesli karşılama istemiyorsanız diziyi boş bırakın; yalnızca `Active: false` değerine güvenmeyin.

### Dosya ayarları ve sunucu ayarları

| Kaynak | İçerik |
| --- | --- |
| `_system.json` | Tokenlar, sunucu kimliği, bağlantı ve sistem bilgileri. |
| `_settings.js` | Kurulum panellerindeki ayar tanımları, türler ve açıklamalar. |
| `_settings.json` | Mevcut revizyonda boş bir JSON nesnesidir; ana sunucu ayar deposu değildir. |
| `_emojis.json` | Emoji adları ve eşleştirmeleri. |
| `_reply.js` | Ortak yanıt metinleri. |
| MongoDB `Global.Guild.Settings` modeli | Rol/kanal seçimleri, özellik anahtarları ve yetki ayarları. |

Rol ve kanal kimliklerini yalnızca JSON'a yazmak kurulum panellerinin yerini tutmaz. Sunucuya ait günlük ayarlar `.setup`, `.setups` ve `.ysetup` üzerinden MongoDB'ye kaydedilir.

Replica set üzerinde ayarlar change stream ile izlenir. Standalone MongoDB'de varsayılan yaklaşık **5 saniyelik sorgulama** devreye girer; replica set temel kurulum için zorunlu değildir.

### Ortam değişkenleri

Ana bot istemcileri aşağıdaki değişkenlerle JSON'daki tokenları geçersiz kılabilir:

| Değişken | Karşılığı |
| --- | --- |
| `TOKEN_VOUCHER` | `TOKENS.Voucher` |
| `TOKEN_CONTROLLER` | `TOKENS.CONTROLLER` |
| `TOKEN_STATBOT` | `TOKENS.STATBOT` |
| `TOKEN_LOGGER` | `TOKENS.LOGGER` |
| `TOKEN_SECURITY_MAIN` | `TOKENS.SECURITY.MAIN` |
| `TOKEN_SECURITY_ONE` | `TOKENS.SECURITY.SEC_ONE` |
| `TOKEN_SECURITY_TWO` | `TOKENS.SECURITY.SEC_TWO` |
| `TOKEN_SECURITY_DISTS` | Virgülle ayrılan ek dağıtıcı tokenları. |
| `TOKEN_WELCOME_1` … `TOKEN_WELCOME_5` | Karşılama token dizisinin ilgili elemanı. |
| `GEMINI_API_KEY` | Gemini anahtarı. |

`API_SECRET_KEY`, `WEB_AUTH_USER`, `WEB_AUTH_PASS`, `ADMIN_IP_WHITELIST`, `SECURITY_LOCKDOWN`, `PROTECTED_ROLES` ve `ENABLE_PM2_COMMANDS` gibi web değişkenleri de desteklenir. Dosyaya `.env` adını vermek tek başına bu değişkenleri yüklemez; PM2 veya kabuk ortamında tanımlanmaları gerekir.

**Emoji aracı farklıdır:** CLI olarak çalışan `AppEmoji.Installer.js`, tokenları doğrudan `_system.json` üzerinden okur. Yalnızca `TOKEN_*` değişkenleriyle çalışan bir kurulumda emoji aracı bu değerleri otomatik devralmaz.

<a id="baslatma"></a>

## Başlatma ve PM2 yönetimi

Proje kökünde:

```bash
npx pm2 start ecosystem.config.js
npx pm2 status
npx pm2 logs Mainframe --lines 100
```

Global PM2 kuruluysa `npx pm2` yerine `pm2` kullanılabilir. `online` durumu sürecin açık olduğunu gösterir; token girişinin, MongoDB bağlantısının ve ilgili özelliğin çalıştığını ayrıca loglardan doğrulayın.

| İşlem | Komut |
| --- | --- |
| Ana bot logları | `npx pm2 logs Mainframe --lines 100` |
| Güvenlik logları | `npx pm2 logs Security_I --lines 100` |
| İstatistik logları | `npx pm2 logs Stats --lines 100` |
| Tek süreci yeniden başlatma | `npx pm2 restart Mainframe` |
| Projedeki süreçleri yeniden başlatma | `npx pm2 restart ecosystem.config.js` |
| Yeni ortam değişkenleriyle başlatma | `npx pm2 restart ecosystem.config.js --update-env` |
| Projedeki süreçleri durdurma | `npx pm2 stop ecosystem.config.js` |
| Yalnızca istatistik botunu başlatma | `npx pm2 start ecosystem.config.js --only Stats` |
| Süreç listesini kaydetme | `npx pm2 save` |
| Kaydedilen listeyi geri açma | `npx pm2 resurrect` |

`all` kullanan PM2 komutları aynı hesaptaki başka uygulamaları da etkileyebilir. Buradaki proje yönetimi komutları ecosystem dosyasını hedefler. `save` ve `resurrect` ise PM2 hesabının bütün süreç listesi üzerinde çalışır.

### Ubuntu yeniden başlatıldığında otomatik açılma

Global PM2 kullanılabilir durumdayken botları çalıştıran kullanıcıyla:

```bash
pm2 startup
```

PM2'nin ekrana yazdığı, kullanıcıya ve Node.js yoluna özel `sudo ...` komutunu uygulayın. Ardından süreç listesini kaydedin:

```bash
pm2 save
```

Node.js yolu değiştiğinde başlangıç servisini de yenileyin. Ayrıntı: [PM2 startup belgesi](https://pm2.keymetrics.io/docs/usage/startup/). Bu `systemd` yöntemi Windows için geçerli değildir.

### Tek botu terminalde çalıştırma

Çalışma klasörü önemlidir. Örneğin ana bot:

```bash
cd Server/Voucher
node main.berq
```

Kaynaklar JavaScript'tir; `main.berq` proje giriş dosyası adıdır. Aynı tokenın PM2 kopyası açıkken ikinci kopyayı çalıştırmayın. Projede `npm start`, `npm run dev` veya `npm run build` betiği tanımlı değildir.

<a id="ilk-kurulum"></a>

## Discord üzerinde ilk kurulum

İlk ayarları `OWNERS` içindeki kullanıcıyla veya sunucu sahibi olarak yapın. `Distributors` komutları ayrıca yapılandırılmış `staff` kullanıcılarını kabul eder; yalnızca Discord yönetici iznine sahip olmak her panel için yeterli değildir.

1. **Bağlantıları kontrol edin.** Botların doğru sunucuda olduğunu, token girişlerinin ve MongoDB bağlantısının tamamlandığını loglardan doğrulayın.
2. **Emoji kurulumunu yapın.** Aşağıdaki CLI veya `.emojikur` yöntemini kullanın.
3. **`.setup` / `.setups` menüsünü açın.** Sunucu adı, tag sistemi, kayıt, roller, kanallar ve özellik anahtarlarını düzenleyin.
4. **Temel kayıt rollerini seçin.** `kayıtsızRolleri`, `erkekRolleri`, `kadınRolleri`, `teyitciRolleri`; kullanılıyorsa `tagRolü`, `şüpheliRolü` ve `yasaklıTagRolü` alanlarını yapılandırın.
5. **Kanalları ve kategorileri seçin.** `chatKanalı`, `hoşgeldinKanalı`, `izinliKanallar`, `publicKategorisi`, `registerKategorisi` ve kullanılacak istatistik/sıralama kanallarını belirleyin.
6. **`.ysetup` ile yetkili sistemini kurun.** Yönetim kademeleri, yetki rolleri, alt roller, ceza yetkileri/limitleri ve puan/görev/rozet seçeneklerini düzenleyin.
7. **`.logkur` ile log kanallarını oluşturun.** Botların kanalları görebildiğini ve mesaj gönderebildiğini kontrol edin. Kanala ada göre ulaşan modüller bulunduğundan oluşturulan log adlarını rastgele değiştirmeyin.
8. **`.guard` panelini yapılandırın.** Diğer botları ve yetkili kullanıcı/rolleri uygun güvenli gruplara alın; ardından ihtiyaç duyulan korumaları açın.
9. **Küçük bir deneme yapın.** Bir kayıt işlemi, izin verilen bir rol işlemi, kısa bir ses/mesaj etkinliği ve ilgili loglarla yapılandırmayı doğrulayın.

Öncelikli alanlar:

| Sistem | Önemli ayarlar |
| --- | --- |
| Kayıt | Kayıt rolleri, `registerKategorisi`, `minYaş`, `isimyas`, `dugmeliKayit`, `teyitZorunlu`. |
| Moderasyon | `muteRolü`, `jailRolü`, ceza yetki rolleri ve ceza limitleri. |
| Yetkili | `başlangıçYetki`, `altilkyetki`, yönetim rolleri, yetki sıralaması ve yükseltme gereksinimleri. |
| İstatistik | `Sistem`, izinli/full puan kanalları, kategori tanımları, puanlar ve sıralama kanalları. |
| Ses | `botSesKanalı`, `sleepRoom`, kayıt kategorisi ve ses kanalı izinleri. |
| Ekonomi | `coinChat`, etkin özellikler ve `ekonomiCarpan` gibi ekonomi ayarları. |

### Sesli karşılama

`TOKENS.WELCOME.WELCOMES` dizisine ek bot tokenlarını yazın, botları sunucuya ekleyin ve `registerKategorisi` altında ses kanalları oluşturun. İstemciler bu kanallara sırayla dağıtılır.

Yerel karşılama sesi `Server/Controller/_events/Welcome/ses.mp3` dosyasıdır. FFmpeg ve `Connect`/`Speak` izinlerini kontrol edin. Token veya kategori değişikliğinden sonra `Controller` sürecini yeniden başlatın.

<a id="emoji-kurulumu"></a>

## Emoji kurulumu

[Global/Init/AppEmoji.Installer.js](./Global/Init/AppEmoji.Installer.js), `Global/Emojis` içindeki görselleri ilgili botların **Application Emojis** alanına yükler. Aynı isimli mevcut emojiler yeniden oluşturulmaz; kimlikleri alınır. Bu işlem sunucuya emoji yüklemekten farklıdır.

Proje kökünden:

```bash
npm run emojikur
```

Seçenekler:

```bash
npm run emojikur -- --dry-run
npm run emojikur -- --json-only
npm run emojikur -- --only=VOUCHER,LOGGER
npm run emojikur -- --replace=Onay,Iptal
```

- `--dry-run`: Yükleme/yazma işlemlerini uygulamaz; bot bilgileri ve mevcut emojiler için Discord'a okuma istekleri yapabilir.
- `--json-only`: Botlara bağlanmadan yalnızca emoji adlarını JSON ile eşleştirir; dosyayı değiştirebilir.
- `--only`: Belirtilen bot gruplarını işler. Etiketler `VOUCHER`, `CONTROLLER`, `STATBOT`, `LOGGER`, `SECURITY_MAIN`, `SECURITY_ONE`, `SECURITY_TWO`, `SECURITY_DISTS` şeklindedir. Mevcut CLI listesi karşılama botlarını içermez.
- `--replace`: Verilen emoji adlarını silip güncel görsellerle yeniden oluşturur.

Araç, `_emojis.json` eşleştirmelerini ve oluşturduğu `Global/Settings/_appEmojis.json` kimlik önbelleğini günceller. Discord içinden `Distributors` botuna `.emojikur` veya `.emojikur deneme` de kullanılabilir.

<a id="komutlar"></a>

## Komut örnekleri

Aşağıdaki adlar kaynak dosyalarındaki komut/alias tanımlarından alınmıştır. `@üye` bir kullanıcı etiketini ifade eder. Kanal kısıtları, rol hiyerarşisi ve komuta özel yetki kontrolleri ayrıca geçerlidir.

| Komut | Bot | İşlev |
| --- | --- | --- |
| `.yardım` / `.help` | Mainframe | Yardım menüsü. |
| `.setup` | Distributors | Ana kurulum/yönetim menüsü. |
| `.setups` | Distributors | Kategorili sunucu ayar paneli. |
| `.ysetup` | Distributors | Yetkili sistemi ve rol hiyerarşisi kurulumu. |
| `.logkur` | Distributors | Log kanalı kurulumu. |
| `.guard` | Distributors | Güvenlik ayarları ve güvenli tanımlar. |
| `.emojikur` | Distributors | Uygulama emojisi kurulumu. |
| `.yedekdb` | Distributors | MongoDB yedeği oluşturup sahiplerine DM gönderme girişimi. |
| `.erkek @üye İsim` | Mainframe | Erkek kayıt işlemi. |
| `.kadın @üye İsim` | Mainframe | Kadın kayıt işlemi. |
| `.isim @üye İsim` | Mainframe | Üye ismini düzenleme. |
| `.kayıtsız @üye Sebep` | Mainframe | Üyeyi kayıtsıza alma. |
| `.ceza @üye` | Mainframe | Menü üzerinden ceza yönetimi. |
| `.sicil @üye` | Mainframe | Üyenin ceza geçmişi. |
| `.risk @üye` | Mainframe | Risk skoru görünümü. |
| `.avatar @üye` | Mainframe | Avatar görüntüleme. |
| `.say` | Mainframe | Sunucu sayım bilgileri. |
| `.detay` / `.detay @üye` | Stats | Kullanıcı istatistik kartı. |
| `.top` | Stats | İstatistik sıralamaları. |
| `.invite` | Stats | Davet istatistikleri. |
| `.sesgecmisi @üye` | Stats | Ses kanalı geçmişi. |
| `.sunucusagligi` | Stats | Sunucu sağlık görünümü. |
| `.görevlerim` | Stats | Yetkili görevleri. |
| `.coin` | Mainframe | Sanal bakiye. |
| `.daily` | Mainframe | Günlük ödül. |
| `.shop` | Mainframe | Mağaza. |
| `.bp` | Mainframe | Battle Pass. |
| `.evcil` | Mainframe | Evcil hayvan menüsü. |

Tam liste ve kullanım ayrıntıları ilgili botun `_commands` klasöründedir. Mesaj ön eki olarak `/` tanımlanması, bütün komutların Discord slash komutu olduğu anlamına gelmez. Mainframe ayrıca kendi bağlam menüsü/slash tanımlarını yükler; Stats girişinde slash yükleme kapalıdır.

İsim/yaş sistemi açıksa kayıt komutuna yaşı da ekleyin: örneğin `.erkek @üye İsim 20`. Butonlu kayıt modu etkinse kayıt akışı ilgili menüye yönlenebilir.

<a id="web-api"></a>

## Web arayüzü ve API

Web sunucusu `Mainframe` içinde [Global/Clients/Global.Web.Clients.js](./Global/Clients/Global.Web.Clients.js) üzerinden başlatılır. Kaynakta görünüm dosyaları bulunur; ancak mevcut `/` rotası kimlik doğrulamasından sonra `OK` döndürür. Depoyu açıp kök adrese gitmek, bağımsız ve tamamlanmış bir panel kurulumu sağlamaz.

### Port ve sertifika davranışı

| Durum | Dinlenen portlar |
| --- | --- |
| Kullanılabilir özel anahtar/sertifika bulunamazsa | HTTP `8080`. |
| `private.key` ve `certificate.crt` yüklenirse | HTTPS `443` ve ek HTTP `80`. |
| `DISABLE_SSL=true` ise | Dahili TLS sertifikası kullanılmaz; başlangıç portu `8080` kalır. |

Sertifikalar çalışma klasöründe veya `Server/Voucher` altında aranır; `ca_bundle.crt` isteğe bağlı zincir dosyasıdır. Sunucu `0.0.0.0` üzerinde dinler. Başlangıç logları gerçek portu gösterir; 80/443 portlarını açma yetkisi platforma göre ayrıca gerekebilir.

### Dağıtıma özel noktalar

- `WEB.ApiKey`, `WEB.User`, `WEB.Pass` ve `WEB.IpWhitelist` alanlarını kendi kurulumunuz için belirleyin. `IpWhitelist` ve `ProtectedRoles` virgülle ayrılan metinlerdir.
- Üretim akışında HTTPS kontrolü vardır. TLS bir ters proxy üzerinde sonlandırılıyorsa proxy ve protokol başlıkları buna göre yapılandırılmalıdır. Yalnızca 80 → 8080 port yönlendirmesi HTTPS sağlamaz.
- `ALLOWED_DOMAINS` ve Origin/Referer kontrolleri kaynak içinde `wortexfx.xyz` alanına göre sabittir. Kendi alan adınızla çalıştırmak bu bölümün uyarlanmasını gerektirir; JSON'a alan adı yazmak tek başına yeterli değildir.
- Kod, sunucu özetini `https://api3.wortexfx.xyz/api/guild` adresine düzenli gönderen bir entegrasyon içerir. Bu hizmete erişim ve hizmetin kontrolü bu depoyla birlikte sağlanmaz.
- Web katmanında JSON'daki `OWNERS` listesinden ayrı, sabit yönetici/erişim tanımları da bulunur. Kendi dağıtımınızda bu kontrolleri inceleyin.
- `Webclient.clientID`, `secret` ve `callbackURL` alanlarının bulunması, aktif bir OAuth giriş akışının kurulduğunu göstermez. Mevcut rehber bu alanlar için doğrulanmamış bir callback rotası varsaymaz.
- `SYSTEM.Pm2Commands`, ilgili web tabanlı PM2 işlemlerini açar. Mevcut bazı yollar sabit PM2 numaraları kullanır; süreç eşleştirmesi kontrol edilmeden bu seçeneği açmayın.

API; istatistik, cezalar, çekiliş, mağaza, hoş geldin ayarları, özel komutlar ve yetkili yönetimi gibi alanları kapsar. Tam rota ve veri gövdesi tanımları `Global.Web.Clients.js` içindedir. Bu bölüm web entegrasyonunun mevcut sınırlarını açıklar; hazır bir bağımsız panel veya güvenlik denetimi garantisi vermez.

<a id="yedekleme"></a>

## Yedekleme ve geri yükleme

Projede farklı amaçlara hizmet eden yedekleme katmanları vardır.

| Katman | Kaynak ve davranış |
| --- | --- |
| Rol/kanal verileri | `Stats/_events/_Client/Guild.Backup.Interval.js`, saatlik olarak MongoDB kayıtlarını günceller. |
| Gece snapshot'ı | `Distributors/_events/Client/Nightly.Backup.js`, yerel saatle gece yarısında rol/kanal snapshot'ı planlar. `Guild.Backup.js` en fazla 30 snapshot tutacak şekilde yazılmıştır. |
| MongoDB dump | `Mongo.Backup.js`, İstanbul saat diliminde gece yarısına planlanır; `.yedekdb` manuel tetikleme sağlar. |
| Ayar yedeği | Giriş dosyaları `gifendcoderv3.backup.startAutoBackup` işlevini altı saat aralıkla başlatmayı dener. Yapılandırma dış paketin `backup.config.json` dosyasına bağlıdır. |

### Otomatik MongoDB yedeğinin sınırları

`mongodump` ve `zip` veya `tar` komutları gerekir. Modül `backups/mongo` klasörünü kullanır ve her işlemden önce önceki içeriği temizler. Oluşturulan arşivi `OWNERS` kullanıcılarına DM ile göndermeyi dener; kodun dosya gönderme eşiği **8 MiB**'dir. Daha büyük dosyalarda yalnızca yol/boyut bilgisi göndermeye çalışır.

**Bu klasör kalıcı arşiv deposu değildir.** Kod gönderim denemesinden sonra arşivi, işlem sonunda da geçici dump klasörünü siler. DM gönderiminin başarısız olması, dosyanın korunacağını garanti etmez. Uzun süreli saklama için ayrıca yönettiğiniz bir yedek konumu kullanın.

`npm run yedek` ve `npm run yedek:all`, dış paketin `wortex-backup` komutunu çağırır. Bunlar `.yedekdb` ile aynı uygulama değildir; paket yapılandırması incelenmeden kapsamlarının aynı olduğu varsayılmamalıdır.

### Bağımsız, saklanabilir yedek örneği

Aşağıdaki [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) örneği yerel veritabanı içindir. Gerçek bağlantı dizenizi kullanın ve arşiv adını her yedekte farklı seçin:

```bash
mongodump --uri="mongodb://127.0.0.1:27017/replyfe" --archive="replyfe-backup-2026-12-16.archive.gz" --gzip
```

Bir yedeği önce ayrı bir kontrol veritabanına geri yüklemek için [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/) ile namespace eşleştirmesi kullanılabilir:

```bash
mongorestore --uri="mongodb://127.0.0.1:27017" --archive="replyfe-backup-2026-12-16.archive.gz" --gzip --nsInclude="replyfe.*" --nsFrom="replyfe.*" --nsTo="replyfe_restore_check.*"
```

Canlı veritabanına dönüşten önce bot süreçlerini durdurun, mevcut veritabanının da yedeğini alın ve hedef adını doğrulayın. MongoDB içindeki sunucu snapshot'ları, MongoDB'nin kendisinden bağımsız bir yedeğin yerini tutmaz.

<a id="bakim"></a>

## Güncelleme ve bakım

1. MongoDB'yi ve yerel yapılandırmayı yedekleyin.
2. Yerel değişiklikleri kontrol edip kodu güncelleyin.
3. Proje kökünde kilit dosyasına göre bağımlılıkları yeniden kurun.
4. Yama çıktısını kontrol edip süreçleri yeniden başlatın.
5. Loglardan girişleri ve kullanılan özellikleri doğrulayın.

Git ile kurulmuş, güncellemeye uygun bir çalışma kopyası için:

```bash
git status
git pull --ff-only
npm ci --include=dev
npx pm2 restart ecosystem.config.js --update-env
npx pm2 status
```

`git pull` yerel değişiklikler nedeniyle durursa önce bu farkları değerlendirin; ayarları silerek geçmeyin. Native paketler içeren `node_modules` klasörünü Windows ve Linux arasında taşımayın, hedef sistemde yeniden kurun.

### Tanımlı npm betikleri

| Komut | Davranış |
| --- | --- |
| `npm run emojikur` | Uygulama emojisi kurulum aracı. |
| `npm run yedek` | `wortex-backup`. |
| `npm run yedek:all` | `wortex-backup --all`. |
| `npm run postinstall` | Yamaları ve PM2 kurulum kontrolünü yeniden çalıştırır; normalde kurulum sonunda otomatik tetiklenir. |
| `npm test` | `Error: no test specified` yazıp çıkış kodu `1` döndürür; gerçek test paketi değildir. |

<a id="proje-yapisi"></a>

## Proje yapısı ve geliştirme

```text
Replyfe-Bots/
├── docs/
│   └── assets/                  # README geliştirici profil görselleri
├── Global/
│   ├── Clients/                 # Discord istemcileri, API ve web dosyaları
│   ├── Config/                  # Ortak özellik yapılandırmaları
│   ├── Databases/               # MongoDB sürücüsü ve Mongoose modelleri
│   ├── Emojis/                  # Emoji görselleri
│   ├── Functions/               # Ortak yardımcılar ve kart üreticileri
│   ├── Init/                    # Kurulum, ayar senkronizasyonu, ses ve yedekleme
│   ├── Plugins/                 # Ekonomi, yetkili, çekiliş ve diğer sistemler
│   ├── Prototypes/              # Discord nesnelerine eklenen yardımcılar
│   ├── Settings/                # Ana ayarlar, emoji eşleştirmeleri ve yanıtlar
│   └── Structures/              # Ortak komut yapıları
├── Server/
│   ├── Voucher/                 # Mainframe
│   ├── Controller/
│   ├── Distributors/
│   ├── Guard_I/
│   ├── Guard_II/
│   ├── Stats/
│   └── Logger/
├── patches/                     # patch-package yamaları
├── ecosystem.config.js          # PM2 süreçleri ve çalışma klasörleri
├── package.json
├── package-lock.json
├── ubuntukurulum.txt            # Mevcut sistem kurulum notları
└── README.md
```

Botlara ait komutlar genel olarak `Server/<Bot>/_commands/<Kategori>/*.js`, olaylar `_events/<Kategori>/*.js` düzenindedir. Mesaj komutları `Isim`, `Komut`, `Kullanim`, `Kategori` ve `onRequest` gibi alanlar kullanır. Olay modülleri `module.exports.config.Event` ile bağlanır; Logger istemcisinin yükleyicisi farklıdır.

Komut dosyalarının otomatik yeniden yüklenmesi desteklenen istemcilerde varsayılan olarak açıktır. `COMMAND_HOT_RELOAD=0` ile kapatılabilir; `COMMAND_HOT_RELOAD_INTERVAL` aralığı belirler. Bu mekanizma her olay, istemci veya başlangıç ayarı değişikliğini yeniden yüklemez. Gerekli süreçleri PM2 ile yeniden başlatın.

<a id="sorun-giderme"></a>

## Sorun giderme

| Belirti | Kontrol |
| --- | --- |
| Token eksik/geçersiz; süreç kapanıyor | Mimari tablosundaki token alanını ve ortam değişkenlerini kontrol edin. Aynı tokenı farklı ana süreçlerde kullanmayın. |
| `Used disallowed intents` veya intent bağlantı hatası | İlgili uygulamanın Developer Portal intentlerini açın; gerekiyorsa Discord onay durumunu kontrol edin. |
| MongoDB bağlantısı sürekli yeniden deneniyor | `Database.Active`, URI, veritabanı adı, servis, kullanıcı parolası ve ağ erişimini kontrol edin. Sürücü başarısız bağlantıyı 10 saniye sonra yeniden dener. |
| `Missing Permissions` / `50013` | Bot izinlerini, kanal izinlerini ve rol sıralamasını kontrol edin. |
| Bot açık ama komut yanıtlamıyor | Doğru bot süreci, ön ek, Message Content intenti, izinli komut kanalları ve kullanıcı yetkilerini kontrol edin. |
| `ENOENT` ile `_commands` / `_events` bulunamıyor | Bot yanlış çalışma klasöründen açılmış olabilir. Ecosystem dosyasını veya bot klasöründen `node main.berq` kullanın. |
| Canvas/Opus/sodium kurulumu başarısız | Node sürümünü, platform ikilisini ve native derleme araçlarını kontrol edin; Ubuntu sistem bağımlılıklarını kurun. |
| `patch-package` hatası | Yamanın hedef sürümünü kilit dosyasındaki sürümle karşılaştırın; özellikle Discord yamasındaki mevcut farkı kontrol edin. |
| `pm2` bulunamıyor | Bağımlılıklar kuruluysa proje kökünden `npx pm2` kullanın. Otomatik global kurulumun başarılı olduğunu varsaymayın. |
| `EADDRINUSE` | Başlangıç logundaki 80, 443 veya 8080 portunu başka süreç kullanıyor olabilir; ikinci Mainframe örneğini kontrol edin. |
| 80/443 için `EACCES` | Düşük numaralı port iznini ve dağıtımın TLS/ters proxy düzenini kontrol edin. |
| API `401`, `403` veya `HTTPS required` döndürüyor | Parola/API yolu, izinli alan adı, protokol ve rota bazlı IP denetimlerini kontrol edin. Kök adresin doğrudan tarayıcı erişimine açık olduğu varsayılmaz. |
| Harici API erişilemiyor mesajı | Kodda tanımlı harici panel hizmetini kontrol edin; yerel botun `online` olması bu hizmete erişimi kanıtlamaz. |
| Sesli karşılama başlamıyor | `WELCOMES`, `registerKategorisi`, kategori altındaki ses kanalları, FFmpeg, ses dosyası ve bot izinlerini kontrol edin. |
| Ayarlar diğer botlarda geç görünüyor | Standalone MongoDB'deki yaklaşık 5 saniyelik sorgulamayı ve bağlantıyı kontrol edin; JSON başlangıç ayarları için ilgili süreçleri yeniden başlatın. |
| Emoji görünmüyor | Doğru uygulamaya yüklemeyi, `_emojis.json` eşleştirmelerini ve oluşturulan `_appEmojis.json` önbelleğini kontrol edin. |
| Log gönderilmiyor | Logger tokenını, log kanalı adını ve görüntüleme/gönderme izinlerini kontrol edin. Bazı güvenlik kayıtlarını ilgili güvenlik botu gönderir. |
| `mongodump` bulunamıyor veya yedek ulaşmıyor | Database Tools, arşivleme araçları, `OWNERS` DM erişimi ve otomatik yedeğin saklama davranışını kontrol edin. |

Bir hata bildirirken işletim sistemini, `node --version` / `npm --version` çıktısını, ilgili PM2 sürecini ve token/parola içermeyen hata bölümünü paylaşın. Kayıt, izin ve güvenlik olaylarını önce kontrollü bir sunucuda doğrulayın.

<a id="github-paylasimi"></a>

## GitHub üzerinde paylaşım

Depoya gerçek token, parola, webhook, MongoDB kimlik bilgisi, TLS özel anahtarı veya kullanıcı verisi yüklemeyin. Ana ayar dosyasını paylaşacaksanız bütün dağıtıma özel alanları örnek değerlere dönüştürün; yalnızca `TOKENS` bölümünü boşaltmak yeterli değildir.

İncelenen çalışma kopyasında **`Server/Voucher/private.key` bulunur** ve kökte **`.gitignore` yoktur**. Özel anahtarın depoya eklenmemesi gerekir. Sertifikalar, yedekler, hatırlatıcı/veri JSON'ları ve sabit erişim tanımları da paylaşım öncesi kontrol edilmelidir.

Örnek `.gitignore` başlangıcı:

```gitignore
node_modules/
.env
.env.*
!.env.example
backups/
logs/
*.log
*.key
*.pem
*.pfx
*.p12
Server/Voucher/*.crt
Global/Settings/_appEmojis.json
**/backup.config.json
```

Bu örnek `_system.json` dosyasını dışlamaz; dosyanın **yalnızca temiz bir yapılandırma şablonu** olarak paylaşılacağını varsayar. Gerçek yerel dosyayı saklamak istiyorsanız onu ayrıca dışlayıp aynı yapıyı içeren temiz bir örnek dosyası yayımlayın ve kurulumda `_system.json` olarak kopyalanacağını belirtin.

`.gitignore`, daha önce Git tarafından izlenmeye alınmış dosyaları veya geçmiş commitlerdeki verileri kaldırmaz. Bir erişim bilgisi yayımlandıysa yalnızca README'yi veya son dosyayı değiştirmek o bilgiyi geçersiz kılmaz.

`package-lock.json`, `patches` ve gerekli görsel/font kaynakları kuruluma dahildir; bunları bağımlılık sürümleri ve yollarıyla birlikte koruyun. Issue veya katkı gönderirken özel ayar ve kullanıcı verilerini eklemeyin.

<a id="lisans"></a>

## Lisans bilgisi

`package.json` içindeki lisans alanı `ISC` olarak belirtilmiştir. Bu çalışma kopyasında ayrı bir `LICENSE` dosyası bulunmaz. Kullanılan paketler ile görsel/font kaynaklarının kendi lisansları ayrıca geçerlidir.
