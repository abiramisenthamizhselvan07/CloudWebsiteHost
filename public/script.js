const form = document.getElementById("uploadForm");
const message = document.getElementById("message");
const siteList = document.getElementById("siteList");

async function loadSites() {
  try {
    const res = await fetch("/api/sites");
    const sites = await res.json();
    siteList.innerHTML = "";

    if (sites.length === 0) {
      siteList.textContent = "No websites hosted yet.";
      return;
    }

    sites.forEach(site => {
      const card = document.createElement("div");
      card.className = "card";

      const title = document.createElement("h3");
      title.textContent = site.name;

      const link = document.createElement("a");
      link.href = site.url;
      link.target = "_blank";
      link.textContent = location.origin + site.url;

      const button = document.createElement("button");
      button.className = "btn danger";
      button.textContent = "Delete";
      button.onclick = () => deleteSite(site.id);

      card.append(title, link, button);
      siteList.appendChild(card);
    });
  } catch (error) {
    siteList.textContent = "Could not load websites.";
  }
}

async function deleteSite(id) {
  if (!confirm("Delete this website?")) return;
  await fetch(`/api/sites/${id}`, { method: "DELETE" });
  loadSites();
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "Uploading...";

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      body: new FormData(form)
    });
    const data = await res.json();

    if (!res.ok) {
      message.textContent = "❌ " + data.error;
      return;
    }

    message.textContent = "✅ Website deployed! Live URL: " + location.origin + data.url;
    form.reset();
    loadSites();
  } catch (error) {
    message.textContent = "❌ Something went wrong. Try again.";
  }
});

loadSites();
