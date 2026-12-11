(() => {
    const page = document.documentElement;
    const showTransition = () => {
        page.classList.add("mrking-loading");
        const overlay = document.querySelector(".page-transition");
        if (overlay) overlay.setAttribute("aria-hidden", "false");
    };
    const hideTransition = () => {
        page.classList.remove("mrking-loading");
        const overlay = document.querySelector(".page-transition");
        if (overlay) overlay.setAttribute("aria-hidden", "true");
    };

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest("a[href]");
        if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
        let destination;
        try { destination = new URL(link.href, window.location.href); } catch (_) { return; }
        if (destination.origin !== window.location.origin) return;
        if (destination.href === window.location.href || (destination.pathname === location.pathname && destination.search === location.search && destination.hash)) return;
        showTransition();
    });

    document.addEventListener("submit", event => {
        if (event.defaultPrevented) return;
        const form = event.target;
        if (form.target === "_blank") return;
        const destination = new URL(form.action || window.location.href, window.location.href);
        if (destination.origin === window.location.origin) showTransition();
    });

    document.addEventListener("DOMContentLoaded", () => window.setTimeout(hideTransition, 320), { once: true });
    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            showTransition();
            window.setTimeout(hideTransition, 320);
        }
    });
})();
