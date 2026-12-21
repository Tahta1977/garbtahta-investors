const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("navLinks");
const year = document.getElementById("year");

if (menuBtn && nav) {
  menuBtn.addEventListener("click", () => {
    const opened = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(opened));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
  });
}

if (year) {
  year.textContent = new Date().getFullYear();
}

const membershipModal = document.getElementById("membershipModal");
const membershipClose = document.querySelector(".membership-close");
const membershipOpenButtons = document.querySelectorAll(".membership-open");

membershipForm?.addEventListener("submit", (event) => {
  if (membershipForm.dataset.firebaseReady === "true") return;
  event.preventDefault();
  if (membershipStatus) {
    membershipStatus.textContent =
      "تعذر الاتصال بخدمة العضوية. لم يتم إرسال البيانات أو المستندات؛ يرجى المحاولة لاحقًا.";
    membershipStatus.classList.add("visible", "error");
  }
});

function openMembershipModal() {
  if (!membershipModal) return;
  membershipModal.classList.add("open");
  membershipModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  membershipModal.querySelector("input")?.focus();
}

function closeMembershipModal() {
  if (!membershipModal) return;
  membershipModal.classList.remove("open");
  membershipModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

membershipOpenButtons.forEach((button) => {
  button.addEventListener("click", openMembershipModal);
});

membershipClose?.addEventListener("click", closeMembershipModal);

membershipModal?.addEventListener("click", (event) => {
  if (event.target === membershipModal) closeMembershipModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMembershipModal();
});
