(() => {
    const storySections = [...document.querySelectorAll(".about-story")];
    if ("IntersectionObserver" in window) {
        storySections.forEach((section, index) => {
            section.classList.add("about-story-reveal", index % 2 === 0 ? "reveal-from-left" : "reveal-from-right");
        });
        const revealObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-revealed");
                revealObserver.unobserve(entry.target);
            });
        }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });
        storySections.forEach(section => revealObserver.observe(section));
    }

    const imageUrl = filename => {
        if (!filename) return "";
        const clean = String(filename).replace(/^\/+/, "");
        if (clean.startsWith("images/")) return `/${clean.split("/").map(encodeURIComponent).join("/")}`;
        return `/uploads/${encodeURIComponent(clean)}`;
    };

    fetch("/api/about", { headers: { Accept: "application/json" } })
        .then(response => {
            if (!response.ok) throw new Error("Could not load About page content.");
            return response.json();
        })
        .then(sections => {
            document.querySelectorAll("[data-about-section]").forEach(section => {
                const content = sections[section.dataset.aboutSection];
                if (!content) return;
                const title = section.querySelector("[data-about-title]");
                const body = section.querySelector("[data-about-body]");
                const extra = section.querySelector("[data-about-extra]");
                const image = section.querySelector("[data-about-image]");
                if (title) title.textContent = content.title || "";
                if (body) { body.textContent = content.body || ""; body.hidden = !content.body; }
                if (extra) { extra.textContent = content.extra_text || ""; extra.hidden = !content.extra_text; }
                if (image) {
                    image.alt = content.image_alt || content.title || "Mr King";
                    if (content.image_filename) image.src = imageUrl(content.image_filename);
                    else image.closest(".about-image-wrap").hidden = true;
                }
                const list = section.querySelector("[data-about-highlights]");
                if (list) {
                    list.replaceChildren();
                    String(content.highlights || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean).forEach(value => {
                        const item = document.createElement("li");
                        item.textContent = value;
                        list.appendChild(item);
                    });
                    list.hidden = !list.children.length;
                }
            });
        })
        .catch(() => { });
})();
