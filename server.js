const express = require("express");
const multer = require("multer");
const AdmZip = require("adm-zip");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const SITES = path.join(__dirname, "sites");
const MAX_SIZE = 50 * 1024 * 1024;

fs.mkdirSync(SITES, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(express.static(path.join(__dirname, "public")));
app.use("/sites", express.static(SITES));

// Upload + Deploy + Live URL
app.post("/api/upload", upload.single("website"), (req, res) => {
  let folder;
  try {
    if (!req.file || !req.file.originalname.toLowerCase().endsWith(".zip")) {
      return res.status(400).json({ error: "Please select a ZIP file" });
    }

    const entries = new AdmZip(req.file.buffer)
      .getEntries()
      .filter(e => !e.isDirectory && !e.entryName.startsWith("__MACOSX"));

    const index = entries
      .filter(e => path.posix.basename(e.entryName) === "index.html")
      .sort((a, b) => a.entryName.length - b.entryName.length)[0];

    if (!index) {
      return res.status(400).json({ error: "index.html not found in ZIP" });
    }

    const root = index.entryName.slice(0, -"index.html".length);
    const files = entries.filter(e => e.entryName.startsWith(root));
    const total = files.reduce((sum, e) => sum + e.header.size, 0);

    if (total > MAX_SIZE) {
      return res.status(400).json({ error: "Website is too large (max 50 MB)" });
    }

    const id = crypto.randomBytes(4).toString("hex");
    folder = path.join(SITES, id);

    for (const entry of files) {
      const target = path.join(folder, entry.entryName.slice(root.length));
      if (!target.startsWith(folder + path.sep)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, entry.getData());
    }

    const site = {
      id,
      name: req.file.originalname.replace(/\.zip$/i, ""),
      url: `/sites/${id}/`,
      createdAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(folder, ".meta.json"), JSON.stringify(site));
    res.json(site);
  } catch (err) {
    console.error(err);
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
    res.status(500).json({ error: "Upload failed. Check your ZIP file" });
  }
});

// Dashboard: list websites
app.get("/api/sites", (req, res) => {
  const sites = fs.readdirSync(SITES)
    .map(id => path.join(SITES, id, ".meta.json"))
    .filter(file => fs.existsSync(file))
    .map(file => JSON.parse(fs.readFileSync(file, "utf8")));
  res.json(sites);
});

// Manage: delete website
app.delete("/api/sites/:id", (req, res) => {
  if (!/^[a-f0-9]{8}$/.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid ID" });
  }
  fs.rmSync(path.join(SITES, req.params.id), { recursive: true, force: true });
  res.json({ success: true });
});

// File size error
app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

app.listen(PORT, () => {
  console.log(`CloudWebsiteHost running on port ${PORT}`);
});
