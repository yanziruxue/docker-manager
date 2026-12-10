/**
 * 背景亮度采样（v1.65.1）——用于「文字颜色自动跟随背景」。
 *
 * 导航页的卡片描述显示在卡片外（页面背景之上），背景可能是壁纸图片、纯色、或默认渐变；
 * 固定的浅灰字（text-slate-400）在深色壁纸上几乎不可见。这里把当前背景换算成 0–1 的
 * 相对亮度（WCAG 2.x 公式），由调用方按阈值决定用深色字还是浅色字。
 *
 * 实现要点：
 * - 壁纸：绘制到 24×24 离屏 canvas 取平均亮度（缩略采样，大图也不会卡）；
 * - 跨域图片会被 canvas 污染（getImageData 抛 SecurityError）或 CORS 请求失败 ⇒ 返回 null，
 *   调用方回落经验值；本项目壁纸多为同源 <data>/壁纸（/api/nav-assets/…），可正常采样；
 * - 采样力度不追求精确：只需区分「偏亮 / 偏暗」，加文字投影兜住中间调。
 */

/** 相对亮度（WCAG 2.x）：入参 0–255，返回 0（纯黑）–1（纯白） */
export function relLuminance(r: number, g: number, b: number): number {
  const ch = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/** #RGB / #RRGGBB 纯色亮度；非法值返回 null */
export function hexLuminance(hex: string): number | null {
  const s = typeof hex === "string" ? hex.trim() : "";
  const m3 = /^#([0-9a-fA-F]{3})$/.exec(s);
  const m6 = /^#([0-9a-fA-F]{6})$/.exec(s);
  let full = "";
  if (m3) full = m3[1].split("").map((c) => c + c).join("");
  else if (m6) full = m6[1];
  else return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return relLuminance(r, g, b);
}

/**
 * 采样图片平均亮度：成功返回 0–1，加载失败 / 跨域污染 / 超时返回 null。
 * @param url 背景图地址（同源上传目录最佳）
 * @param timeoutMs 超时兜底（默认 5s，防挂死）
 */
export function imageLuminance(url: string, timeoutMs = 5000): Promise<number | null> {
  if (!url || typeof window === "undefined") return Promise.resolve(null);
  return new Promise<number | null>((resolve) => {
    let done = false;
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    function finish(v: number | null): void {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve(v);
    }
    const img = new Image();
    // 同源不受影响；跨域图片带上 anonymous，服务端给了 CORS 头才能取像素
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return finish(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let sum = 0;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          // 透明像素（png 壁纸留白）不参与平均，避免被当作纯黑
          if (data[i + 3] < 26) continue;
          sum += relLuminance(data[i], data[i + 1], data[i + 2]);
          n++;
        }
        finish(n > 0 ? sum / n : null);
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = url;
  });
}
