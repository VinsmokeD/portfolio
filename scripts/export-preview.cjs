const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "..");
const { build } = require("esbuild");
const { createRequire } = require("node:module");
const webRequire = createRequire(path.join(root, "apps/web/package.json"));
const dependencyLicense = (n) => {
  let base = path.dirname(webRequire.resolve(n));
  while (base !== path.dirname(base)) {
    if (fs.existsSync(path.join(base, "LICENSE"))) return fs.readFileSync(path.join(base, "LICENSE"), "utf8");
    if (fs.existsSync(path.join(base, "package.json"))) break;
    base = path.dirname(base);
  }
  throw Error(`Missing license for ${n}`);
};
const file = (...p) => fs.readFileSync(path.join(root, ...p));
const text = (...p) => file(...p).toString("utf8");
const uri = (p, mime) => `data:${mime};base64,${file("apps/web/dist", p).toString("base64")}`;
(async () => {
  const dist = text("apps/web/dist/index.html");
  const css = [...dist.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
    .map((m) => text("apps/web/dist", m[1]))
    .join("\n")
    .replace(/@font-face\{[^}]+\}/g, (block) =>
      block.includes("-latin-") && !block.includes("-latin-ext-")
        ? block.replace(/,url\([^)]*\.woff\)format\("woff"\)/g, "")
        : "",
    )
    .replace(
      /url\((\/_astro\/[\w.-]+\.woff2?)\)/g,
      (_, p) => `url("${uri(p, p.endsWith(".woff2") ? "font/woff2" : "font/woff")}")`,
    )
    .replace(/url\((\/meadow(?:-phone)?\.webp)\)/g, (_, p) => `url("${uri(p, "image/webp")}")`);
  if (/url\(\/|url\("\//.test(css)) throw new Error("Unbundled CSS assets");
  const scene = await build({
    absWorkingDir: root,
    entryPoints: ["apps/web/src/legacy/scene.js"],
    bundle: true,
    minify: true,
    platform: "browser",
    format: "iife",
    target: "es2022",
    write: false,
    legalComments: "inline",
  });
  const pdf = uri("cv.pdf", "application/pdf");
  const body = text("apps/web/src/legacy/body.html")
    .replace('src="/signature.svg"', `src="${uri("signature.svg", "image/svg+xml")}"`)
    .replaceAll('href="/cv.pdf"', `href="${pdf}"`);
  const content = text("apps/web/src/legacy/content.js")
    .replace("location.protocol==='file:'", "true")
    .replace(
      /const buildPdf=async[\s\S]*?(?=window.savePdf=)/,
      () =>
        "const buildPdf=async()=>new Blob([Uint8Array.from(atob('" +
        pdf.split(",")[1] +
        "'),c=>c.charCodeAt(0))],{type:'application/pdf'});\n",
    );
  if (/import\('jspdf'\)/.test(content)) throw new Error("Unexpected loader");
  const downloads =
    "window.claude={use:async name=>{if(name==='downloads')return{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}};if(name==='tts'&&'speechSynthesis' in window)return{speak:async t=>{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t))}};return null;}};";
  const licenses = [
    "three",
    "@fontsource/instrument-sans",
    "@fontsource/instrument-serif",
    "@fontsource/jetbrains-mono",
  ]
    .map((n) => `${n}\n${dependencyLicense(n)}`)
    .join("\n\n")
    .replaceAll("--", "—");
  const script = (s) => `<script>${s.replace(/<\/script/gi, "<\\/script")}</script>`;
  const ids = ["parallax", "supernova", "owasp", "tfaddal", "cdr"];
  const profiles = ["profile", "ar", "privacy", "ar/privacy", ...ids.flatMap((id) => [`work/${id}`, `ar/work/${id}`])];
  const extraCss =
    "dialog#reader{position:fixed;inset:0;max-height:none;max-width:none;margin:0;padding:0;width:100%;height:100dvh;overflow:auto;overscroll-behavior:contain;border:0;color:#eff3ff;background:#06090e}body:has(#reader[open]){overflow:hidden}";
  const pageCss = text(
    "apps/web/dist",
    text("apps/web/dist/profile/index.html").match(/href="(\/_astro\/pages\.[^"]+\.css)"/)[1],
  ).replaceAll("body{", ":host{");
  const documentParts = profiles
    .map((label) => {
      const page = text(`apps/web/dist/${label}/index.html`);
      const markup = page
        .match(/<body[^>]*>([\s\S]+?)<\/body>/)[1]
        .replaceAll('src="/icons/favicon.svg"', `src="${uri("icons/favicon.svg", "image/svg+xml")}"`)
        .replaceAll('href="/cv.pdf"', 'href="#download"')
        .replaceAll('href="/"', 'href="#return"')
        .replaceAll('href="/ar/privacy/"', 'href="#reader-ar-privacy"')
        .replace(
          "<h1>الخصوصية</h1>",
          "<h1>الخصوصية</h1><p><strong>نسخة محلية</strong> تعمل هذه النسخة دون الاتصال بخدمات الموقع. يخصّ الشرح أدناه النسخة المنشورة على الإنترنت.</p>",
        )
        .replace(/href="\/(profile|ar|privacy)\/"/g, 'href="#reader-$1"')
        .replace(/href="\/(ar\/)?work\/([a-z0-9]+)\/"/g, (_, ar, id) => `href="#reader-${ar ? "ar-" : ""}work-${id}"`)
        .replace(/href="\/\?project=([a-z0-9]+)#work"/g, 'href="#case-$1"')
        .replace(
          "<h1>Privacy</h1>",
          "<h1>Privacy</h1><p><strong>Offline preview</strong> · This file uses local answers. No request to a live API is made. The explanation below covers the hosted website.</p>",
        );
      const ar = label === "ar" || label.startsWith("ar/");
      if (/(?:href|src)="\//.test(markup)) throw new Error(`Unbundled link in ${label}`);
      return (
        '<template id="tpl-' +
        label.replaceAll("/", "-") +
        '"><div dir="' +
        (ar ? "rtl" : "ltr") +
        '" lang="' +
        (ar ? "ar" : "en") +
        '">' +
        markup +
        "</div></template>"
      );
    })
    .join("");
  const extra =
    '<dialog id="reader" aria-label="Portfolio"><div id="paperHost"></div></dialog><template id="pageTheme"><style>' +
    pageCss +
    "</style></template>" +
    documentParts;
  const localNav =
    "(" +
    (() => {
      const reader = document.getElementById("reader");
      const content = document.getElementById("paperHost").attachShadow({ mode: "open" });
      function show(label) {
        const source = document.getElementById(`tpl-${label}`);
        if (!source) return;
        content.replaceChildren(
          document.getElementById("pageTheme").content.cloneNode(true),
          source.content.cloneNode(true),
        );
        if (!reader.open) reader.showModal();
        reader.scrollTop = 0;
        content.querySelector("a").focus({ preventScroll: true });
        reader.setAttribute("aria-label", content.querySelector("h1").textContent);
      }
      const labels = [
        ["profile", "Text version"],
        ["ar", "العربية"],
        ["privacy", "Privacy"],
      ];
      const nav = document.createElement("nav");
      nav.className = "siteLinks";
      nav.setAttribute("aria-label", "Other pages");
      document.querySelector("#contact .foot").after(nav);
      for (const [key, title] of labels) {
        const a = document.createElement("a");
        a.textContent = title;
        a.href = `#reader-${key}`;
        if (key === "ar") a.lang = "ar";
        nav.append(a);
        document.getElementById("mobileMenu").append(a.cloneNode(true));
        if (key === "privacy") document.querySelector("#ask header > div").append(a.cloneNode(true));
      }
      document.addEventListener("click", (e) => {
        const a = e.composedPath().find((n) => n.tagName === "A");
        if (!a) return;
        const action = a.getAttribute("href") || "";
        if (action.startsWith("#reader-")) {
          e.preventDefault();
          show(action.slice(8));
        } else if (action === "#return") {
          e.preventDefault();
          reader.close();
        } else if (action === "#download") {
          e.preventDefault();
          window.savePdf(null);
        } else if (action.startsWith("#case-")) {
          const idx = ["parallax", "supernova", "owasp", "tfaddal", "cdr"].indexOf(action.slice(6));
          e.preventDefault();
          reader.close();
          if (idx >= 0) window.openCase(idx);
        }
      });
    }).toString() +
    ")();";
  const html =
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#05070d"><title>Mahmoud Allabadi | Offensive security and detection engineering</title><link rel="icon" href="' +
    uri("icons/favicon.svg", "image/svg+xml") +
    '"><style>' +
    css +
    extraCss +
    "</style></head><body>" +
    body +
    extra +
    script(downloads) +
    script(content) +
    script(scene.outputFiles[0].text) +
    script(localNav) +
    "</body></html>\n<!--\n" +
    licenses +
    "\n-->\n";
  const dest = path.join(root, "design/preview/Mahmoud-Allabadi-Portfolio-v16.html");
  const { createHash } = require("node:crypto");
  const hashes = (tag) =>
    [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "gi"))].map(
      (m) => `'sha256-${createHash("sha256").update(m[1].replace(/\r\n?/g, "\n")).digest("base64")}'`,
    );
  const csp =
    "default-src 'none'; base-uri 'none'; object-src 'none'; connect-src 'none'; form-action 'none'; script-src " +
    hashes("script").join(" ") +
    "; style-src " +
    hashes("style").join(" ") +
    "; img-src data: blob:; font-src data:; media-src blob:";
  const secured = html.replace(
    '<meta charset="utf-8">',
    `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">`,
  );
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, secured);
  console.log("Standalone size:", fs.statSync(dest).size);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
