function luminance(input) {
  const rgb = typeof input === "string" && /^#[\da-f]{6}$/i.test(input)
    ? input.slice(1).match(/../g).map(byte => parseInt(byte, 16)) : input;
  if (!Array.isArray(rgb) || rgb.length !== 3 || !rgb.every(v => Number.isFinite(v) && v >= 0 && v <= 255)) {
    throw new Error("需要 #rrggbb 或三个 sRGB 通道：" + input);
  }
  const [r,g,b] = rgb.map(value => {
    const v = value / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function contrast(foreground, background) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
}

// Read flat UI surfaces only. Let Chrome composite CSS color-mix and alpha
// over each ancestor (especially the translucent quote over a colored bubble).
export async function readPaint(locator, {property="color", pseudo=null}={}) {
  const colors = await locator.evaluate((element, options) => {
    if (!element.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) {
      throw new Error("配色采样对象不可见：" + element.outerHTML.slice(0,100));
    }
    const canvas = new OffscreenCanvas(1,1);
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    const sample = () => {
      const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
      if (a !== 255) throw new Error("采样缺少不透明的背景");
      return "#" + [r,g,b].map(v=>v.toString(16).padStart(2,"0")).join("");
    };
    const paint = color => {
      if (!CSS.supports("color", color)) throw new Error("无法解析颜色：" + color);
      ctx.fillStyle = color;
      ctx.fillRect(0,0,1,1);
    };
    const layers = [];
    for (let node=element; node; node=node.parentElement) layers.unshift(getComputedStyle(node));
    const style = getComputedStyle(element, options.pseudo);
    if (options.pseudo) layers.push(style);
    for (const layer of layers) {
      if (layer.backgroundImage !== "none" || layer.opacity !== "1" || layer.filter !== "none") {
        throw new Error("无法按纯色测量带图片、整体透明度或滤镜的元素");
      }
      paint(layer.backgroundColor);
    }
    if (/^border(Top|Right|Bottom|Left)Color$/.test(options.property)
      && !parseFloat(style[options.property.replace("Color","Width")])) {
      throw new Error("采样对象没有可见边框");
    }
    const background = sample();
    paint(style[options.property]);
    return {background, foreground:sample()};
  }, {property,pseudo});
  return {...colors, ratio:contrast(colors.foreground,colors.background)};
}
