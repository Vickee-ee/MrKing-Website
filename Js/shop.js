(() => {
    const CART_KEY = "mrkingCart";
    const readCart = () => {
        try {
            const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
            return Array.isArray(value)
                ? value.filter(item => item && Number(item.product_id)).map(item => ({
                    ...item,
                    quantity: Math.min(5, Math.max(1, Math.floor(Number(item.quantity) || 1)))
                }))
                : [];
        } catch (_) { return []; }
    };
    const writeCart = cart => {
        try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (_) { }
        renderCart();
    };
    const money = value => `₹${(Number(value) || 0).toLocaleString("en-IN")}`;

    function renderCart() {
        const cart = readCart();
        const totalCount = cart.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0);
        document.querySelectorAll("[data-cart-count]").forEach(node => { node.textContent = String(totalCount); });
        const list = document.getElementById("cartItems");
        if (!list) return;
        list.replaceChildren();
        if (!cart.length) {
            const empty = document.createElement("div");
            empty.className = "cart-empty";
            empty.innerHTML = "<span class='cart-empty-icon' aria-hidden='true'><svg viewBox='0 0 84 76' fill='none' xmlns='http://www.w3.org/2000/svg'><path d='M18 12h7l5 29h35l6-22H27' stroke='currentColor' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/><path d='m31 29 34-1M34 21l3 19m15-19-2 19' stroke='currentColor' stroke-width='2' stroke-linecap='round'/><rect x='39' y='24' width='12' height='10' rx='3' fill='#dcecf7' stroke='currentColor' stroke-width='1.5'/><circle cx='36' cy='47' r='3.5' fill='currentColor'/><circle cx='59' cy='47' r='3.5' fill='currentColor'/><path d='M8 54h68v10H8z' fill='#dcecf7' stroke='currentColor' stroke-width='2.5' stroke-linejoin='round'/><path d='M13 54v-6h58v6M15 59h54' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/><path d='M18 48v-5h10v5' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/></svg></span><h2>Your cart is taking a rest</h2><p>Explore our mattresses and add the one that feels right.</p><a href='/mattress.html'>Browse mattresses</a>";
            list.appendChild(empty);
        }
        cart.forEach((item, index) => {
            const row = document.createElement("article");
            row.className = "cart-item";
            if (item.image_filename) {
                const image = document.createElement("img");
                image.src = `/uploads/${encodeURIComponent(item.image_filename)}`;
                image.alt = "";
                row.appendChild(image);
            }
            const info = document.createElement("div");
            info.className = "cart-item-info";
            const title = document.createElement("a");
            title.href = `/product/${encodeURIComponent(item.product_id)}`;
            title.textContent = item.name || "Mr King mattress";
            const specs = document.createElement("p");
            specs.textContent = [item.size, item.thickness, item.color].filter(Boolean).join(" · ") || "Mattress";
            const price = document.createElement("strong");
            price.textContent = Number(item.retail_price) > 0 ? money(Number(item.retail_price) * (Number(item.quantity) || 1)) : "Price on request";
            info.append(title, specs, price);
            const controls = document.createElement("div");
            controls.className = "cart-item-controls";
            const qtyLabel = document.createElement("label");
            qtyLabel.textContent = "Qty";
            const qty = document.createElement("input");
            qty.type = "number"; qty.min = "1"; qty.max = "5"; qty.value = String(Math.min(5, Math.max(1, Number(item.quantity) || 1)));
            qty.setAttribute("aria-label", `Quantity for ${item.name || "mattress"}`);
            qty.addEventListener("change", () => {
                const updated = readCart();
                updated[index].quantity = Math.min(5, Math.max(1, Math.floor(Number(qty.value) || 1)));
                writeCart(updated);
            });
            const remove = document.createElement("button");
            remove.type = "button"; remove.className = "cart-remove"; remove.textContent = "Remove";
            remove.addEventListener("click", () => writeCart(readCart().filter((_, itemIndex) => itemIndex !== index)));
            qtyLabel.appendChild(qty);
            controls.append(qtyLabel, remove);
            row.append(info, controls);
            list.appendChild(row);
        });
        const subtotal = cart.reduce((sum, item) => sum + (Number(item.retail_price) || 0) * Math.max(1, Number(item.quantity) || 1), 0);
        const count = document.getElementById("cartItemCount");
        const subtotalNode = document.getElementById("cartSubtotal");
        if (count) count.textContent = String(totalCount);
        if (subtotalNode) subtotalNode.textContent = cart.some(item => !(Number(item.retail_price) > 0)) ? "Price on request" : money(subtotal);
    }

    async function updateAccountLinks() {
        try {
            const response = await fetch("/api/account/status", { headers: { Accept: "application/json" } });
            const data = await response.json();
            document.querySelectorAll("[data-account-link]").forEach(link => {
                const label = data.logged_in ? `Account: ${data.name}` : "Login";
                link.setAttribute("aria-label", label);
                link.title = label;
                link.href = "/account";
            });
            const accountPage = document.querySelector(".account-card");
            if (accountPage && data.logged_in) {
                document.getElementById("accountTitle").textContent = `Hello, ${data.name}`;
                document.getElementById("accountIntro").textContent = "You’re signed in. Your cart is saved on this device.";
                document.getElementById("accountLogin").hidden = true;
                document.getElementById("accountRegister").hidden = true;
                document.getElementById("accountSwitch").hidden = true;
                document.getElementById("accountSwitchText").hidden = true;
                const logout = document.createElement("form");
                logout.method = "post"; logout.action = "/account/logout";
                logout.innerHTML = "<button class='account-logout' type='submit'>Sign out</button>";
                accountPage.appendChild(logout);
            }
            const continueLink = document.getElementById("cartContinue");
            if (continueLink && data.logged_in) {
                continueLink.href = "/enquiry.html";
                continueLink.textContent = "Continue to enquiry";
                const note = document.getElementById("cartCheckoutMessage");
                note.textContent = "Online checkout is not available yet. Send an enquiry and our team will help with your order.";
            }
        } catch (_) { }
    }

    function setupAccountPage() {
        const login = document.getElementById("accountLogin");
        if (!login) return;
        const register = document.getElementById("accountRegister");
        const button = document.getElementById("accountSwitch");
        const params = new URLSearchParams(location.search);
        const isRegister = params.get("mode") === "register";
        const setMode = value => {
            login.hidden = value; register.hidden = !value;
            document.getElementById("accountTitle").textContent = value ? "Create your account" : "Welcome back";
            document.getElementById("accountIntro").textContent = value ? "Create an account to keep your details close." : "Sign in to continue with your cart.";
            document.getElementById("accountSwitchText").textContent = value ? "Already have an account?" : "New to Mr King?";
            button.textContent = value ? "Sign in" : "Create an account";
            history.replaceState(null, "", value ? "/account?mode=register" : "/account");
        };
        setMode(isRegister);
        button.addEventListener("click", () => setMode(login.hidden));
        const error = params.get("error");
        const message = document.getElementById("accountMessage");
        const errors = { details: "Enter a name, valid email, and password with at least 8 characters.", exists: "An account with that email already exists. Please sign in.", login: "Email or password was incorrect. Please try again.", locked: "Too many sign-in attempts. Please wait 3 minutes and try again." };
        if (errors[error]) { message.textContent = errors[error]; message.hidden = false; }
    }

    renderCart();
    updateAccountLinks();
    setupAccountPage();
    window.addEventListener("storage", renderCart);
    window.addEventListener("mrking-cart-updated", renderCart);
})();
