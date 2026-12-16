const { Client, Message, EmbedBuilder } = require("discord.js");

let iltifatlar = [
    "Mucizelerden bahsediyordum. Tam o sırada gözlerin geldi aklıma.",
    "Benim için mutluluğun tanımı, seninle birlikteyken geçirdiğim vakittir.",
    "Mavi gözlerin, gökyüzü oldu dünyamın.",
    "Seni gören kelebekler, narinliğin karşısında mest olur.",
    "Parlayan gözlerin ile karanlık gecelerime ay gibi doğuyorsun.",
    "Sabah olmuş. Sen mi uyandın yoksa gönlüme güneş mi doğdu.",
    "Huzur kokuyor geçtiğin her yer.",
    "En güzel manzaramsın benim, seyretmeye doyamadığım.",
    "Sen benim düşlerimin surete bürünmüş halisin.",
    "Bir sahil kasabasının huzuru birikmiş yüzüne.",
    "Gülüşünde nice ilaçlar var yarama merhem olan.",
    "Gece nasıl sabahı bekliyorsa aydınlanmak için ben de seni öyle bekliyorum.",
    "Işığınla gecemi aydınlatıyorsun.",
    "Yağmurdan sonra açan gök kuşağı gibisin, öyle güzel ve özel!",
    "Öyle bir duru güzelliğin var ki, seni gören şairler bile adına günlerce şiir yazardı.",
    "Gözlerinin hareketi bile yeter benim aklımı başımdan almaya.",
    "Seni kelimeler ile anlatmak çok zor. Muhteşem desem yine eksik kalıyor anlamın.",
    "Güller bile kıskanır seni gördükleri zaman kendi güzelliklerini.",
    "Hiç yazılmamış bir şiirsin sen, daha önce eşi benzeri olmayan.",
    "Bu kadar muhteşem olamaz bir insan. Kirpiklerinin dizilişi bile sırayla senin.",
    "Adım şaire çıktı civarda. Kimse senin şiir olduğunun farkında değil henüz.",
    "Senin güzelliğini anlatmaya dünyalar değil, lisanlar bile yetmez.",
    "Etkili gülüş kavramını ben senden öğrendim.",
    "Seni yanlışlıkla cennetten düşürmüşler. Dünyada yaşayan bir meleksin sen.",
    "Gözlerinin gördüğü her yer benimdir. Bakışına şahit olan her toprak benim de vatanımdır.",
    "Gözlerinle baharı getirdin garip gönlüme.",
    "Bir gülüşün ile çiçek açıyor bahçemdeki her bir çiçek.",
    "Yuva kokuyor kucağın. Sarılınca seninle yuva kurası geliyor insanın.",
    "Seni de bu dünyada görünce yaşama sebebimi anladım. Meğer senmişsin beni dünyada yaşamaya zorlayan.",
    "Sen bu dünyadaki bütün şarkıların tek sahibisin. Sana yazılıyor bütün şarkılar ve şiirler.",
    "Sen benim yanımda olduğun sürece benim nerde olduğum hiç önemli değil. Kokunu aldığım her yer cennet bana.",
    "Seni yüreğimde taşıyorum ben, ömrüm boyunca çekmeye hazırım her anlamda senin yükünü.",
    "Hayatıma gelerek hayatımdaki bütün önemli şeylerin önemsiz olmasını sağladın.",
    "Sen benim bu hayattaki en büyük duamsın. Gözlerin adeta bir ay parçası.",
    "Aynı zaman diliminde yaşamak benim için büyük ödüldür.",
    "Seninle aşkı yaşamak çok güzel bir şey.",
    "Seni severek meslek sahibi oldum ben. Seni sevmeye başladıkça şair oldum.",
    "Gülüşün güzelliğine anlam katıyor. Gamzelerin ise bambaşka diyarların kapılarını açıyor.",
    "Senin gülüşünü gördüğüm günden beri ağlamalarımı unuttum.",
    "Kimse konuşmasın yalnız sen konuş bana. Yalnız sen bak gözlerimin içine.",
    "Ben seninle birlikte yaşayabilmek için ikinci kere geldim hayata.",
    "Aklıma sevmek geldiğinde, gözlerimin önüne sen geliyorsun.",
    "Varlığın bile yetiyor mutlu etmeye beni.",
    "Sana her baktığımda kalbim yeniden çarpmaya başlıyor.",
    "Dünyanın en güzel gülüşü seninkidir, bunu herkes bilir.",
    "Seninle geçen her an, ömrüme ömür katıyor.",
    "Rüyalarımın bile senden güzel bir tarafı yok.",
    "Güneş bile seni kıskanıyordur, çünkü sen her yeri aydınlatıyorsun.",
    "Seninle tanıştığım gün hayatımın en güzel günüydü.",
    "Bir bakışın yetiyor tüm dertlerimi unutturmaya.",
];

module.exports = {
    Isim: "ilgi",
    Komut: ["ilgi"],
    Kullanim: "ilgi <@arven>",
    Aciklama: "Etiketlediğin kişiye iltifat eder.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) {},

    onRequest: async function (client, message, args) {
        const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!target) return message.reply({ content: 'Lütfen bir kullanıcı etiketle!', allowedMentions: { parse: [] } });

        const iltifat = iltifatlar[Math.floor(Math.random() * iltifatlar.length)];

        const embed = new EmbedBuilder()
            .setDescription(`${message.author} ➜ ${target}\n\n💕 **${iltifat}**`)
            .setColor("#FF69B4");

        message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    }
};
