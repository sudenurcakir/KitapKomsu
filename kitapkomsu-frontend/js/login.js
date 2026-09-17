import { currentUser } from './state.js';
import { login, register, resetPassword } from './session.js';

export function renderLoginScreen(onSuccess) {
    const app = document.querySelector(".app");
    const gate = document.createElement("div");
    gate.id = "login-gate";
    gate.innerHTML = `
    <style>
        #login-gate {
            position: fixed; inset: 0; z-index: 5000;
            display: flex; align-items: center; justify-content: center;
            background: radial-gradient(circle at 8% 8%, rgba(232,118,63,.14), transparent 25rem),
                        radial-gradient(circle at 95% 78%, rgba(76,128,86,.16), transparent 29rem),
                        var(--cream);
            padding: 20px;
        }
        .login-card {
            width: min(100%, 380px);
            background: var(--paper);
            border: 1px solid var(--line);
            border-radius: 20px;
            padding: 34px 30px;
            box-shadow: 0 24px 54px rgba(17,43,35,.14);
        }
        .login-brand {
            display: flex; align-items: center; justify-content: center; gap: 8px;
            font-family: Georgia, serif; font-weight: bold; font-size: 1.15rem;
            color: var(--ink); margin-bottom: 22px;
        }
        .login-brand i { width: 24px; height: 24px; }
        .login-card h2 { font-family: Georgia, serif; text-align:center; margin: 0 0 6px; color: var(--ink); }
        .login-card > p.login-sub { text-align:center; color: var(--muted); font-size: .88rem; margin: 0 0 24px; }
        .login-form { display: grid; gap: 14px; }
        .login-form label { display: grid; gap: 6px; font-size: .84rem; font-weight: 700; color: #49665d; }
        .login-form input {
            border: 1px solid var(--line); border-radius: 9px; padding: 11px 12px;
            background: var(--paper); color: var(--ink); outline: 0;
        }
        .login-form input:focus { border-color: var(--green); }
        .login-error {
            display: none; background: #f8ece7; border: 1px solid rgba(155,74,41,.25);
            color: #9b4a29; font-size: .82rem; padding: 9px 12px; border-radius: 9px;
        }
        .login-error.show { display: block; }
        .login-card .button { width: 100%; margin-top: 4px; }
        .login-card .button[disabled] { opacity: .65; cursor: not-allowed; transform: none; }
        .login-hint { text-align:center; font-size:.78rem; color:var(--muted); margin-top:16px; }
        .login-switch {
            text-align:center; font-size:.85rem; color:var(--muted); margin-top:18px;
        }
        .login-switch button {
            border:0; background:transparent; color:var(--green); font-weight:700;
            cursor:pointer; padding:0; font-size:.85rem;
        }
        .login-switch button:hover { text-decoration:underline; }
    </style>
    <div class="login-card">
        <div class="login-brand"><i data-lucide="library-big"></i><span>KitapKomşu</span></div>
        <h2 id="login-title">Hoş Geldin!</h2>
        <p class="login-sub" id="login-subtitle">Kitap dünyana devam etmek için giriş yap.</p>

        <div class="login-error" id="login-error"></div>

        <form class="login-form" id="login-form">
            <label id="login-name-field" style="display:none;">Ad Soyad
                <input type="text" name="name" placeholder="Adın Soyadın" autocomplete="name">
            </label>
            <label>E-posta
                <input type="email" name="email" placeholder="ornek@mail.com" required autocomplete="email">
            </label>
            <label>Şifre
                <input type="password" name="password" placeholder="••••••••" required autocomplete="current-password">
            </label>
            <button type="submit" class="button primary" id="login-submit-btn">Giriş Yap</button>
        </form>

        <p class="login-switch" id="login-forgot-row">
            <button type="button" id="login-forgot-btn">Şifremi unuttum</button>
        </p>

        <p class="login-switch">
            <span id="login-switch-text">Hesabın yok mu?</span>
            <button type="button" id="login-switch-btn">Kayıt ol</button>
        </p>

    </div>`;

    app.style.display = "none";
    document.body.appendChild(gate);
    if (typeof lucide !== 'undefined') lucide.createIcons();

    let mode = "login"; // "login" | "register" | "reset"

    const form = document.getElementById("login-form");
    const errorBox = document.getElementById("login-error");
    const submitBtn = document.getElementById("login-submit-btn");
    const title = document.getElementById("login-title");
    const subtitle = document.getElementById("login-subtitle");
    const nameField = document.getElementById("login-name-field");
    const nameInput = form.querySelector('input[name="name"]');
    const passwordLabel = form.querySelector('input[name="password"]').closest("label");
    const passwordInput = form.querySelector('input[name="password"]');
    const switchText = document.getElementById("login-switch-text");
    const switchBtn = document.getElementById("login-switch-btn");
    const forgotRow = document.getElementById("login-forgot-row");
    const forgotBtn = document.getElementById("login-forgot-btn");

    function setMode(newMode) {
        mode = newMode;
        errorBox.classList.remove("show");

        if (mode === "register") {
            title.textContent = "Aramıza Katıl";
            subtitle.textContent = "Komşularınla kitap paylaşmaya başla.";
            nameField.style.display = "grid";
            nameInput.setAttribute("required", "required");
            passwordLabel.firstChild.textContent = "Şifre";
            passwordInput.placeholder = "••••••••";
            submitBtn.textContent = "Kayıt Ol";
            switchText.textContent = "Zaten hesabın var mı?";
            switchBtn.textContent = "Giriş yap";
            forgotRow.style.display = "none";
        } else if (mode === "reset") {
            title.textContent = "Şifreni Sıfırla";
            subtitle.textContent = "E-postanı ve yeni şifreni gir.";
            nameField.style.display = "none";
            nameInput.removeAttribute("required");
            passwordLabel.firstChild.textContent = "Yeni Şifre";
            passwordInput.placeholder = "Yeni şifreni gir";
            submitBtn.textContent = "Şifreyi Sıfırla";
            switchText.textContent = "Şifreni hatırladın mı?";
            switchBtn.textContent = "Giriş yap";
            forgotRow.style.display = "none";
        } else {
            title.textContent = "Hoş Geldin!";
            subtitle.textContent = "Kitap dünyana devam etmek için giriş yap.";
            nameField.style.display = "none";
            nameInput.removeAttribute("required");
            passwordLabel.firstChild.textContent = "Şifre";
            passwordInput.placeholder = "••••••••";
            submitBtn.textContent = "Giriş Yap";
            switchText.textContent = "Hesabın yok mu?";
            switchBtn.textContent = "Kayıt ol";
            forgotRow.style.display = "";
        }
    }

    switchBtn.addEventListener("click", () => {
        setMode(mode === "login" ? "register" : "login");
    });

    forgotBtn.addEventListener("click", () => {
        setMode("reset");
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errorBox.classList.remove("show");

        const formData = new FormData(form);
        const email = formData.get("email").trim();
        const password = formData.get("password");

        const loadingLabel = { register: "Kayıt olunuyor...", reset: "Sıfırlanıyor...", login: "Giriş yapılıyor..." }[mode];
        const idleLabel = { register: "Kayıt Ol", reset: "Şifreyi Sıfırla", login: "Giriş Yap" }[mode];

        submitBtn.disabled = true;
        submitBtn.textContent = loadingLabel;

        try {
            let result;
            if (mode === "register") {
                const name = formData.get("name").trim();
                if (!name) {
                    errorBox.textContent = "Ad soyad gerekli.";
                    errorBox.classList.add("show");
                    submitBtn.disabled = false;
                    submitBtn.textContent = idleLabel;
                    return;
                }
                result = await register({ name, email, password });
            } else if (mode === "reset") {
                result = await resetPassword(email, password);
            } else {
                result = await login({ email, password });
            }

            if (!result.success) {
                errorBox.textContent = result.message || "İşlem başarısız oldu.";
                errorBox.classList.add("show");
                submitBtn.disabled = false;
                submitBtn.textContent = idleLabel;
                return;
            }

            gate.remove();
            app.style.display = "";
            onSuccess();
        } catch (err) {
            errorBox.textContent = "Bağlantı hatası, tekrar dene.";
            errorBox.classList.add("show");
            submitBtn.disabled = false;
            submitBtn.textContent = idleLabel;
        }
    });
}