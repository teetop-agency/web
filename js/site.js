import { DEFAULT_CONTENT } from "./default-content.js?v=20261230c";
import { loadContent, submitEnquiry } from "./supabase-client.js?v=20261230c";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const safeUrl = value => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw.startsWith("#")) return raw;
  try { const url = new URL(raw, window.location.href); return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
};
function formattedHeadline(value) {
  return escapeHTML(value || "").replace(/&lt;em&gt;(.*?)&lt;\/em&gt;/gi, "<em>$1</em>").replace(/\n/g, "<br>");
}
function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value ?? ""; }
function setLink(el, url, fallback = "#contact") { if (el) el.href = safeUrl(url) || fallback; }
function showToast(message) { const toast = $("#siteToast"); if (!toast) return; toast.textContent = message; toast.classList.add("show"); window.setTimeout(() => toast.classList.remove("show"), 3200); }

function renderMarquee(items) {
  const track = $("#marqueeOneTrack");
  if (!track) return;
  const clean = (items?.length ? items : DEFAULT_CONTENT.marquees).map(item => `<span>${escapeHTML(item)}</span><i>✳</i>`).join("");
  track.innerHTML = `<div class="marquee-group">${clean}</div><div class="marquee-group" aria-hidden="true">${clean}</div>`;
}

function renderServices(services) {
  const grid = $("#serviceGrid");
  grid.innerHTML = (services || []).map((service, index) => `
    <article class="service-card">
      <div class="service-card-head"><span>${escapeHTML(service.number || String(index + 1).padStart(2, "0"))} / CAPABILITY</span><span class="service-icon">${escapeHTML(service.icon || "✳")}</span></div>
      ${safeUrl(service.imageUrl) ? `<div class="service-card-image"><img src="${escapeHTML(safeUrl(service.imageUrl))}" alt="${escapeHTML(service.title)}" loading="lazy"></div>` : ""}
      <h3>${escapeHTML(service.title)}</h3><p>${escapeHTML(service.description)}</p>
      <div class="service-tags">${(service.tags || []).slice(0, 4).map(tag => `<span>${escapeHTML(tag)}</span>`).join("")}</div>
    </article>`).join("");
}

function renderProjects(projects) {
  const grid = $("#projectGrid");
  const list = (projects || []).filter(project => project.visible !== false);
  if (!list.length) {
    grid.innerHTML = `<div class="project-empty"><div><strong>The next good project could be yours.</strong><p>We’re building a portfolio of thoughtful work. Talk to us about what you’re planning.</p></div><a class="underlined-link" href="#contact">Start a project <span>↗</span></a></div>`;
    return;
  }
  grid.innerHTML = list.slice(0, 6).map(project => {
    const image = safeUrl(project.imageUrl);
    const visual = image ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(project.title)}" loading="lazy">` : `<div class="project-placeholder">${escapeHTML(project.visualLabel || "K/O")}</div>`;
    const link = safeUrl(project.url);
    return `<article class="project-card"><div class="project-visual">${visual}</div><div class="project-meta"><div><h3>${escapeHTML(project.title)}</h3><p>${escapeHTML(project.category || "Selected work")}${project.industry ? ` · ${escapeHTML(project.industry)}` : ""}</p></div>${link ? `<a class="project-arrow" href="${escapeHTML(link)}" target="_blank" rel="noopener" aria-label="View ${escapeHTML(project.title)}">↗</a>` : `<span class="project-arrow" aria-hidden="true">↗</span>`}</div></article>`;
  }).join("");
}

function renderTeam(team) {
  const grid = $("#teamGrid");
  const members = (team || []).filter(person => person.visible !== false);
  if (!members.length) {
    grid.innerHTML = `<div class="team-empty"><div><strong>A team built around the work.</strong><p>Strategy, creative, marketing and technical specialists working together with one shared standard. Individual profiles will appear here as they’re added.</p></div><a class="underlined-link" href="#contact">Meet us through a project <span>↗</span></a></div>`;
    return;
  }
  grid.innerHTML = members.slice(0, 12).map(person => {
    const photo = safeUrl(person.imageUrl);
    return `<article class="team-card"><div class="team-photo">${photo ? `<img src="${escapeHTML(photo)}" alt="Portrait of ${escapeHTML(person.name)}" loading="lazy">` : `<div class="project-placeholder">${escapeHTML((person.name || "K/O").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase())}</div>`}</div><h3>${escapeHTML(person.name)}</h3><p>${escapeHTML(person.role || person.specialty || "Team member")}</p></article>`;
  }).join("");
}

let activeReview = 0;
function renderReviews(reviews, enabled = true) {
  const section = $("#reviews");
  const stage = $("#reviewStage");
  const entries = (reviews || []).filter(item => item.visible !== false);
  section.hidden = !enabled || !entries.length;
  if (section.hidden) return;
  activeReview = Math.min(activeReview, entries.length - 1);
  const review = entries[activeReview];
  const initials = (review.name || "Client").split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
  stage.innerHTML = `<div><p class="review-quote">“${escapeHTML(review.quote)}”</p></div><div class="review-byline"><span class="review-avatar">${escapeHTML(initials)}</span><div><strong>${escapeHTML(review.name)}</strong><small>${escapeHTML([review.role, review.company].filter(Boolean).join(" · ") || "Client")}</small></div>${entries.length > 1 ? `<div class="review-switch"><button type="button" data-review-step="-1" aria-label="Previous review">←</button><button type="button" data-review-step="1" aria-label="Next review">→</button></div>` : ""}</div>`;
  $$('[data-review-step]', stage).forEach(button => button.addEventListener("click", () => {
    activeReview = (activeReview + Number(button.dataset.reviewStep) + entries.length) % entries.length;
    renderReviews(entries, true);
  }));
}

function renderFaqs(faqs) {
  $("#faqList").innerHTML = (faqs || []).map((faq, index) => `<article class="faq-item ${index === 0 ? "open" : ""}"><button class="faq-question" type="button" aria-expanded="${index === 0}"><span>${escapeHTML(faq.question)}</span><span>+</span></button><div class="faq-answer"><p>${escapeHTML(faq.answer)}</p></div></article>`).join("");
  $$(".faq-question").forEach(button => button.addEventListener("click", () => {
    const item = button.closest(".faq-item");
    const open = item.classList.toggle("open");
    button.setAttribute("aria-expanded", String(open));
  }));
}

function applyBrand(content) {
  const brand = content.brand || DEFAULT_CONTENT.brand;
  const root = document.documentElement;
  const migrateColor = (value, legacy, fallback) => legacy.includes(String(value || "").toUpperCase()) ? fallback : (value || fallback);
  const primary = migrateColor(brand.primary, ["#C8FA56", "#8B7CFF"], DEFAULT_CONTENT.brand.primary);
  const accent = migrateColor(brand.accent, ["#D5F5E7", "#B7F4EE"], DEFAULT_CONTENT.brand.accent);
  const dark = migrateColor(brand.dark, ["#0B1012", "#090B12"], DEFAULT_CONTENT.brand.dark);
  const light = migrateColor(brand.light, ["#F3F5EF", "#F4F3EF"], DEFAULT_CONTENT.brand.light);
  root.style.setProperty("--primary", primary);
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--ink", dark);
  root.style.setProperty("--paper", light);
  setText("brandName", brand.name);
  setText("footerBrandName", brand.name);
  setText("footerCopyright", brand.name);
  setText("footerDescription", brand.description);
  setText("announcementText", content.settings?.announcement || "");
  setText("footerNote", content.settings?.footerNote || "");
  const mark = brand.shortName || brand.name?.split(/\s+/).map(word => word[0]).slice(0, 2).join("") || "K/O";
  $("#brandMark").textContent = mark;
  $("#footerBrandMark").textContent = mark;
  const logoTargets = [$("#brandMark"), $("#footerBrandMark")];
  if (brand.logoUrl) {
    logoTargets.forEach(target => { if (target) { target.innerHTML = `<img src="${escapeHTML(safeUrl(brand.logoUrl))}" alt="" style="width:100%;height:100%;object-fit:contain;padding:5px">`; } });
  }
  if (brand.email) {
    const link = $("#contactEmail"); link.href = `mailto:${brand.email}`; link.innerHTML = `${escapeHTML(brand.email)} <span>↗</span>`;
  } else { $("#contactEmail").closest(".contact-direct").hidden = true; }
  const whatsapp = String(brand.whatsapp || "").replace(/\D/g, "");
  if (whatsapp) { $("#whatsappFloat").href = `https://wa.me/${whatsapp}`; $("#whatsappFloat").hidden = false; }
  const socials = Object.entries(brand.socials || {}).filter(([, url]) => safeUrl(url));
  const footerLinks = $(".footer-links");
  socials.forEach(([name, url]) => { const a = document.createElement("a"); a.href = safeUrl(url); a.target = "_blank"; a.rel = "noopener"; a.textContent = name.toUpperCase(); footerLinks.append(a); });
}

function applyFounder(founder = {}) {
  const name = founder.name || "";
  setText("founderName", name);
  setText("founderRole", founder.role || "Founder");
  setText("founderBio", founder.bio || "");
  const initials = name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase() || "KO";
  setText("founderInitials", initials);
  const visual = $("#founderVisual");
  const portrait = safeUrl(founder.imageUrl);
  if (portrait) {
    visual.style.backgroundImage = `linear-gradient(0deg,rgba(5,8,15,.22),rgba(5,8,15,.04)),url("${portrait.replace(/["\\]/g, "")}")`;
    visual.style.backgroundSize = "cover";
    visual.style.backgroundPosition = "center";
    $("#founderInitials").hidden = true;
  } else {
    visual.style.backgroundImage = "";
    $("#founderInitials").hidden = false;
  }
  if (founder.profileUrl && safeUrl(founder.profileUrl)) {
    setLink($("#founderLink"), founder.profileUrl);
    $("#founderLink").target = "_blank";
    $("#founderLink").rel = "noopener";
  } else {
    setLink($("#founderLink"), "#contact");
    $("#founderLink").target = "";
  }
}

function applyDesign(content) {
  const d = content.design || content.brand || {};
  const root = document.documentElement;
  root.style.setProperty("--font-display", `\"${d.displayFont || "Space Grotesk"}\", sans-serif`);
  root.style.setProperty("--font-body", `\"${d.bodyFont || "DM Sans"}\", sans-serif`);
  root.style.setProperty("--site-radius", d.cornerStyle === "minimal" ? "8px" : d.cornerStyle === "rounded" ? "34px" : "20px");
  root.style.setProperty("--site-section-space", d.density === "compact" ? "clamp(58px,7vw,92px)" : d.density === "airy" ? "clamp(105px,12vw,170px)" : "clamp(78px,9vw,128px)");
  root.style.setProperty("--site-motion-duration", d.motion === "subtle" ? "1.15" : d.motion === "expressive" ? ".62" : d.motion === "off" ? "0" : ".85");
  root.style.setProperty("--site-card-gap", d.density === "compact" ? "14px" : d.density === "airy" ? "30px" : "22px");
  root.dataset.motion = d.motion || "balanced";
  root.dataset.corner = d.cornerStyle || "soft";
  root.dataset.heroHeight = d.heroHeight || "large";
  root.dataset.parallax = d.parallax === false ? "false" : "true";
  root.dataset.cardTilt = d.cardTilt === false ? "false" : "true";
  root.dataset.scrollReveal = d.scrollReveal === false ? "false" : "true";
  root.dataset.marqueeMotion = d.marqueeMotion === false ? "false" : "true";
}
function applySectionSettings(content) {
  const s = content.sectionSettings || {};
  const hide = (selector, key) => { const node=$(selector); if(node) node.hidden=s[key]===false; };
  hide(".announcement","announcement"); hide(".hero","hero"); hide(".marquee-primary","marquee");
  hide("#services","services"); hide("#approach","process"); hide("#work","work");
  hide("#founderFeature","founder"); hide("#team","team"); hide("#reviews","reviews");
  hide("#faq","faqs"); hide("#contact","contact");
  $("#workNav")?.toggleAttribute("hidden",s.work===false);
}

function applyContent(content) {
  applyBrand(content);
  applyDesign(content);
  applySectionSettings(content);
  applyFounder(content.founder || DEFAULT_CONTENT.founder);
  const hero = content.hero || DEFAULT_CONTENT.hero;
  $("#heroEyebrow").textContent = hero.eyebrow || "";
  $("#heroTitle").innerHTML = formattedHeadline(hero.title);
  $("#heroDescription").textContent = hero.description || "";
  const heroPhoto = $("#heroPhoto");
  const requestedHeroImage = String(hero.imageUrl || "");
  const heroImage = requestedHeroImage.includes("photo-1486406146926") ? "./assets/ko-3d-sculpture.webp?v=20261230b" : (requestedHeroImage || "./assets/ko-3d-sculpture.webp?v=20261230c");
  const img = safeUrl(heroImage);
  if (img) heroPhoto.style.backgroundImage = `url("${img.replace(/["\\]/g, "")}")`;
  $("#heroPhoto").setAttribute("aria-label", hero.imageAlt || "Featured background image");
  $("#heroPrimary").innerHTML = `${escapeHTML(hero.primaryLabel || "Explore what we do")} <span>↗</span>`;
  setLink($("#heroPrimary"), hero.primaryTarget || "#services");
  $("#heroSecondary").innerHTML = `${escapeHTML(hero.secondaryLabel || "Start a conversation")} <span>↗</span>`;
  setLink($("#heroSecondary"), hero.secondaryTarget || "#contact");
  if (content.settings?.bookingUrl) {
    $("#headerCta").href = safeUrl(content.settings.bookingUrl) || "#contact";
    $("#headerCta").target = "_blank";
    $("#headerCta").rel = "noopener";
  }
  renderMarquee(content.marquees);
  renderServices(content.services);
  $("#work").hidden = content.settings?.showProjects === false;
  $("#workNav").hidden = content.settings?.showProjects === false;
  renderProjects(content.projects);
  $("#team").hidden = content.settings?.showTeam === false;
  renderTeam(content.team);
  renderReviews(content.reviews, content.settings?.showReviews !== false);
  renderFaqs(content.faqs);
  $("#year").textContent = new Date().getFullYear();
}


function initMotion() {
  if (document.documentElement.dataset.scrollReveal === "false") return;
  const targets = $(".section-kicker, .intro-grid, .section-heading-row, .service-card, .step, .project-card, .project-empty, .founder-feature, .team-card, .team-empty, .review-stage, .faq-item, .contact-form");
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: .12, rootMargin: "0px 0px -36px 0px" });
  targets.forEach((element, index) => {
    element.classList.add("reveal-ready");
    element.style.setProperty("--reveal-delay", `${(index % 4) * 55}ms`);
    observer.observe(element);
  });
}

function initNavigation() {
  const toggle = $("#menuToggle");
  const nav = $("#mainNav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
  });
  $$('a', nav).forEach(link => link.addEventListener("click", () => {
    toggle.setAttribute("aria-expanded", "false"); nav.classList.remove("open"); document.body.classList.remove("menu-open");
  }));
}

async function initContactForm() {
  const form = $("#contactForm");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = $(".form-submit", form);
    const feedback = $("#formFeedback");
    const values = Object.fromEntries(new FormData(form).entries());
    if (!values.name.trim() || !values.email.trim() || !values.message.trim()) return;
    button.disabled = true; button.querySelector("span:first-child").textContent = "Sending…"; feedback.textContent = "";
    try {
      const result = await submitEnquiry({
        name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(),
        service: values.service, message: values.message.trim(), status: "New", source: "Website"
      });
      form.reset();
      feedback.textContent = result.local ? "Enquiry saved in this browser preview. Connect Supabase to receive enquiries online." : "Thank you — your enquiry has been received. We’ll be in touch.";
      showToast(result.local ? "Saved in local preview" : "Enquiry received. Thank you!");
    } catch (error) {
      feedback.textContent = error.message || "Something went wrong. Please try again or email us directly.";
    } finally {
      button.disabled = false; button.querySelector("span:first-child").textContent = "Send your enquiry";
    }
  });
}


function initSpatialInteractions() {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const hero = $(".hero");
  if (document.documentElement.dataset.parallax !== "false" && hero && window.matchMedia?.("(pointer:fine)").matches) {
    hero.addEventListener("pointermove", event => {
      const rect = hero.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      hero.style.setProperty("--hero-x", (x * -13).toFixed(1) + "px");
      hero.style.setProperty("--hero-y", (y * -10).toFixed(1) + "px");
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.setProperty("--hero-x", "0px");
      hero.style.setProperty("--hero-y", "0px");
    });
  }
  if (document.documentElement.dataset.cardTilt === "false") return;
  $(".service-card, .project-card, .team-card").forEach(card => {
    card.addEventListener("pointermove", event => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      card.style.setProperty("--tilt-x", (y * -3.2).toFixed(2) + "deg");
      card.style.setProperty("--tilt-y", (x * 3.2).toFixed(2) + "deg");
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    });
  });
}

async function start() {
  initNavigation();
  await initContactForm();
  const content = await loadContent();
  applyContent(content);
  initMotion();
  initSpatialInteractions();
}

start().catch(error => { console.error(error); showToast("The page loaded with limited content."); });
