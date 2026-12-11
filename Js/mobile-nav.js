(() => {
    const mobile = window.matchMedia("(max-width: 600px)");
    let cleanup = null;

    const links = [
        ["Home", "/index.html"],
        ["Mattress", "/mattress.html"],
        ["About Us", "/about.html"],
        ["B2B Enquiry", "/enquiry.html"],
        ["Reach Us", "/reach%20us.html"],
    ];

    function mount() {
        const header = document.querySelector("body > header");
        const existingNav = header?.querySelector(":scope > nav");
        if (!header || !existingNav || header.querySelector(".mobile-menu-toggle")) return;

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "mobile-menu-toggle";
        toggle.setAttribute("aria-label", "Open menu");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-controls", "mobile-menu-drawer");
        toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"></path></svg>';
        header.insertBefore(toggle, header.firstChild);

        const root = document.createElement("div");
        root.className = "mobile-menu-root";
        root.hidden = true;
        root.innerHTML = `
            <button class="mobile-menu-scrim" type="button" aria-label="Close menu"></button>
            <aside class="mobile-menu-drawer" id="mobile-menu-drawer" role="dialog" aria-modal="true" aria-label="Main menu" tabindex="-1">
                <div class="mobile-menu-heading">
                    <a class="mobile-menu-brand" href="/index.html" aria-label="Mr King home"><img src="/images/Logo%20Mrking.png" alt=""></a>
                    <button class="mobile-menu-close" type="button" aria-label="Close menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg></button>
                </div>
                <nav class="mobile-menu-links" aria-label="Mobile menu">
                    ${links.map(([label, href]) => `<a href="${href}"><span>${label}</span></a>`).join("")}
                </nav>
                <p class="mobile-menu-tagline">Feel the beauty of sleep.</p>
            </aside>`;
        document.body.appendChild(root);

        const drawer = root.querySelector(".mobile-menu-drawer");
        const closeButton = root.querySelector(".mobile-menu-close");
        const scrim = root.querySelector(".mobile-menu-scrim");
        let previousFocus = null;
        let closeTimer;

        const close = () => {
            if (root.hidden) return;
            root.classList.remove("is-open");
            toggle.setAttribute("aria-expanded", "false");
            toggle.setAttribute("aria-label", "Open menu");
            document.body.classList.remove("mobile-menu-open");
            clearTimeout(closeTimer);
            closeTimer = window.setTimeout(() => {
                root.hidden = true;
                previousFocus?.focus?.({ preventScroll: true });
            }, 260);
        };

        const open = () => {
            clearTimeout(closeTimer);
            previousFocus = document.activeElement;
            root.hidden = false;
            document.body.classList.add("mobile-menu-open");
            toggle.setAttribute("aria-expanded", "true");
            toggle.setAttribute("aria-label", "Close menu");
            requestAnimationFrame(() => {
                root.classList.add("is-open");
                closeButton.focus({ preventScroll: true });
            });
        };

        const onKeydown = event => {
            if (event.key === "Escape") { close(); return; }
            if (event.key !== "Tab" || root.hidden) return;
            const focusable = [...drawer.querySelectorAll('a[href], button:not([disabled])')];
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        };

        toggle.addEventListener("click", open);
        closeButton.addEventListener("click", close);
        scrim.addEventListener("click", close);
        drawer.querySelectorAll(".mobile-menu-links a").forEach(link => link.addEventListener("click", event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            link.classList.add("is-selected");
            close();
            window.setTimeout(() => window.location.assign(link.href), 180);
        }));
        document.addEventListener("keydown", onKeydown);

        cleanup = () => {
            clearTimeout(closeTimer);
            document.removeEventListener("keydown", onKeydown);
            document.body.classList.remove("mobile-menu-open");
            root.remove();
            toggle.remove();
        };
    }

    function sync() {
        if (mobile.matches) mount();
        else if (cleanup) { cleanup(); cleanup = null; }
    }

    sync();
    if (mobile.addEventListener) mobile.addEventListener("change", sync);
    else mobile.addListener(sync);
})();
