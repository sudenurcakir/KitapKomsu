import { currentUser } from './state.js';
import { login } from './session.js';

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
    </style>
    <div class="login-card">
        <div class="login-brand"><i data-lucide="library-big"></i><span>KitapKomşu</span></div>
        <h2>Hoş Geldin!</h2>
        <p class="login-sub">Kitap dünyana devam etmek için giriş yap.</p>

        <div class="login-error" id="login-error"></div>

        <form class="login-form" id="login-form">
            <label>E-posta
                <input type="email" name="email" placeholder="ornek@mail.com" required autocomplete="email">
            </label>
            <label>Şifre
                <input type="password" name="password" placeholder="••••••••" required autocomplete="current-password">
            </label>
            <button type="submit" class="button primary" id="login-submit-btn">Giriş Yap</button>
        </form>

        <p class="login-hint">Demo hesabı: sude@kitapkomsu.com / 1234</p>
    </div>`;

    app.style.display = "none";
    document.body.appendChild(gate);
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const form = document.getElementById("login-form");
    const errorBox = document.getElementById("login-error");
    const submitBtn = document.getElementById("login-submit-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        errorBox.classList.remove("show");

        const formData = new FormData(form);
        const credentials = {
            email: formData.get("email").trim(),
            password: formData.get("password")
        };

        submitBtn.disabled = true;
        submitBtn.textContent = "Giriş yapılıyor...";

        try {
            const result = await login(credentials);

            if (!result.success) {
                errorBox.textContent = result.message || "Giriş yapılamadı.";
                errorBox.classList.add("show");
                submitBtn.disabled = false;
                submitBtn.textContent = "Giriş Yap";
                return;
            }

            gate.remove();
            app.style.display = "";
            onSuccess();
        } catch (err) {
            errorBox.textContent = "Bağlantı hatası, tekrar dene.";
            errorBox.classList.add("show");
            submitBtn.disabled = false;
            submitBtn.textContent = "Giriş Yap";
        }
    });
}