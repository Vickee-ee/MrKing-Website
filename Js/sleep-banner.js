(() => {
  let banner = document.querySelector(".sleep-intro");
  if (!banner) {
    const anchor = document.querySelector("header") || document.querySelector("main");
    if (!anchor || !anchor.parentNode) return;
    banner = document.createElement("section");
    banner.className = "sleep-intro";
    banner.setAttribute("aria-labelledby", "sleepIntroTitle");
    banner.innerHTML = `<div class="sleep-intro-marquee"><div class="sleep-intro-track"><div class="sleep-intro-item"><h1 id="sleepIntroTitle" data-sleep-banner-title>Find Your Perfect Way to Sleep</h1></div></div></div>`;
    anchor.parentNode.insertBefore(banner, anchor);
  }
  document.documentElement.classList.add("has-sleep-intro");
  const track = document.querySelector(".sleep-intro-track");
  const item = track?.querySelector(".sleep-intro-item");
  if (!track || !item) return;

  function applyBanner(content = {}) {
    const title = item.querySelector("[data-sleep-banner-title]");
    title.textContent = content.title || "Find Your Perfect Way to Sleep";

    const previousClone = track.querySelector(".sleep-intro-item[aria-hidden='true']");
    if (previousClone) previousClone.remove();
    const clone = item.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelector("h1").removeAttribute("id");
    track.appendChild(clone);
  }

  applyBanner();
  fetch("/api/about", { headers: { Accept: "application/json" } })
    .then(response => response.ok ? response.json() : Promise.reject())
    .then(sections => { if (sections.sleep_banner) applyBanner(sections.sleep_banner); })
    .catch(() => {});
})();
