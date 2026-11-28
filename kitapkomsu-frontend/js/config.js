// 🌐 Backend adresi tek yerde tanımlı.
// Site bilgisayarında (Live Server) açıldığında yereldeki backend'e,
// internette yayındayken Render'daki backend'e bağlanır.
const isLocal = ["127.0.0.1", "localhost"].includes(window.location.hostname);

const LOCAL_API = "http://127.0.0.1:8000";
// TODO(deploy): Render backend'i oluşturulunca verdiği adresle değiştir (sonunda / olmadan)
const PRODUCTION_API = "https://kitapkomsu-api.onrender.com";

export const API_BASE = isLocal ? LOCAL_API : PRODUCTION_API;
