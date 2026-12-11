(() => {
    const hero = document.querySelector(".hero-fullbleed");
    const firstSlide = hero?.querySelector(".hero-fullbleed-image:not(.hero-fullbleed-overlay)");
    const secondSlide = hero?.querySelector(".hero-fullbleed-overlay");
    if (!hero || !firstSlide || !secondSlide) return;

    let showingSecondSlide = false;
    let rotationTimer = null;

    function showNextSlide() {
        showingSecondSlide = !showingSecondSlide;
        secondSlide.classList.toggle("is-active", showingSecondSlide);
        hero.classList.toggle("is-second-slide", showingSecondSlide);
        secondSlide.setAttribute("aria-hidden", String(!showingSecondSlide));
        firstSlide.setAttribute("aria-hidden", String(showingSecondSlide));
    }

    function startRotation() {
        if (rotationTimer || document.hidden) return;
        rotationTimer = window.setInterval(showNextSlide, 6500);
    }

    function stopRotation() {
        if (!rotationTimer) return;
        window.clearInterval(rotationTimer);
        rotationTimer = null;
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopRotation();
        else startRotation();
    });

    startRotation();
})();
