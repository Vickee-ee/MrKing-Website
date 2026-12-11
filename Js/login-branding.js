(() => {
    const title = document.querySelector("[data-login-welcome-title]");
    const body = document.querySelector("[data-login-welcome-body]");
    const extra = document.querySelector("[data-login-welcome-extra]");
    const mascot = document.querySelector("[data-login-mascot]");
    if (!title || !body || !mascot) return;

    fetch("/api/about", { headers: { Accept: "application/json" } })
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(sections => {
            const branding = sections.login_mascot;
            if (!branding) return;
            title.textContent = branding.title || "Welcome back to Mr King";
            body.textContent = branding.body || "A friendly team is here to help you build a more comfortable online experience.";
            if (extra) extra.textContent = branding.extra_text || "";
            if (branding.image_filename) {
                const filename = String(branding.image_filename).replace(/^\/+/, "");
                mascot.src = filename.startsWith("images/")
                    ? `/${filename.split("/").map(encodeURIComponent).join("/")}`
                    : `/uploads/${encodeURIComponent(filename)}`;
                mascot.alt = branding.image_alt || "The Mr King team";
                mascot.hidden = false;
            } else {
                mascot.hidden = true;
            }
        })
        .catch(() => {});
})();
