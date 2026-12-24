// GitHub Pages çıktısı: hesap özellikleri olmadan, yalnızca cihazda çalışan "out" klasörü.
import { execSync } from "node:child_process";

execSync("npm run build", { stdio: "inherit", env: { ...process.env, STATIC_EXPORT: "1" } });
