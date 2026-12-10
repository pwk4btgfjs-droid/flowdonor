import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, Minus, Plus } from "lucide-react";
import type { Center, CenterId } from "../lib/centers";

const TILE = 256;
const MIN_ZOOM = 9;
const MAX_ZOOM = 15;

type Point = { x: number; y: number };
function project(lat: number, lon: number, zoom: number): Point {
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  const world = TILE * 2 ** zoom;
  return { x: ((lon + 180) / 360) * world, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world };
}
function unproject(p: Point, zoom: number): { lat: number; lon: number } {
  const world = TILE * 2 ** zoom;
  const lon = (p.x / world) * 360 - 180;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - (2 * p.y) / world)));
  return { lat, lon };
}

export default function MapTiles({ centers, selected, onSelect }: {
  centers: Center[];
  selected: CenterId | null;
  onSelect: (id: CenterId) => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const dragging = useRef<{ x: number; y: number; start: Point; moved: boolean } | null>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 410 });
  const [zoom, setZoom] = useState(11);
  const [center, setCenter] = useState({ lat: 55.794, lon: 37.563 });
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const observe = new ResizeObserver(() => setDimensions({ width: el.clientWidth, height: el.clientHeight }));
    observe.observe(el);
    setDimensions({ width: el.clientWidth, height: el.clientHeight });
    return () => observe.disconnect();
  }, []);
  const centerPoint = project(center.lat, center.lon, zoom);
  const origin = { x: centerPoint.x - dimensions.width / 2, y: centerPoint.y - dimensions.height / 2 };
  const tiles = useMemo(() => {
    const result: { x: number; y: number; left: number; top: number }[] = [];
    const p = project(center.lat, center.lon, zoom);
    const ox = p.x - dimensions.width / 2;
    const oy = p.y - dimensions.height / 2;
    const max = 2 ** zoom;
    const minX = Math.floor(ox / TILE);
    const maxX = Math.floor((ox + dimensions.width) / TILE);
    const minY = Math.max(0, Math.floor(oy / TILE));
    const maxY = Math.min(max - 1, Math.floor((oy + dimensions.height) / TILE));
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        result.push({ x: ((x % max) + max) % max, y, left: x * TILE - ox, top: y * TILE - oy });
      }
    }
    return result;
  }, [center.lat, center.lon, zoom, dimensions.width, dimensions.height]);

  function updateZoom(delta: number) { setZoom(z => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + delta))); }
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.target instanceof Element && e.target.closest("button, a")) return;
    dragging.current = { x: e.clientX, y: e.clientY, start: project(center.lat, center.lon, zoom), moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    const dx = e.clientX - dragging.current.x;
    const dy = e.clientY - dragging.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragging.current.moved = true;
    setCenter(unproject({ x: dragging.current.start.x - dx, y: dragging.current.start.y - dy }, zoom));
  }
  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    dragging.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return (
    <div
      ref={wrapper} role="application" aria-label="Интерактивная карта пунктов службы крови Москвы"
      className="relative h-[380px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-[440px]"
      style={{ touchAction: "none", cursor: dragging.current ? "grabbing" : "grab" }}
      onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}
    >
      {tiles.map(tile => (
        <img key={`${zoom}-${tile.x}-${tile.y}`} alt="" draggable={false}
          className="absolute pointer-events-none select-none" width={TILE} height={TILE}
          style={{ left: tile.left, top: tile.top, width: TILE, height: TILE }}
          src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`} />
      ))}
      {centers.map(c => {
        const p = project(c.lat, c.lon, zoom);
        const x = p.x - origin.x, y = p.y - origin.y;
        return (
          <button key={c.id} type="button" title={c.name} aria-label={`Выбрать центр: ${c.name}`}
            onClick={() => onSelect(c.id)}
            style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -100%)" }}
            className={`rounded-full border-2 p-2 shadow-lg transition ${selected === c.id ? "border-white bg-rose-600 text-white scale-110" : "border-white bg-white text-rose-600"}`}>
            <MapPin className="h-5 w-5" />
          </button>
        );
      })}
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <button type="button" onClick={() => updateZoom(1)} aria-label="Приблизить" className="rounded bg-white p-2 shadow hover:bg-slate-100"><Plus className="h-4 w-4"/></button>
        <button type="button" onClick={() => updateZoom(-1)} aria-label="Отдалить" className="rounded bg-white p-2 shadow hover:bg-slate-100"><Minus className="h-4 w-4"/></button>
      </div>
      <div className="absolute bottom-1 right-2 rounded bg-white/90 px-2 py-0.5 text-[10px] text-slate-600">
        Карта: © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
      </div>
    </div>
  );
}
