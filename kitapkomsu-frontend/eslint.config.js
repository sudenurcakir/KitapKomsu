// ESLint: sadece tanımsız değişken kullanımını yakalar (ör. içe aktarılmadan kullanılan bir fonksiyon).
// Çalıştırmak için: npx eslint@9 js/
export default [
    {
        files: ["js/**/*.js"],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: "module",
            globals: {
                // Tarayıcı
                window: "readonly",
                document: "readonly",
                navigator: "readonly",
                localStorage: "readonly",
                console: "readonly",
                fetch: "readonly",
                setTimeout: "readonly",
                clearTimeout: "readonly",
                setInterval: "readonly",
                clearInterval: "readonly",
                requestAnimationFrame: "readonly",
                performance: "readonly",
                confirm: "readonly",
                alert: "readonly",
                AbortController: "readonly",
                FormData: "readonly",
                Event: "readonly",
                EventTarget: "readonly",
                CustomEvent: "readonly",
                URL: "readonly",
                URLSearchParams: "readonly",
                // index.html'de <script> ile yüklenen kütüphaneler
                L: "readonly",        // Leaflet (harita)
                lucide: "readonly",   // ikonlar
            },
        },
        rules: {
            "no-undef": "error",
        },
    },
];
