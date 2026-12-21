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
