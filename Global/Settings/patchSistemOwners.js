/**
 * _system.json içinde OWNERS bazen yanlışlıkla tek eleman olarak
 * "snowflake1,snowflake2" şeklinde yazılıyor; includes() hiç true dönmez.
 * Bu modül require edilen sistem nesnesinde OWNERS dizisini düzeltir.
 */
function applyOwnersPatch(sistem) {
  if (!sistem || typeof sistem !== "object") return sistem;
  const raw = sistem.OWNERS;
  if (!raw) {
    sistem.OWNERS = [];
    return sistem;
  }
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const item of list) {
    if (item == null) continue;
    const s = String(item).trim();
    if (!s) continue;
    for (const part of s.split(/[\s,]+/)) {
      const id = part.trim();
      if (/^\d{17,20}$/.test(id)) out.push(id);
    }
  }
  sistem.OWNERS = [...new Set(out)];
  return sistem;
}

module.exports = { applyOwnersPatch };
