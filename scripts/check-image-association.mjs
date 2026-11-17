/**
 * 镜像 ↔ 容器「关联」精确判定门禁（v1.53.11）。
 *
 * 覆盖：
 *   ① 真实执行 src/image-association.ts（esbuild data URL）：
 *      - 用户场景：容器跑新 digest，升级前旧 tag 不命中、升级后新 tag 命中；
 *      - digest 前缀/sha256: 剥离/短 id、名称精确兜底、registry/library 前缀规范化、空 tag 补 latest、
 *        悬空镜像、有 imageId 时名称不得越权；
 *   ② 源码接线：App.tsx 调用 containerMatchesImage、移除旧 includes 模糊匹配；
 *   ③ 进程级负向自检（1 类注入：恢复 includes 模糊匹配 → 子进程 exit 1 → 还原字节级一致）。
 *
 * 运行：node scripts/check-image-association.mjs （已接入 npm run test:imageassoc + test:gates）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.IMAGE_ASSOC_GATE_NEGATIVE_CHILD === "1";

let pass = 0;
let fail = 0;
function ok(name, cond) {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}`);
  }
}
function eq(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  ok(`${name} → ${a}`, a === e);
}

async function loadModule(rel) {
  const built = await esbuild.build({
    entryPoints: [path.join(ROOT, rel)],
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    target: "node20",
  });
  return import("data:text/javascript;base64," + Buffer.from(built.outputFiles[0].text).toString("base64"));
}

const mod = await loadModule("src/image-association.ts");
const { containerMatchesImage, normalizeImageRef } = mod;
const appSrc = read("src/App.tsx");
const moduleSrc = read("src/image-association.ts");
const pkg = JSON.parse(read("package.json"));

/** 造镜像行：sha 为完整 64 位，id 自动取前 12 位；ref = repository:tag */
function image(sha, repo, tag) {
  return {
    id: sha ? sha.slice(0, 12) : "dangling0000",
    repository: repo,
    tag,
    size: "100 MB",
    createdAt: "2 天前",
    createdTs: 1,
    associatedContainers: [],
    associatedCount: 0,
    isDangling: !sha,
    sha256: sha,
  };
}
const SHA_OLD = "a".repeat(64); // 升级前 1.1.1
const SHA_NEW = "b".repeat(64); // 升级后 1.2.1

console.log("== ① 真实执行 containerMatchesImage ==");
{
  // ★ 用户场景：容器跑新 digest（imageId = sha256:SHA_NEW），image 名带新 tag
  const c = { image: "ghcr.io/yanzirue/app:1.2.1", imageId: `sha256:${SHA_NEW}` };
  const oldImg = image(SHA_OLD, "ghcr.io/yanzirue/app", "1.1.1");
  const newImg = image(SHA_NEW, "ghcr.io/yanzirue/app", "1.2.1");
  ok("升级前旧 tag 不命中（核心 bug 修复）", containerMatchesImage(c, oldImg) === false);
  ok("升级后新 tag 命中", containerMatchesImage(c, newImg) === true);
}

{
  // 同 digest 多 tag（latest + 版本 tag）：容器有 imageId ⇒ 两个兄弟 tag 都命中（同一份镜像多个名字，预期）
  const c = { image: "ghcr.io/yanzirue/app:1.2.1", imageId: SHA_NEW };
  const latest = image(SHA_NEW, "ghcr.io/yanzirue/app", "latest");
  const versioned = image(SHA_NEW, "ghcr.io/yanzirue/app", "1.2.1");
  ok("同 digest 的 latest 命中（imageId 无 sha256: 前缀）", containerMatchesImage(c, latest) === true);
  ok("同 digest 的版本 tag 命中", containerMatchesImage(c, versioned) === true);
}

{
  // 短 id 前缀匹配（兼容容器 imageId 为 12 位短 id）
  const c = { image: "nginx:latest", imageId: SHA_NEW.slice(0, 12) };
  const img = image(SHA_NEW, "nginx", "latest");
  ok("12 位短 imageId 前缀命中", containerMatchesImage(c, img) === true);
}

{
  // 名称兜底：容器无 imageId ⇒ 精确 repository:tag 匹配
  const oldC = { image: "yanziruxue/dockermanagement-yanzi:1.1.1", imageId: "" };
  const oldImg = image(SHA_OLD, "yanziruxue/dockermanagement-yanzi", "1.1.1");
  const newImg = image(SHA_NEW, "yanziruxue/dockermanagement-yanzi", "1.2.1");
  ok("无 imageId：同名同 tag 命中", containerMatchesImage(oldC, oldImg) === true);
  ok("无 imageId：同仓库不同 tag 不命中", containerMatchesImage(oldC, newImg) === false);
}

{
  // 名称规范化：registry 端口 / library 前缀 / 空 tag 补 latest
  eq("剥 registry 后相等", normalizeImageRef("192.168.24.10:8024/yanzi/app:1.2.1"), normalizeImageRef("yanzi/app:1.2.1"));
  eq("剥 library 后相等", normalizeImageRef("library/nginx:latest"), normalizeImageRef("nginx:latest"));
  eq("空 tag 补 latest", normalizeImageRef("nginx"), "nginx:latest");
  eq("悬空引用规范化为空", normalizeImageRef("<none>:<none>"), "");
  const c = { image: "library/nginx", imageId: "" };
  const img = image(SHA_NEW, "library/nginx", "latest");
  ok("library/nginx 无 tag 命中 nginx:latest", containerMatchesImage(c, img) === true);
}

{
  // 有 imageId 时名称不得越权：容器 image 名与旧 tag 相同但 imageId 指向新 digest ⇒ 旧 tag 不命中
  const c = { image: "app:1.1.1", imageId: `sha256:${SHA_NEW}` };
  const oldImg = image(SHA_OLD, "app", "1.1.1");
  ok("有 imageId 时旧 tag 名称不得越权命中", containerMatchesImage(c, oldImg) === false);
}

{
  // 边界：空引用 / 完全无 imageId 与 image
  const c = { image: "", imageId: "" };
  const img = image(SHA_NEW, "app", "v1");
  ok("空容器引用不命中", containerMatchesImage(c, img) === false);
  ok("空 image 名规范化返回空", normalizeImageRef("") === "");
}

console.log("\n== ② 源码接线 ==");
ok("App.tsx 引入 containerMatchesImage", /import \{ containerMatchesImage \} from "\.\/image-association"/.test(appSrc));
ok("App.tsx 调用 containerMatchesImage(c, img)", /containerMatchesImage\(c, img\)/.test(appSrc));
ok("App.tsx 已移除旧 includes 模糊匹配", !/c\.image\.includes\(img\.repository\)/.test(appSrc));
ok("App.tsx 关联仍按 c.name 映射", /\.map\(\(c\) => c\.name\)/.test(appSrc));
ok("模块注释标注 v1.53.11", /v1\.53\.11/.test(moduleSrc));
ok("模块注释说明根因（includes 仓库名）", /includes\(img\.repository\)/.test(moduleSrc));
ok("门禁已接入 test:imageassoc", (pkg.scripts["test:imageassoc"] || "").includes("check-image-association.mjs"));
ok("test:gates 已接入 test:imageassoc", (pkg.scripts["test:gates"] || "").includes("test:imageassoc"));

console.log("\n== ③ 负向自检（进程级注入 1 类回归 → 重跑本门禁应 exit 1） ==");
if (!IS_CHILD) {
  const cases = [
    {
      name: "注入旧 includes 模糊匹配回归（有 imageId 也按名称命中）",
      rel: "src/image-association.ts",
      inject: (s) =>
        s.replace(
          "  if (c.imageId && c.imageId.replace(/^sha256:/, \"\").length > 0) return false;",
          "  if (c.image.includes(img.repository)) return true;",
        ),
    },
  ];
  for (const c of cases) {
    const file = path.join(ROOT, c.rel);
    const orig = fs.readFileSync(file);
    const mutated = c.inject(orig.toString("utf8"));
    if (mutated === orig.toString("utf8")) {
      fail++;
      console.log(`  FAIL  负向自检锚点失效（${c.name}，请更新门禁）`);
      continue;
    }
    fs.writeFileSync(file, Buffer.from(mutated, "utf8"));
    let childFailed = false;
    try {
      execFileSync(process.execPath, [fileURLToPath(import.meta.url)], {
        stdio: "pipe",
        env: { ...process.env, IMAGE_ASSOC_GATE_NEGATIVE_CHILD: "1" },
      });
    } catch (e) {
      childFailed = e.status === 1;
    } finally {
      fs.writeFileSync(file, orig);
    }
    ok(`${c.name}被检出（子进程 exit 1）`, childFailed);
    ok(`${c.name}还原字节级一致`, fs.readFileSync(file).equals(orig));
  }
}

console.log(`\n结果: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
