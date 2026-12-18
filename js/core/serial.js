// 相同模拟订单在列表、详情和弹层使用同一组虚构编号。
export function serial(key, length) {
    let n = 2166136261;
    for (const ch of key) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
    return Array.from({ length }, () => {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        return n % 10;
    }).join('');
}

function pad(value, length = 2) {
    return String(value).padStart(length, '0');
}

export function randomDigits(count) {
    let result = '';
    for (let index = 0; index < count; index += 1) result += Math.floor(Math.random() * 10);
    return result;
}

export function formatDate(date) {
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

export function toDate(value) {
    const date = value ? new Date(value) : new Date();
    return Number.isNaN(date.getTime()) ? new Date() : date;
}
