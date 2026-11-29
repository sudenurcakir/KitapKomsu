export function esc(value) { return String(value).replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }
export function parseTurkishDate(str) {
    if (!str) return null;
    const months = { "ocak": 0, "şubat": 1, "mart": 2, "nisan": 3, "mayıs": 4, "haziran": 5, "temmuz": 6, "ağustos": 7, "eylül": 8, "ekim": 9, "kasım": 10, "aralık": 11 };
    const parts = str.trim().toLocaleLowerCase("tr").split(" ");
    if (parts.length < 2) return null;
    const day = parseInt(parts[0], 10);
    const month = months[parts[1]];
    if (isNaN(day) || month === undefined) return null;
    return new Date(new Date().getFullYear(), month, day);
}
export const modalRoot = document.querySelector("#modal-root");
export function closeModal() {
    modalRoot.innerHTML = "";
}
export function toast(message) {
    const toastRoot = document.querySelector("#toast-root");
    toastRoot.innerHTML = `<div class="toast" role="status">${esc(message)}</div>`;
    window.setTimeout(() => toastRoot.innerHTML = "", 3400);
}
export const content = document.querySelector("#content");
// Modüller arası basit olay kanalı: bir modül veri değiştiğinde haber verir,
// ilgili sayfa (ör. profil) kendini yeniler. Böylece modüller birbirini
// window üzerinden çağırmak zorunda kalmaz.
export const appEvents = new EventTarget();
export function emitAppEvent(name) {
    appEvents.dispatchEvent(new Event(name));
}
