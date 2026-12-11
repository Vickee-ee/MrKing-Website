const detailRoot = document.getElementById("productDetail");
const errorMessage = document.getElementById("productDetailError");
const imageBase = "/uploads/";
let currentReviewProductId = null;
let selectedPillowRating = 0;

const starPath = "M12 2.65 14.9 8.5l6.45.94-4.67 4.55 1.1 6.42L12 17.38l-5.78 3.03 1.1-6.42-4.67-4.55 6.45-.94z";

function makeStarIcon(className = "") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("pillow-icon");
    if (className) svg.classList.add(className);
    const cloud = document.createElementNS("http://www.w3.org/2000/svg", "path");
    cloud.setAttribute("d", starPath);
    cloud.setAttribute("class", "pillow-icon-shape");
    const glint = document.createElementNS("http://www.w3.org/2000/svg", "path");
    glint.setAttribute("d", "M19.5 2.5l.42.93.93.42-.93.42-.42.93-.42-.93-.93-.42.93-.42z");
    glint.setAttribute("class", "star-icon-glint");
    svg.append(cloud, glint);
    return svg;
}

function fillPillowScale(container, rating, { interactive = false } = {}) {
    container.replaceChildren();
    for (let value = 1; value <= 5; value += 1) {
        const active = value <= rating;
        if (interactive) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `review-pillow-button${active ? " is-filled" : ""}${value === rating ? " is-selected" : ""}`;
            button.setAttribute("aria-label", `${value} star${value === 1 ? "" : "s"}`);
            button.setAttribute("aria-pressed", String(value === rating));
            button.appendChild(makeStarIcon());
            const number = document.createElement("span");
            number.className = "review-pillow-number";
            number.textContent = String(value);
            button.appendChild(number);
            button.addEventListener("click", () => {
                selectedPillowRating = value;
                fillPillowScale(container, selectedPillowRating, { interactive: true });
                const hints = ["", "A little less restful", "Getting comfier", "Comfortable", "Very restful", "Dream-worthy comfort"];
                document.getElementById("reviewRatingHint").textContent = `${value} of 5 stars · ${hints[value]}`;
            });
            container.appendChild(button);
        } else {
            const icon = makeStarIcon(active ? "is-filled" : "is-muted");
            container.appendChild(icon);
        }
    }
}

function renderCustomerReviews(data) {
    const count = Number(data.count) || 0;
    const average = Number(data.average);
    const reviewAverage = document.getElementById("reviewAverage");
    reviewAverage.textContent = count ? average.toFixed(1) : "—";
    reviewAverage.setAttribute("aria-label", count ? `Average comfort rating ${average.toFixed(1)} out of 5 stars` : "No reviews yet");
    fillPillowScale(document.getElementById("reviewAveragePillows"), count ? Math.round(average) : 0);
    document.getElementById("reviewCount").textContent = count === 1 ? "1 comfort story" : `${count} comfort stories`;

    const empty = document.getElementById("reviewEmpty");
    const list = document.getElementById("reviewList");
    empty.hidden = count > 0;
    list.replaceChildren();
    (data.reviews || []).forEach((review, index) => {
        const card = document.createElement("article");
        card.className = "review-card";
        card.style.setProperty("--review-order", String(index));
        const top = document.createElement("div");
        top.className = "review-card-top";
        const author = document.createElement("strong");
        author.textContent = review.customer_name;
        const rating = document.createElement("div");
        rating.className = "review-card-rating";
        rating.setAttribute("aria-label", `${review.rating} out of 5 stars`);
        fillPillowScale(rating, Number(review.rating));
        top.append(author, rating);
        const message = document.createElement("p");
        message.textContent = review.review_text;
        const date = document.createElement("time");
        date.className = "review-date";
        date.dateTime = review.created_at || "";
        const parsedDate = new Date(`${review.created_at || ""}Z`);
        date.textContent = Number.isNaN(parsedDate.getTime()) ? "Customer review" : parsedDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        card.append(top, message, date);
        list.appendChild(card);
    });
}

async function loadCustomerReviews(productId) {
    try {
        const response = await fetch(`/api/products/${productId}/reviews`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load customer feedback.");
        renderCustomerReviews(data);
    } catch (error) {
        document.getElementById("reviewEmpty").hidden = false;
        document.getElementById("reviewEmpty").querySelector("p").textContent = "Feedback is taking a rest";
        document.getElementById("reviewEmpty").querySelector("span:last-child").textContent = "Please try loading customer stories again in a moment.";
        document.getElementById("reviewFormMessage").textContent = "Reviews are temporarily unavailable.";
    }
}

fillPillowScale(document.getElementById("reviewPillowRating"), 0, { interactive: true });
document.getElementById("reviewEmptyPillow").appendChild(makeStarIcon());

document.getElementById("reviewForm").addEventListener("submit", async event => {
    event.preventDefault();
    const message = document.getElementById("reviewFormMessage");
    if (!selectedPillowRating) {
        message.textContent = "Choose your star rating before sharing.";
        return;
    }
    if (!currentReviewProductId) return;

    const submitButton = document.getElementById("submitReview");
    submitButton.disabled = true;
    message.textContent = "Sending your comfort story…";
    try {
        const response = await fetch(`/api/products/${currentReviewProductId}/reviews`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({
                customer_name: document.getElementById("reviewerName").value.trim(),
                rating: selectedPillowRating,
                review_text: document.getElementById("reviewText").value.trim()
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "We couldn’t send your feedback. Please try again.");
        document.getElementById("reviewForm").reset();
        selectedPillowRating = 0;
        fillPillowScale(document.getElementById("reviewPillowRating"), 0, { interactive: true });
        document.getElementById("reviewRatingHint").textContent = "Choose 1 to 5 stars to leave a rating.";
        message.textContent = data.message;
        await loadCustomerReviews(currentReviewProductId);
    } catch (error) {
        message.textContent = error.message || "Could not connect to share your feedback.";
    } finally {
        submitButton.disabled = false;
    }
});

function detailLines(value) {
    if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
    return String(value || "").split(/[\n,]+/).map(item => item.trim()).filter(Boolean);
}

function addDetailFact(label, value) {
    if (!value) return;
    const fact = document.createElement("div");
    fact.className = "detail-fact";
    const name = document.createElement("span");
    name.textContent = label;
    const detail = document.createElement("strong");
    detail.textContent = value;
    fact.append(name, detail);
    document.getElementById("detailQuickFacts").appendChild(fact);
}

function fillSelect(select, values, fallback, label) {
    const options = values.length ? values : fallback ? [fallback] : [];
    select.replaceChildren();
    if (!options.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = `${label} details on request`;
        select.appendChild(option);
        select.disabled = true;
        return;
    }
    select.disabled = false;
    options.forEach((value, index) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        option.selected = index === 0;
        select.appendChild(option);
    });
}

function renderList(container, values, className) {
    container.replaceChildren();
    values.forEach(value => {
        const item = document.createElement("li");
        item.className = className || "";
        item.textContent = value;
        container.appendChild(item);
    });
}

function animateSelection(element) {
    element.classList.remove("selection-pop");
    requestAnimationFrame(() => element.classList.add("selection-pop"));
}

function showGallery(product) {
    const mainImage = document.getElementById("detailMainImage");
    const images = [product.image_filename, ...detailLines(product.gallery_images)].filter(Boolean);
    const thumbs = document.getElementById("detailThumbnails");
    thumbs.replaceChildren();
    if (!images.length) {
        mainImage.hidden = true;
        const holder = document.createElement("div");
        holder.className = "detail-image-empty";
        holder.textContent = "Product image coming soon";
        mainImage.parentElement.insertBefore(holder, mainImage);
        return;
    }
    mainImage.hidden = false;
    mainImage.src = imageBase + encodeURIComponent(images[0]);
    mainImage.alt = `${product.name} mattress`;
    images.forEach((filename, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `detail-thumbnail${index === 0 ? " is-active" : ""}`;
        button.setAttribute("aria-label", `View product image ${index + 1}`);
        const image = document.createElement("img");
        image.src = imageBase + encodeURIComponent(filename);
        image.alt = "";
        image.loading = "lazy";
        button.appendChild(image);
        button.addEventListener("click", () => {
            mainImage.classList.add("is-changing");
            window.setTimeout(() => {
                mainImage.src = image.src;
                mainImage.classList.remove("is-changing");
            }, 120);
            thumbs.querySelectorAll(".detail-thumbnail").forEach(item => item.classList.remove("is-active"));
            button.classList.add("is-active");
        });
        thumbs.appendChild(button);
    });
}

function saveSelection(product, buyNow) {
    const quantityInput = document.getElementById("detailQuantity");
    const quantity = Math.min(5, Math.max(1, Math.floor(Number(quantityInput.value) || 1)));
    quantityInput.value = String(quantity);
    const item = {
        product_id: product.id,
        name: product.name,
        image_filename: product.image_filename || "",
        retail_price: Number(product.retail_price) || 0,
        size: document.getElementById("detailSize").value,
        thickness: document.getElementById("detailThickness").value,
        color: document.getElementById("detailColor")?.value || "",
        quantity
    };
    let cart = [];
    try {
        const stored = JSON.parse(localStorage.getItem("mrkingCart") || "[]");
        if (Array.isArray(stored)) cart = stored;
    } catch (_) { cart = []; }
    const existing = cart.find(entry => entry.product_id === item.product_id && entry.size === item.size && entry.thickness === item.thickness && (entry.color || "") === item.color);
    const existingQuantity = existing ? Math.max(1, Number(existing.quantity) || 1) : 0;
    if (existing) existing.quantity = Math.min(5, existingQuantity + quantity);
    else cart.push(item);
    try { localStorage.setItem("mrkingCart", JSON.stringify(cart)); } catch (_) { }
    window.dispatchEvent(new Event("mrking-cart-updated"));
    const feedback = document.getElementById("detailCartFeedback");
    feedback.textContent = existing && existingQuantity + quantity > 5
        ? `Maximum 5 of this mattress selection. Cart quantity set to 5.`
        : buyNow
        ? "Your mattress selection is saved. Checkout can be connected when payment setup is ready."
        : `${product.name} added to your cart.`;
    feedback.classList.remove("is-visible");
    requestAnimationFrame(() => feedback.classList.add("is-visible"));
}

function renderProduct(product) {
    currentReviewProductId = product.id;
    document.title = `${product.name} | Mr King Mattresses`;
    document.getElementById("detailName").textContent = product.name || "Mr King Mattress";
    const subtitle = document.getElementById("detailSubtitle");
    if (product.subtitle) { subtitle.textContent = product.subtitle; subtitle.hidden = false; }
    const description = document.getElementById("detailDescription");
    if (product.description) { description.textContent = product.description; description.hidden = false; }
    document.getElementById("detailTypeBadge").textContent = product.mattress_type || "MR KING MATTRESS";
    const price = Number(product.retail_price);
    document.getElementById("detailPrice").textContent = price > 0
        ? `₹${price.toLocaleString("en-IN")}` : "Price on request";
    const compareAtPrice = Number(product.compare_at_price);
    const comparePrice = document.getElementById("detailComparePrice");
    if (compareAtPrice > price && price > 0) {
        comparePrice.textContent = `₹${compareAtPrice.toLocaleString("en-IN")}`;
        comparePrice.hidden = false;
    }
    const offerNote = document.getElementById("detailOfferNote");
    if (product.offer_note) { offerNote.textContent = product.offer_note; offerNote.hidden = false; }

    const facts = document.getElementById("detailQuickFacts");
    facts.replaceChildren();
    addDetailFact("Mattress type", product.mattress_type);
    addDetailFact("Feel", product.softness);
    addDetailFact("Warranty", product.warranty);
    addDetailFact("Delivery", product.delivery_info);

    fillSelect(document.getElementById("detailSize"), detailLines(product.available_sizes), product.size, "Size");
    fillSelect(document.getElementById("detailThickness"), detailLines(product.available_thicknesses), product.thickness, "Thickness");
    const colors = detailLines(product.available_colors);
    const colorGroup = document.getElementById("detailColorGroup");
    colorGroup.hidden = !colors.length;
    if (colors.length) fillSelect(document.getElementById("detailColor"), colors, "", "Colour");
    ["detailSize", "detailThickness", "detailColor"].forEach(id => {
        const select = document.getElementById(id);
        select.addEventListener("change", () => animateSelection(select));
    });
    showGallery(product);
    loadCustomerReviews(product.id);

    const features = detailLines(product.feature_list);
    const featureSection = document.getElementById("detailFeaturesSection");
    featureSection.hidden = !features.length;
    renderList(document.getElementById("detailFeatures"), features);

    const assurance = document.getElementById("detailAssurance");
    const assuranceItems = [product.warranty, product.delivery_info].filter(Boolean);
    assurance.replaceChildren();
    assurance.hidden = !assuranceItems.length;
    assuranceItems.forEach(value => {
        const item = document.createElement("span");
        item.textContent = value;
        assurance.appendChild(item);
    });

    document.getElementById("quantityMinus").addEventListener("click", () => {
        const input = document.getElementById("detailQuantity");
        input.value = String(Math.max(1, (Number(input.value) || 1) - 1));
    });
    document.getElementById("quantityPlus").addEventListener("click", () => {
        const input = document.getElementById("detailQuantity");
        input.value = String(Math.min(5, Math.max(1, Number(input.value) || 1) + 1));
    });
    document.getElementById("detailQuantity").addEventListener("change", event => {
        const input = event.currentTarget;
        input.value = String(Math.min(5, Math.max(1, Math.floor(Number(input.value) || 1))));
    });
    document.getElementById("addToCartButton").addEventListener("click", () => saveSelection(product, false));
    document.getElementById("buyNowButton").addEventListener("click", () => saveSelection(product, true));
    detailRoot.hidden = false;
    detailRoot.classList.add("is-ready");
}

const productId = window.location.pathname.match(/\/product\/(\d+)\/?$/)?.[1];
if (!productId) {
    errorMessage.textContent = "We couldn’t identify this mattress. Return to the collection and choose a product.";
    errorMessage.hidden = false;
} else {
    fetch(`/api/products/${productId}`)
        .then(async response => {
            const product = await response.json();
            if (!response.ok) throw new Error(product.error || "This mattress is currently unavailable.");
            return product;
        })
        .then(renderProduct)
        .catch(error => {
            errorMessage.textContent = error.message || "Unable to load this mattress. Please try again.";
            errorMessage.hidden = false;
        });
}
