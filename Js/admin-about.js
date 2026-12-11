const aboutSectionDefinitions = [
    { key: "welcome", title: "Welcome section", description: "The first story visitors see on the About Us page.", imageLabel: "Welcome image" },
    { key: "vision", title: "Vision and mission", description: "Share the direction and purpose behind Mr King.", imageLabel: "Vision and mission image" },
    { key: "why", title: "Why choose Mr King", description: "Explain what customers can expect from the Mr King experience.", imageLabel: "Why choose Mr King image", hasHighlights: true },
    { key: "sleep_banner", title: "Mattress page moving message", description: "Customize the moving message shown above the mattress collection.", bannerMessage: true, hideImage: true },
    { key: "login_mascot", title: "Login page welcome", description: "Customize the welcome text and mascot shown beside the admin sign-in form.", imageLabel: "Login page mascot", hideExtraText: true },
];
let aboutEditorsLoaded = false;

function aboutImageUrl(filename) {
    if (!filename) return "";
    const value = String(filename).replace(/^\/+/, "");
    return value.startsWith("images/")
        ? `/${value.split("/").map(encodeURIComponent).join("/")}`
        : `/uploads/${encodeURIComponent(value)}`;
}

function addAboutEditorField(form, labelText, name, { multiline = false, rows = 4, placeholder = "", required = false } = {}) {
    const field = document.createElement("div");
    field.className = "admin-about-field";
    const label = document.createElement("label");
    label.textContent = labelText;
    const control = document.createElement(multiline ? "textarea" : "input");
    control.name = name;
    if (multiline) control.rows = rows;
    else control.type = "text";
    control.placeholder = placeholder;
    control.required = required;
    field.append(label, control);
    form.appendChild(field);
    return control;
}

function makeAboutEditor(definition, content) {
    const form = document.createElement("form");
    form.className = "admin-about-editor";
    form.dataset.section = definition.key;
    form.dataset.currentImage = content.image_filename || "";

    const heading = document.createElement("div");
    heading.className = "admin-about-editor-heading";
    const title = document.createElement("h3");
    title.textContent = definition.title;
    const description = document.createElement("p");
    description.textContent = definition.description;
    heading.append(title, description);
    form.appendChild(heading);

    const titleInput = addAboutEditorField(form, definition.bannerMessage ? "Moving message" : "Section heading", "title", { required: true, placeholder: definition.bannerMessage ? "Enter the message to display" : "Enter a section heading" });
    titleInput.maxLength = 140;
    titleInput.value = content.title || "";
    if (!definition.bannerMessage) {
        const bodyInput = addAboutEditorField(form, "Main paragraph", "body", { multiline: true, rows: 4, placeholder: "Write the main message for this section" });
        bodyInput.maxLength = 6000;
        bodyInput.value = content.body || "";
    }
    if (definition.bannerMessage || definition.hideExtraText) {
        const hiddenIcon = document.createElement("input");
        hiddenIcon.type = "hidden";
        hiddenIcon.name = "extra_text";
        hiddenIcon.value = "";
        form.appendChild(hiddenIcon);
    } else {
        const extraInput = addAboutEditorField(form, "Second paragraph", "extra_text", { multiline: true, rows: 3, placeholder: "Optional supporting paragraph" });
        extraInput.maxLength = 6000;
        extraInput.value = content.extra_text || "";
    }

    if (definition.hasHighlights) {
        const highlights = addAboutEditorField(form, "Highlights", "highlights", { multiline: true, rows: 4, placeholder: "One point per line" });
        highlights.maxLength = 2500;
        highlights.value = content.highlights || "";
    } else {
        const emptyHighlights = document.createElement("input");
        emptyHighlights.type = "hidden";
        emptyHighlights.name = "highlights";
        emptyHighlights.value = content.highlights || "";
        form.appendChild(emptyHighlights);
    }

    const imageArea = document.createElement("div");
    imageArea.className = "admin-about-image-area";
    imageArea.hidden = Boolean(definition.hideImage);
    const preview = document.createElement("img");
    preview.className = "admin-about-image-preview";
    preview.alt = content.image_alt || "Current About page image";
    preview.src = aboutImageUrl(content.image_filename);
    preview.hidden = !content.image_filename;
    const imageFields = document.createElement("div");
    imageFields.className = "admin-about-image-fields";
    const imageLabel = document.createElement("label");
    imageLabel.textContent = definition.imageLabel;
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.name = "image";
    fileInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    const imageHelp = document.createElement("small");
    imageHelp.textContent = "PNG, JPG, WEBP, or GIF · up to 12 MB";
    const altLabel = document.createElement("label");
    altLabel.textContent = "Image description (for accessibility)";
    const altInput = document.createElement("input");
    altInput.type = "text";
    altInput.name = "image_alt";
    altInput.maxLength = 250;
    altInput.value = content.image_alt || "";
    const removeLabel = document.createElement("label");
    removeLabel.className = "admin-about-remove-image";
    const removeInput = document.createElement("input");
    removeInput.type = "checkbox";
    removeInput.name = "remove_image";
    removeInput.value = "1";
    removeLabel.append(removeInput, document.createTextNode(" Remove this image"));
    fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) { preview.src = URL.createObjectURL(file); preview.hidden = false; removeInput.checked = false; }
    });
    removeInput.addEventListener("change", () => {
        if (removeInput.checked) { preview.removeAttribute("src"); preview.hidden = true; fileInput.value = ""; }
        else if (form.dataset.currentImage) { preview.src = aboutImageUrl(form.dataset.currentImage); preview.hidden = false; }
    });
    imageFields.append(imageLabel, fileInput, imageHelp, altLabel, altInput, removeLabel);
    imageArea.append(preview, imageFields);
    if (!definition.hideImage) form.appendChild(imageArea);

    const footer = document.createElement("div");
    footer.className = "admin-about-editor-footer";
    const status = document.createElement("p");
    status.className = "admin-about-save-status";
    status.setAttribute("role", "status");
    const save = document.createElement("button");
    save.type = "submit";
    save.textContent = "Save section";
    footer.append(status, save);
    form.appendChild(footer);

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        status.textContent = "Saving…";
        try {
            const response = await fetch(`/api/admin/about/${definition.key}`, { method: "POST", body: new FormData(form) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not save this section.");
            form.dataset.currentImage = result.image_filename || "";
            preview.src = aboutImageUrl(form.dataset.currentImage);
            preview.hidden = !form.dataset.currentImage;
            fileInput.value = "";
            removeInput.checked = false;
            status.textContent = result.message || "Saved. Changes are live on the About Us page.";
        } catch (error) {
            status.textContent = error.message || "Could not connect to save this section.";
        } finally {
            button.disabled = false;
        }
    });
    return form;
}

async function loadAboutContent() {
    const aboutContainer = document.getElementById("aboutEditorList");
    const mattressContainer = document.getElementById("mattressBannerEditor");
    const loginContainer = document.getElementById("loginBrandingEditor");
    if (!aboutContainer || !mattressContainer || !loginContainer || aboutEditorsLoaded) return;
    [aboutContainer, mattressContainer, loginContainer].forEach(container => {
        container.replaceChildren();
        const loading = document.createElement("p");
        loading.textContent = "Loading content…";
        container.appendChild(loading);
    });
    try {
        const response = await fetch("/api/about", { headers: { Accept: "application/json" } });
        const sections = await response.json();
        if (!response.ok) throw new Error(sections.error || "Could not load About page content.");
        aboutContainer.replaceChildren();
        mattressContainer.replaceChildren();
        loginContainer.replaceChildren();
        aboutSectionDefinitions.forEach(definition => {
            const content = sections[definition.key];
            const container = definition.bannerMessage
                ? mattressContainer
                : definition.key === "login_mascot" ? loginContainer : aboutContainer;
            if (content) container.appendChild(makeAboutEditor(definition, content));
        });
        aboutEditorsLoaded = true;
    } catch (error) {
        [aboutContainer, mattressContainer, loginContainer].forEach(container => {
            container.replaceChildren();
            const message = document.createElement("p");
            message.className = "admin-about-error";
            message.textContent = error.message || "Could not load About page content.";
            container.appendChild(message);
        });
    }
}

document.querySelectorAll("[data-customize-tab]").forEach(tab => {
    tab.addEventListener("click", () => {
        const selected = tab.dataset.customizeTab;
        document.querySelectorAll("[data-customize-tab]").forEach(item => {
            const active = item === tab;
            item.classList.toggle("is-active", active);
            item.setAttribute("aria-selected", String(active));
        });
        document.querySelectorAll("[data-customize-panel]").forEach(panel => {
            const active = panel.dataset.customizePanel === selected;
            panel.classList.toggle("is-active", active);
            panel.hidden = !active;
        });
    });
});
