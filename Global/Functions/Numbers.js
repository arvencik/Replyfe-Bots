const sayilariCevir = global.sayilariCevir = function(x) {
  return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

/**
 * Sayıları kısaltılmış formata çevirir (K, M, B, T, Q, Qi)
 * Büyük sayılarda bilimsel notasyona düşmesini engeller
 */
const formatNumber = global.formatNumber = function(num) {
  num = Number(num);
  if (!Number.isFinite(num)) return "0";
  if (num < 0) return "-" + formatNumber(-num);
  if (num >= 1e18) return (num / 1e18).toFixed(1) + 'Qi';
  if (num >= 1e15) return (num / 1e15).toFixed(1) + 'Q';
  if (num >= 1e12) return (num / 1e12).toFixed(1) + 'T';
  if (num >= 1e9)  return (num / 1e9).toFixed(1) + 'B';
  if (num >= 1e6)  return (num / 1e6).toFixed(1) + 'M';
  if (num >= 1e3)  return (num / 1e3).toFixed(1) + 'K';
  return Math.floor(num).toString();
};

/**
 * Sayıyı virgüllü formata çevirir (1,234,567)
 */
const formatNumberComma = global.formatNumberComma = function(value) {
  return Number(value).toFixed(0).replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1,");
};

const sayılıEmoji = global.sayılıEmoji = function(sayi) {
  var basamakbir = sayi.toString().replace(/ /g, "     ");
  var basamakiki = basamakbir.match(/([0-9])/g);
  basamakbir = basamakbir.replace(/([a-zA-Z])/g, "Belirlenemiyor").toLowerCase();
  if (basamakiki) {
    if(ayarlar.sayılıEmoji) {
      basamakbir = basamakbir.replace(/([0-9])/g, d => {
        return {
                "0": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Zero),
                "1": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.One),
                "2": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Two),
                "3": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Three),
                "4": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Four),
                "5": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Five),
                "6": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Six),
                "7": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Seven),
                "8": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Eight),
                "9": client.guilds.cache.get(sistem.SERVER.ID).emojiGöster(emojiler.Nine)
        }[d];
    });
    } else {
      basamakbir = basamakbir.replace(/([0-9])/g, d => {
          return {
              "0": "0",
              "1": "1",
              "2": "2",
              "3": "3",
              "4": "4",
              "5": "5",
              "6": "6",
              "7": "7",
              "8": "8",
              "9": "9"
          }[d];
      });
    }
  }
  return basamakbir;
}

Array.prototype.chunk = function(chunk_size) {
  let myArray = Array.from(this);
  let tempArray = [];
  for (let index = 0; index < myArray.length; index += chunk_size) {
    let chunk = myArray.slice(index, index + chunk_size);
    tempArray.push(chunk);
  }
  return tempArray;
};

Array.prototype.shuffle = function () {
  let i = this.length;
  while (i) {
    let j = Math.floor(Math.random() * i);
    let t = this[--i];
    this[i] = this[j];
    this[j] = t;
  }
  return this;
};