/*
  Forms in the site's design (join, Sanadak mentees, Sanadak mentors).
  Answers are sent straight to the matching Google Form (and its Google Sheet); the website stores nothing.

  The questions come from data/forms/<key>.json, which scripts/sync_forms.py refreshes daily from the
  live Google Forms, so changes made in Google Forms reach the site by themselves.
  English and Hebrew labels, hints and page texts live in data/forms/i18n.json (editable in Pages CMS);
  a question without an English label is shown in Arabic.
  If a form uses a question type this page can't show, the embedded Google Form is shown instead.
  Which form a page shows: <div id="siteForm" data-form="join"> or form.html?f=mentee

  Local meetups (meetup.html?m=<id>) use ONE Google Form for every meetup. The meetup itself comes from
  data/meetups.json: its details are shown above the form, the question titled «رمز اللقاء» is filled
  with the meetup's id automatically, and the food question («الطعام») offers that meetup's food options.
*/
(async function () {
  const TEXT = {
    optional: { ar: "اختياري", en: "Optional", he: "לא חובה" },
    choose: { ar: "اختاروا…", en: "Choose…", he: "בחרו…" },
    submit: { ar: "إرسال", en: "Submit", he: "שליחה" },
    sending: { ar: "جارٍ الإرسال…", en: "Sending…", he: "שולח…" },
    errRequired: { ar: "يرجى تعبئة هذا الحقل", en: "Please fill in this field", he: "נא למלא את השדה הזה" },
    errEmail: { ar: "يرجى كتابة بريد إلكتروني صحيح", en: "Please enter a valid email", he: "נא לכתוב כתובת מייל תקינה" },
    errYear: { ar: "يرجى كتابة سنة صحيحة (مثلًا 1998)", en: "Please enter a valid year (e.g. 1998)", he: "נא לכתוב שנה תקינה (למשל 1998)" },
    errSend: { ar: "تعذّر الإرسال. يمكنكم المحاولة مجددًا أو استخدام نموذج Google.", en: "Couldn't send. Please try again or use the Google Form.", he: "השליחה נכשלה. אפשר לנסות שוב או להשתמש בטופס של Google." },
    doneTitle: { ar: "شكرًا لكم! 💚", en: "Thank you! 💚", he: "תודה! 💚" },
    doneHome: { ar: "العودة إلى الرئيسية", en: "Back to home", he: "חזרה לעמוד הבית" },
    privacy: { ar: "تُرسل الإجابات مباشرة إلى نموذج Google الخاص بمجتمع سند، ولا يحفظ الموقع أي معلومات.", en: "Answers go directly to SANAD's Google Form; the website stores nothing.", he: "התשובות נשלחות ישירות לטופס Google של קהילת סנד, והאתר לא שומר שום מידע." },
    google: { ar: "تفضّلون نموذج Google؟", en: "Prefer the Google Form?", he: "מעדיפים את טופס Google?" },
    notFound: { ar: "لم نجد هذا النموذج.", en: "We couldn't find this form.", he: "לא מצאנו את הטופס הזה." },
    meetupClosed: { ar: "التسجيل لهذا اللقاء مغلق أو أن اللقاء غير موجود.", en: "Registration for this meetup is closed, or the meetup doesn't exist.", he: "ההרשמה למפגש הזה סגורה, או שהמפגש לא קיים." },
    meetupOthers: { ar: "اللقاءات المفتوحة للتسجيل:", en: "Meetups open for registration:", he: "מפגשים פתוחים להרשמה:" },
    meetupNone: { ar: "تابعونا على إنستغرام وواتساب لمعرفة موعد اللقاء القادم.", en: "Follow us on Instagram and WhatsApp to hear about the next meetup.", he: "עקבו אחרינו באינסטגרם ובוואטסאפ כדי לדעת מתי המפגש הבא." },
    meetupDefault: { ar: "لقاء سند المحلي –", en: "SANAD local meetup –", he: "מפגש סנד מקומי –" },
    when: { ar: "الموعد", en: "When", he: "מתי" },
    where: { ar: "المكان", en: "Where", he: "איפה" },
    deadline: { ar: "التسجيل حتى", en: "Register by", he: "הרשמה עד" },
    addCal: { ar: "أضيفوا إلى التقويم", en: "Add to calendar", he: "הוסיפו ליומן" },
    fee: { ar: "الرسوم", en: "Fee", he: "עלות" },
    payNow: { ar: "ادفعوا الآن", en: "Pay now", he: "שלמו עכשיו" },
    preview: { ar: "نسخة تجريبية للنقاش: لا تُرسَل الإجابات إلى أي مكان.", en: "Draft for discussion: answers are not sent anywhere.", he: "טיוטה לדיון: התשובות לא נשלחות לשום מקום." },
    previewDone: { ar: "هذه نسخة تجريبية، لذلك لم تُرسَل الإجابات. هكذا ستبدو الرسالة بعد الإرسال.", en: "This is a draft, so nothing was sent. This is what people will see after submitting.", he: "זו טיוטה, ולכן שום דבר לא נשלח. כך ייראה המסך אחרי השליחה." },
    payNote: { ar: "يُثبَّت مكانكم بعد الدفع.", en: "Your seat is confirmed once you pay.", he: "המקום שלכם נשמר אחרי התשלום." },
  };

  const root = document.getElementById("siteForm");
  if (!root) return;
  const key = root.dataset.form || new URLSearchParams(location.search).get("f");
  const lang = () => (["en", "he"].includes(document.documentElement.lang) ? document.documentElement.lang : "ar");
  // Hebrew falls back to English, then Arabic
  const L = (o) => { const l = lang(); return o[l] || (l !== "ar" && o.en) || o.ar; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // bilingual text node: swapped in place when the language changes, so typed answers are kept
  const da = (o) => `data-ar="${esc(o.ar || "")}" data-en="${esc(o.en || "")}" data-he="${esc(o.he || "")}"`;
  const bi = (o) => `<span ${da(o)}>${esc(L(o))}</span>`;
  const relabel = () => document.querySelectorAll("#siteForm [data-ar], .form-hero [data-ar], title[data-ar]").forEach((el) => { const l = lang(); el.textContent = el.dataset[l] || (l !== "ar" && el.dataset.en) || el.dataset.ar; });
  new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // Build the form from the synced Google Form + translations
  let F;
  try {
    const [synced, i18n] = await Promise.all([`data/forms/${key}.json`, "data/forms/i18n.json"].map((u) => fetch(u, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(u);
      return r.json();
    })));
    const tr = (i18n.forms || []).find((x) => x.key === key) || {};
    const trFields = Object.fromEntries((tr.fields || []).map((f) => [f.id, f]));
    const pair = (o, fallbackAr) => ({ ar: (o && o.ar) || fallbackAr || (o && o.en) || "", en: (o && o.en) || (o && o.ar) || fallbackAr || "", he: (o && o.he) || "" });
    const tidy = (v) => String(v).replace(/\\/g, "/").replace(/\s+/g, " ").trim();
    F = {
      ...synced,
      kicker: pair(tr.kicker || synced.kicker), title: pair(tr.title || synced.title), intro: pair(tr.intro || synced.intro), done: pair(tr.done || synced.done),
      groups: synced.groups.map((g, gi) => ({
        ...pair((tr.groups || [])[gi] || (g.title && typeof g.title === "object" ? g.title : null), typeof g.title === "string" ? g.title : ((tr.groups || [])[gi] || {}).ar),
        gid: g.id, next: g.next,
        fields: g.fields.map((f) => {
          const x = trFields[f.id] || {};
          const opts = Object.fromEntries((x.options || []).map((o) => [o.value, o]));
          return {
            ...f, ar: f.label, en: x.en || f.en || f.label, he: x.he || f.he || "",
            hint: x.hint || (f.hint ? (typeof f.hint === "object" ? f.hint : { ar: f.hint, en: f.hint }) : null),
            showIf: x.showIf || f.showIf, wide: x.wide || f.wide,
            // an option is a plain value, or { value, en, he, goTo } where goTo names the section it leads to
            options: f.options && f.options.map((o) => { const v = typeof o === "object" ? o.value : o; const t = opts[v] || (typeof o === "object" ? o : {});
              return { value: v, ar: t.ar || tidy(v), en: t.en || tidy(v), he: t.he || "", goTo: typeof o === "object" ? o.goTo : undefined }; }),
          };
        }),
      })),
    };
  } catch (e) {
    root.innerHTML = `<p class="lead">${bi(TEXT.notFound)}</p>`;
    return;
  }
  let meetup = null;
  if (key === "meetup") {
    meetup = await prepareMeetup();
    if (!meetup) return;
  }
  document.getElementById("formKicker").innerHTML = bi(F.kicker);
  // Safety net: a question type we can't render -> show the Google Form itself
  if (F.unsupported && F.unsupported.length) {
    document.getElementById("formTitle").innerHTML = bi(F.title);
    document.getElementById("formIntro").innerHTML = bi(F.intro);
    root.innerHTML = `<iframe class="jf-embed" src="${esc(F.embed)}" title="${esc(L(F.title))}"></iframe>`;
    return;
  }
  document.getElementById("formTitle").innerHTML = bi(F.title);
  document.getElementById("formIntro").innerHTML = bi(F.intro);
  const titleEl = document.querySelector("title");
  titleEl.dataset.ar = `${F.title.ar} | SANAD`; titleEl.dataset.en = `${F.title.en} | SANAD`; titleEl.dataset.he = F.title.he ? `${F.title.he} | SANAD` : "";
  titleEl.textContent = L(titleEl.dataset);

  function fieldHtml(f) {
    const name = `entry.${f.id}`;
    // filled automatically (e.g. which meetup); kept out of sight but still sent
    if (f.fixed != null) return `<div class="jf-field jf-fixed" data-id="${f.id}"><input type="hidden" name="${name}" value="${esc(f.fixed)}"><p class="jf-error"></p></div>`;
    const star = f.required ? ' <span class="jf-req" aria-hidden="true">*</span>' : ` <span class="jf-opt">(${bi(TEXT.optional)})</span>`;
    const hint = f.hint ? `<span class="jf-hint">${bi(f.hint)}</span>` : "";
    const req = f.required ? " required" : "";
    const cls = `jf-field${f.wide || f.type === "textarea" || f.type === "radio" ? " jf-wide" : ""}`;
    if (f.type === "checkbox") {
      return `<fieldset class="${cls} jf-wide" data-id="${f.id}"${f.showIf ? " hidden" : ""}><legend class="jf-label">${bi(f)}${star}</legend>${hint}
        <div class="jf-choices">${f.options.map((o) => `<label class="jf-choice"><input type="checkbox" name="${name}" value="${esc(o.value)}"><span ${da(o)}>${esc(L(o))}</span></label>`).join("")}</div>
        <p class="jf-error" aria-live="polite"></p></fieldset>`;
    }
    if (f.type === "radio") {
      return `<fieldset class="${cls}" data-id="${f.id}"${f.showIf ? " hidden" : ""}><legend class="jf-label">${bi(f)}${star}</legend>${hint}
        <div class="jf-choices">${f.options.map((o, i) => `<label class="jf-choice"><input type="radio" name="${name}" value="${esc(o.value)}"${i === 0 ? req : ""}><span ${da(o)}>${esc(L(o))}</span></label>`).join("")}</div>
        <p class="jf-error" aria-live="polite"></p></fieldset>`;
    }
    let input;
    if (f.type === "select") {
      input = `<select id="f${f.id}" name="${name}"${req}><option value="" ${da(TEXT.choose)}>${esc(L(TEXT.choose))}</option>${f.options.map((o) => `<option value="${esc(o.value)}" ${da(o)}>${esc(L(o))}</option>`).join("")}</select>`;
    } else if (f.type === "textarea") {
      input = `<textarea id="f${f.id}" name="${name}" rows="3"${req}></textarea>`;
    } else {
      const type = f.type === "year" ? "text" : f.type;
      const extra = f.type === "year" ? ' inputmode="numeric" maxlength="4"' : f.type === "tel" ? ' inputmode="tel" dir="ltr"' : f.type === "email" || f.type === "url" ? ' dir="ltr"' : "";
      input = `<input id="f${f.id}" name="${name}" type="${type}"${f.auto ? ` autocomplete="${f.auto}"` : ""}${extra}${req}>`;
    }
    return `<div class="${cls}" data-id="${f.id}"${f.showIf ? " hidden" : ""}><label class="jf-label" for="f${f.id}">${bi(f)}${star}</label>${hint}${input}<p class="jf-error" aria-live="polite"></p></div>`;
  }

  root.innerHTML = `
    ${meetup ? meetup.infoHtml : ""}
    ${F.preview ? `<p class="jf-preview">${bi(TEXT.preview)}</p>` : ""}
    <form class="jf" novalidate>
      ${F.groups.map((g, i) => `
        <section class="jf-group" data-group="${i}">
          <h2><span class="jf-step">${i + 1}</span>${bi(g)}</h2>
          <div class="jf-grid">${g.fields.map(fieldHtml).join("")}</div>
        </section>`).join("")}
      <div class="jf-footer">
        <button type="submit" class="btn btn-primary jf-submit">${bi(TEXT.submit)}</button>
        <p class="jf-send-error" aria-live="polite"></p>
        ${F.google ? `<p class="jf-privacy">${bi(TEXT.privacy)} <a href="${F.google}" target="_blank" rel="noopener">${bi(TEXT.google)}</a></p>` : ""}
      </div>
    </form>
    <div class="jf-done" hidden>
      <div class="jf-done-icon" aria-hidden="true">✓</div>
      <h2>${bi(TEXT.doneTitle)}</h2>
      <p>${bi(F.preview ? TEXT.previewDone : F.done)}</p>
      ${meetup && meetup.payUrl ? `<p class="jf-pay-note">${bi(TEXT.payNote)}</p>` : ""}
      <div class="actions jf-done-actions">
        ${meetup && meetup.payUrl ? `<a class="btn btn-primary" href="${esc(meetup.payUrl)}" target="_blank" rel="noopener">${bi(TEXT.payNow)}</a>` : ""}
        ${meetup ? `<a class="btn ${meetup.payUrl ? "btn-ghost" : "btn-primary"}" href="${esc(meetup.calendarUrl)}" target="_blank" rel="noopener">${bi(TEXT.addCal)}</a>` : ""}
        <a class="btn ${meetup ? "btn-ghost" : "btn-primary"}" href="index.html">${bi(TEXT.doneHome)}</a>
      </div>
    </div>`;

  const form = root.querySelector("form");
  const all = F.groups.flatMap((g) => g.fields);

  // conditional fields (e.g. "other institution")
  const syncConditional = () => all.filter((f) => f.showIf).forEach((f) => {
    const src = form.elements[`entry.${f.showIf.id}`];
    const show = !!src && [].concat(f.showIf.value).includes(src.value);
    const box = form.querySelector(`.jf-field[data-id="${f.id}"]`);
    box.hidden = !show;
  });
  form.addEventListener("change", syncConditional);

  // Sections by answer (like Google Forms' "go to section based on answer"): starting from the first
  // section, follow the chosen options' goTo (or the section's own "next", or simply the next one).
  // Sections off the path are hidden, not required and not sent. Until a branching question is
  // answered, the sections after it stay hidden.
  const sections = [...form.querySelectorAll(".jf-group")];
  const branching = F.groups.some((g) => g.gid || g.fields.some((f) => (f.options || []).some((o) => o.goTo)));
  let visited = F.groups.map((g, i) => i);
  const indexOf = (target) => (typeof target === "number" ? target : F.groups.findIndex((g) => g.gid === target));
  const syncSections = () => {
    if (!branching) return;
    visited = [];
    let i = 0;
    while (i >= 0 && i < F.groups.length && !visited.includes(i)) {
      visited.push(i);
      const g = F.groups[i];
      let target, waiting = false;
      g.fields.forEach((f) => {
        if (!(f.options || []).some((o) => o.goTo)) return;
        const chosen = f.options.find((o) => o.value === values(f)[0]);
        if (!chosen) waiting = true;
        else if (chosen.goTo) target = chosen.goTo;
      });
      if (waiting) break;
      const next = target || g.next;
      if (next === "end") break;
      i = next ? indexOf(next) : i + 1;
    }
    sections.forEach((sec, k) => { sec.hidden = !visited.includes(k); });
    visited.forEach((k, n) => { sections[k].querySelector(".jf-step").textContent = n + 1; });
  };
  form.addEventListener("change", syncSections);
  const isShown = (f) => { const box = form.querySelector(`.jf-field[data-id="${f.id}"]`); return !box.hidden && !box.closest(".jf-group").hidden; };

  // all chosen/typed values of a question (checkboxes can have several)
  const values = (f) => {
    if (f.type === "checkbox") return [...form.querySelectorAll(`input[name="entry.${f.id}"]:checked`)].map((i) => i.value);
    const el = form.elements[`entry.${f.id}`];
    const v = ((el && el.value) || "").trim();
    return v ? [v] : [];
  };

  syncSections();

  function check(f) {
    const box = form.querySelector(`.jf-field[data-id="${f.id}"]`);
    if (!isShown(f)) return true;
    const value = values(f).join(",");
    let err = "";
    if (f.required && !value) err = L(TEXT.errRequired);
    else if (value && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) err = L(TEXT.errEmail);
    else if (value && f.type === "year" && !/^(19|20)\d{2}$/.test(value)) err = L(TEXT.errYear);
    box.classList.toggle("has-error", !!err);
    box.querySelector(".jf-error").textContent = err;
    return !err;
  }
  form.addEventListener("focusout", (e) => {
    const box = e.target.closest(".jf-field");
    if (box && box.classList.contains("has-error")) check(all.find((f) => f.id === box.dataset.id));
  });
  form.addEventListener("change", (e) => {
    const box = e.target.closest(".jf-field");
    if (box && box.classList.contains("has-error")) check(all.find((f) => f.id === box.dataset.id));
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bad = all.filter((f) => !check(f));
    if (bad.length) {
      const first = form.querySelector(`.jf-field[data-id="${bad[0].id}"]`);
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      const input = first.querySelector("input, select, textarea");
      if (input) input.focus({ preventScroll: true });
      return;
    }
    const btn = form.querySelector(".jf-submit");
    if (F.preview) {
      form.hidden = true;
      const done = root.querySelector(".jf-done");
      done.hidden = false;
      done.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    btn.disabled = true;
    btn.innerHTML = bi(TEXT.sending);
    const body = new URLSearchParams();
    all.forEach((f) => {
      if (!isShown(f)) return;
      values(f).forEach((v) => body.append(`entry.${f.id}`, v));
    });
    // Google Forms with section breaks expect every page in the history
    body.append("pageHistory", branching ? visited.join(",") : F.pageHistory);
    body.append("fvv", "1");
    try {
      // Google doesn't allow reading the response cross-origin; a network error is the only failure we can see
      await fetch(F.action, { method: "POST", mode: "no-cors", body });
      form.hidden = true;
      const done = root.querySelector(".jf-done");
      done.hidden = false;
      done.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = bi(TEXT.submit);
      form.querySelector(".jf-send-error").textContent = L(TEXT.errSend);
    }
  });

  // ---------- local meetups ----------
  // Finds the meetup from ?m=…, adapts the form to it, or shows the open meetups when it's closed.
  async function prepareMeetup() {
    let meetups = [], communities = [];
    try {
      [{ meetups }, { communities }] = await Promise.all(["data/meetups.json", "data/communities.json"].map((u) => fetch(u, { cache: "no-cache" }).then((r) => r.json())));
    } catch (e) {}
    // same rules as app.js and the Google Apps Script
    const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "meetup";
    const uniOf = (m) => communities.find((c) => c.name.ar === m.university);
    const idOf = (m) => { const c = uniOf(m); return `${m.date}-${slug(c && (c.short.en || c.name.en))}`; };
    const dayOf = (d) => { const [y, mo, da] = String(d).split("-").map(Number); return new Date(y, mo - 1, da); };
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const isOpen = (m) => m.date && m.open !== false && dayOf(m.date) >= today && (!m.deadline || dayOf(m.deadline) >= today);
    const uniName = (m) => { const c = uniOf(m); return c ? c.short : { ar: m.university, en: m.university }; };
    const titleOf = (m) => {
      const u = uniName(m);
      return { ar: (m.title && m.title.ar) || `${TEXT.meetupDefault.ar} ${u.ar}`, en: (m.title && m.title.en) || `${TEXT.meetupDefault.en} ${u.en || u.ar}`, he: (m.title && m.title.he) || `${TEXT.meetupDefault.he} ${u.he || u.en || u.ar}` };
    };
    const fmt = (d, opts) => ({ ar: dayOf(d).toLocaleDateString("ar-u-nu-latn", opts), en: dayOf(d).toLocaleDateString("en-GB", opts), he: dayOf(d).toLocaleDateString("he-IL", opts) });
    const join = (parts, sep) => ({ ar: parts.map((x) => (typeof x === "object" ? x.ar : x)).filter(Boolean).join(sep), en: parts.map((x) => (typeof x === "object" ? x.en || x.ar : x)).filter(Boolean).join(sep), he: parts.map((x) => (typeof x === "object" ? x.he || x.en || x.ar : x)).filter(Boolean).join(sep) });

    const id = new URLSearchParams(location.search).get("m");
    const m = meetups.find((x) => idOf(x) === id && isOpen(x));
    if (!m) {
      const open = meetups.filter(isOpen).sort((a, b) => a.date.localeCompare(b.date));
      document.getElementById("formKicker").innerHTML = bi(F.kicker);
      document.getElementById("formTitle").innerHTML = bi(F.title);
      document.getElementById("formIntro").innerHTML = bi(TEXT.meetupClosed);
      root.innerHTML = open.length
        ? `<p>${bi(TEXT.meetupOthers)}</p><div class="actions">${open.map((x) => `<a class="btn btn-ghost" href="meetup.html?m=${esc(idOf(x))}">${bi(join([titleOf(x), fmt(x.date, { day: "numeric", month: "long" })], " · "))}</a>`).join("")}</div>`
        : `<p class="muted">${bi(TEXT.meetupNone)}</p><a class="btn btn-primary" href="program.html?p=communities">${bi({ ar: "عن اللقاءات المحلية", en: "About local meetups", he: "על המפגשים המקומיים" })}</a>`;
      return null;
    }

    const title = titleOf(m);
    F.title = title;
    if (m.description && (m.description.ar || m.description.en)) F.intro = { ar: m.description.ar || m.description.en, en: m.description.en || m.description.ar, he: m.description.he || "" };
    // the meetup code question is filled in automatically; the food question gets this meetup's options
    const food = (m.food || []).filter((o) => o && (o.ar || o.en));
    F.groups.forEach((g) => {
      g.fields = g.fields.filter((f) => {
        if (/رمز اللقاء|meetup code/i.test(f.ar)) { f.fixed = id; return true; }
        if (/الطعام|طعام|food/i.test(f.ar)) {
          if (!food.length) return false;
          f.type = "radio"; f.required = true; f.hint = null;
          f.options = food.map((o) => ({ value: o.ar || o.en, ar: o.ar || o.en, en: o.en || o.ar, he: o.he || "" }));
        }
        return true;
      });
    });
    F.groups = F.groups.filter((g) => g.fields.length);

    const when = join([fmt(m.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), [m.start, m.end].filter(Boolean).join("–")], " · ");
    const where = join([uniName(m), m.place], " · ");
    // Google Calendar "add event" link (Israel time)
    const stamp = (t) => `${m.date.replace(/-/g, "")}T${(t || "00:00").replace(":", "")}00`;
    const cal = new URLSearchParams({ action: "TEMPLATE", text: title.ar, ctz: "Asia/Jerusalem", location: where.ar, details: "https://sanad-community.github.io/meetup.html?m=" + id });
    const next = dayOf(m.date); next.setDate(next.getDate() + 1);
    const allDayEnd = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, "0")}${String(next.getDate()).padStart(2, "0")}`;
    cal.set("dates", m.start ? `${stamp(m.start)}/${stamp(m.end || m.start)}` : `${m.date.replace(/-/g, "")}/${allDayEnd}`);
    return {
      calendarUrl: `https://calendar.google.com/calendar/render?${cal}`,
      payUrl: /^https?:\/\//.test(m.paymentLink || "") ? m.paymentLink : "",
      infoHtml: `<div class="meetup-details">
        <p><strong>${bi(TEXT.when)}</strong> ${bi(when)}</p>
        <p><strong>${bi(TEXT.where)}</strong> ${bi(where)}</p>
        ${m.price ? `<p><strong>${bi(TEXT.fee)}</strong> ${esc(m.price)}</p>` : ""}
        ${m.deadline ? `<p><strong>${bi(TEXT.deadline)}</strong> ${bi(fmt(m.deadline, { day: "numeric", month: "long" }))}</p>` : ""}
      </div>`,
    };
  }
})();
