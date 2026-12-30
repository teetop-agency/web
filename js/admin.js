import { DEFAULT_CONTENT } from "./default-content.js?v=20261230d";
import {
  isBackendConfigured, getSupabase, loadContent, saveContent, uploadMedia,
  listEnquiries, updateEnquiryStatus, deleteEnquiry
} from "./supabase-client.js?v=20261230d";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
let content = structuredClone(DEFAULT_CONTENT);
let currentTab = "overview";
let currentEditor = { kind: "", index: -1 };
let enquiries = [];
let adminEmail = "Site administrator";

function toast(message) {
  const el = $("#adminToast"); el.textContent = message; el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 3000);
}
function setSaveState(message, pending = false) {
  $("#saveState span").textContent = message;
  $("#saveState i").style.background = pending ? "#f2c66d" : "#75d6b5";
}
function field(label, name, value = "", type = "text", opts = {}) {
  const full = opts.full ? "full" : "";
  const hint = opts.hint ? `<small>${escapeHTML(opts.hint)}</small>` : "";
  if (type === "textarea") return `<div class="field ${full}"><label for="${escapeHTML(name)}">${escapeHTML(label)} ${hint}</label><textarea id="${escapeHTML(name)}" name="${escapeHTML(name)}" rows="${opts.rows || 3}" placeholder="${escapeHTML(opts.placeholder || "")}">${escapeHTML(value)}</textarea></div>`;
  if (type === "upload") return `<div class="field ${full} image-field"><label for="${escapeHTML(name)}">${escapeHTML(label)} ${hint}</label><div class="upload-row"><input id="${escapeHTML(name)}" name="${escapeHTML(name)}" type="url" value="${escapeHTML(value)}" placeholder="Paste image URL or upload"><label class="upload-button">Upload image<input type="file" accept="image/*" data-upload-target="${escapeHTML(name)}"></label></div><div class="image-preview ${value ? "has-image" : ""}" data-preview-for="${escapeHTML(name)}">${value ? `<img src="${escapeHTML(value)}" alt="Selected image preview">` : "<span>Image preview will appear here</span>"}</div></div>`;
  if (type === "color") return `<div class="field"><label for="${escapeHTML(name)}">${escapeHTML(label)}</label><input id="${escapeHTML(name)}" name="${escapeHTML(name)}" type="color" value="${escapeHTML(value || "#c8fa56")}"></div>`;
  return `<div class="field ${full}"><label for="${escapeHTML(name)}">${escapeHTML(label)} ${hint}</label><input id="${escapeHTML(name)}" name="${escapeHTML(name)}" type="${type}" value="${escapeHTML(value)}" placeholder="${escapeHTML(opts.placeholder || "")}" ${opts.required ? "required" : ""}></div>`;
}
function switchLine(title, description, key, checked) {
  return `<div class="toggle-line"><div><strong>${escapeHTML(title)}</strong><small>${escapeHTML(description)}</small></div><label class="switch"><input type="checkbox" name="${escapeHTML(key)}" ${checked ? "checked" : ""}><span></span></label></div>`;
}
function pageIntro(eyebrow, title, description, action = "") {
  return `<div class="page-intro"><div><span class="eyebrow">${escapeHTML(eyebrow)}</span><h2>${escapeHTML(title)}</h2><p>${escapeHTML(description)}</p></div>${action}</div>`;
}
function cardActions(kind, index) {
  return `<div class="manage-actions"><button class="icon-action" data-action="edit" data-kind="${escapeHTML(kind)}" data-index="${index}">Edit</button><button class="icon-action delete" data-action="delete" data-kind="${escapeHTML(kind)}" data-index="${index}">Delete</button></div>`;
}
function manageCard(kind, item, index, title, subtitle, imageField = "imageUrl") {
  const image = item[imageField];
  const thumb = image ? `<img src="${escapeHTML(image)}" alt="">` : escapeHTML((title || "•").slice(0, 1).toUpperCase());
  return `<article class="manage-card"><div class="manage-thumb">${thumb}</div><div class="manage-info"><strong>${escapeHTML(title || "Untitled")}</strong><small>${escapeHTML(subtitle || "")}</small></div>${cardActions(kind, index)}</article>`;
}
function listPanel(kind, title, description, items, titleField, subtitleFn, imageField) {
  const addLabel = `+ Add ${kind === "team" ? "team member" : kind === "reviews" ? "review" : kind === "projects" ? "project" : kind === "faqs" ? "question" : "service"}`;
  const emptyTitle = kind === "team" ? "Your people, your story." : kind === "reviews" ? "Real voices build trust." : kind === "projects" ? "Show the work you’re proud of." : kind === "faqs" ? "Answer the questions clients ask." : "Start with the essentials.";
  const emptyCopy = kind === "team" ? "Add each team member or collaborator with their own profile, role and photo." : kind === "reviews" ? "Add genuine client feedback. Only reviews you add here can appear on the public website." : kind === "projects" ? "Add genuine projects and approved images. No demo clients or invented results are displayed." : kind === "faqs" ? "Add short answers to common questions to help visitors take the next step." : "Keep your service catalogue clear, focused and easy to understand.";
  return `${pageIntro("CONTENT MANAGEMENT", title, description, `<button class="admin-button primary" data-action="add" data-kind="${kind}">${addLabel} <span>＋</span></button>`)}<section class="panel"><div class="panel-head"><div><h3>${escapeHTML(title)} (${items.length})</h3><p>Changes are published to the website when saved.</p></div></div><div class="admin-list">${items.length ? items.map((item, index) => manageCard(kind, item, index, item[titleField], subtitleFn(item), imageField)).join("") : `<div class="empty-note"><strong>${emptyTitle}</strong>${emptyCopy}</div>`}</div></section>`;
}

function renderOverview() {
  const counts = [
    ["SERVICES", content.services.length, "Manage what you offer"],
    ["TEAM MEMBERS", content.team.length, "Add your real people"],
    ["CLIENT REVIEWS", content.reviews.length, "Only genuine feedback"],
    ["PROJECTS", content.projects.length, "Showcase delivered work"]
  ];
  const recent = enquiries.slice(0, 4);
  return `${pageIntro("YOUR DIGITAL HOME", "A clearer view of the whole picture.", "Keep the brand consistent, the content current and the next enquiry moving.")}
    <div class="stats-grid">${counts.map(([label, value, note]) => `<div class="stat-card"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join("")}</div>
    <div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h3>Quick actions</h3><p>Make the most useful updates first.</p></div></div><div class="quick-actions"><button class="quick-action" data-go="homepage">Update hero section <span>↗</span></button><button class="quick-action" data-go="branding">Edit brand identity <span>↗</span></button><button class="quick-action" data-go="team">Manage your team <span>↗</span></button><button class="quick-action" data-go="reviews">Add a client review <span>↗</span></button><button class="quick-action" data-go="projects">Add a project <span>↗</span></button><button class="quick-action" data-go="enquiries">View enquiries <span>↗</span></button></div></section>
    <section class="panel"><div class="panel-head"><div><h3>Website checklist</h3><p>Keep the essentials ready for visitors.</p></div></div><div class="check-row"><span>Brand name configured</span><span>${content.brand.name ? "Ready" : "Add name"}</span></div><div class="check-row"><span>Contact email</span><span>${content.brand.email && !content.brand.email.includes("example.com") ? "Added" : "Needs update"}</span></div><div class="check-row"><span>Hero background</span><span>${content.hero.imageUrl ? "Added" : "Add image"}</span></div><div class="check-row"><span>Team profiles</span><span>${content.team.length ? `${content.team.length} added` : "Add profiles"}</span></div></section></div>
    <section class="panel"><div class="panel-head"><div><h3>Latest enquiries</h3><p>Recent messages submitted through your website.</p></div><button class="admin-button subtle small" data-go="enquiries">Open inbox ↗</button></div>${recent.length ? `<div class="table-wrap"><table><thead><tr><th>NAME</th><th>SERVICE</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>${recent.map(row => `<tr><td>${escapeHTML(row.name)}</td><td>${escapeHTML(row.service || "—")}</td><td>${new Date(row.created_at).toLocaleDateString()}</td><td>${escapeHTML(row.status || "New")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-note"><strong>Your next conversation starts here.</strong>New project enquiries will appear in this space.</div>`}</section>`;
}

function renderBranding() {
  const b = content.brand;
  const socials = b.socials || {};
  const founder = content.founder || {};
  return `${pageIntro("BRAND CONTROL", "Make the whole experience feel like you.", "Edit the identity, colours, contact information and social links used across the website.")}
    <form id="brandingForm"><section class="panel"><div class="panel-head"><div><h3>Brand identity</h3><p>These details appear in the navigation, footer and browser experience.</p></div></div><div class="form-grid">${field("Brand / agency name", "name", b.name, "text", {required:true})}${field("Short name / mark", "shortName", b.shortName)}${field("Brand tagline", "tagline", b.tagline, "text", {full:true})}${field("Short brand description", "description", b.description, "textarea", {full:true,rows:3})}${field("Logo image", "logoUrl", b.logoUrl, "upload", {full:true,hint:"Upload to connected media storage or paste a hosted image URL."})}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Founder profile</h3><p>Keep the founder visible while presenting the wider team as a collective.</p></div></div><div class="form-grid">${field("Founder name", "founderName", founder.name || "")}${field("Founder title", "founderRole", founder.role || "")}${field("Founder portrait", "founderImageUrl", founder.imageUrl || "", "upload", {full:true})}${field("Short founder introduction", "founderBio", founder.bio || "", "textarea", {full:true,rows:3})}${field("Founder profile link (optional)", "founderProfileUrl", founder.profileUrl || "", "url", {full:true})}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Brand colours</h3><p>Changing these updates the visual theme across the public website.</p></div></div><div class="form-grid">${field("Primary colour", "primary", b.primary, "color")}${field("Accent colour", "accent", b.accent, "color")}${field("Dark background", "dark", b.dark, "color")}${field("Light background", "light", b.light, "color")}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Contact details</h3><p>Use the official channels you want customers to contact.</p></div></div><div class="form-grid">${field("Business email", "email", b.email, "email")}${field("Phone number", "phone", b.phone, "tel")}${field("WhatsApp number", "whatsapp", b.whatsapp, "tel", {hint:"Include country code. Example: 2348012345678."})}${field("Location / service area", "location", b.location)}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Social presence</h3><p>Only links you add will appear on the public website.</p></div></div><div class="form-grid">${field("LinkedIn URL", "linkedin", socials.linkedin, "url")}${field("Instagram URL", "instagram", socials.instagram, "url")}${field("Facebook URL", "facebook", socials.facebook, "url")}${field("TikTok URL", "tiktok", socials.tiktok, "url")}${field("YouTube URL", "youtube", socials.youtube, "url")}${field("X URL", "x", socials.x, "url")}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Website settings</h3><p>Small settings that influence conversion and what visitors see.</p></div></div><div class="form-grid">${field("Booking / consultation URL", "bookingUrl", content.settings.bookingUrl, "url", {full:true,hint:"Optional. Add Calendly or your preferred booking link."})}${field("Announcement strip", "announcement", content.settings.announcement, "text", {full:true})}${field("Footer note", "footerNote", content.settings.footerNote, "text", {full:true})}</div><div style="margin-top:22px">${switchLine("Show client reviews", "Display the review section when you have published reviews.", "showReviews", content.settings.showReviews !== false)}${switchLine("Show portfolio section", "Display project cards on the homepage.", "showProjects", content.settings.showProjects !== false)}${switchLine("Show team section", "Display the team introduction and profiles.", "showTeam", content.settings.showTeam !== false)}</div></section>
    <div class="form-actions"><button class="admin-button primary" type="submit">Save branding & settings <span>↗</span></button></div></form>`;
}

function renderHomepage() {
  const h = content.hero;
  return `${pageIntro("HOMEPAGE EDITOR", "Shape the first impression.", "Keep the hero focused: one strong idea, one clear explanation and an easy next step.")}
    <form id="homepageForm"><section class="panel"><div class="panel-head"><div><h3>Hero section</h3><p>The large image-led section visitors see first.</p></div></div><div class="form-grid">${field("Eyebrow / small label", "eyebrow", h.eyebrow, "text", {full:true})}${field("Main headline", "title", h.title, "text", {full:true,hint:"Use <em>words</em> to highlight one phrase in the headline."})}${field("Supporting text", "description", h.description, "textarea", {full:true,rows:3})}${field("Hero background image", "imageUrl", h.imageUrl, "upload", {full:true})}${field("Image description (alt text)", "imageAlt", h.imageAlt, "text", {full:true})}${field("Primary button label", "primaryLabel", h.primaryLabel)}${field("Primary button link", "primaryTarget", h.primaryTarget)}${field("Secondary button label", "secondaryLabel", h.secondaryLabel)}${field("Secondary button link", "secondaryTarget", h.secondaryTarget)}</div></section>
    <section class="panel"><div class="panel-head"><div><h3>Marquee messages</h3><p>One item per line. The strip loops smoothly and repeats automatically.</p></div></div>${field("Moving phrases", "marquees", content.marquees.join("\n"), "textarea", {full:true,rows:5,hint:"Keep phrases short. These are visual rhythm, not long paragraphs."})}</section>
    <div class="form-actions"><button class="admin-button primary" type="submit">Save homepage <span>↗</span></button></div></form>`;
}

function renderDesign() {
  const d = { ...content.brand, ...(content.design || {}) };
  const preset = d.preset || "lavender";
  const presets = [
    ["lavender","Soft lavender","#817BE8","#C9E3F7","#202541","#F8F8FC"],
    ["ocean","Ocean clarity","#287C9B","#BDE9E8","#17334A","#F4FAFC"],
    ["terracotta","Warm editorial","#B96E52","#F0D6C6","#382A2A","#FBF7F2"],
    ["forest","Quiet botanical","#557D68","#D7E7D8","#23372F","#F5F8F3"],
    ["midnight","Midnight electric","#8B83F6","#A8D8F0","#171B32","#F6F6FC"],
    ["mono","Monochrome","#4D5A70","#DCE2EA","#202938","#F7F8FA"]
  ];
  return `${pageIntro("VISUAL IDENTITY", "Control the look and feel.", "Choose a complete colour direction, then fine-tune the visual system. Text contrast and readable type stay independent from accent colours.")}
  <form id="designForm">
   <section class="panel"><div class="panel-head"><div><h3>Complete colour themes</h3><p>Choose a coordinated palette. This updates the whole public website, not just one page.</p></div></div>
    <div class="theme-grid">${presets.map(([id,name,primary,accent,dark,light])=>`<label class="theme-option ${preset===id?"selected":""}"><input type="radio" name="preset" value="${id}" ${preset===id?"checked":""}><span class="theme-swatch"><i style="background:${primary}"></i><i style="background:${accent}"></i><i style="background:${dark}"></i><i style="background:${light}"></i></span><b>${name}</b><small>${id===preset?"Current theme":"Apply this palette"}</small></label>`).join("")}</div>
   </section>
   <section class="panel"><div class="panel-head"><div><h3>Fine-tune colours</h3><p>Adjust individual colour roles. The site keeps its text colours and contrast rules separate.</p></div></div><div class="form-grid">
    ${field("Primary / action colour","primary",d.primary||"#817BE8","color")}${field("Accent / highlight colour","accent",d.accent||"#C9E3F7","color")}${field("Main text colour","dark",d.dark||"#202541","color")}${field("Page background","light",d.light||"#F8F8FC","color")}
   </div><div class="theme-preview" id="themePreview" style="--preview-primary:${escapeHTML(d.primary||"#817BE8")};--preview-dark:${escapeHTML(d.dark||"#202541")};--preview-light:${escapeHTML(d.light||"#F8F8FC")}"><span>Live palette preview</span><strong>Make your next move mean something.</strong><button type="button" tabindex="-1">Primary action</button><small>Readable text · balanced contrast · consistent surfaces</small></div></section>
   <section class="panel"><div class="panel-head"><div><h3>Typography & shape</h3><p>Keep the design consistent across desktop and mobile.</p></div></div><div class="form-grid">
    <div class="field"><label>Heading font</label><select name="displayFont"><option value="Space Grotesk" ${(d.displayFont||"Space Grotesk")==="Space Grotesk"?"selected":""}>Space Grotesk</option><option value="DM Sans" ${d.displayFont==="DM Sans"?"selected":""}>DM Sans</option><option value="Manrope" ${d.displayFont==="Manrope"?"selected":""}>Manrope</option></select></div>
    <div class="field"><label>Body font</label><select name="bodyFont"><option value="DM Sans" ${(d.bodyFont||"DM Sans")==="DM Sans"?"selected":""}>DM Sans</option><option value="Manrope" ${d.bodyFont==="Manrope"?"selected":""}>Manrope</option><option value="Space Grotesk" ${d.bodyFont==="Space Grotesk"?"selected":""}>Space Grotesk</option></select></div>
    <div class="field"><label>Corner treatment</label><select name="cornerStyle"><option value="soft" ${(d.cornerStyle||"soft")==="soft"?"selected":""}>Soft & refined</option><option value="minimal" ${d.cornerStyle==="minimal"?"selected":""}>Minimal / editorial</option><option value="rounded" ${d.cornerStyle==="rounded"?"selected":""}>Rounded</option></select></div>
    <div class="field"><label>Content spacing</label><select name="density"><option value="comfortable" ${(d.density||"comfortable")==="comfortable"?"selected":""}>Comfortable</option><option value="compact" ${d.density==="compact"?"selected":""}>Compact</option><option value="airy" ${d.density==="airy"?"selected":""}>Airy</option></select></div>
    <div class="field"><label>Motion intensity</label><select name="motion"><option value="subtle" ${d.motion==="subtle"?"selected":""}>Subtle</option><option value="balanced" ${(d.motion||"balanced")==="balanced"?"selected":""}>Balanced</option><option value="expressive" ${d.motion==="expressive"?"selected":""}>Expressive</option><option value="off" ${d.motion==="off"?"selected":""}>Reduced motion</option></select></div>
    <div class="field"><label>Hero section height</label><select name="heroHeight"><option value="compact" ${d.heroHeight==="compact"?"selected":""}>Compact</option><option value="large" ${(d.heroHeight||"large")==="large"?"selected":""}>Large / immersive</option><option value="full" ${d.heroHeight==="full"?"selected":""}>Full screen</option></select></div>
   </div><div class="effects-settings"><h3>Interactive effects</h3>${switchLine("Cursor parallax","Let hero artwork respond gently to pointer movement.","parallax",d.parallax!==false)}${switchLine("Card depth / tilt","Add a restrained 3D tilt to selected cards on desktop.","cardTilt",d.cardTilt!==false)}${switchLine("Scroll reveals","Reveal content as visitors move down the page.","scrollReveal",d.scrollReveal!==false)}${switchLine("Animated marquees","Keep moving message strips active.","marqueeMotion",d.marqueeMotion!==false)}</div></section>
   <div class="form-actions"><button class="admin-button primary" type="submit">Save design system ↗</button></div>
  </form>`;
}
function renderSections() {
 const labels = [
  ["announcement","Announcement strip","Small update bar above the navigation."],["hero","Homepage hero","Main image-led introduction."],["marquee","Moving message strips","Animated brand messages."],["services","Services","Service grid and offer overview."],["process","How we work","Process / approach section."],["work","Selected work","Project gallery."],["founder","Founder introduction","Founder image and short profile."],["team","Team profiles","People and collaborators."],["reviews","Client reviews","Approved client feedback."],["faqs","FAQs","Frequently asked questions."],["contact","Contact section","Enquiry form and contact details."]
 ];
 const settings = content.sectionSettings || {};
 return `${pageIntro("PAGE STRUCTURE","Choose what visitors see.","Turn sections on or off without deleting their content. You can switch them back on at any time.")}
 <form id="sectionsForm"><section class="panel"><div class="panel-head"><div><h3>Homepage sections</h3><p>Control the page flow and keep the mobile experience focused.</p></div></div>
 <div class="section-settings-list">${labels.map(([key,title,desc])=>switchLine(title,desc,key,settings[key]!==false)).join("")}</div></section>
 <div class="form-actions"><button class="admin-button primary" type="submit">Save section settings ↗</button></div></form>`;
}
function renderEnquiries() {
  const rows = enquiries;
  return `${pageIntro("CLIENT INBOX", "Every good project starts with a conversation.", "Review incoming project enquiries and keep track of the next step.")}${rows.length ? `<section class="panel"><div class="panel-head"><div><h3>Enquiries (${rows.length})</h3><p>New messages appear here when the live backend is connected.</p></div><button class="admin-button subtle small" data-action="refresh-enquiries">Refresh ↻</button></div><div class="table-wrap"><table><thead><tr><th>CONTACT</th><th>SERVICE / MESSAGE</th><th>RECEIVED</th><th>STATUS</th><th></th></tr></thead><tbody>${rows.map(row => `<tr><td><b>${escapeHTML(row.name)}</b><br><a href="mailto:${escapeHTML(row.email)}">${escapeHTML(row.email)}</a>${row.phone ? `<br>${escapeHTML(row.phone)}` : ""}</td><td>${escapeHTML(row.service || "General enquiry")}<div class="message-cell">${escapeHTML(row.message || "")}</div></td><td>${new Date(row.created_at).toLocaleString()}</td><td><select class="status-select" data-enquiry-status="${escapeHTML(row.id)}"><option ${row.status === "New" ? "selected" : ""}>New</option><option ${row.status === "In progress" ? "selected" : ""}>In progress</option><option ${row.status === "Closed" ? "selected" : ""}>Closed</option></select></td><td><button class="icon-action delete" data-action="delete-enquiry" data-id="${escapeHTML(row.id)}">Delete</button></td></tr>`).join("")}</tbody></table></div></section>` : `<section class="panel"><div class="empty-note"><strong>No enquiries yet.</strong>When a visitor sends the website form, their message will appear here. In local preview mode, messages are only stored in this browser.</div></section>`}`;
}

function renderTab() {
  const titles = { overview:"Overview", branding:"Branding & settings", homepage:"Homepage & hero", design:"Design system", sections:"Sections & layout", services:"Services", projects:"Portfolio / work", team:"Team management", reviews:"Reviews management", faqs:"FAQs", enquiries:"Enquiries" };
  $("#pageTitle").textContent = titles[currentTab] || "Overview";
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.tab === currentTab));
  if (currentTab === "overview") $("#adminContent").innerHTML = renderOverview();
  if (currentTab === "branding") $("#adminContent").innerHTML = renderBranding();
  if (currentTab === "homepage") $("#adminContent").innerHTML = renderHomepage();
  if (currentTab === "design") $("#adminContent").innerHTML = renderDesign();
  if (currentTab === "sections") $("#adminContent").innerHTML = renderSections();
  if (currentTab === "services") $("#adminContent").innerHTML = listPanel("services", "Services", "Group your capabilities into clear offers. Keep the description short and client-focused.", content.services, "title", item => item.description, "");
  if (currentTab === "team") $("#adminContent").innerHTML = listPanel("team", "Your team", "Add as many real team members and approved collaborators as you need. Each profile is managed separately.", content.team, "name", item => item.role || item.specialty || "Team member", "imageUrl");
  if (currentTab === "reviews") $("#adminContent").innerHTML = listPanel("reviews", "Client reviews", "Manage genuine client feedback. Add reviews only with permission to publish them.", content.reviews, "name", item => `${item.company || "Client"} · ${String(item.quote || "").slice(0, 70)}`, "");
  if (currentTab === "projects") $("#adminContent").innerHTML = listPanel("projects", "Selected work", "Show real work, approved screenshots and verified project details. Avoid unsupported performance claims.", content.projects, "title", item => `${item.category || "Project"}${item.industry ? ` · ${item.industry}` : ""}`, "imageUrl");
  if (currentTab === "faqs") $("#adminContent").innerHTML = listPanel("faqs", "Frequently asked questions", "Answer the questions that help a visitor understand your offer and take the next step.", content.faqs, "question", item => String(item.answer || "").slice(0, 85), "");
  if (currentTab === "enquiries") $("#adminContent").innerHTML = renderEnquiries();
}

async function persist(message = "Changes saved") {
  setSaveState("Saving…", true);
  try {
    await saveContent(content);
    setSaveState("All changes saved");
    toast(message + (isBackendConfigured() ? " and published" : " in this browser"));
  } catch (error) {
    setSaveState("Save failed", true);
    toast(error.message || "Could not save changes");
  }
}

function getDialogFields(kind, item = {}) {
  const yes = item.visible !== false;
  if (kind === "services") return `${field("Service title", "title", item.title || "", "text", {required:true})}${field("Icon / symbol", "icon", item.icon || "✳")}${field("Service image", "imageUrl", item.imageUrl || "", "upload", {full:true})}${field("Short description", "description", item.description || "", "textarea", {full:true,rows:3})}${field("Tags (comma separated)", "tags", (item.tags || []).join(", "), "text", {full:true,hint:"Example: Shopify, Conversion, SEO"})}${field("Card number", "number", item.number || "", "text", {hint:"Optional e.g. 01"})}`;
  if (kind === "team") return `${field("Full name", "name", item.name || "", "text", {required:true})}${field("Role / title", "role", item.role || "", "text", {required:true})}${field("Profile photo", "imageUrl", item.imageUrl || "", "upload", {full:true})}${field("Short biography", "bio", item.bio || "", "textarea", {full:true,rows:3})}${field("Speciality", "specialty", item.specialty || "", "text")}${field("LinkedIn / profile URL", "profileUrl", item.profileUrl || "", "url")}${`<div class="field full">${switchLine("Show this profile", "Visible on the public team section.", "visible", yes)}</div>`}`;
  if (kind === "reviews") return `${field("Client name", "name", item.name || "", "text", {required:true})}${field("Role / title", "role", item.role || "", "text")}${field("Company / organisation", "company", item.company || "", "text")}${field("Client feedback", "quote", item.quote || "", "textarea", {full:true,rows:5,required:true})}${`<div class="field full">${switchLine("Publish this review", "Only publish feedback approved by the client.", "visible", yes)}</div>`}`;
  if (kind === "projects") return `${field("Project title", "title", item.title || "", "text", {required:true})}${field("Category", "category", item.category || "", "text")}${field("Industry", "industry", item.industry || "", "text")}${field("Project image", "imageUrl", item.imageUrl || "", "upload", {full:true})}${field("Project URL (optional)", "url", item.url || "", "url", {full:true})}${field("Visual label if no image", "visualLabel", item.visualLabel || "K/O")}${`<div class="field">${switchLine("Show this project", "Visible on the public work section.", "visible", yes)}</div>`}`;
  if (kind === "faqs") return `${field("Question", "question", item.question || "", "text", {full:true,required:true})}${field("Answer", "answer", item.answer || "", "textarea", {full:true,rows:4,required:true})}`;
  return "";
}

function openEditor(kind, index = -1) {
  const arrays = { services:content.services, team:content.team, reviews:content.reviews, projects:content.projects, faqs:content.faqs };
  const item = index >= 0 ? arrays[kind][index] : {};
  currentEditor = { kind, index };
  $("#dialogEyebrow").textContent = `${kind.toUpperCase()} MANAGEMENT`;
  $("#dialogTitle").textContent = `${index >= 0 ? "Edit" : "Add"} ${kind === "team" ? "team member" : kind === "reviews" ? "review" : kind === "projects" ? "project" : kind === "faqs" ? "question" : "service"}`;
  $("#dialogFields").innerHTML = getDialogFields(kind, item);
  $("#editDialog").showModal();
}

function readForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  form.querySelectorAll('input[type="checkbox"]').forEach(input => { data[input.name] = input.checked; });
  return data;
}

async function handleSaveForm(event) {
  const form = event.target;
  if (form.id === "brandingForm") {
    event.preventDefault();
    const values = readForm(form);
    content.brand = { ...content.brand, name:values.name, shortName:values.shortName, tagline:values.tagline, description:values.description, logoUrl:values.logoUrl, primary:values.primary, accent:values.accent, dark:values.dark, light:values.light, email:values.email, phone:values.phone, whatsapp:values.whatsapp, location:values.location,
      socials:{ linkedin:values.linkedin, instagram:values.instagram, facebook:values.facebook, tiktok:values.tiktok, youtube:values.youtube, x:values.x } };
    content.founder = { ...content.founder, name:values.founderName, role:values.founderRole, imageUrl:values.founderImageUrl, bio:values.founderBio, profileUrl:values.founderProfileUrl }; content.design={...(content.design||{}),primary:values.primary,accent:values.accent,dark:values.dark,light:values.light};
    content.settings = { ...content.settings, bookingUrl:values.bookingUrl, announcement:values.announcement, footerNote:values.footerNote, showReviews:Boolean(values.showReviews), showProjects:Boolean(values.showProjects), showTeam:Boolean(values.showTeam) };
    await persist("Brand settings saved");
    return;
  }
  if (form.id === "designForm") {
    event.preventDefault(); const values=readForm(form); const presets={lavender:["#817BE8","#C9E3F7","#202541","#F8F8FC"],ocean:["#287C9B","#BDE9E8","#17334A","#F4FAFC"],terracotta:["#B96E52","#F0D6C6","#382A2A","#FBF7F2"],forest:["#557D68","#D7E7D8","#23372F","#F5F8F3"],midnight:["#8B83F6","#A8D8F0","#171B32","#F6F6FC"],mono:["#4D5A70","#DCE2EA","#202938","#F7F8FA"]}; const chosen=presets[values.preset]||presets.lavender; content.design={...content.design,...values,primary:values.primary||chosen[0],accent:values.accent||chosen[1],dark:values.dark||chosen[2],light:values.light||chosen[3]}; content.brand={...content.brand,primary:content.design.primary,accent:content.design.accent,dark:content.design.dark,light:content.design.light}; await persist("Design system saved"); return;
  }
  if (form.id === "sectionsForm") { event.preventDefault(); content.sectionSettings={...content.sectionSettings,...readForm(form)}; await persist("Section settings saved"); return; }
  if (form.id === "homepageForm") {
    event.preventDefault();
    const values = readForm(form);
    content.hero = { ...content.hero, ...values };
    content.marquees = String(values.marquees || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean).slice(0, 12);
    await persist("Homepage updated");
    return;
  }
  if (form.id === "itemForm") {
    event.preventDefault();
    const values = readForm(form);
    const { kind, index } = currentEditor;
    let item = { ...values, id: index >= 0 ? content[kind][index].id : `${kind}-${crypto.randomUUID()}` };
    if (kind === "services") item.tags = String(values.tags || "").split(",").map(tag => tag.trim()).filter(Boolean).slice(0, 8);
    if (["team", "reviews", "projects"].includes(kind)) item.visible = values.visible !== false;
    if (index >= 0) content[kind][index] = item; else content[kind].push(item);
    $("#editDialog").close();
    renderTab();
    await persist(`${kind[0].toUpperCase() + kind.slice(1)} saved`);
  }
}

async function updateImagePreview(name, url, root=document) { const preview=root.querySelector(`[data-preview-for="${CSS.escape(name)}"]`); if(!preview)return; preview.classList.toggle("has-image",Boolean(url)); preview.innerHTML=url?`<img src="${escapeHTML(url)}" alt="Selected image preview">`:"<span>Image preview will appear here</span>"; }

async function handleUpload(event) {
  const input = event.target;
  if (!input.matches("input[type=file][data-upload-target]")) return;
  const file = input.files?.[0]; if (!file) return;
  const target = input.dataset.uploadTarget;
  const form = input.closest("form");
  const targetInput = form?.querySelector(`[name="${CSS.escape(target)}"]`);
  const label = input.closest("label");
  if (label) label.childNodes[0].textContent = "Uploading… ";
  try {
    const url = await uploadMedia(file);
    if (targetInput) { targetInput.value = url; updateImagePreview(target, url, form); }
    toast("Image uploaded. Save the form to publish it.");
  } catch (error) { toast(error.message || "Image upload failed"); }
  finally { if (label) label.childNodes[0].textContent = "Upload image"; input.value = ""; }
}

async function loadInbox() {
  try { enquiries = await listEnquiries(); $("#enquiryCount").textContent = enquiries.filter(row => row.status !== "Closed").length; }
  catch (error) { toast(error.message || "Could not load enquiries. Check the admin permissions."); enquiries = []; }
}

async function switchTab(tab) {
  currentTab = tab;
  if (tab === "enquiries" || tab === "overview") await loadInbox();
  renderTab();
  $("#sidebar").classList.remove("open");
  window.scrollTo({ top:0, behavior:"smooth" });
}

async function initAuth() {
  const configured = isBackendConfigured();
  $("#modeNotice").hidden = configured;
  if (!configured) {
    $("#adminApp").hidden = false;
    $("#loginScreen").hidden = true;
    $("#adminMode").textContent = "Local preview mode";
    await loadInbox(); renderTab(); return;
  }
  const supabase = getSupabase();
  const { data:{ session } } = await supabase.auth.getSession();
  if (!session) { $("#loginScreen").hidden = false; $("#adminApp").hidden = true; return; }
  const authorised = await verifyAdmin(session.user);
  if (!authorised) {
    await supabase.auth.signOut();
    $("#loginScreen").hidden = false;
    $("#loginFeedback").textContent = "This account does not have administrator access.";
    return;
  }
  adminEmail = session.user.email || "Administrator";
  $("#adminIdentity").textContent = adminEmail;
  $("#adminMode").textContent = "Secure admin session";
  $("#signOutButton").hidden = false;
  $("#loginScreen").hidden = true;
  $("#adminApp").hidden = false;
  await loadInbox(); renderTab();
}

async function verifyAdmin(user) {
  const { data, error } = await getSupabase().from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error) { console.error(error); $("#loginFeedback").textContent = "Could not verify administrator access. Check the database setup."; return false; }
  return Boolean(data);
}

async function init() {
  content = await loadContent();
  const legacyPalette = {
    "#C8FA56":"#817BE8", "#8B7CFF":"#817BE8",
    "#D5F5E7":"#C9E3F7", "#B7F4EE":"#C9E3F7",
    "#0B1012":"#202541", "#090B12":"#202541",
    "#F3F5EF":"#F8F8FC", "#F4F3EF":"#F8F8FC"
  };
  if (content.brand) {
    for (const key of ["primary","accent","dark","light"]) {
      const value = String(content.brand[key] || "").toUpperCase();
      if (legacyPalette[value]) content.brand[key] = legacyPalette[value];
    }
  }
  if (content.hero?.imageUrl?.includes("photo-1486406146926")) content.hero.imageUrl = "./assets/ko-3d-sculpture.webp";
  $("#adminApp").hidden = true;
  $("#loginScreen").hidden = true;
  await initAuth();
  document.addEventListener("click", async event => {
    const nav = event.target.closest("[data-tab]");
    if (nav) { await switchTab(nav.dataset.tab); return; }
    const go = event.target.closest("[data-go]");
    if (go) { await switchTab(go.dataset.go); return; }
    const action = event.target.closest("[data-action]");
    if (action) {
      const { action: task, kind, index, id } = action.dataset;
      if (task === "add") openEditor(kind);
      if (task === "edit") openEditor(kind, Number(index));
      if (task === "delete") {
        if (!window.confirm("Delete this item? This cannot be undone.")) return;
        content[kind].splice(Number(index), 1); renderTab(); await persist("Item deleted");
      }
      if (task === "refresh-enquiries") { await loadInbox(); renderTab(); toast("Inbox refreshed"); }
      if (task === "delete-enquiry") {
        if (!window.confirm("Delete this enquiry?")) return;
        try { await deleteEnquiry(id); await loadInbox(); renderTab(); toast("Enquiry deleted"); }
        catch (error) { toast(error.message || "Could not delete enquiry"); }
      }
    }
  });
  document.addEventListener("submit", handleSaveForm);
  document.addEventListener("change", async event => {
    if(event.target.form?.id==="designForm" && ["primary","accent","dark","light"].includes(event.target.name)){ const preview=$("#themePreview"); if(preview){ preview.style.setProperty("--preview-primary",event.target.form.elements.primary.value); preview.style.setProperty("--preview-dark",event.target.form.elements.dark.value); preview.style.setProperty("--preview-light",event.target.form.elements.light.value); } }
    if(event.target.name==="preset" && event.target.form?.id==="designForm"){ const map={lavender:["#817BE8","#C9E3F7","#202541","#F8F8FC"],ocean:["#287C9B","#BDE9E8","#17334A","#F4FAFC"],terracotta:["#B96E52","#F0D6C6","#382A2A","#FBF7F2"],forest:["#557D68","#D7E7D8","#23372F","#F5F8F3"],midnight:["#8B83F6","#A8D8F0","#171B32","#F6F6FC"],mono:["#4D5A70","#DCE2EA","#202938","#F7F8FA"]}; const vals=map[event.target.value]; ["primary","accent","dark","light"].forEach((key,i)=>{const input=event.target.form.elements[key];if(input)input.value=vals[i];}); $(".theme-option").forEach(el=>el.classList.toggle("selected",el.querySelector("input")===event.target)); }
    if (event.target.matches("input[type=file][data-upload-target]")) { await handleUpload(event); return; }
    if (event.target.matches(".image-field input[type=url]")) updateImagePreview(event.target.name,event.target.value,event.target.closest("form"));
    if (event.target.matches("[data-enquiry-status]")) {
      try { await updateEnquiryStatus(event.target.dataset.enquiryStatus, event.target.value); await loadInbox(); toast("Enquiry status updated"); }
      catch (error) { toast(error.message || "Could not update enquiry"); }
    }
  });
  $("#dialogClose").addEventListener("click", () => $("#editDialog").close());
  $("#dialogCancel").addEventListener("click", () => $("#editDialog").close());
  $("#mobileSidebarToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const feedback = $("#loginFeedback"); feedback.textContent = "Signing in…";
    const { data, error } = await getSupabase().auth.signInWithPassword({ email:values.email, password:values.password });
    if (error) { feedback.textContent = error.message; return; }
    if (!await verifyAdmin(data.user)) { await getSupabase().auth.signOut(); feedback.textContent = "This account does not have administrator access."; return; }
    feedback.textContent = ""; await initAuth();
  });
  $("#signOutButton").addEventListener("click", async () => { await getSupabase().auth.signOut(); window.location.reload(); });
}

init().catch(error => { console.error(error); $("#loginScreen").hidden = false; $("#loginFeedback").textContent = error.message || "Admin could not start."; });
