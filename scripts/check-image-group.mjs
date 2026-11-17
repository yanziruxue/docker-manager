/**
 * 镜像页「同 digest 多 tag 折叠」门禁（v1.53.10）。
 *
 * 覆盖：
 *   ① 真实执行 src/image-group.ts（esbuild data URL）：按 sha256 分组、代表行优先 latest、
 *      无 latest 时字典序最小、悬空镜像独立成组、组间顺序保持、hidden 排除代表行；
 *   ② 源码接线：Images.tsx 引入 groupImagesByDigest / expandedDigests state / 箭头按钮 /
 *      displayRows 展开追加 / 勾选仍按 img.id；package.json 接入 test:gates；
 *   ③ 进程级负向自检（1 类注入 → 子进程 exit 1 → 还原字节级一致）。
 *
 * 运行：node scripts/check-image-group.mjs （已接入 npm run test:imagegroup + test:gates）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import esbuild from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const IS_CHILD = process.env.IMAGE_GROUP_GATE_NEGATIVE_CHILD === "1";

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
  ok(`${name} → ${a.length > 120 ? a.slice(0, 120) + "…" : a}`, a === e);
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

const mod = await loadModule("src/image-group.ts");
const { groupImagesByDigest } = mod;
const imagesSrc = read("src/pages/Images.tsx");
const moduleSrc = read("src/image-group.ts");
const pkg = JSON.parse(read("package.json"));

/** 造一行镜像数据 */
function img(sha, repo, tag, extra = {}) {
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
    ...extra,
  };
}

console.log("== ① 真实执行 groupImagesByDigest ==");
{
  const SHA_A = "a".repeat(64);
  const SHA_B = "b".repeat(64);
  // 同一 digest 三 tag（latest + 2 个 sha-xxx），另一 digest 单 tag，再加一个悬空镜像
  const rows = [
    img(SHA_A, "yanzi/inventoryyanzi", "sha-482ec5b8"),
    img(SHA_A, "yanzi/inventoryyanzi", "latest"),
    img(SHA_A, "yanzi/inventoryyanzi", "sha-92d712ed"),
    img(SHA_B, "nginx", "latest"),
    img("", "<none>", "<none>"),
  ];
  const groups = groupImagesByDigest(rows);
  eq("分 3 组（A / B / 悬空）", groups.length, 3);
  eq("A 组 3 行", groups[0].images.length, 3);
  eq("A 组代表行 = latest", groups[0].representative.tag, "latest");
  eq("A 组 hidden 2 行", groups[0].hidden.length, 2);
  ok("A 组 hidden 不含代表行", groups[0].hidden.every((x) => x !== groups[0].representative));
  ok("A 组 hidden 恰为两个 sha- tag", groups[0].hidden.map((x) => x.tag).sort().join(",") === "sha-482ec5b8,sha-92d712ed");
  eq("A 组 key 带 sha: 完整摘要", groups[0].key, `sha:${SHA_A}`);
  eq("B 组 1 行", groups[1].images.length, 1);
  eq("B 组 hidden 0 行", groups[1].hidden.length, 0);
  eq("B 组代表行 = nginx:latest", groups[1].representative.repository, "nginx");
  ok("悬空镜像独立成组（solo: 前缀）", groups[2].key.startsWith("solo:"));
  eq("悬空组 1 行", groups[2].images.length, 1);
}

{
  // latest 必须优先于字典序更小的版本号 tag（1.2.3 < latest）：这组数据让负向注入可被真实检出
  const SHA = "9".repeat(64);
  const rows = [img(SHA, "myapp", "1.2.3"), img(SHA, "myapp", "latest")];
  const groups = groupImagesByDigest(rows);
  eq("latest 优先于字典序更小的版本号 tag", groups[0].representative.tag, "latest");
}

{
  // 无 latest：代表行应为 repository:tag 字典序最小
  const SHA = "c".repeat(64);
  const rows = [
    img(SHA, "repo", "zeta"),
    img(SHA, "repo", "alpha"),
    img(SHA, "repo", "mid"),
  ];
  const groups = groupImagesByDigest(rows);
  eq("无 latest 时代表行 = 字典序最小 alpha", groups[0].representative.tag, "alpha");
  eq("无 latest 时 hidden 2 行", groups[0].hidden.length, 2);
}

{
  // 多 repository 同 digest（内网 Gitea + ghcr.io 双源 retag）：仍合并为一组，代表行按字典序
  const SHA = "d".repeat(64);
  const rows = [
    img(SHA, "ghcr.io/yanzirue/app", "v1"),
    img(SHA, "192.168.24.10:8024/yanzi/app", "v1"),
  ];
  const groups = groupImagesByDigest(rows);
  eq("同 digest 跨 registry 合并为 1 组", groups.length, 1);
  eq("跨 registry 组 2 行", groups[0].images.length, 2);
  ok("跨 registry 代表行取字典序最小", groups[0].representative.repository === "192.168.24.10:8024/yanzi/app");
}

{
  // 空输入 + 单行输入边界
  eq("空数组 → 0 组", groupImagesByDigest([]).length, 0);
  const one = groupImagesByDigest([img("e".repeat(64), "solo", "v1")]);
  eq("单行 → 1 组", one.length, 1);
  eq("单行组 hidden 0（不显示箭头）", one[0].hidden.length, 0);
}

{
  // 组间顺序 = 传入顺序（沿用已排序 filtered）
  const rows = [
    img("f".repeat(64), "z-repo", "latest"),
    img("0".repeat(64), "a-repo", "latest"),
  ];
  const groups = groupImagesByDigest(rows);
  ok("组间顺序沿用传入顺序", groups[0].representative.repository === "z-repo" && groups[1].representative.repository === "a-repo");
}

console.log("\n== ② 源码接线 ==");
ok("Images.tsx 引入 groupImagesByDigest", /import \{ groupImagesByDigest \} from "\.\.\/image-group"/.test(imagesSrc));
ok("Images.tsx 有 expandedDigests state", /useState<Set<string>>\(new Set\(\)\)/.test(imagesSrc));
ok("Images.tsx 用 imageGroups = groupImagesByDigest(filtered)", /groupImagesByDigest\(filtered\)/.test(imagesSrc));
ok("displayRows 收起仅代表行", /rows\.push\(\{ img: group\.representative/.test(imagesSrc));
ok("displayRows 展开追加 hidden", /for \(const img of group\.hidden\)/.test(imagesSrc));
ok("箭头按钮存在（ChevronRight/ChevronDown）", /ChevronRight size=\{15\}/.test(imagesSrc) && /ChevronDown size=\{15\}/.test(imagesSrc));
ok("箭头仅代表行且 hiddenCount>0 显示", /isRepresentative && hiddenCount > 0/.test(imagesSrc));
ok("箭头点击调 toggleDigest(groupKey)", /toggleDigest\(groupKey\)/.test(imagesSrc));
ok("勾选仍按 img.id（折叠不改勾选语义）", /toggleSelect\(img\.id\)/.test(imagesSrc));
ok("表格遍历 displayRows", /displayRows\.map\(\(/.test(imagesSrc));
ok("模块注释标注 v1.53.10", /v1\.53\.10/.test(moduleSrc));
ok("门禁已接入 test:imagegroup", (pkg.scripts["test:imagegroup"] || "").includes("check-image-group.mjs"));
ok("test:gates 已接入 test:imagegroup", (pkg.scripts["test:gates"] || "").includes("test:imagegroup"));

console.log("\n== ③ 负向自检（进程级注入 1 类回归 → 重跑本门禁应 exit 1） ==");
if (!IS_CHILD) {
  const cases = [
    {
      name: "注入代表行取消 latest 优先回归",
      rel: "src/image-group.ts",
      inject: (s) => s.replace('const latest = images.find((img) => img.tag === "latest");', 'const latest = undefined;'),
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
        env: { ...process.env, IMAGE_GROUP_GATE_NEGATIVE_CHILD: "1" },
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
