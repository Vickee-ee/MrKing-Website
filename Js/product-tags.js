(() => {
    const preview = document.getElementById("priceTagPreview");
    const settingsForm = document.getElementById("priceTagSettingsForm");
    if (!preview || !settingsForm) return;
    const settingsToggle = document.getElementById("togglePriceTagSettings");

    const defaultSettings = {
        brand_line: "Comfort made for everyday",
        manufacturer: "Mr King Mattresses",
        contact: "",
        footer_note: "Made for better rest.",
        price_label: "MRP (inclusive of all taxes)",
        accent_color: "#0A3054",
        show_sku: true,
        show_dimensions: true,
        show_type: true,
        show_firmness: true,
        show_warranty: true,
        show_manufacture_date: true
    };
    let settings = { ...defaultSettings };
    let products = [];
    let size = { width: 3, height: 3 };

    const sourceSelect = document.getElementById("priceTagProductSource");
    const dateInput = document.getElementById("priceTagManufactureDate");
    const customSize = document.getElementById("priceTagCustomSize");
    const customWidth = document.getElementById("priceTagCustomWidth");
    const customHeight = document.getElementById("priceTagCustomHeight");
    const copiesInput = document.getElementById("priceTagCopies");
    const settingsStatus = document.getElementById("priceTagSettingsStatus");
    const previewStatus = document.getElementById("priceTagStatus");

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
        })[character]);
    }

    function formatPrice(value) {
        const amount = Number(value);
        if (!Number.isFinite(amount) || amount <= 0) return "Add a price";
        return `₹ ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)}`;
    }

    function formatDate(value) {
        if (!value) return "—";
        const date = new Date(`${value}T00:00:00`);
        if (Number.isNaN(date.getTime())) return value;
        return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
    }

    function selectedProduct() {
        return products.find(product => String(product.id) === sourceSelect.value) || null;
    }

    function buildTag(product) {
        product = product || {};
        const name = String(product.name || "Your mattress name").trim();
        const sku = String(product.sku || "Add a product code").trim();
        const dimension = [product.size, product.thickness ? `Thickness ${product.thickness}` : ""]
            .filter(Boolean).join(" · ") || "Add mattress size and thickness";
        const compareAtPrice = Number(product.compare_at_price || 0);
        const mrp = compareAtPrice > 0 ? product.compare_at_price : (product.retail_price || product.wholesale_price);
        const rows = [];

        if (settings.show_sku) rows.push(["SKU / PRODUCT CODE", sku]);
        if (settings.show_dimensions) rows.push(["MATTRESS SIZE", dimension]);
        if (settings.show_type && product.mattress_type) rows.push(["MATTRESS TYPE", product.mattress_type]);
        if (settings.show_firmness && product.softness) rows.push(["FEEL", product.softness]);
        if (settings.show_warranty && product.warranty) rows.push(["WARRANTY", product.warranty]);
        if (settings.show_manufacture_date) rows.push(["MFG. DATE", formatDate(dateInput.value)]);

        const rowMarkup = rows.map(([label, value]) => `
            <div class="price-tag-row">
                <span>${escapeHTML(label)}</span>
                <strong>${escapeHTML(value)}</strong>
            </div>`).join("");

        return `
            <div class="price-tag-card" style="--tag-accent:${escapeHTML(settings.accent_color)};--tag-preview-width:${Math.round(size.width * 68)}px;--tag-preview-height:${Math.round(size.height * 68)}px;--tag-print-width:${size.width}in;--tag-print-height:${size.height}in">
                <header class="price-tag-brand">
                    <div><strong>MR KING</strong><span>${escapeHTML(settings.brand_line || "Better rest, every day")}</span></div>
                    <span class="price-tag-brand-mark">SLEEP<br>BETTER</span>
                </header>
                <div class="price-tag-product">
                    <span class="price-tag-overline">MODEL / PRODUCT</span>
                    <h3>${escapeHTML(name)}</h3>
                </div>
                <div class="price-tag-details">${rowMarkup || '<p class="price-tag-empty-details">Add product information to show it here.</p>'}</div>
                <div class="price-tag-price">
                    <span>${escapeHTML(settings.price_label || "MRP (inclusive of all taxes)")}</span>
                    <strong>${escapeHTML(formatPrice(mrp))}</strong>
                </div>
                <footer class="price-tag-footer">
                    <strong>${escapeHTML(settings.manufacturer || "Mr King Mattresses")}</strong>
                    ${settings.contact ? `<span>${escapeHTML(settings.contact)}</span>` : ""}
                    ${settings.footer_note ? `<small>${escapeHTML(settings.footer_note)}</small>` : ""}
                </footer>
            </div>`;
    }

    function renderPreview() {
        const product = selectedProduct();
        preview.innerHTML = product
            ? buildTag(product)
            : '<p class="price-tag-empty-prompt">Select a mattress to preview its price tag.</p>';
        previewStatus.textContent = product
            ? `Previewing ${product.name || "the selected mattress"}.`
            : (products.length ? "Choose a mattress from the list to continue." : "Add a mattress to your catalogue before generating a tag.");
    }

    async function loadSettings() {
        try {
            const response = await fetch("/api/admin/price-tag-settings", { headers: { Accept: "application/json" } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Could not load price tag settings.");
            settings = { ...defaultSettings, ...data };
            fillSettingsForm(settings);
            renderPreview();
        } catch (error) {
            settingsStatus.textContent = error.message || "Could not load saved price tag settings.";
            settingsStatus.classList.add("is-error");
        }
    }

    function fillSettingsForm(values) {
        for (const [key, value] of Object.entries(values)) {
            const input = settingsForm.elements.namedItem(key);
            if (!input) continue;
            if (input.type === "checkbox") input.checked = Boolean(value);
            else input.value = value ?? "";
        }
    }

    function readSettingsForm() {
        const values = {};
        for (const key of Object.keys(defaultSettings)) {
            const input = settingsForm.elements.namedItem(key);
            values[key] = input.type === "checkbox" ? input.checked : input.value.trim();
        }
        return values;
    }

    async function loadProducts() {
        try {
            const response = await fetch("/api/admin/products", { headers: { Accept: "application/json" } });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Could not load catalogue products.");
            products = Array.isArray(data) ? data : [];
            const selectedValue = sourceSelect.value;
            sourceSelect.replaceChildren(new Option("Select a mattress", ""));
            products.forEach(product => {
                sourceSelect.add(new Option(`${product.name || "Unnamed product"}${product.sku ? ` · ${product.sku}` : ""}`, String(product.id)));
            });
            sourceSelect.value = [...sourceSelect.options].some(option => option.value === selectedValue) ? selectedValue : "";
            renderPreview();
        } catch (_) {
            previewStatus.textContent = "Could not load mattresses. Refresh the page and try again.";
        }
    }

    function setSizePreset(value) {
        const isCustom = value === "custom";
        customSize.hidden = !isCustom;
        document.querySelectorAll("[data-tag-preset]").forEach(button => {
            const active = button.dataset.tagPreset === value;
            button.classList.toggle("is-selected", active);
            button.setAttribute("aria-pressed", String(active));
        });
        if (isCustom) {
            size.width = Number(customWidth.value) || 4;
            size.height = Number(customHeight.value) || 4;
        } else {
            size = { width: Number(value), height: Number(value) };
        }
        renderPreview();
    }

    document.querySelectorAll("[data-tag-preset]").forEach(button => {
        button.addEventListener("click", () => setSizePreset(button.dataset.tagPreset));
    });
    [customWidth, customHeight].forEach(input => input.addEventListener("input", () => {
        if (Number(input.value) >= 1 && Number(input.value) <= 12) {
            size = { width: Number(customWidth.value) || 4, height: Number(customHeight.value) || 4 };
            renderPreview();
        }
    }));

    [dateInput, sourceSelect].forEach(input => input.addEventListener("input", renderPreview));
    sourceSelect.addEventListener("change", renderPreview);
    const today = new Date();
    dateInput.value = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");

    settingsForm.addEventListener("input", () => {
        settings = { ...settings, ...readSettingsForm() };
        renderPreview();
    });
    settingsForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = settingsForm.querySelector('button[type="submit"]');
        button.disabled = true;
        settingsStatus.textContent = "Saving…";
        settingsStatus.classList.remove("is-error");
        try {
            const updated = readSettingsForm();
            const response = await fetch("/api/admin/price-tag-settings", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(updated)
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not save price tag settings.");
            settings = { ...defaultSettings, ...result.settings };
            settingsStatus.textContent = result.message || "Price tag settings saved.";
            renderPreview();
        } catch (error) {
            settingsStatus.textContent = error.message || "Could not connect to save settings.";
            settingsStatus.classList.add("is-error");
        } finally {
            button.disabled = false;
        }
    });

    document.getElementById("resetPriceTagSettings").addEventListener("click", () => {
        fillSettingsForm(defaultSettings);
        settings = { ...defaultSettings };
        settingsStatus.textContent = "Defaults loaded. Save settings to apply them to future tags.";
        settingsStatus.classList.remove("is-error");
        renderPreview();
    });

    settingsToggle?.addEventListener("click", () => {
        const isOpen = settingsToggle.getAttribute("aria-expanded") === "true";
        settingsForm.hidden = isOpen;
        settingsToggle.setAttribute("aria-expanded", String(!isOpen));
        settingsToggle.setAttribute("aria-label", isOpen ? "Open price tag settings" : "Close price tag settings");
        if (!isOpen) settingsForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    document.getElementById("printPriceTag").addEventListener("click", () => {
        const isCustom = document.querySelector('[data-tag-preset="custom"]').classList.contains("is-selected");
        const width = isCustom ? Number(customWidth.value) : Number(size.width);
        const height = isCustom ? Number(customHeight.value) : Number(size.height);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || width > 12 || height > 12) {
            previewStatus.textContent = "Enter a width and height between 1 and 12 inches.";
            return;
        }
        const product = selectedProduct();
        if (!product) {
            previewStatus.textContent = "Select a mattress before printing the tag.";
            sourceSelect.focus();
            return;
        }

        let sheet = document.getElementById("priceTagPrintSheet");
        if (!sheet) {
            sheet = document.createElement("div");
            sheet.id = "priceTagPrintSheet";
            document.body.appendChild(sheet);
        }
        sheet.replaceChildren();
        const copies = Math.max(1, Math.min(24, Number(copiesInput.value) || 1));
        for (let index = 0; index < copies; index += 1) {
            const wrapper = document.createElement("div");
            wrapper.className = "price-tag-print-copy";
            wrapper.style.setProperty("--tag-print-width", `${width}in`);
            wrapper.style.setProperty("--tag-print-height", `${height}in`);
            wrapper.innerHTML = preview.innerHTML;
            const tag = wrapper.querySelector(".price-tag-card");
            tag.style.setProperty("--tag-print-width", `${width}in`);
            tag.style.setProperty("--tag-print-height", `${height}in`);
            sheet.appendChild(wrapper);
        }

        let printStyle = document.getElementById("priceTagPrintStyle");
        if (!printStyle) {
            printStyle = document.createElement("style");
            printStyle.id = "priceTagPrintStyle";
            document.head.appendChild(printStyle);
        }
        printStyle.textContent = `@page { size: ${width}in ${height}in; margin: 0; }`;
        window.print();
        previewStatus.textContent = "In the print window, choose your printer or Save as PDF.";
    });

    renderPreview();
    loadSettings();
    loadProducts();
})();
