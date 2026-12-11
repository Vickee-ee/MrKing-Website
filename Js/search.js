(() => {
    const dialog = document.createElement("div");
    dialog.className = "site-search-backdrop";
    dialog.hidden = true;
    dialog.innerHTML = `
        <section class="site-search-dialog" role="dialog" aria-modal="true" aria-label="Search Mr King">
            <div class="site-search-topline">
                <button class="site-search-close" type="button" aria-label="Close search">×</button>
            </div>
            <label class="site-search-input-wrap"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg><input class="site-search-input" type="search" placeholder="Search mattresses, pages, wholesale…" autocomplete="off" maxlength="100"><kbd>ESC</kbd></label>
            <div class="site-search-results" role="listbox" aria-label="Search results"></div>
        </section>`;
    document.body.appendChild(dialog);
    const input = dialog.querySelector(".site-search-input");
    const results = dialog.querySelector(".site-search-results");
    let debounceTimer;
    let activeTrigger = null;

    function closeSearch() {
        dialog.hidden = true;
        document.body.classList.remove("search-is-open");
        if (activeTrigger) activeTrigger.focus();
    }

    function openSearch(trigger) {
        activeTrigger = trigger;
        dialog.hidden = false;
        document.body.classList.add("search-is-open");
        input.value = "";
        results.replaceChildren();
        requestAnimationFrame(() => input.focus());
    }

    function showResults(items) {
        results.replaceChildren();
        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "site-search-empty";
            empty.textContent = "No matches yet. Try another word or mattress type.";
            results.appendChild(empty);
            return;
        }
        items.forEach(item => {
            const link = document.createElement("a");
            link.className = "site-search-result";
            link.href = item.url;
            link.setAttribute("role", "option");
            const icon = document.createElement("span");
            icon.className = `site-search-result-icon${item.type === "product" ? " is-product" : ""}`;
            icon.setAttribute("aria-hidden", "true");
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("viewBox", "0 0 24 24");
            const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
            shape.setAttribute("d", item.type === "product" ? "M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M3 15h18M6 11V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" : "M4 20V4h11l5 5v11zM15 4v5h5M8 13h8M8 16h8");
            shape.setAttribute("fill", "none");
            shape.setAttribute("stroke", "currentColor");
            shape.setAttribute("stroke-width", "1.6");
            shape.setAttribute("stroke-linecap", "round");
            shape.setAttribute("stroke-linejoin", "round");
            svg.appendChild(shape);
            icon.appendChild(svg);
            const copy = document.createElement("span");
            copy.className = "site-search-result-copy";
            const title = document.createElement("strong");
            title.textContent = item.title;
            const description = document.createElement("small");
            description.textContent = item.description || (item.type === "product" ? "Mattress" : "Mr King page");
            copy.append(title, description);
            const arrow = document.createElement("span");
            arrow.className = "site-search-result-arrow";
            arrow.setAttribute("aria-hidden", "true");
            arrow.textContent = "↗";
            link.append(icon, copy, arrow);
            results.appendChild(link);
        });
    }

    async function search(value) {
        const query = value.trim();
        if (query.length < 2) {
            results.replaceChildren();
            return;
        }
        results.innerHTML = "<div class='site-search-loading' role='status'><span class='inline-loader-mark'><img src='/images/Logo%20Mrking.png' alt=''></span><span>Searching Mr King…</span></div>";
        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { headers: { Accept: "application/json" } });
            const data = await response.json();
            if (!response.ok) throw new Error("Search unavailable");
            if (input.value.trim() === query) showResults(data.results || []);
        } catch (_) {
            results.innerHTML = "<p class='site-search-empty'>Search is unavailable right now. Please try again.</p>";
        }
    }

    document.querySelectorAll("[data-site-search]").forEach(trigger => trigger.addEventListener("click", () => openSearch(trigger)));
    dialog.querySelector(".site-search-close").addEventListener("click", closeSearch);
    dialog.addEventListener("click", event => { if (event.target === dialog) closeSearch(); });
    dialog.addEventListener("keydown", event => {
        if (event.key !== "Tab") return;
        const controls = [...dialog.querySelectorAll("button, input, a[href]")].filter(node => !node.disabled && node.offsetParent !== null);
        if (!controls.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    input.addEventListener("input", () => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => search(input.value), 180);
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !dialog.hidden) closeSearch();
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
            event.preventDefault();
            openSearch(document.querySelector("[data-site-search]"));
        }
        const target = event.target;
        if (event.key === "/" && dialog.hidden && !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target.isContentEditable)) {
            event.preventDefault();
            openSearch(document.querySelector("[data-site-search]"));
        }
    });
})();
