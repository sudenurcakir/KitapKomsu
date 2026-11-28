// 🔴 Canlı güncelleme: birkaç saniyede bir sunucuya "bir şey değişti mi?" diye sorar.
// Değişiklik varsa yalnızca ilgili kısmı (sohbetler / bildirimler / açık sohbet) yeniler.
import { fetchLiveStatus } from './api.js';
import { getToken } from './session.js';

const POLL_INTERVAL_MS = 4000;

let timer = null;
let busy = false;
let lastStatus = null;
let lastToken = null;
let handlers = null;

async function tick() {
    if (busy || document.hidden) return;
    const token = getToken();
    if (!token) return;

    // Çıkış yapıp başka hesapla girildiyse karşılaştırmayı sıfırla
    if (token !== lastToken) {
        lastToken = token;
        lastStatus = null;
    }

    busy = true;
    try {
        const status = await fetchLiveStatus();

        // İlk ölçüm sadece başlangıç noktasıdır; veriler zaten açılışta yüklendi
        if (lastStatus) {
            const conversationsChanged = status.conversations !== lastStatus.conversations;
            const notificationsChanged = status.notifications !== lastStatus.notifications;
            if (conversationsChanged || notificationsChanged) {
                await handlers.onChange({ conversationsChanged, notificationsChanged });
            }
        }
        lastStatus = status;
    } catch (err) {
        // Geçici bağlantı hatası: sessizce bir sonraki turda tekrar dene
        console.warn("Canlı güncelleme başarısız:", err.message);
    } finally {
        busy = false;
    }
}

/**
 * Canlı güncellemeyi başlatır. Birden fazla çağrılırsa yalnızca bir kez çalışır.
 * @param {{ onChange: (changes: {conversationsChanged: boolean, notificationsChanged: boolean}) => Promise<void> }} h
 */
export function startLiveUpdates(h) {
    handlers = h;
    if (timer) return;

    timer = setInterval(tick, POLL_INTERVAL_MS);
    // Sekmeye geri dönülünce beklemeden kontrol et
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) tick();
    });
    tick();
}
