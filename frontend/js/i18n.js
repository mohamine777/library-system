(function() {
    // Wait for translations object to be loaded
    document.addEventListener('DOMContentLoaded', () => {
        initI18n();
    });

    window.initI18n = function() {
        injectLanguageSwitcher();
        applyLanguage();
    };

    function injectLanguageSwitcher() {
        const navUl = document.querySelector('header nav ul');
        if (!navUl) return;

        // Check if already injected
        if (document.getElementById('i18n-lang-switcher')) return;

        const currentLang = localStorage.getItem('lang') || 'en';
        const flagMap = {
            'en': '🇺🇸',
            'ar': '🇩🇿',
            'fr': '🇫🇷'
        };

        const li = document.createElement('li');
        li.id = 'i18n-lang-switcher';
        li.className = 'lang-switcher-li';
        li.style.position = 'relative';
        li.innerHTML = `
            <button class="lang-btn" style="background:none;border:none;color:var(--text-light);font-size:1.2rem;cursor:pointer;display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:4px;transition:background 0.2s;">
                <span>${flagMap[currentLang]}</span> <span style="font-size:0.6rem;vertical-align:middle;color:var(--accent-color);">▼</span>
            </button>
            <div class="lang-dropdown hidden" style="position:absolute;top:120%;right:0;background:var(--white);box-shadow:0 4px 12px rgba(0,0,0,0.15);border-radius:6px;overflow:hidden;z-index:9999;min-width:130px;display:flex;flex-direction:column;border:1px solid rgba(0,0,0,0.05);padding:4px 0;">
                <button data-lang="en" style="padding:10px 14px;background:none;border:none;text-align:left;cursor:pointer;color:var(--text-dark);display:flex;align-items:center;gap:10px;width:100%;font-size:0.9rem;font-family:'Inter',sans-serif;transition:background 0.2s;"><span style="font-size:1.2rem;">🇺🇸</span> English</button>
                <button data-lang="ar" style="padding:10px 14px;background:none;border:none;text-align:left;cursor:pointer;color:var(--text-dark);display:flex;align-items:center;gap:10px;width:100%;font-size:0.9rem;font-family:'Inter',sans-serif;transition:background 0.2s;"><span style="font-size:1.2rem;">🇩🇿</span> العربية</button>
                <button data-lang="fr" style="padding:10px 14px;background:none;border:none;text-align:left;cursor:pointer;color:var(--text-dark);display:flex;align-items:center;gap:10px;width:100%;font-size:0.9rem;font-family:'Inter',sans-serif;transition:background 0.2s;"><span style="font-size:1.2rem;">🇫🇷</span> Français</button>
            </div>
        `;

        // Style hover effect
        li.querySelector('.lang-btn').addEventListener('mouseenter', function() {
            this.style.background = 'rgba(255,255,255,0.08)';
        });
        li.querySelector('.lang-btn').addEventListener('mouseleave', function() {
            this.style.background = 'none';
        });

        // Dropdown toggle logic
        const btn = li.querySelector('.lang-btn');
        const dropdown = li.querySelector('.lang-dropdown');
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdown.classList.toggle('hidden');
        });

        document.addEventListener('click', () => {
            dropdown.classList.add('hidden');
        });

        // Select language logic
        li.querySelectorAll('.lang-dropdown button').forEach(button => {
            button.addEventListener('click', (e) => {
                const selectedLang = button.getAttribute('data-lang');
                setLanguage(selectedLang);
            });
        });

        navUl.appendChild(li);
    }

    function setLanguage(lang) {
        localStorage.setItem('lang', lang);
        applyLanguage();
        // Dispatch custom event for dynamic components to update
        window.dispatchEvent(new CustomEvent('languagechanged', { detail: { language: lang } }));
    }

    window.applyLanguage = function() {
        const lang = localStorage.getItem('lang') || 'en';
        document.documentElement.setAttribute('lang', lang);

        // Handle RTL for Arabic
        if (lang === 'ar') {
            document.documentElement.setAttribute('dir', 'rtl');
            loadRtlStylesheet();
        } else {
            document.documentElement.setAttribute('dir', 'ltr');
            removeRtlStylesheet();
        }

        const elements = document.querySelectorAll('[data-i18n]');
        elements.forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (window.translations && window.translations[lang]) {
                let text = window.translations[lang][key];
                if (text) {
                    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                        el.setAttribute('placeholder', text);
                    } else {
                        // Support placeholder replacing like {count} of {total}
                        if (el.hasAttribute('data-i18n-vars')) {
                            try {
                                const vars = JSON.parse(el.getAttribute('data-i18n-vars'));
                                Object.keys(vars).forEach(vKey => {
                                    text = text.replace(`{${vKey}}`, vars[vKey]);
                                });
                            } catch (e) {
                                console.error('Error parsing i18n vars:', e);
                            }
                        }
                        el.innerHTML = text;
                    }
                }
            }
        });

        // Update switcher button flag
        const switcherBtn = document.querySelector('#i18n-lang-switcher .lang-btn span');
        if (switcherBtn) {
            const flagMap = { 'en': '🇺🇸', 'ar': '🇩🇿', 'fr': '🇫🇷' };
            switcherBtn.textContent = flagMap[lang] || '🇺🇸';
        }
    };

    function loadRtlStylesheet() {
        let link = document.getElementById('rtl-stylesheet');
        if (!link) {
            link = document.createElement('link');
            link.id = 'rtl-stylesheet';
            link.rel = 'stylesheet';
            link.href = '/css/rtl.css';
            document.head.appendChild(link);
        }
    }

    function removeRtlStylesheet() {
        const link = document.getElementById('rtl-stylesheet');
        if (link) {
            link.remove();
        }
    }
})();
