module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    { name: "domain-is-pure", severity: "error", from: { path: "^packages/domain/src" }, to: { path: "^(apps|packages/(?!domain))" } },
    { name: "packages-not-apps", severity: "error", from: { path: "^packages" }, to: { path: "^apps" } },
    { name: "web-not-api", severity: "error", from: { path: "^apps/web" }, to: { path: "^apps/api" } },
    { name: "web-not-cms", severity: "error", from: { path: "^apps/web" }, to: { path: "^apps/cms" } },
    { name: "cms-stands-alone", severity: "error", from: { path: "^apps/cms" }, to: { path: "^apps/(api|web)" } },
    /** Tabel dan grafiknya berat, jadi hanya CMS yang memuatnya. */
    { name: "dashboard-cms-only", severity: "error", from: { path: "^(apps/web|packages/(?!ui/src/dashboard))" }, to: { path: "^packages/ui/src/dashboard" } },
    { name: "vendor-behind-wrappers", severity: "error", from: { pathNot: "^packages/ui/src/dashboard" }, to: { path: "^packages/ui/src/dashboard/vendor" } },
    /** Isi awal katalog hanya cadangan di server; peramban memuat katalog yang terbit. */
    { name: "seed-server-only", severity: "error", from: { path: "^apps/(web|cms)", pathNot: "^apps/web/src/lib/catalog\\.ts$" }, to: { path: "^packages/catalog/src/seed" } },
    { name: "module-public-entry", severity: "error", from: { path: "^apps/api/src/modules/([^/]+)/" }, to: { path: "^apps/api/src/modules/([^/]+)/(?!index\\.ts$)", pathNot: "^apps/api/src/modules/$1/" } },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(\\.next|test)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "apps/web/tsconfig.json" },
    /** Tanpa ini `@rent/...` tidak dikenali, dan aturan antar paket tidak pernah berlaku. */
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default", "types"] },
  },
}
