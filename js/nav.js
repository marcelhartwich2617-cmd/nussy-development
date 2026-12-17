import gsap from "gsap";
import "/css/notice.css";
import "/js/notice.js";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText);

let lenis = null;
try {
  const lenisModule = await import("/js/lenis-scroll.js");
  lenis = lenisModule.default || lenisModule.lenis || null;
} catch (e) {}

gsap.registerPlugin(SplitText);

const IS_DE = document.documentElement.lang === "de";
const HOME = IS_DE ? "/" : "/en.html";

const menuItems = [
  { label: "Home", route: HOME },
  { label: "Studio", route: "/studio.html" },
  { label: "Work", route: "/work.html" },
  { label: "Reviews", route: "/reviews.html" },
  { label: "Contact", route: "/contact.html" },
];

const SOCIAL = [
  ["Instagram", "https://www.instagram.com/nussydevelopment"],
  ["TikTok", "https://www.tiktok.com/@nussydevelopment"],
  ["X", "https://x.com/nussydevelopment"],
  ["LinkedIn", "https://www.linkedin.com/company/nussydevelopment"],
];

function addExtras(nav) {
  const logo = nav.querySelector(".nav-logo a");
  if (logo) logo.setAttribute("href", HOME);
  if (!nav.querySelector(".lang-switch")) {
    const a = document.createElement("a");
    a.className = "lang-switch";
    a.href = IS_DE ? "/en.html" : "/";
    a.textContent = IS_DE ? "EN" : "DE";
    a.setAttribute(
      "aria-label",
      IS_DE ? "Switch to English" : "Auf Deutsch wechseln",
    );
    nav.appendChild(a);
  }
  if (!nav.querySelector(".team-link")) {
    const t = document.createElement("a");
    t.className = "team-link";
    t.href = "/team.html";
    t.textContent = "Team-Login";
    nav.appendChild(t);
  }
  const fb = document.querySelector(".footer-bottom");
  if (fb && !fb.querySelector(".footer-social")) {
    const d = document.createElement("div");
    d.className = "footer-social";
    d.innerHTML = SOCIAL.map(
      ([l, u]) => `<a href="${u}" target="_blank" rel="noopener">${l}</a>`,
    ).join("");
    fb.appendChild(d);
    const lg = document.createElement("div");
    lg.className = "footer-legal";
    lg.innerHTML = IS_DE
      ? '<a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a><a href="/team.html">Team-Login</a>'
      : '<a href="/legal-notice.html">Legal Notice</a><a href="/privacy.html">Privacy Policy</a><a href="/team.html">Team Login</a>';
    fb.appendChild(lg);
  }
}

function buildNav() {
  const nav = document.querySelector("nav");
  if (!nav) return;
  addExtras(nav);

  // Prevent duplicate overlays if any script re-runs.
  const existingOverlay = document.querySelector(".menu-overlay");
  if (existingOverlay) existingOverlay.remove();

  const toggler = nav.querySelector(".nav-toggler");
  if (toggler) {
    toggler.innerHTML = `
      <div class="nav-toggle-wrapper">
        <p class="open-label">Menu</p>
        <p class="close-label">Close</p>
      </div>
    `;
  }

  const overlay = document.createElement("div");
  overlay.className = "menu-overlay";
  overlay.innerHTML = `
    <div class="menu-content">
      <div class="menu-col" data-col="0">
        <div class="menu-content-group">
          <p>&copy; Nussy Development</p>
          <p>Websites</p>
          <p>&amp; Technical Systems</p>
        </div>
        <div class="menu-content-group">
          <p>Say Hello</p>
          <p>nussyconsulting@protonmail.com</p>
        </div>
      </div>
      <div class="menu-col" data-col="1">
        <div class="menu-content-group">
          <p>See Our Work</p>
          <a href="https://www.nussymotorsport.de" target="_blank">Nussy Motorsport</a>
        </div>
        <div class="menu-content-group">
          <p>${IS_DE ? "English" : "Auf Deutsch"}</p>
          ${IS_DE ? '<a href="/en.html">English homepage</a>' : '<a href="/">Deutsche Startseite</a>'}
          <a href="/websites-kiel.html">Websites für Kiel &amp; Probstei</a>
        </div>
        <div class="menu-content-group">
          <p>Follow Us</p>
          ${SOCIAL.map(([l, u]) => `<a href="${u}" target="_blank" rel="noopener">${l}</a>`).join("")}
        </div>
        <div class="menu-content-group">
          <p>Est. 2026</p>
        </div>
      </div>
    </div>

    <div class="menu-img">
      <img src="/menu/menu-img.jpg" alt="" />
    </div>

    <div class="menu-links-wrapper">
      ${menuItems
        .map(
          (item) => `
        <div class="menu-link" data-route="${item.route}">
          <a href="${item.route}">
            <span>${item.label}</span>
            <span>${item.label}</span>
          </a>
        </div>
      `,
        )
        .join("")}
      <div class="link-highlighter"></div>
    </div>
  `;

  document.body.appendChild(overlay);
}

function initMenu() {
  buildNav();

  const navToggler = document.querySelector(".nav-toggler");
  const menuOverlay = document.querySelector(".menu-overlay");
  const menuImage = document.querySelector(".menu-overlay .menu-img img");
  const menuLinksWrapper = document.querySelector(".menu-links-wrapper");
  const linkHighlighter = document.querySelector(".link-highlighter");
  const menuLinks = Array.from(document.querySelectorAll(".menu-link a"));
  const menuLinkContainers = Array.from(
    document.querySelectorAll(".menu-link"),
  );
  const openLabel = document.querySelector(".open-label");
  const closeLabel = document.querySelector(".close-label");
  const menuCols = Array.from(document.querySelectorAll(".menu-col"));

  let isMenuOpen = false;
  let isMenuAnimating = false;

  const splitTextInstances = [];

  function setupLinkSplits() {
    splitTextInstances.forEach((s) => s.revert && s.revert());
    splitTextInstances.length = 0;

    menuLinks.forEach((link) => {
      const spans = link.querySelectorAll("span");
      spans.forEach((span, i) => {
        const split = new SplitText(span, { type: "chars" });
        splitTextInstances.push(split);
        split.chars.forEach((c) => c.classList.add("char"));
        if (i === 1) {
          gsap.set(split.chars, { y: "110%" });
        }
      });
    });
  }

  const menuColSplitInstances = [];

  function setupColSplits() {
    if (isMenuOpen) return;

    menuColSplitInstances.forEach((s) => s.revert && s.revert());
    menuColSplitInstances.length = 0;

    menuCols.forEach((col) => {
      col.querySelectorAll("p, a").forEach((el) => {
        const split = SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "split-line",
        });
        menuColSplitInstances.push(split);
        gsap.set(split.lines, { y: "100%" });
      });
    });
  }

  function setInitialStates() {
    gsap.set(menuImage, { y: 0, scale: 0.5, opacity: 0.25 });
    gsap.set(menuLinks, { y: "150%" });
    gsap.set(linkHighlighter, { y: "150%" });

    const firstLinkContainer = menuLinkContainers[0];
    const firstLinkSpan = firstLinkContainer
      ? firstLinkContainer.querySelector("a span")
      : null;

    if (firstLinkSpan) {
      const linkWidth = firstLinkSpan.offsetWidth;
      linkHighlighter.style.width = linkWidth + "px";
      currentHighlighterWidth = linkWidth;
      targetHighlighterWidth = linkWidth;

      const linkRect = firstLinkContainer.getBoundingClientRect();
      const wrapperRect = menuLinksWrapper.getBoundingClientRect();
      const initialX = linkRect.left - wrapperRect.left;
      currentHighlighterX = initialX;
      targetHighlighterX = initialX;
    }
  }

  let currentX = 0;
  let targetX = 0;
  const lerpFactor = 0.05;

  let currentHighlighterX = 0;
  let targetHighlighterX = 0;
  let currentHighlighterWidth = 0;
  let targetHighlighterWidth = 0;

  let rafId = null;

  function animateLoop() {
    currentX += (targetX - currentX) * lerpFactor;
    currentHighlighterX +=
      (targetHighlighterX - currentHighlighterX) * lerpFactor;
    currentHighlighterWidth +=
      (targetHighlighterWidth - currentHighlighterWidth) * lerpFactor;

    gsap.set(menuLinksWrapper, { x: currentX });
    gsap.set(linkHighlighter, {
      x: currentHighlighterX,
      width: currentHighlighterWidth,
    });

    rafId = requestAnimationFrame(animateLoop);
  }

  function startDesktopTracking() {
    if (window.innerWidth < 1000) return;
    if (rafId) return;
    menuOverlay.addEventListener("mousemove", onMouseMove);
    menuLinksWrapper.addEventListener("mouseleave", onLinksWrapperLeave);
    rafId = requestAnimationFrame(animateLoop);
  }

  function stopDesktopTracking() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    menuOverlay.removeEventListener("mousemove", onMouseMove);
    menuLinksWrapper.removeEventListener("mouseleave", onLinksWrapperLeave);
  }

  function onMouseMove(e) {
    if (window.innerWidth < 1000) return;

    const mouseX = e.clientX;
    const viewportWidth = window.innerWidth;
    const wrapperWidth = menuLinksWrapper.offsetWidth;

    const maxMoveLeft = 0;
    const maxMoveRight = viewportWidth - wrapperWidth;

    const sensitivityRange = viewportWidth * 0.5;
    const startX = (viewportWidth - sensitivityRange) / 2;
    const endX = startX + sensitivityRange;

    let pct;
    if (mouseX <= startX) pct = 0;
    else if (mouseX >= endX) pct = 1;
    else pct = (mouseX - startX) / sensitivityRange;

    targetX = maxMoveLeft + pct * (maxMoveRight - maxMoveLeft);
  }

  function onLinkEnter(container) {
    if (window.innerWidth < 1000) return;

    const spans = container.querySelectorAll("a span");
    if (!spans || spans.length < 2) return;

    const visibleChars = spans[0].querySelectorAll(".char");
    const animatedChars = spans[1].querySelectorAll(".char");

    gsap.to(visibleChars, {
      y: "-110%",
      stagger: 0.05,
      duration: 0.5,
      ease: "expo.inOut",
    });
    gsap.to(animatedChars, {
      y: "0%",
      stagger: 0.05,
      duration: 0.5,
      ease: "expo.inOut",
    });

    const linkRect = container.getBoundingClientRect();
    const wrapperRect = menuLinksWrapper.getBoundingClientRect();
    targetHighlighterX = linkRect.left - wrapperRect.left;

    const firstSpan = container.querySelector("a span");
    targetHighlighterWidth = firstSpan
      ? firstSpan.offsetWidth
      : container.offsetWidth;
  }

  function onLinkLeave(container) {
    if (window.innerWidth < 1000) return;

    const spans = container.querySelectorAll("a span");
    if (!spans || spans.length < 2) return;

    const visibleChars = spans[0].querySelectorAll(".char");
    const animatedChars = spans[1].querySelectorAll(".char");

    gsap.to(animatedChars, {
      y: "110%",
      stagger: 0.05,
      duration: 0.5,
      ease: "expo.inOut",
    });
    gsap.to(visibleChars, {
      y: "0%",
      stagger: 0.05,
      duration: 0.5,
      ease: "expo.inOut",
    });
  }

  function onLinksWrapperLeave() {
    const firstContainer = menuLinkContainers[0];
    if (!firstContainer) return;
    const firstSpan = firstContainer.querySelector("a span");
    if (!firstSpan) return;

    const linkRect = firstContainer.getBoundingClientRect();
    const wrapperRect = menuLinksWrapper.getBoundingClientRect();
    targetHighlighterX = linkRect.left - wrapperRect.left;
    targetHighlighterWidth = firstSpan.offsetWidth;
  }

  menuLinkContainers.forEach((container) => {
    container.addEventListener("mouseenter", () => onLinkEnter(container));
    container.addEventListener("mouseleave", () => onLinkLeave(container));

    // Let the browser perform a normal anchor navigation.
    // This keeps cross-document view transitions eligible and reliable.
    const a = container.querySelector("a");
    if (a) {
      a.addEventListener("click", (e) => {
        const href = a.getAttribute("href") || "";
        const currentPath = window.location.pathname;
        if (href && currentPath === href) e.preventDefault();
      });
    }
  });

  function toggleMenu() {
    if (isMenuAnimating) return;
    isMenuAnimating = true;

    if (!isMenuOpen) {
      if (lenis) lenis.stop();
      startDesktopTracking();

      gsap.to(openLabel, { y: "-100%", duration: 1, ease: "power3.out" });
      gsap.to(closeLabel, { y: "-100%", duration: 1, ease: "power3.out" });

      gsap.to(menuOverlay, {
        clipPath: "polygon(0% 100%, 100% 100%, 100% 0%, 0% 0%)",
        duration: 1.25,
        ease: "expo.out",
        onComplete: () => {
          menuLinkContainers.forEach((c) => (c.style.overflow = "visible"));
          isMenuOpen = true;
          isMenuAnimating = false;
        },
      });

      gsap.to(menuImage, {
        scale: 1,
        opacity: 1,
        duration: 1.5,
        ease: "expo.out",
      });

      gsap.to(menuLinks, {
        y: "0%",
        duration: 1.25,
        stagger: 0.1,
        delay: 0.25,
        ease: "expo.out",
      });

      gsap.to(linkHighlighter, {
        y: "0%",
        duration: 1,
        delay: 1,
        ease: "expo.out",
      });

      menuCols.forEach((col) => {
        const splitLines = col.querySelectorAll(".split-line");
        gsap.to(splitLines, {
          y: "0%",
          duration: 1,
          stagger: 0.05,
          delay: 0.5,
          ease: "expo.out",
        });
      });
    } else {
      gsap.to(openLabel, { y: "0%", duration: 1, ease: "power3.out" });
      gsap.to(closeLabel, { y: "0%", duration: 1, ease: "power3.out" });

      gsap.to(menuImage, {
        y: "-25svh",
        opacity: 0.5,
        duration: 1.25,
        ease: "expo.out",
      });

      menuCols.forEach((col) => {
        const splitLines = col.querySelectorAll(".split-line");
        gsap.to(splitLines, {
          y: "-100%",
          duration: 1,
          stagger: 0,
          ease: "expo.out",
        });
      });

      gsap.to(menuOverlay, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
        duration: 1.25,
        ease: "expo.out",
        onComplete: () => {
          stopDesktopTracking();
          gsap.set(menuOverlay, {
            clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)",
          });
          gsap.set(menuLinks, { y: "150%" });
          gsap.set(linkHighlighter, { y: "150%" });
          gsap.set(menuImage, { y: "0", scale: 0.5, opacity: 0.25 });
          menuLinkContainers.forEach((c) => (c.style.overflow = "hidden"));

          menuCols.forEach((col) => {
            const splitLines = col.querySelectorAll(".split-line");
            gsap.set(splitLines, { y: "100%" });
          });

          gsap.set(menuLinksWrapper, { x: 0 });
          currentX = 0;
          targetX = 0;

          setupColSplits();

          isMenuOpen = false;
          isMenuAnimating = false;

          if (lenis) lenis.start();
        },
      });
    }
  }

  navToggler.addEventListener("click", toggleMenu);

  setupLinkSplits();
  setupColSplits();
  setInitialStates();
  // Desktop tracking loop starts only when menu is open.
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initMenu);
} else {
  initMenu();
}

/* SRC-Rabattaktion: auffälliger Hinweis auf den Startseiten */
(function srcPromo() {
  const p = location.pathname.replace(/\/index\.html$/, "/");
  if (p !== "/" && p !== "/en.html") return;
  if (sessionStorage.getItem("src-promo-closed")) return;
  const box = document.createElement("div");
  box.className = "src-promo";
  box.innerHTML = `<a href="/src.html"><span class="src-promo-badge">SRC</span><span>${
    IS_DE ? "SRC-Mitglieder: 50% Rabatt – Code einlösen" : "SRC members: 50% off – redeem your code"
  }</span><span aria-hidden="true">→</span></a><button type="button" aria-label="${IS_DE ? "Schließen" : "Close"}">×</button>`;
  box.querySelector("button").addEventListener("click", () => {
    sessionStorage.setItem("src-promo-closed", "1");
    box.remove();
  });
  document.body.appendChild(box);
})();
