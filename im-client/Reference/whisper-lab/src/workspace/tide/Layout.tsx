import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

type Area = "rail" | "list" | "editor";
type Preferences = Partial<Record<Area,number>>;
type Bounds = { min: number; max: number; value: number };

const labels = { rail: "调整功能栏宽度", list: "调整列表宽度", editor: "调整输入区高度" };

function fit(request: number, min: number, max: number): Bounds {
  max = Math.max(min, Math.floor(max));
  return { min, max, value: Math.min(max, Math.max(min, Math.round(request))) };
}

// Keep the chosen sizes so that temporarily opening an inspector never destroys the layout.
export function measure(width: number, height: number, selected: Preferences, inspector: boolean) {
  const available = width - (inspector ? Math.max(238, Math.min(295, width * .2)) : 0);
  const rail = fit(selected.rail ?? 56, 56, Math.min(184, available - 220 - 360));
  const list = fit(selected.list ?? (width < 900 ? 240 : 280), 220, Math.min(420, available - rail.value - 360));
  const editor = fit(selected.editor ?? 60, 60, Math.min(320, height - 280));
  return { rail, list, editor };
}

function windowSize() {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function useTideLayout(inspector: boolean) {
  const [{width,height}, refresh] = useState(windowSize);
  const [chosen, setChosen] = useState<Preferences>({});
  useEffect(() => {
    const resize = () => refresh(windowSize());
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const sizes = measure(width, height, chosen, inspector);
  const style = {
    "--rail-w": sizes.rail.value + "px", "--list-w": sizes.list.value + "px",
    "--editor-h": sizes.editor.value + "px"
  } as CSSProperties;
  function divider(area: Area) {
    return <Divider area={area} bounds={sizes[area]}
      onSize={value=>setChosen(last=>({...last,[area]:value}))}/>;
  }
  return { style, divider, expanded: sizes.rail.value>96, narrow: width<680 };
}

interface DividerProps {
  area: Area;
  bounds: Bounds;
  onSize: (value?: number) => void;
}
function Divider({area,bounds,onSize}:DividerProps) {
  const horizontal = area==="editor";
  const start = useRef(0);
  const { min,max,value } = bounds;
  const update = (size:number) => onSize(fit(size,min,max).value);
  function key(event: KeyboardEvent) {
    const step = event.shiftKey ? 24 : 8;
    switch(event.key) {
      case "Home": update(min); break;
      case "End": update(max); break;
      case "ArrowUp": case "ArrowRight": update(value + step); break;
      case "ArrowDown": case "ArrowLeft": update(value - step); break;
      default: return;
    }
    event.preventDefault();
  }
  return <div className={"tide-divider resize-"+area} role="separator" tabIndex={0}
    aria-label={labels[area]} aria-orientation={horizontal?"horizontal":"vertical"}
    aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}
    title={labels[area]+"，双击复位"} onDoubleClick={()=>onSize()} onKeyDown={key}
    onPointerDown={event=>{
      if(event.button!==0)return;
      const actual = horizontal ? event.currentTarget.nextElementSibling?.querySelector(".input-row")?.getBoundingClientRect().height : null;
      start.current = (actual ? actual+2 : value) - (horizontal ? -event.clientY : event.clientX);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }}
    onPointerMove={event=>{
      if(event.currentTarget.hasPointerCapture?.(event.pointerId)){
        update(start.current + (horizontal ? -event.clientY : event.clientX));
      }
    }}/>;
}
