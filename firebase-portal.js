import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  serverTimestamp,
  updateDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";
import {
  initializeAppCheck,
  ReCaptchaV3Provider
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app-check.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const firebaseConfig = {
  apiKey: "AIzaSyCit0gRmd0YpsRzyH-0_2308B6mn1uK56Y",
  authDomain: "garbtahta.firebaseapp.com",
  projectId: "garbtahta",
  storageBucket: "garbtahta.firebasestorage.app",
  messagingSenderId: "1015862465398",
  appId: "1:1015862465398:web:d6b22d0915f0ecd7046057",
  measurementId: "G-QDLLBENRKN"
};
const ADMIN_EMAIL = "yaser.abdelkhalek1977@gmail.com";
const APP_CHECK_SITE_KEY = "6LcSiU0uAAAAAETyhIbswO9WPAtcLEp7JkRyqNbe";
const SUPABASE_URL = "https://pxevmfkippxbdmvazymn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_AVT-YOHTihfJD6l3Ojb5Tw_zVGjBSq3";
const SUPABASE_IMAGE_BUCKET = "portal-images";
const PRIVATE_MEMBER_DOCUMENTS_ENABLED = false;
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  accessToken: async () => {
    const user = auth.currentUser;
    return isAdmin(user) ? user.getIdToken() : null;
  }
});
const membershipForm = document.getElementById("membershipForm");
const membershipStatus = document.getElementById("membershipStatus");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminStatus = document.getElementById("adminStatus");
const adminDashboard = document.getElementById("adminDashboard");
const contentStatus = document.getElementById("contentStatus");
const newsStatus = document.getElementById("newsStatus");
const boardStatus = document.getElementById("boardStatus");
const siteImagesStatus = document.getElementById("siteImagesStatus");

let appCheckReady = false;
try {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(APP_CHECK_SITE_KEY),
    isTokenAutoRefreshEnabled: true
  });
  appCheckReady = true;
} catch (error) {
  console.error("Firebase App Check could not be initialized", error);
}
let unsubscribeAdminApplications;
let unsubscribeAdminNews;
let unsubscribeAdminBoard;

function imageExtension(file) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };
  if (!extensions[file.type]) {
    throw new Error("اختر صورة بصيغة JPG أو PNG أو WebP.");
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    throw new Error("حجم الصورة يجب ألا يتجاوز 8 ميجابايت.");
  }
  return extensions[file.type];
}

async function ensureSupabaseAdminSession() {
  const user = auth.currentUser;
  if (!isAdmin(user)) throw new Error("يلزم تسجيل الدخول بحساب الأدمن الموثّق.");
  await user.getIdToken(true);
}

async function uploadPortalImage(path, file) {
  const extension = imageExtension(file);
  const imagePath = `${path}.${extension}`;
  const { error } = await supabase.storage
    .from(SUPABASE_IMAGE_BUCKET)
    .upload(imagePath, file, {
      upsert: true,
      cacheControl: "3600",
      contentType: file.type
    });
  if (error) throw error;
  const { data } = supabase.storage.from(SUPABASE_IMAGE_BUCKET).getPublicUrl(imagePath);
  return { imagePath, imageUrl: data.publicUrl };
}

function renderSiteImages(data) {
  const hero = document.querySelector(".hero-art");
  if (hero && data.heroImageUrl) {
    let image = hero.querySelector(".hero-photo");
    if (!image) {
      image = document.createElement("img");
      image.className = "hero-photo";
      image.alt = "صورة واجهة جمعية غرب طهطا";
      hero.prepend(image);
    }
    image.src = data.heroImageUrl;
  }
  const mark = document.querySelector(".mark");
  if (mark && data.logoImageUrl) {
    mark.replaceChildren();
    const image = document.createElement("img");
    image.src = data.logoImageUrl;
    image.alt = "شعار جمعية غرب طهطا";
    mark.append(image);
    mark.classList.add("has-logo");
  }
  const previews = document.getElementById("siteImagesPreview");
  if (previews) {
    previews.replaceChildren();
    for (const [label, url] of [
      ["صورة الواجهة الحالية", data.heroImageUrl],
      ["شعار الجمعية الحالي", data.logoImageUrl]
    ]) {
      if (!url) continue;
      const figure = document.createElement("figure");
      const image = document.createElement("img");
      image.src = url;
      image.alt = label;
      figure.append(image, safeText("figcaption", label));
      previews.append(figure);
    }
  }
}

function getCurrentPageContent() {
  return Object.fromEntries(contentTargets.map(([key, , selector]) => {
    const element = document.querySelector(selector);
    const value = key === "contactEmail"
      ? element?.href.replace(/^mailto:/, "")
      : key === "heroTitle"
        ? element?.innerText.trim()
        : element?.textContent.trim();
    return [key, value || ""];
  }));
}

function showStatus(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.add("visible");
  element.classList.toggle("error", isError);
}

function clearStatus(element) {
  if (!element) return;
  element.textContent = "";
  element.classList.remove("visible", "error");
}

function isAdmin(user) {
  return user?.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified;
}

const contentTargets = [
  ["brandName", "اسم البوابة", ".brand strong"],
  ["brandSubtitle", "وصف الشعار", ".brand small"],
  ["heroEyebrow", "عبارة مقدمة الصفحة", ".hero .eyebrow"],
  ["heroTitle", "العنوان الرئيسي", ".hero h1"],
  ["heroDescription", "وصف الصفحة الرئيسية", ".hero-grid > div:first-child > p"],
  ["heroArtLabel", "عبارة الرسم التوضيحي", ".art-label"],
  ["statOneTitle", "عنوان مجال العمل الأول", ".stats div:nth-child(1) b"],
  ["statOneText", "وصف مجال العمل الأول", ".stats div:nth-child(1) span"],
  ["statTwoTitle", "عنوان مجال العمل الثاني", ".stats div:nth-child(2) b"],
  ["statTwoText", "وصف مجال العمل الثاني", ".stats div:nth-child(2) span"],
  ["statThreeTitle", "عنوان مجال العمل الثالث", ".stats div:nth-child(3) b"],
  ["statThreeText", "وصف مجال العمل الثالث", ".stats div:nth-child(3) span"],
  ["aboutEyebrow", "عنوان قسم من نحن", "#about .eyebrow"],
  ["aboutTitle", "اسم الجمعية", "#about h2"],
  ["aboutText", "نبذة عن الجمعية", "#about .lead"],
  ["beliefText", "رسالة الجمعية", "#about .note p"],
  ["goalsEyebrow", "عبارة قسم الأهداف", "#goals .eyebrow"],
  ["goalsTitle", "عنوان الأهداف", "#goals h2"],
  ["goalOneTitle", "هدف: دعم الاستثمار", "#goals .card:nth-child(1) h3"],
  ["goalOneText", "وصف: دعم الاستثمار", "#goals .card:nth-child(1) p"],
  ["goalTwoTitle", "هدف: الاستدامة", "#goals .card:nth-child(2) h3"],
  ["goalTwoText", "وصف: الاستدامة", "#goals .card:nth-child(2) p"],
  ["goalThreeTitle", "هدف: تنمية المجتمع", "#goals .card:nth-child(3) h3"],
  ["goalThreeText", "وصف: تنمية المجتمع", "#goals .card:nth-child(3) p"],
  ["goalFourTitle", "هدف: التعاون المؤسسي", "#goals .card:nth-child(4) h3"],
  ["goalFourText", "وصف: التعاون المؤسسي", "#goals .card:nth-child(4) p"],
  ["areaEyebrow", "عبارة نطاق الاهتمام", "#area .eyebrow"],
  ["areaTitle", "عنوان نطاق الاهتمام", "#area h2"],
  ["areaText", "وصف نطاق الاهتمام", "#area .area-panel p:first-of-type"],
  ["areaLocation", "الموقع الجغرافي", "#area .area-panel .muted"],
  ["newsEyebrow", "عبارة الأخبار", "#news .eyebrow"],
  ["newsTitle", "عنوان الأخبار", "#news h2"],
  ["boardEyebrow", "عبارة مجلس الإدارة", "#board .eyebrow"],
  ["boardTitle", "عنوان مجلس الإدارة", "#board h2"],
  ["initiativeEyebrow", "عبارة المبادرات", "#initiatives .eyebrow"],
  ["initiativeTitle", "عنوان المبادرات", "#initiatives h2"],
  ["initiativeOneTitle", "المبادرة الأولى", "#initiatives .initiative:nth-child(2) h3"],
  ["initiativeOneText", "وصف المبادرة الأولى", "#initiatives .initiative:nth-child(2) p"],
  ["initiativeTwoTitle", "المبادرة الثانية", "#initiatives .initiative:nth-child(3) h3"],
  ["initiativeTwoText", "وصف المبادرة الثانية", "#initiatives .initiative:nth-child(3) p"],
  ["membershipEyebrow", "عبارة العضوية", "#membership .eyebrow"],
  ["membershipTitle", "عنوان العضوية", "#membership h2"],
  ["membershipText", "وصف طلب العضوية", "#membership .membership-intro > p"],
  ["contactEyebrow", "عبارة التواصل", "#contact .eyebrow"],
  ["contactTitle", "عنوان التواصل", "#contact h2"],
  ["contactText", "وصف التواصل", "#contact .contact-box p"],
  ["contactEmail", "بريد التواصل", "#contact a[href^='mailto:']"],
  ["footerName", "اسم الجمعية في التذييل", ".footer-inner strong"],
  ["footerLocation", "الموقع في التذييل", ".footer-inner div span"]
];

function makeEditor() {
  const editor = document.getElementById("contentEditor");
  if (!editor) return;
  editor.replaceChildren();
  for (const [key, label] of contentTargets) {
    const selector = contentTargets.find((item) => item[0] === key)?.[2];
    const source = document.querySelector(selector);
    if (!source) continue;
    const field = document.createElement("label");
    field.textContent = label;
    const input = document.createElement("textarea");
    input.name = key;
    input.rows = key.endsWith("Text") || key === "heroDescription" ? 3 : 2;
    input.value = key === "contactEmail"
      ? source.href.replace(/^mailto:/, "")
      : key === "heroTitle"
        ? source.innerText.trim()
        : source.textContent.trim();
    field.append(input);
    editor.append(field);
  }
}

function renderContent(data) {
  for (const [key, , selector] of contentTargets) {
    const element = document.querySelector(selector);
    if (!element || typeof data[key] !== "string") continue;
    if (key === "heroTitle") {
      element.replaceChildren(...data[key].split("\n").flatMap((line, index) =>
        index ? [document.createElement("br"), document.createTextNode(line)] : [document.createTextNode(line)]
      ));
    } else if (key === "contactEmail") {
      element.href = `mailto:${data[key]}`;
      element.textContent = "مراسلة الجمعية";
    } else {
      element.textContent = data[key];
    }
  }
}

async function loadSiteContent() {
  const contentDoc = await getDoc(doc(db, "siteContent", "main"));
  if (contentDoc.exists()) {
    renderContent(contentDoc.data());
    renderSiteImages(contentDoc.data());
  }
}

document.getElementById("siteImagesForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(siteImagesStatus);
  const form = event.currentTarget;
  const formData = new FormData(form);
  const updates = {};
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    await ensureSupabaseAdminSession();
    for (const [field, slot] of [["heroImage", "hero"], ["logoImage", "logo"]]) {
      const file = formData.get(field);
      if (!(file instanceof File) || !file.size) continue;
      const uploaded = await uploadPortalImage(`site/${slot}`, file);
      updates[`${slot}ImageUrl`] = uploaded.imageUrl;
      updates[`${slot}ImagePath`] = uploaded.imagePath;
    }
    if (!Object.keys(updates).length) {
      throw new Error("اختر صورة الواجهة أو الشعار أولًا.");
    }
    const currentContent = await getDoc(doc(db, "siteContent", "main"));
    const mergedContent = { ...(currentContent.data() || {}), ...updates };
    await setDoc(doc(db, "siteContent", "main"), {
      ...updates,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser.email
    }, { merge: true });
    renderSiteImages(mergedContent);
    form.reset();
    showStatus(siteImagesStatus, "تم تحديث الصور.");
  } catch (error) {
    showStatus(siteImagesStatus, `تعذر تحديث الصور: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});

document.getElementById("siteContentForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(contentStatus);
  const formData = new FormData(event.currentTarget);
  const content = Object.fromEntries(formData.entries());
  try {
    await setDoc(doc(db, "siteContent", "main"), {
      ...content,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser.email
    }, { merge: true });
    renderContent(content);
    showStatus(contentStatus, "تم حفظ محتوى البوابة.");
  } catch (error) {
    showStatus(contentStatus, `تعذر حفظ المحتوى: ${error.message}`, true);
  }
});

function safeText(tag, text, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text || "";
  return element;
}

function renderNews(snapshot, adminView = false) {
  const list = document.getElementById("adminNewsList");
  const featured = document.querySelector(".featured-news");
  const sideList = document.querySelector(".news-list");
  const ticker = document.querySelector(".ticker-track");
  const articles = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  const publishedArticles = articles.filter((item) => item.published === true);
  if (adminView) {
    list.replaceChildren();
    document.getElementById("newsCount").textContent = String(publishedArticles.length);
    for (const item of articles) {
      const row = document.createElement("div");
      row.className = "admin-news-row";
      row.append(safeText("strong", item.title), safeText("span", item.category || "خبر"));
      if (item.imagePath) {
        const link = document.createElement("button");
        link.type = "button";
        link.className = "text-button";
        link.textContent = "عرض الصورة";
        link.addEventListener("click", () => {
          if (item.imageUrl) window.open(item.imageUrl, "_blank", "noopener");
        });
        row.append(link);
      }
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "text-button";
      edit.textContent = "تعديل";
      edit.addEventListener("click", () => {
        const form = document.getElementById("newsForm");
        form.elements.newsId.value = item.id;
        form.elements.title.value = item.title;
        form.elements.summary.value = item.summary;
        form.elements.category.value = item.category;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        form.elements.title.focus();
      });
      row.append(edit);
      if (item.published) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button danger-text";
        remove.textContent = "إخفاء الخبر";
        remove.addEventListener("click", async () => {
          try {
            await updateDoc(doc(db, "news", item.id), { published: false });
          } catch (error) {
            showStatus(newsStatus, `تعذر إخفاء الخبر: ${error.message}`, true);
          }
        });
        row.append(remove);
      } else {
        row.append(safeText("span", "مخفي"));
      }
      list.append(row);
    }
  }
  if (!publishedArticles.length) {
    featured.querySelector(".news-category").textContent = "أخبار الجمعية";
    featured.querySelector("h3").textContent = "لا توجد أخبار منشورة حاليًا";
    featured.querySelector("p").textContent = "تابعوا هذه الصفحة للاطلاع على آخر المستجدات.";
    sideList.replaceChildren();
    ticker.replaceChildren(safeText("span", "تابعوا أخبار الجمعية قريبًا"));
    return;
  }
  const [first, ...others] = publishedArticles;
  featured.querySelector(".news-category").textContent = first.category || "أخبار الجمعية";
  featured.querySelector("h3").textContent = first.title;
  featured.querySelector("p").textContent = first.summary;
  featured.querySelector("time").textContent = first.createdAt?.toDate?.().toLocaleDateString("ar-EG") || "خبر جديد";
  if (first.imageUrl) {
    const image = document.createElement("img");
    image.src = first.imageUrl;
    image.alt = first.title;
    image.className = "news-cover";
    const cover = featured.querySelector(".news-image");
    cover.replaceChildren(image);
  }
  sideList.replaceChildren();
  for (const item of others.slice(0, 3)) {
    const article = document.createElement("article");
    article.append(safeText("span", item.category || "خبر", "news-date"));
    const body = document.createElement("div");
    body.append(safeText("h3", item.title), safeText("p", item.summary));
    article.append(body);
    sideList.append(article);
  }
  const tickerItems = [first, ...others].slice(0, 4);
  ticker.replaceChildren(...tickerItems.flatMap((item, index) => {
    const span = safeText("span", item.title);
    return index ? [document.createTextNode(" • "), span] : [span];
  }));
}

function renderApplications(snapshot) {
  const tbody = document.getElementById("applicationsTableBody");
  const applications = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  document.getElementById("applicationCount").textContent = String(applications.length);
  document.getElementById("pendingCount").textContent =
    String(applications.filter((application) => application.status === "pending").length);
  tbody.replaceChildren();
  if (!applications.length) {
    const row = tbody.insertRow();
    row.insertCell().colSpan = 6;
    row.cells[0].textContent = "لا توجد طلبات عضوية حتى الآن.";
    return;
  }
  for (const application of applications) {
    const row = tbody.insertRow();
    row.insertCell().textContent = `#${application.id.slice(0, 8)}`;
    row.insertCell().textContent = application.name;
    row.insertCell().textContent = application.organization;
    const filesCell = row.insertCell();
    for (const [label, path] of Object.entries(application.attachments || {})) {
      const fileButton = document.createElement("button");
      fileButton.type = "button";
      fileButton.className = "text-button";
      fileButton.textContent = label;
      fileButton.addEventListener("click", async () => {
        try {
          window.open(await getDownloadURL(ref(storage, path)), "_blank", "noopener");
        } catch (error) {
          showStatus(adminStatus, `تعذر فتح المستند: ${error.message}`, true);
        }
      });
      filesCell.append(fileButton, document.createElement("br"));
    }
    const statusCell = row.insertCell();
    const badge = safeText("span", application.status === "approved" ? "مقبول" :
      application.status === "rejected" ? "مرفوض" : "قيد المراجعة", "status-pill");
    if (application.status === "approved") badge.classList.add("approved");
    statusCell.append(badge);
    const actions = row.insertCell();
    if (application.status === "pending") {
      for (const [status, label] of [["approved", "اعتماد"], ["rejected", "رفض"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "text-button";
        button.textContent = label;
        button.addEventListener("click", () => reviewApplication(application, status));
        actions.append(button);
      }
    } else {
      actions.textContent = "—";
    }
  }
}

function renderBoard(snapshot, adminView = false) {
  const grid = document.getElementById("boardGrid");
  const members = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
  const activeMembers = members.filter((member) => member.active === true);
  grid.replaceChildren();
  if (!activeMembers.length) {
    grid.append(safeText("p", "سيتم الإعلان عن أعضاء مجلس الإدارة قريبًا.", "board-empty"));
  }
  for (const member of activeMembers) {
    const card = document.createElement("article");
    card.className = "board-card";
    if (member.photoUrl) {
      const image = document.createElement("img");
      image.src = member.photoUrl;
      image.alt = `صورة ${member.name}`;
      image.loading = "lazy";
      card.append(image);
    } else {
      card.append(safeText("div", member.name?.trim().charAt(0) || "غ", "board-avatar"));
    }
    const details = document.createElement("div");
    details.append(
      safeText("h3", member.name),
      safeText("strong", member.role, "board-role"),
      safeText("p", member.bio)
    );
    card.append(details);
    grid.append(card);
  }
  if (!adminView) return;

  const adminList = document.getElementById("adminBoardList");
  adminList.replaceChildren();
  for (const member of members) {
    const row = document.createElement("div");
    row.className = "admin-news-row";
    row.append(safeText("strong", member.name), safeText("span", member.role));
    if (member.photoUrl) {
      const image = document.createElement("img");
      image.src = member.photoUrl;
      image.alt = "";
      image.className = "admin-board-thumb";
      row.append(image);
    }
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "text-button";
    edit.textContent = "تعديل";
    edit.addEventListener("click", () => {
      const form = document.getElementById("boardForm");
      form.elements.memberId.value = member.id;
      form.elements.name.value = member.name;
      form.elements.role.value = member.role;
      form.elements.bio.value = member.bio || "";
      form.elements.sortOrder.value = String(member.sortOrder ?? 10);
      form.scrollIntoView({ behavior: "smooth", block: "center" });
      form.elements.name.focus();
    });
    row.append(edit);
    const visibility = document.createElement("button");
    visibility.type = "button";
    visibility.className = "text-button";
    visibility.textContent = member.active ? "إخفاء" : "إظهار";
    visibility.addEventListener("click", async () => {
      try {
        await updateDoc(doc(db, "boardMembers", member.id), {
          active: !member.active,
          updatedAt: serverTimestamp(),
          updatedBy: auth.currentUser.email
        });
      } catch (error) {
        showStatus(boardStatus, `تعذر تحديث ظهور العضو: ${error.message}`, true);
      }
    });
    row.append(visibility);
    adminList.append(row);
  }
}

async function reviewApplication(application, status) {
  try {
    await updateDoc(doc(db, "membershipApplications", application.id), {
      status,
      reviewedAt: serverTimestamp(),
      reviewedBy: auth.currentUser.email
    });
    if (status === "approved") {
      const actionSettings = {
        url: `${window.location.origin}${window.location.pathname}?member-signin=1`,
        handleCodeInApp: true
      };
      try {
        await sendSignInLinkToEmail(auth, application.email, actionSettings);
        showStatus(adminStatus, "تم اعتماد الطلب وإرسال رابط إنشاء حساب العضوية إلى البريد المسجل.");
      } catch (error) {
        showStatus(adminStatus, `تم اعتماد الطلب، لكن تعذر إرسال رابط الدخول: ${error.message}`, true);
      }
    } else {
      showStatus(adminStatus, "تم تحديث حالة طلب العضوية.");
    }
  } catch (error) {
    showStatus(adminStatus, `تعذر تحديث الطلب: ${error.message}`, true);
  }
}

document.getElementById("newsForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(newsStatus);
  const form = event.currentTarget;
  const formData = new FormData(form);
  const image = formData.get("image");
  const newsId = String(formData.get("newsId") || "");
  try {
    const newsRef = newsId ? doc(db, "news", newsId) : doc(collection(db, "news"));
    let imagePath = "";
    let imageUrl = "";
    if (image instanceof File && image.size) {
      await ensureSupabaseAdminSession();
      const uploaded = await uploadPortalImage(`news/${newsRef.id}/cover`, image);
      imagePath = uploaded.imagePath;
      imageUrl = uploaded.imageUrl;
    }
    const newsData = {
      title: String(formData.get("title")).trim(),
      summary: String(formData.get("summary")).trim(),
      category: String(formData.get("category")).trim(),
      published: true,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser.email
    };
    if (imagePath) Object.assign(newsData, { imagePath, imageUrl });
    if (!newsId) Object.assign(newsData, {
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser.email
    });
    await setDoc(newsRef, newsData, { merge: newsId !== "" });
    form.reset();
    showStatus(newsStatus, newsId ? "تم تحديث الخبر." : "تم نشر الخبر.");
  } catch (error) {
    showStatus(newsStatus, `تعذر نشر الخبر: ${error.message}`, true);
  }
});

document.getElementById("boardForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(boardStatus);
  const form = event.currentTarget;
  const formData = new FormData(form);
  const memberId = String(formData.get("memberId") || "");
  const photo = formData.get("photo");
  try {
    const memberRef = memberId
      ? doc(db, "boardMembers", memberId)
      : doc(collection(db, "boardMembers"));
    const memberData = {
      name: String(formData.get("name")).trim(),
      role: String(formData.get("role")).trim(),
      bio: String(formData.get("bio")).trim(),
      sortOrder: Number(formData.get("sortOrder")),
      active: true,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser.email
    };
    if (photo instanceof File && photo.size) {
      await ensureSupabaseAdminSession();
      const uploaded = await uploadPortalImage(`boardMembers/${memberRef.id}/portrait`, photo);
      memberData.photoPath = uploaded.imagePath;
      memberData.photoUrl = uploaded.imageUrl;
    }
    if (!memberId) {
      memberData.createdAt = serverTimestamp();
      memberData.createdBy = auth.currentUser.email;
    }
    await setDoc(memberRef, memberData, { merge: Boolean(memberId) });
    form.reset();
    showStatus(boardStatus, memberId ? "تم تحديث بيانات عضو المجلس." : "تمت إضافة عضو المجلس.");
  } catch (error) {
    showStatus(boardStatus, `تعذر حفظ بيانات عضو المجلس: ${error.message}`, true);
  }
});

membershipForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(membershipStatus);
  if (!PRIVATE_MEMBER_DOCUMENTS_ENABLED) {
    showStatus(
      membershipStatus,
      "رفع مستندات العضوية الشخصية متوقف مؤقتًا لحماية خصوصيتك، إلى أن يُجهّز مخزن خاص آمن.",
      true
    );
    return;
  }
  if (!appCheckReady) {
    showStatus(membershipStatus, "يلزم أولًا إعداد مفتاح حماية App Check في Firebase قبل استقبال الطلبات والملفات.", true);
    return;
  }
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const formData = new FormData(form);
  const fields = ["nationalId", "businessRecord", "activityProof", "signedApplication", "personalPhoto"];
  const files = Object.fromEntries(fields.map((field) => [field, formData.get(field)]));
  const optionalPhoto = formData.get("activityPhoto");
  if (optionalPhoto instanceof File && optionalPhoto.size) files.activityPhoto = optionalPhoto;
  for (const [name, file] of Object.entries(files)) {
    if (!(file instanceof File) || file.size === 0) {
      showStatus(membershipStatus, "يرجى اختيار جميع المستندات والصورة الشخصية المطلوبة.", true);
      return;
    }
    if (file.size > MAX_FILE_SIZE || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
      showStatus(membershipStatus, `الملف ${name} يجب أن يكون PDF أو JPG أو PNG وألا يتجاوز 8 ميجابايت.`, true);
      return;
    }
  }
  const applicationRef = doc(collection(db, "membershipApplications"));
  const attachments = {};
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    for (const [field, file] of Object.entries(files)) {
      const path = `membershipApplications/${applicationRef.id}/${field}`;
      await uploadBytes(ref(storage, path), file, { contentType: file.type });
      attachments[field] = path;
    }
    await setDoc(applicationRef, {
      name: String(formData.get("name")).trim(),
      organization: String(formData.get("organization")).trim(),
      phone: String(formData.get("phone")).trim(),
      email: String(formData.get("email")).trim().toLowerCase(),
      activity: String(formData.get("activity")).trim(),
      message: String(formData.get("message")).trim(),
      membershipType: String(formData.get("membershipType")).trim(),
      attachments,
      status: "pending",
      consent: true,
      createdAt: serverTimestamp()
    });
    if (membershipForm) membershipForm.dataset.firebaseReady = "true";
    form.reset();
    showStatus(membershipStatus, "تم استلام طلب العضوية والمستندات. ستتواصل الجمعية معك بعد المراجعة.");
  } catch (error) {
    showStatus(membershipStatus, `تعذر إرسال الطلب: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
});

adminLoginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearStatus(adminStatus);
  const formData = new FormData(event.currentTarget);
  const email = String(formData.get("email")).trim().toLowerCase();
  if (email !== ADMIN_EMAIL) {
    showStatus(adminStatus, "هذا البريد غير مخوّل كأدمن.", true);
    return;
  }
  try {
    await signInWithEmailAndPassword(auth, email, String(formData.get("password")));
  } catch (error) {
    showStatus(adminStatus, `تعذر تسجيل الدخول: ${error.message}`, true);
  }
});

document.getElementById("adminResetPassword")?.addEventListener("click", async () => {
  try {
    await sendPasswordResetEmail(auth, ADMIN_EMAIL);
    showStatus(adminStatus, "أُرسل رابط إعادة تعيين كلمة المرور إلى بريد الأدمن.");
  } catch (error) {
    showStatus(adminStatus, `تعذر إرسال رابط الاستعادة: ${error.message}`, true);
  }
});

document.getElementById("adminSignOut")?.addEventListener("click", () => signOut(auth));
document.getElementById("memberSignOut")?.addEventListener("click", () => signOut(auth));

document.getElementById("memberLoginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const email = String(new FormData(form).get("email")).trim().toLowerCase();
  try {
    await sendSignInLinkToEmail(auth, email, {
      url: `${window.location.origin}${window.location.pathname}?member-signin=1`,
      handleCodeInApp: true
    });
    localStorage.setItem("memberSignInEmail", email);
    showStatus(document.getElementById("memberStatus"), "أرسلنا رابط دخول آمن إلى بريدك الإلكتروني.");
  } catch (error) {
    showStatus(document.getElementById("memberStatus"), `تعذر إرسال رابط الدخول: ${error.message}`, true);
  }
});

async function finishMemberSignIn() {
  if (!isSignInWithEmailLink(auth, window.location.href)) return;
  const email = localStorage.getItem("memberSignInEmail") || window.prompt("أدخل البريد الإلكتروني الذي استلم رابط العضوية:");
  if (!email) return;
  try {
    await signInWithEmailLink(auth, email, window.location.href);
    localStorage.removeItem("memberSignInEmail");
    window.history.replaceState({}, document.title, window.location.pathname);
  } catch (error) {
    showStatus(adminStatus, `تعذر تفعيل حساب العضوية: ${error.message}`, true);
  }
}

await finishMemberSignIn();

onAuthStateChanged(auth, async (user) => {
  adminLoginForm.hidden = Boolean(isAdmin(user) || (user && user.email !== ADMIN_EMAIL));
  adminDashboard.hidden = !isAdmin(user);
  const memberDashboard = document.getElementById("memberDashboard");
  const memberLoginForm = document.getElementById("memberLoginForm");
  if (memberLoginForm) memberLoginForm.hidden = Boolean(user);
  if (!user || !isAdmin(user)) {
    unsubscribeAdminApplications?.();
    unsubscribeAdminNews?.();
    unsubscribeAdminBoard?.();
    unsubscribeAdminApplications = undefined;
    unsubscribeAdminNews = undefined;
    unsubscribeAdminBoard = undefined;
    if (memberDashboard) memberDashboard.hidden = Boolean(user && isAdmin(user));
    if (user && !isAdmin(user) && memberDashboard) {
      try {
        const approved = await getDocs(query(
          collection(db, "membershipApplications"),
          where("email", "==", user.email),
          where("status", "==", "approved")
        ));
        const details = document.getElementById("memberDetails");
        details.replaceChildren();
        if (!approved.empty) {
          for (const application of approved.docs) {
            details.append(
              safeText("h3", application.data().organization || application.data().name),
              safeText("p", `نوع العضوية: ${application.data().membershipType}`)
            );
          }
        } else {
          details.append(safeText("p", "لا توجد عضوية معتمدة مرتبطة بهذا الحساب."));
        }
      } catch (error) {
        showStatus(document.getElementById("memberStatus"), `تعذر تحميل بيانات العضوية: ${error.message}`, true);
      }
    }
    return;
  }
  if (memberDashboard) memberDashboard.hidden = true;
  try {
    await ensureSupabaseAdminSession();
  } catch (error) {
    showStatus(newsStatus, `تعذر تفعيل صلاحية رفع الصور: ${error.message}`, true);
  }
  makeEditor();
  try {
    const contentDoc = await getDoc(doc(db, "siteContent", "main"));
    if (contentDoc.exists()) {
      const content = contentDoc.data();
      renderContent(content);
      renderSiteImages(content);
      for (const [key] of contentTargets) {
        const field = document.querySelector(`#contentEditor [name="${key}"]`);
        if (field && typeof content[key] === "string") field.value = content[key];
      }
    } else {
        const initialContent = getCurrentPageContent();
      await setDoc(doc(db, "siteContent", "main"), initialContent);
    }
    if (!unsubscribeAdminApplications) {
      unsubscribeAdminApplications = onSnapshot(
        query(collection(db, "membershipApplications"), orderBy("createdAt", "desc")),
        renderApplications,
        (error) => showStatus(adminStatus, `تعذر تحميل طلبات العضوية: ${error.message}`, true)
      );
    }
    if (!unsubscribeAdminNews) {
      unsubscribeAdminNews = onSnapshot(
        query(collection(db, "news"), orderBy("createdAt", "desc")),
        (snapshot) => renderNews(snapshot, true),
        (error) => showStatus(newsStatus, `تعذر تحميل الأخبار: ${error.message}`, true)
      );
    }
    if (!unsubscribeAdminBoard) {
      unsubscribeAdminBoard = onSnapshot(
        query(collection(db, "boardMembers"), orderBy("sortOrder", "asc")),
        (snapshot) => renderBoard(snapshot, true),
        (error) => showStatus(boardStatus, `تعذر تحميل بيانات مجلس الإدارة: ${error.message}`, true)
      );
    }
  } catch (error) {
    showStatus(adminStatus, `تعذر تحميل لوحة الإدارة: ${error.message}`, true);
  }
});

loadSiteContent().catch((error) => {
  if (error.code !== "permission-denied") {
    console.error("Could not load public site content", error);
  }
});

onSnapshot(query(
  collection(db, "news"),
  where("published", "==", true),
  orderBy("createdAt", "desc")
), renderNews, (error) => {
  if (error.code !== "permission-denied") {
    console.error("Could not load published news", error);
  }
});

onSnapshot(query(
  collection(db, "boardMembers"),
  where("active", "==", true),
  orderBy("sortOrder", "asc")
), renderBoard, (error) => {
  if (error.code !== "permission-denied") {
    console.error("Could not load board members", error);
  }
});
