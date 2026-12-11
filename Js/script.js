// MR KING PRODUCT CATALOGUE AND FILTERS
const catalogue = document.getElementById("productCatalogue");
let allCatalogueProducts = [];
const priceLevelNames = ["Rest", "Comfort", "Dream", "Cloud", "Heaven"];

function updatePriceJourney() {
    const priceSlider = document.getElementById("priceLevel");
    const priceOutput = document.getElementById("priceLevelOutput");
    if (!priceSlider || !priceOutput) return;

    const level = Number(priceSlider.value);
    const tierIndex = Math.max(0, Math.min(4, Math.round(level)));
    const prices = allCatalogueProducts
        .map(product => Number(product.retail_price))
        .filter(price => Number.isFinite(price) && price > 0);

    priceSlider.style.setProperty("--range-progress", `${level / 4 * 100}%`);

    if (level >= 4 || !prices.length) {
        priceOutput.textContent = `${priceLevelNames[tierIndex]} · All prices`;
        return;
    }

    const lowestPrice = Math.min(...prices);
    const highestPrice = Math.max(...prices);
    const priceCeiling = lowestPrice + ((highestPrice - lowestPrice) * level / 4);
    priceOutput.textContent = `${priceLevelNames[tierIndex]} · Up to ₹${Math.round(priceCeiling).toLocaleString("en-IN")}`;
}

function renderCatalogue() {
    if (!catalogue) return;

    const priceSlider = document.getElementById("priceLevel");
    const resultCount = document.getElementById("catalogueResultCount");
    const selectedPriceLevel = Number(priceSlider.value);
    updatePriceJourney();
    const prices = allCatalogueProducts
        .map(product => Number(product.retail_price))
        .filter(price => Number.isFinite(price) && price > 0);
    const lowestPrice = prices.length ? Math.min(...prices) : 0;
    const highestPrice = prices.length ? Math.max(...prices) : 0;
    const priceCeiling = lowestPrice +
        ((highestPrice - lowestPrice) * selectedPriceLevel / 4);
    const selectedTypes = [...document.querySelectorAll('input[name="typeFilter"]:checked')]
        .map(input => input.value);
    const selectedSoftness = [...document.querySelectorAll('input[name="softnessFilter"]:checked')]
        .map(input => input.value);

    const filteredProducts = allCatalogueProducts.filter(product => {
        const price = Number(product.retail_price);
        const withinPrice = selectedPriceLevel >= 4 || !Number.isFinite(price) ||
            price <= priceCeiling;
        const matchesType = !selectedTypes.length || selectedTypes.includes(product.mattress_type);
        const matchesSoftness = !selectedSoftness.length || selectedSoftness.includes(product.softness);
        return withinPrice && matchesType && matchesSoftness;
    });

    resultCount.textContent = `Showing ${filteredProducts.length} of ${allCatalogueProducts.length} mattresses`;
    catalogue.replaceChildren();

    if (!filteredProducts.length) {
        const emptyState = document.createElement("div");
        emptyState.className = "catalogue-empty-state";
        emptyState.textContent = allCatalogueProducts.length
            ? "No mattresses match these filters. Try another combination or clear your filters."
            : "Our mattress collection is being updated. Please check again soon.";
        catalogue.appendChild(emptyState);
        return;
    }

    filteredProducts.forEach((product, index) => {
        const card = document.createElement("article");
        card.className = "catalogue-card";
        card.style.setProperty("--card-index", index);
        card.setAttribute("role", "link");
        card.tabIndex = 0;
        card.setAttribute("aria-label", `View details for ${product.name}`);
        const openProduct = () => { window.location.href = `/product/${product.id}`; };
        card.addEventListener("click", openProduct);
        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openProduct();
            }
        });

        const imageWrapper = document.createElement("div");
        imageWrapper.className = "catalogue-image-wrapper";

        if (product.image_filename) {
            const image = document.createElement("img");
            image.src = "/uploads/" + encodeURIComponent(product.image_filename);
            image.alt = product.name;
            image.className = "catalogue-image";
            image.loading = "lazy";
            imageWrapper.appendChild(image);
        } else {
            imageWrapper.textContent = "Image coming soon";
        }
        card.appendChild(imageWrapper);

        const content = document.createElement("div");
        content.className = "catalogue-card-content";

        const name = document.createElement("h2");
        name.textContent = product.name;
        content.appendChild(name);

        const size = document.createElement("p");
        size.textContent = "Size: " + (product.size || "Contact us for details");
        content.appendChild(size);

        const thickness = document.createElement("p");
        thickness.textContent = "Thickness: " + (product.thickness || "Contact us for details");
        content.appendChild(thickness);

        if (product.mattress_type || product.softness) {
            const attributes = document.createElement("p");
            attributes.className = "catalogue-product-attributes";
            attributes.textContent = [product.mattress_type, product.softness]
                .filter(Boolean).join(" · ");
            content.appendChild(attributes);
        }

        const price = document.createElement("div");
        price.className = "catalogue-retail-price";
        const priceLabel = document.createElement("span");
        priceLabel.className = "catalogue-price-label";
        priceLabel.textContent = "Retail price";
        price.appendChild(priceLabel);

        const priceValue = document.createElement("strong");
        const retailPrice = Number(product.retail_price);
        priceValue.textContent = Number.isFinite(retailPrice) && retailPrice > 0
            ? "₹" + retailPrice.toLocaleString("en-IN")
            : "Contact us for price";
        price.appendChild(priceValue);
        content.appendChild(price);

        if (product.description) {
            const description = document.createElement("p");
            description.className = "catalogue-description";
            description.textContent = product.description;
            content.appendChild(description);
        }

        card.appendChild(content);
        catalogue.appendChild(card);
    });
}

if (catalogue) {
    fetch("/api/products")
        .then(response => {
            if (!response.ok) throw new Error("Could not load products");
            return response.json();
        })
        .then(products => {
            allCatalogueProducts = products;
            renderCatalogue();
        })
        .catch(error => {
            console.error("Error loading mattresses:", error);
            catalogue.textContent = "Unable to load mattresses. Please try again later.";
        });

    document.getElementById("priceLevel").addEventListener("input", updatePriceJourney);
    document.getElementById("priceLevel").addEventListener("change", renderCatalogue);
    document.querySelectorAll('input[name="typeFilter"], input[name="softnessFilter"]')
        .forEach(input => input.addEventListener("change", renderCatalogue));

    document.getElementById("clearCatalogueFilters").addEventListener("click", () => {
        document.getElementById("priceLevel").value = "4";
        updatePriceJourney();
        document.querySelectorAll('input[name="typeFilter"], input[name="softnessFilter"]')
            .forEach(input => { input.checked = false; });
        renderCatalogue();
    });
}
/// MR KING ACHIEVEMENT COUNT-UP

document.addEventListener("DOMContentLoaded", function () {

    const counters = document.querySelectorAll(".count-number");

    if (!counters.length) {
        console.log("Achievement counters not found");
        return;
    }

    const observer = new IntersectionObserver((entries) => {

        entries.forEach(entry => {

            if (entry.isIntersecting) {

                const counter = entry.target;
                const target = Number(counter.dataset.target);

                if (counter.dataset.animated === "true") return;

                counter.dataset.animated = "true";

                const duration = 2000;
                const startTime = performance.now();

                function animate(currentTime) {

                    const progress = Math.min(
                        (currentTime - startTime) / duration, 1
                    );

                    const eased = 1 - Math.pow(1 - progress, 3);

                    const value = Math.floor(eased * target);

                    counter.textContent = value.toLocaleString("en-IN");

                    if (progress < 1) {
                        requestAnimationFrame(animate);
                    } else {
                        counter.textContent = target.toLocaleString("en-IN");
                    }
                }

                requestAnimationFrame(animate);
                observer.unobserve(counter);
            }

        });

    }, { threshold: 0.3 });

    counters.forEach(counter => observer.observe(counter));

});
