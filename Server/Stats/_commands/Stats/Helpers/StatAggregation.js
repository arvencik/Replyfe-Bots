function entriesOf(mapOrObject) {
    if (!mapOrObject) return [];
    if (mapOrObject instanceof Map) return mapOrObject.entries();
    if (typeof mapOrObject === "object") return Object.entries(mapOrObject);
    return [];
}

function sumValues(mapOrObject) {
    let total = 0;
    for (const [, value] of entriesOf(mapOrObject)) total += Number(value) || 0;
    return total;
}

function getKeyValue(mapOrObject, key) {
    if (!mapOrObject || key == null) return 0;
    if (mapOrObject instanceof Map) return Number(mapOrObject.get(String(key)) ?? mapOrObject.get(key)) || 0;
    return Number(mapOrObject[String(key)] ?? mapOrObject[key]) || 0;
}

function mergeStatDocuments(documents, mapFields) {
    const users = new Map();

    for (const document of documents || []) {
        if (!document?.userID) continue;

        const userID = String(document.userID);
        let merged = users.get(userID);
        if (!merged) {
            merged = { userID };
            for (const field of mapFields) merged[field] = {};
            users.set(userID, merged);
        }

        for (const field of mapFields) {
            for (const [key, value] of entriesOf(document[field])) {
                merged[field][key] = (Number(merged[field][key]) || 0) + (Number(value) || 0);
            }
        }
    }

    return Array.from(users.values());
}

module.exports = { getKeyValue, mergeStatDocuments, sumValues };
