(() => {
  if (document.querySelector(".porter-launcher")) return;

  const mascot = `<img src="/images/porter-mascot.png" alt="Porter, Mr King’s mascot">`;
  const widget = document.createElement("section");
  widget.className = "porter-widget";
  widget.innerHTML = `
    <button class="porter-launcher" type="button" aria-label="Chat with Porter" aria-expanded="false">
      <span class="porter-launcher-icon">${mascot}</span><span class="porter-launcher-copy"><strong>Ask Porter</strong></span>
    </button>
    <section class="porter-panel" aria-label="Porter chat" aria-hidden="true">
      <header class="porter-header"><div class="porter-avatar">${mascot}</div><div class="porter-heading"><h2>Porter</h2></div><button type="button" class="porter-close" aria-label="Close chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <div class="porter-chat" role="log" aria-live="polite" aria-label="Conversation"><div class="porter-welcome"><span class="porter-welcome-mark">✦</span><strong>Welcome, Your Majesty.</strong><p>I’m Porter, keeper of the bedchamber. Ask me about mattresses, sizes, comfort, or caring for your bedding.</p><div class="porter-prompts"><button type="button">Help me choose a mattress</button><button type="button">What size should I get?</button><button type="button">How do I care for my mattress?</button></div></div></div>
      <form class="porter-form"><label class="porter-sr-only" for="porter-input">Your message</label><input id="porter-input" maxlength="500" autocomplete="off" placeholder="Ask Porter anything…"><button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-8 18-2.5-7.5zM10.5 13.5 21 3"/></svg></button></form>
      <p class="porter-note">Porter can make mistakes. For an order or tailored quote, <a href="/reach%20us.html">talk to our team</a>.</p>
    </section>`;
  document.body.appendChild(widget);

  const launcher = widget.querySelector(".porter-launcher");
  const panel = widget.querySelector(".porter-panel");
  const chat = widget.querySelector(".porter-chat");
  const form = widget.querySelector(".porter-form");
  const input = widget.querySelector("#porter-input");
  let products = null;

  function toggle(open) {
    widget.classList.toggle("is-open", open);
    launcher.setAttribute("aria-expanded", String(open));
    panel.setAttribute("aria-hidden", String(!open));
    if (open) input.focus();
  }
  launcher.addEventListener("click", () => toggle(!widget.classList.contains("is-open")));
  widget.querySelector(".porter-close").addEventListener("click", () => toggle(false));
  document.addEventListener("keydown", event => { if (event.key === "Escape") toggle(false); });
  widget.querySelectorAll(".porter-prompts button").forEach(button => button.addEventListener("click", () => send(button.textContent)));
  form.addEventListener("submit", event => { event.preventDefault(); send(input.value); });

  function addMessage(text, who) {
    const message = document.createElement("div");
    message.className = `porter-message porter-message-${who}`;
    message.textContent = text;
    chat.appendChild(message);
    chat.scrollTop = chat.scrollHeight;
  }
  function productReply() {
    if (!products) return "I’m checking the Mr King collection for you. In the meantime, tell me your bed size and whether you prefer a softer or firmer feel, and I’ll help narrow it down. You can also browse the collection at mrking.in/mattress.html.";
    if (!products.length) return "Our mattress collection is being updated. Visit the Mattress page or send the team an enquiry and they’ll help you find the right fit.";
    const picks = products.slice(0, 3).map(p => `${p.name}${p.size ? ` (${p.size})` : ""}${p.retail_price ? ` — ₹${Number(p.retail_price).toLocaleString("en-IN")}` : ""}`).join("; ");
    return `A few options from the Mr King collection: ${picks}. Tell me your size, budget, and preferred feel, and I can help compare them. Browse the collection at /mattress.html.`;
  }
  async function getProducts() {
    if (products !== null) return products;
    try { const response = await fetch("/api/products"); products = response.ok ? await response.json() : []; }
    catch { products = []; }
    return products;
  }
  async function replyFor(message) {
    const text = message.toLowerCase();
    if (/price|cost|₹|budget|mattress|recommend|choose|soft|firm|comfort|foam|product|collection/.test(text)) {
      const found = await getProducts();
      if (/soft|firm/.test(text)) return `Comfort is personal, so the best feel depends on your preference and sleeping position. ${await productReply()} If you share your preferred feel, I’ll help you compare the options.`;
      return productReply();
    }
    if (/size|single|double|queen|king|dimension|inch/.test(text)) return "A quick guide to our listed mattress sizes: Single 72 × 30 in, Double 72 × 48 in, Queen 72 × 60 in, and King 72 × 72 in. Measure your bed frame before choosing. See the Mattress page for the collection.";
    if (/care|clean|wash|maintain|rotate|stain/.test(text)) return "To keep your mattress at its best, use a washable mattress protector, rotate it periodically if its care label allows, and spot-clean gently without soaking the mattress. Let it dry fully before making the bed. Follow the care instructions supplied with your mattress.";
    if (/curtain|bedding|bedsheet|sheet|pillow|duvet|blanket|bedchamber|bedding/.test(text)) return "I keep watch over the bedchamber, though Mr King’s collection focuses on mattresses. For curtains, sheets, pillows, and other furnishings, our team can guide you—send them a note through Reach Us.";
    if (/order|delivery|shipping|track|warranty|return|refund/.test(text)) return "For order status, delivery timing, warranty, or returns, our team can check the details for you. Please use the Reach Us page and include your order number if you have one.";
    if (/wholesale|dealer|bulk|business|b2b/.test(text)) return "For wholesale or dealer enquiries, please visit the B2B Enquiry page. The team can share current terms and help with your requirements.";
    if (/hello|hi\b|hey|good morning|good evening/.test(text)) return "Greetings! I’m Porter, keeper of comfort in the bedchamber. What may I help you find today?";
    return "I can help with Mr King mattresses, sizes, comfort, and basic mattress care. For a specific order or other bedding furnishings, the team at Reach Us can help. What would you like to know?";
  }
  async function send(value) {
    const message = value.trim();
    if (!message) return;
    input.value = "";
    addMessage(message, "user");
    const pending = document.createElement("div"); pending.className = "porter-message porter-message-bot porter-typing"; pending.textContent = "Porter is consulting the bedchamber ledger…"; chat.appendChild(pending); chat.scrollTop = chat.scrollHeight;
    const answer = await replyFor(message);
    pending.remove(); addMessage(answer, "bot");
  }
})();
