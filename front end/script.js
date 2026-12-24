const amountInput = document.querySelector("#amount");
const durationInput = document.querySelector("#duration");
const amountValue = document.querySelector("#amount-value");
const durationValue = document.querySelector("#duration-value");
const monthlyValue = document.querySelector("#monthly-value");
const totalRepaidValue = document.querySelector("#total-repaid-value");
const totalInterestValue = document.querySelector("#total-interest-value");
const rateNote = document.querySelector(".simulation-rate-note");
const annualRateValue = document.querySelector("#annual-rate-value");
const annualRateDisclaimer = document.querySelector("#annual-rate-disclaimer");
const supabaseStatus = document.querySelector("#supabase-content-status");
const supabaseConfig = window.supabasePublicConfig;
const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector("#main-nav");
const languageToggle = document.querySelector("#language-toggle");
const languageMenu = document.querySelector("#language-menu");
const currentLanguage = document.querySelector("#current-language");
const whatsappToggle = document.querySelector(".whatsapp-toggle");
const whatsappMenu = document.querySelector("#whatsapp-menu");
const requestLoanButtons = document.querySelectorAll(".request-loan-button");
const loanTypeDialog = document.querySelector("#loan-type-dialog");
const metaDescription = document.querySelector('meta[name="description"]');
const siteTranslations = window.siteTranslations;
const frenchTitle = document.title;
const frenchDescription = metaDescription.content;
const accentColor = getComputedStyle(document.documentElement)
  .getPropertyValue("--green")
  .trim();

let currentLocale = "fr";
let formatEuro = new Intl.NumberFormat(siteTranslations.locales.fr, {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
let formatRate = new Intl.NumberFormat(siteTranslations.locales.fr, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
let annualRate = Number(rateNote.dataset.annualRate);
let remoteContent = null;
const localeIndexes = { en: 0, es: 1, de: 2 };
const translatableTextNodes = [];
const translatableAttributes = [];
const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

while (textWalker.nextNode()) {
  const node = textWalker.currentNode;
  if (!node.nodeValue.trim() || node.parentElement.closest(".language-switcher")) continue;
  translatableTextNodes.push({
    node,
    source: node.nodeValue.trim().replace(/\s+/g, " "),
  });
}

document.body.querySelectorAll("[aria-label], [alt]").forEach((element) => {
  ["aria-label", "alt"].forEach((attribute) => {
    const source = element.getAttribute(attribute);
    if (source) translatableAttributes.push({ element, attribute, source });
  });
});

function translate(source, locale = currentLocale) {
  if (locale === "fr") return source;
  const translation = siteTranslations.strings[source];
  return translation ? translation[localeIndexes[locale]] : source;
}

function renderSupabaseContent() {
  if (!remoteContent) return;

  remoteContent.loans.forEach((loan) => {
    const card = document.querySelector(`[data-loan-slug="${loan.slug}"]`);
    const finderButton = document.querySelector(`[data-loan-target="${loan.slug}"]`);
    if (!card || !finderButton) return;

    card.querySelector(".loan-type").textContent = translate(loan.category);
    card.querySelector("h3").textContent = translate(loan.title);
    card.querySelector("img").alt = translate(loan.image_alt);
    finderButton.textContent = translate(loan.finder_label);
    finderButton.dataset.loanName = loan.title;

    const comparisonParagraphs = card.querySelectorAll(".loan-comparison p");
    const [purposeParagraph, compareParagraph] = comparisonParagraphs;
    const purposeLabel = document.createElement("strong");
    purposeLabel.textContent = translate(loan.purpose_label);
    purposeParagraph.replaceChildren(
      purposeLabel,
      document.createTextNode(` ${translate(loan.purpose_text)}`),
    );

    const compareLabel = document.createElement("strong");
    compareLabel.textContent = translate(loan.compare_label);
    compareParagraph.replaceChildren(
      compareLabel,
      document.createTextNode(` ${translate(loan.compare_text)}`),
    );
  });

  remoteContent.faqs.forEach((faq) => {
    const detail = document.querySelector(`[data-faq-slug="${faq.slug}"]`);
    if (!detail) return;

    const summary = detail.querySelector("summary");
    const marker = summary.querySelector("span");
    summary.replaceChildren(document.createTextNode(`${translate(faq.question)} `), marker);

    const answer = translate(faq.answer);
    const answerElement = detail.querySelector("p");
    if (answer.includes("{rate}")) {
      const [beforeRate, afterRate] = answer.split("{rate}");
      const rateElement = document.createElement("span");
      rateElement.id = "annual-rate-faq";
      rateElement.textContent = `${formatRate.format(annualRate * 100)} %`;
      answerElement.replaceChildren(
        document.createTextNode(beforeRate),
        rateElement,
        document.createTextNode(afterRate),
      );
    } else {
      answerElement.textContent = answer;
    }
  });
}

function setSupabaseStatus(message) {
  supabaseStatus.textContent = translate(message);
}

async function fetchSupabaseRows(table, columns, filters) {
  const projectUrl = new URL(supabaseConfig.projectUrl);
  if (
    projectUrl.protocol !== "https:" ||
    !projectUrl.hostname.endsWith(".supabase.co") ||
    projectUrl.pathname !== "/"
  ) {
    throw new Error("Supabase projectUrl must be an HTTPS Supabase project URL.");
  }

  const endpoint = new URL(`rest/v1/${table}`, projectUrl);
  endpoint.searchParams.set("select", columns);
  Object.entries(filters).forEach(([key, value]) => {
    endpoint.searchParams.set(key, value);
  });

  const response = await fetch(endpoint, {
    headers: {
      apikey: supabaseConfig.publishableKey,
      Authorization: `Bearer ${supabaseConfig.publishableKey}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Supabase request for ${table} failed (${response.status}).`);
  }

  const rows = await response.json();
  if (!Array.isArray(rows)) {
    throw new TypeError(`Supabase response for ${table} was not a list.`);
  }

  return rows;
}

function validateSupabaseContent(loans, faqs, settings) {
  const expectedLoanSlugs = new Set(
    [...document.querySelectorAll(".loan-card")].map((card) => card.dataset.loanSlug),
  );
  const expectedFaqSlugs = new Set(
    [...document.querySelectorAll(".faq-list details")].map((detail) => detail.dataset.faqSlug),
  );
  const requiredLoanFields = [
    "slug", "category", "title", "finder_label", "image_alt",
    "purpose_label", "purpose_text", "compare_label", "compare_text",
  ];
  const requiredFaqFields = ["slug", "question", "answer"];

  if (
    loans.length !== expectedLoanSlugs.size ||
    loans.some((loan) =>
      !expectedLoanSlugs.has(loan.slug) ||
      requiredLoanFields.some((field) => typeof loan[field] !== "string" || !loan[field].trim()),
    )
  ) {
    throw new Error("Supabase loan catalog is incomplete or has an invalid shape.");
  }

  if (
    faqs.length !== expectedFaqSlugs.size ||
    faqs.some((faq) =>
      !expectedFaqSlugs.has(faq.slug) ||
      requiredFaqFields.some((field) => typeof faq[field] !== "string" || !faq[field].trim()),
    )
  ) {
    throw new Error("Supabase FAQ is incomplete or has an invalid shape.");
  }

  if (settings.length !== 1) {
    throw new Error("Supabase illustrative rate setting is missing or ambiguous.");
  }

  const rate = Number(settings[0].value);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1) {
    throw new Error("Supabase illustrative annual rate must be greater than 0 and no more than 100%.");
  }

  return rate;
}

async function loadSupabaseContent() {
  if (!supabaseConfig?.projectUrl || !supabaseConfig?.publishableKey) {
    setSupabaseStatus(
      "Supabase n’est pas configuré ; le contenu local de démonstration reste affiché.",
    );
    return;
  }

  try {
    const [loans, faqs, settings] = await Promise.all([
      fetchSupabaseRows("loan_catalog", "slug,category,title,finder_label,image_alt,purpose_label,purpose_text,compare_label,compare_text,sort_order", {
        is_published: "eq.true",
        order: "sort_order.asc",
      }),
      fetchSupabaseRows("faq_items", "slug,question,answer,sort_order", {
        is_published: "eq.true",
        order: "sort_order.asc",
      }),
      fetchSupabaseRows("site_settings", "setting_key,value", {
        setting_key: "eq.illustrative_annual_rate",
      }),
    ]);

    annualRate = validateSupabaseContent(loans, faqs, settings);
    rateNote.dataset.annualRate = String(annualRate);
    remoteContent = { loans, faqs };
    applyLocale(currentLocale);
    setSupabaseStatus("Contenu chargé depuis Supabase (catalogue, FAQ et taux indicatif).");
  } catch (error) {
    console.error("Could not load public Supabase content.", error);
    setSupabaseStatus(
      "Impossible de charger le contenu Supabase. Le contenu local reste affiché ; consultez la console pour le détail.",
    );
  }
}

function updateProjectStatus() {
  const selectedProject = document.querySelector('.project-options button[aria-pressed="true"]');
  if (!selectedProject) return;

  const projectName = translate(selectedProject.dataset.loanName);
  projectFinderStatus.textContent = translate(
    "Piste à consulter : {loan}. Ce repère ne confirme pas votre éligibilité.",
  ).replace("{loan}", projectName);
}

function updateProfileStatus() {
  const visibleCount = document.querySelectorAll(".profile-card:not([hidden])").length;
  const message = visibleCount === 1
    ? "{count} profil illustratif"
    : "{count} profils illustratifs";
  profileFilterStatus.textContent = translate(message).replace("{count}", String(visibleCount));
}

function applyLocale(locale) {
  currentLocale = locale;
  document.documentElement.lang = locale;
  formatEuro = new Intl.NumberFormat(siteTranslations.locales[locale], {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  formatRate = new Intl.NumberFormat(siteTranslations.locales[locale], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  translatableTextNodes.forEach(({ node, source }) => {
    const translation = translate(source);
    const leadingWhitespace = node.nodeValue.match(/^\s*/)[0];
    const trailingWhitespace = node.nodeValue.match(/\s*$/)[0];
    node.nodeValue = `${leadingWhitespace}${translation}${trailingWhitespace}`;
  });

  translatableAttributes.forEach(({ element, attribute, source }) => {
    element.setAttribute(attribute, translate(source));
  });

  document.title = translate(frenchTitle);
  metaDescription.content = translate(frenchDescription);
  currentLanguage.textContent = locale.toUpperCase();
  languageToggle.setAttribute("aria-label", translate("Changer la langue"));
  languageMenu.querySelectorAll("[data-locale]").forEach((option) => {
    option.setAttribute("aria-pressed", String(option.dataset.locale === locale));
  });

  const menuIsOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-label", translate(menuIsOpen ? "Fermer le menu" : "Ouvrir le menu"));
  const whatsappIsOpen = whatsappToggle.getAttribute("aria-expanded") === "true";
  whatsappToggle.setAttribute(
    "aria-label",
    translate(whatsappIsOpen ? "Fermer les options WhatsApp" : "Ouvrir les options WhatsApp"),
  );

  const rateLabel = `${formatRate.format(annualRate * 100)} %`;
  annualRateValue.textContent = rateLabel;
  annualRateDisclaimer.textContent = rateLabel;
  renderSupabaseContent();
  const annualRateFaq = document.querySelector("#annual-rate-faq");
  if (annualRateFaq) annualRateFaq.textContent = rateLabel;

  updateEstimate();
  updateProjectStatus();
  updateProfileStatus();
}

function updateEstimate() {
  const amount = Number(amountInput.value);
  const months = Number(durationInput.value);
  const monthlyRate = annualRate / 12;
  const monthlyPayment =
    (amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
  const totalRepaid = monthlyPayment * months;
  const messages = siteTranslations.messages[currentLocale];

  amountValue.textContent = formatEuro.format(amount);
  durationValue.textContent = `${months} ${messages.month}`;
  monthlyValue.innerHTML = `${formatEuro.format(Math.round(monthlyPayment))}<small>${messages.perMonth}</small>`;
  totalRepaidValue.textContent = formatEuro.format(Math.round(totalRepaid));
  totalInterestValue.textContent = formatEuro.format(Math.round(totalRepaid - amount));

  const [amountRange, durationRange] = document.querySelectorAll(".range-ends");
  amountRange.children[0].textContent = formatEuro.format(Number(amountInput.min));
  amountRange.children[1].textContent = formatEuro.format(Number(amountInput.max));
  durationRange.children[0].textContent = `${durationInput.min} ${messages.month}`;
  durationRange.children[1].textContent = `${durationInput.max} ${messages.month}`;

  [amountInput, durationInput].forEach((input) => {
    const min = Number(input.min);
    const max = Number(input.max);
    const percentage = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.background = `linear-gradient(to right, ${accentColor} 0%, ${accentColor} ${percentage}%, #eee7e8 ${percentage}%, #eee7e8 100%)`;
  });
}

amountInput.addEventListener("input", updateEstimate);
durationInput.addEventListener("input", updateEstimate);
updateEstimate();

requestLoanButtons.forEach((button) => {
  button.addEventListener("click", () => {
    loanTypeDialog.showModal();
  });
});

loanTypeDialog.querySelectorAll("[data-loan-type]").forEach((button) => {
  button.addEventListener("click", () => {
    window.location.href = `application.html?loan=${encodeURIComponent(button.dataset.loanType)}`;
  });
});

loanTypeDialog.addEventListener("click", (event) => {
  if (event.target === loanTypeDialog) loanTypeDialog.close();
});

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", translate(isExpanded ? "Ouvrir le menu" : "Fermer le menu"));
  mainNav.classList.toggle("is-open", !isExpanded);
});

mainNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", translate("Ouvrir le menu"));
  }
});

const projectFinderStatus = document.querySelector("#project-finder-status");
const loanCards = document.querySelectorAll(".loan-card");

document.querySelectorAll(".project-options button").forEach((button) => {
  button.addEventListener("click", () => {
    const selectedCard = document.getElementById(button.dataset.loanTarget);
    loanCards.forEach((card) => {
      const isSelected = card === selectedCard;
      card.classList.toggle("is-selected", isSelected);
    });
    document.querySelectorAll(".project-options button").forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button));
    });
    updateProjectStatus();
  });
});

const profileCards = [...document.querySelectorAll(".profile-card")];
const profileFilterStatus = document.querySelector("#profile-filter-status");

document.querySelectorAll(".profile-filters button").forEach((button) => {
  button.addEventListener("click", () => {
    const category = button.dataset.profileFilter;
    profileCards.forEach((card) => {
      const isVisible = category === "all" || card.dataset.profileCategory === category;
      card.hidden = !isVisible;
    });

    document.querySelectorAll(".profile-filters button").forEach((filter) => {
      filter.setAttribute("aria-pressed", String(filter === button));
    });

    updateProfileStatus();
  });
});

languageToggle.addEventListener("click", () => {
  const isExpanded = languageToggle.getAttribute("aria-expanded") === "true";
  languageToggle.setAttribute("aria-expanded", String(!isExpanded));
  languageMenu.hidden = isExpanded;

  if (!isExpanded) {
    languageMenu.querySelector(`[data-locale="${currentLocale}"]`).focus();
  }
});

languageMenu.addEventListener("click", (event) => {
  const option = event.target.closest("[data-locale]");
  if (!option) return;

  applyLocale(option.dataset.locale);
  languageMenu.hidden = true;
  languageToggle.setAttribute("aria-expanded", "false");

  if (window.matchMedia("(max-width: 1050px)").matches) {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", translate("Ouvrir le menu"));
  }
});

whatsappToggle.addEventListener("click", () => {
  const isExpanded = whatsappToggle.getAttribute("aria-expanded") === "true";
  whatsappToggle.setAttribute("aria-expanded", String(!isExpanded));
  whatsappToggle.setAttribute(
    "aria-label",
    translate(isExpanded ? "Ouvrir les options WhatsApp" : "Fermer les options WhatsApp"),
  );
  whatsappMenu.hidden = isExpanded;
});

whatsappMenu.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    whatsappMenu.hidden = true;
    whatsappToggle.setAttribute("aria-expanded", "false");
    whatsappToggle.setAttribute("aria-label", translate("Ouvrir les options WhatsApp"));
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".language-switcher")) {
    languageMenu.hidden = true;
    languageToggle.setAttribute("aria-expanded", "false");
  }
  if (!event.target.closest(".whatsapp-float")) {
    whatsappMenu.hidden = true;
    whatsappToggle.setAttribute("aria-expanded", "false");
    whatsappToggle.setAttribute("aria-label", translate("Ouvrir les options WhatsApp"));
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !languageMenu.hidden) {
    languageMenu.hidden = true;
    languageToggle.setAttribute("aria-expanded", "false");
    languageToggle.focus();
  }
  if (event.key === "Escape" && !whatsappMenu.hidden) {
    whatsappMenu.hidden = true;
    whatsappToggle.setAttribute("aria-expanded", "false");
    whatsappToggle.setAttribute("aria-label", translate("Ouvrir les options WhatsApp"));
    whatsappToggle.focus();
  }
});

const mobileStickyCta = document.querySelector(".mobile-sticky-cta");
const whatsappFloat = document.querySelector(".whatsapp-float");
const sectionsThatReplaceStickyCta = document.querySelectorAll(".contact-banner, .site-footer");

if ("IntersectionObserver" in window && mobileStickyCta) {
  const visibleFinalSections = new Set();
  const stickyCtaObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        visibleFinalSections.add(entry.target);
      } else {
        visibleFinalSections.delete(entry.target);
      }
    });

    const shouldHideStickyCta = visibleFinalSections.size > 0;
    mobileStickyCta.classList.toggle("is-hidden", shouldHideStickyCta);
    whatsappFloat.classList.toggle("is-hidden", shouldHideStickyCta);
    document.body.classList.toggle("mobile-sticky-hidden", shouldHideStickyCta);
  });
  sectionsThatReplaceStickyCta.forEach((section) => stickyCtaObserver.observe(section));
}

applyLocale("fr");
loadSupabaseContent();
