import { DEFAULT_CONTENT } from "./default-content.js?v=20261230c";
import { loadContent, submitEnquiry } from "./supabase-client.js?v=20261230c";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
const safeUrl = value => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw, window.location.href);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol) ? parsed.href : "";
  } catch { return ""; }
};
const imageMarkup = (src, alt, className) => {
  const url = safeUrl(src);
  return url ? '<img class="' + className + '" src="' + esc(url) + '" alt="' + esc(alt || "") + '" loading="lazy">' : "";
};
function toast(message) {
  const el = $("#siteToast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 3200);
}
function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value || "";
}
function common(content) {
  const brand = content.brand || DEFAULT_CONTENT.brand;
  const root = document.documentElement;
  const design = content.design || brand;
  root.style.setProperty("--font-display", `"${design.displayFont || "Space Grotesk"}", sans-serif`);
  root.style.setProperty("--font-body", `"${design.bodyFont || "DM Sans"}", sans-serif`);
  root.style.setProperty("--site-radius", design.cornerStyle === "minimal" ? "8px" : design.cornerStyle === "rounded" ? "34px" : "20px");
  root.style.setProperty("--site-section-space", design.density === "compact" ? "clamp(58px,7vw,92px)" : design.density === "airy" ? "clamp(105px,12vw,170px)" : "clamp(78px,9vw,128px)");
  root.style.setProperty("--site-motion-duration", design.motion === "subtle" ? "1.15" : design.motion === "expressive" ? ".62" : design.motion === "off" ? "0" : ".85");
  root.style.setProperty("--site-card-gap", design.density === "compact" ? "14px" : design.density === "airy" ? "30px" : "22px");
  root.dataset.motion = design.motion || "balanced";
  root.dataset.corner = design.cornerStyle || "soft";
  root.dataset.heroHeight = design.heroHeight || "large";
  root.dataset.parallax = design.parallax === false ? "false" : "true";
  root.dataset.cardTilt = design.cardTilt === false ? "false" : "true";
  root.dataset.scrollReveal = design.scrollReveal === false ? "false" : "true";
  root.dataset.marqueeMotion = design.marqueeMotion === false ? "false" : "true";
  const sectionSettings = content.sectionSettings || {};
  if (sectionSettings.announcement === false) $(".announcement")?.setAttribute("hidden","");
  if (sectionSettings.motion === false) root.dataset.motion = "off";
  const migrateColor = (value, legacy, fallback) => legacy.includes(String(value || "").toUpperCase()) ? fallback : (value || fallback);
  root.style.setProperty("--primary", migrateColor(brand.primary, ["#C8FA56", "#8B7CFF"], DEFAULT_CONTENT.brand.primary));
  root.style.setProperty("--accent", migrateColor(brand.accent, ["#D5F5E7", "#B7F4EE"], DEFAULT_CONTENT.brand.accent));
  root.style.setProperty("--ink", migrateColor(brand.dark, ["#0B1012", "#090B12"], DEFAULT_CONTENT.brand.dark));
  root.style.setProperty("--paper", migrateColor(brand.light, ["#F3F5EF", "#F4F3EF"], DEFAULT_CONTENT.brand.light));
  setText("brandName", brand.name);
  setText("footerBrandName", brand.name);
  setText("footerCopyright", brand.name);
  setText("footerDescription", brand.description);
  setText("announcementText", content.settings && content.settings.announcement);
  setText("footerNote", content.settings && content.settings.footerNote);
  setText("year", new Date().getFullYear());
  const mark = brand.shortName || (brand.name || "K/O").split(/\s+/).map(part => part[0]).slice(0, 2).join("");
  ["brandMark", "footerBrandMark"].forEach(id => {
    const node = document.getElementById(id);
    if (!node) return;
    if (brand.logoUrl && safeUrl(brand.logoUrl)) node.innerHTML = imageMarkup(brand.logoUrl, "", "brand-logo-image");
    else node.textContent = mark || "K/O";
  });
  const email = $("#pageContactEmail");
  if (email && brand.email) { email.href = "mailto:" + brand.email; email.querySelector("strong").textContent = brand.email; }
  const heroEmail = $("#contactHeroEmail");
  if (heroEmail && brand.email) { heroEmail.href = "mailto:" + brand.email; heroEmail.textContent = "Email " + brand.email + " ↗"; }
  const phone = $("#pageContactPhone");
  if (phone && brand.phone) { phone.href = "tel:" + brand.phone.replace(/[^\d+]/g, ""); phone.querySelector("strong").textContent = brand.phone; phone.hidden = false; }
  const location = $("#pageContactLocation");
  if (location && brand.location) { location.querySelector("strong").textContent = brand.location; location.hidden = false; }
  const wa = String(brand.whatsapp || "").replace(/\D/g, "");
  const waLink = $("#whatsappFloat");
  if (waLink && wa) { waLink.href = "https://wa.me/" + wa; waLink.hidden = false; }
  const booking = content.settings && content.settings.bookingUrl;
  const cta = $(".header-cta");
  if (cta && booking && safeUrl(booking)) { cta.href = safeUrl(booking); cta.target = "_blank"; cta.rel = "noopener"; }
  const page = document.body.dataset.page;
  $$("[data-nav]").forEach(link => link.classList.toggle("active", link.dataset.nav === page));
  const menu = $("#menuToggle"), nav = $("#mainNav");
  if (menu && nav) {
    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      menu.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("open", open);
      document.body.classList.toggle("menu-open", open);
    });
    $$("a", nav).forEach(link => link.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
      document.body.classList.remove("menu-open");
    }));
  }
}
function renderServices(content) {
  const node = $("#pageServices");
  if (!node) return;
  node.innerHTML = (content.services || []).map((item, index) =>
    '<article class="page-service-card"><div class="page-card-top"><span>' + esc(item.number || String(index + 1).padStart(2, "0")) + ' / CAPABILITY</span><b>' + esc(item.icon || "✳") + '</b></div>' + (safeUrl(item.imageUrl) ? '<div class="page-service-image">' + imageMarkup(item.imageUrl,item.title,"") + '</div>' : "") + '<h3>' + esc(item.title) + '</h3><p>' + esc(item.description) + '</p><div class="page-tags">' + (item.tags || []).map(tag => '<span>' + esc(tag) + '</span>').join("") + '</div><a href="./contact.html">Explore this service <span>↗</span></a></article>'
  ).join("");
}
function renderFounder(content) {
  const person = content.founder || DEFAULT_CONTENT.founder;
  setText("pageFounderName", person.name);
  setText("pageFounderRole", person.role);
  setText("pageFounderBio", person.bio);
  const initials = (person.name || "K/O").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
  setText("pageFounderInitials", initials);
  const visual = $("#pageFounderVisual");
  if (visual) {
    const portrait = safeUrl(person.imageUrl);
    visual.style.backgroundImage = portrait
      ? 'linear-gradient(0deg,rgba(25,31,67,.12),rgba(25,31,67,.02)),url("' + portrait.replace(/["\\]/g, "") + '")'
      : 'linear-gradient(0deg,rgba(222,222,255,.14),rgba(222,222,255,.14)),url("./assets/ko-3d-sculpture.webp?v=20261230b")';
    visual.style.backgroundSize = "cover";
    visual.style.backgroundPosition = "center";
    $("#pageFounderInitials").hidden = Boolean(portrait);
  }
  const link = $("#pageFounderLink");
  if (link && safeUrl(person.profileUrl)) { link.href = safeUrl(person.profileUrl); link.target = "_blank"; link.rel = "noopener"; }
}
function renderTeam(content) {
  const node = $("#pageTeam");
  if (!node) return;
  const people = (content.team || []).filter(person => person.visible !== false);
  if (!people.length) {
    node.innerHTML = '<div class="page-empty"><span>THE PEOPLE BEHIND THE WORK</span><h3>One team, built around the brief.</h3><p>We bring together the right mix of strategy, creative and technical specialists for each project. Individual team profiles will appear here as they are added in the admin workspace.</p><a href="./contact.html">Talk to the team ↗</a></div>';
    return;
  }
  node.innerHTML = people.map(person => {
    const initials = (person.name || "K/O").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
    return '<article class="page-person-card"><div class="page-person-visual">' + (safeUrl(person.imageUrl) ? imageMarkup(person.imageUrl, person.name, "") : '<span>' + esc(initials) + '</span>') + '</div><div class="page-person-meta"><div><h3>' + esc(person.name) + '</h3><p>' + esc(person.role || person.specialty || "Team member") + '</p></div>' + (safeUrl(person.profileUrl) ? '<a href="' + esc(safeUrl(person.profileUrl)) + '" target="_blank" rel="noopener" aria-label="View profile">↗</a>' : '') + '</div><p class="page-person-bio">' + esc(person.bio || "") + '</p></article>';
  }).join("");
}
function renderProjects(content) {
  const node = $("#pageProjects");
  if (!node) return;
  const projects = (content.projects || []).filter(project => project.visible !== false);
  const filterBar = $("#projectFilters");
  if (!projects.length) {
    node.innerHTML = '<div class="page-empty project-empty-large"><span>PORTFOLIO IN PROGRESS</span><h3>We prefer real work over made-up case studies.</h3><p>Approved projects will appear here with their context, images and links. The admin workspace lets the team add and manage each project when it is ready to share.</p><a href="./contact.html">Discuss a project of your own ↗</a></div>';
    if (filterBar) filterBar.hidden = true;
    return;
  }
  const categories = Array.from(new Set(projects.map(project => project.category).filter(Boolean)));
  if (filterBar) {
    filterBar.innerHTML = '<button class="active" data-filter="all">All work</button>' + categories.map(category => '<button data-filter="' + esc(category) + '">' + esc(category) + '</button>').join("");
    filterBar.addEventListener("click", event => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      $$("button", filterBar).forEach(item => item.classList.toggle("active", item === button));
      $$(".page-project-card", node).forEach(card => { card.hidden = button.dataset.filter !== "all" && card.dataset.category !== button.dataset.filter; });
    });
  }
  node.innerHTML = projects.map(project => {
    const url = safeUrl(project.url);
    const image = safeUrl(project.imageUrl);
    return '<article class="page-project-card" data-category="' + esc(project.category || "") + '"><div class="page-project-image">' + (image ? imageMarkup(image, project.title, "") : '<span>' + esc(project.visualLabel || "K/O") + '</span>') + '</div><div class="page-project-copy"><div><span>' + esc(project.category || "Selected work") + (project.industry ? ' / ' + esc(project.industry) : '') + '</span><h3>' + esc(project.title) + '</h3></div>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" aria-label="Open project">↗</a>' : '') + '</div></article>';
  }).join("");
}
function renderReviews(content) {
  const node = $("#pageReviews");
  if (!node) return;
  const reviews = (content.reviews || []).filter(review => review.visible !== false);
  if (!reviews.length) {
    node.innerHTML = '<div class="page-empty"><span>CLIENT VOICES / COMING AS THEY ARE APPROVED</span><h3>Trust is earned, never filled in with placeholders.</h3><p>When clients approve their feedback for publication, their words will appear here. In the meantime, our standards are clear: honest communication, thoughtful delivery and respect for the people behind every project.</p><a href="./contact.html">Start a conversation ↗</a></div>';
    return;
  }
  node.innerHTML = reviews.map((review, index) => {
    const initials = (review.name || "Client").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
    return '<article class="page-review-card"><div class="review-stars" aria-label="Client review">✳ ✳ ✳</div><blockquote>“' + esc(review.quote) + '”</blockquote><div class="review-client"><span>' + esc(initials) + '</span><div><strong>' + esc(review.name) + '</strong><small>' + esc([review.role, review.company].filter(Boolean).join(" · ") || "Client") + '</small></div><b>' + String(index + 1).padStart(2, "0") + '</b></div></article>';
  }).join("");
}
function renderFaqs(content) {
  const node = $("#pageFaqs");
  if (!node) return;
  node.innerHTML = (content.faqs || []).map((faq, index) =>
    '<article class="page-faq-item ' + (index === 0 ? "open" : "") + '"><button type="button" aria-expanded="' + (index === 0 ? "true" : "false") + '"><span>' + esc(faq.question) + '</span><b>+</b></button><div class="page-faq-answer"><p>' + esc(faq.answer) + '</p></div></article>'
  ).join("");
  $$(".page-faq-item button", node).forEach(button => button.addEventListener("click", () => {
    const item = button.closest(".page-faq-item");
    const open = item.classList.toggle("open");
    button.setAttribute("aria-expanded", String(open));
  }));
}
function initContact(content) {
  const form = $("#pageContactForm");
  if (!form) return;
  const select = $("#pageServiceSelect");
  (content.services || []).forEach(service => {
    const option = document.createElement("option");
    option.value = service.title;
    option.textContent = service.title;
    select.append(option);
  });
  const other = document.createElement("option");
  other.value = "Something else";
  other.textContent = "Something else";
  select.append(other);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = $(".form-submit", form);
    const feedback = $("#pageFormFeedback");
    const values = Object.fromEntries(new FormData(form).entries());
    if (!values.name.trim() || !values.email.trim() || !values.message.trim()) return;
    button.disabled = true;
    button.querySelector("span:first-child").textContent = "Sending…";
    feedback.textContent = "";
    try {
      const result = await submitEnquiry({
        name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(),
        service: values.service, message: values.message.trim(), status: "New", source: "Contact page"
      });
      form.reset();
      feedback.textContent = result.local
        ? "Saved in this browser preview. Connect Supabase to receive enquiries online."
        : "Thank you. Your enquiry has been received and our team will be in touch.";
      toast(result.local ? "Saved in local preview" : "Enquiry received — thank you.");
    } catch (error) {
      feedback.textContent = error.message || "Something went wrong. Please try again or email us directly.";
    } finally {
      button.disabled = false;
      button.querySelector("span:first-child").textContent = "Send your enquiry";
    }
  });
}

function initSpatialMotion() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const hero = $(".inner-hero");
  if (document.documentElement.dataset.parallax !== "false" && hero && window.matchMedia && window.matchMedia("(pointer:fine)").matches) {
    hero.addEventListener("pointermove", event => {
      const rect = hero.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      hero.style.setProperty("--hero-x", (x * -12).toFixed(1) + "px");
      hero.style.setProperty("--hero-y", (y * -9).toFixed(1) + "px");
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.setProperty("--hero-x", "0px");
      hero.style.setProperty("--hero-y", "0px");
    });
  }
  if (document.documentElement.dataset.cardTilt === "false") return;
  $(".page-service-card, .page-person-card, .page-project-card").forEach(card => {
    card.addEventListener("pointermove", event => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      card.style.setProperty("--tilt-x", (y * -2.8).toFixed(2) + "deg");
      card.style.setProperty("--tilt-y", (x * 2.8).toFixed(2) + "deg");
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    });
  });
  if (document.documentElement.dataset.scrollReveal === "false") return;
  const revealTargets = $(".inner-hero-content, .section-kicker, .page-heading-split, .story-layout, .page-service-card, .engagement-card, .process-list article, .values-grid article, .page-person-card, .page-project-card, .page-review-card, .page-faq-item, .contact-page-layout");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }), { threshold: .12, rootMargin: "0px 0px -35px 0px" });
    revealTargets.forEach((item, index) => {
      item.classList.add("reveal-ready");
      item.style.setProperty("--reveal-delay", (index % 4) * 55 + "ms");
      observer.observe(item);
    });
  }
}

async function start() {
  common(DEFAULT_CONTENT);
  try {
    const content = await loadContent();
    common(content);
    renderServices(content);
    renderFounder(content);
    renderTeam(content);
    renderProjects(content);
    renderReviews(content);
    renderFaqs(content);
    initContact(content);
    initSpatialMotion();
  } catch (error) {
    console.error(error);
    toast("Some live content could not be loaded. Please try again.");
  }
}
start();
