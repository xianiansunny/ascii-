import React, { useMemo } from 'react';
import { getColorForLayer } from '../lib/utils';
import { flattenEntities } from '../lib/dxf-resolver';

interface SvgPreviewProps {
  parsedDxf: any;
  className?: string;
}

export function SvgPreview({ parsedDxf, className }: SvgPreviewProps) {
  const { viewBox, elements } = useMemo(() => {
    if (!parsedDxf || !parsedDxf.entities) {
      return { viewBox: '0 0 100 100', elements: [] };
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    // Track min/max for viewBox
    const updateBounds = (x: number | undefined, y: number | undefined) => {
      if (typeof x !== 'number' || typeof y !== 'number') return;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };

    const resolvedEntities = flattenEntities(parsedDxf);

    // Pass 1: True Bounds Calculation
    resolvedEntities.forEach((ent: any) => {
      if (ent.type === 'LINE') {
        updateBounds(ent.vertices?.[0]?.x || ent.startPoint?.x, ent.vertices?.[0]?.y || ent.startPoint?.y);
        updateBounds(ent.vertices?.[1]?.x || ent.endPoint?.x, ent.vertices?.[1]?.y || ent.endPoint?.y);
      } else if (ent.type === 'CIRCLE' || ent.type === 'ARC') {
        const center = ent.center || ent.position;
        if (center && typeof ent.radius === 'number') {
           updateBounds(center.x - ent.radius, center.y - ent.radius);
           updateBounds(center.x + ent.radius, center.y + ent.radius);
        }
      } else if (ent.type === 'LWPOLYLINE' || ent.type === 'POLYLINE') {
         ent.vertices?.forEach((v: any) => v && updateBounds(v.x, v.y));
      } else if (ent.type === 'POINT' || ent.type === 'TEXT' || ent.type === 'MTEXT') {
         const pt = ent.position || ent.startPoint;
         if (pt) updateBounds(pt.x, pt.y);
      }
    });

    if (minX === Infinity && parsedDxf.header?.extMin && parsedDxf.header?.extMax) {
       minX = parsedDxf.header.extMin.x; minY = parsedDxf.header.extMin.y;
       maxX = parsedDxf.header.extMax.x; maxY = parsedDxf.header.extMax.y;
    }
    
    if (minX === Infinity || minX === maxX || minY === maxY) {
      if (minX !== Infinity) { minX -= 10; minY -= 10; maxX += 10; maxY += 10; } 
      else { minX = 0; minY = 0; maxX = 100; maxY = 100; }
    }

    // Add some padding
    const w = maxX - minX;
    const h = maxY - minY;
    const padX = w * 0.05 || 10;
    const padY = h * 0.05 || 10;
    
    minX -= padX; minY -= padY;
    const finalW = w + 2*padX;
    const finalH = h + 2*padY;

    // Calculate dynamic stroke width based on the true bounds
    // vectorEffect="non-scaling-stroke" handles zooming, but the base stroke width must be relative to the viewbox
    // otherwise 1 Unit thickness on a 100x100 drawing is fine, but on a 10,000x10,000 drawing it's a blob.
    // However, since we use `vectorEffect="non-scaling-stroke"`, the strokeWidth is actually set in SCREEN PIXELS.
    // So 1px is always 1px on screen regardless of viewBox!
    // The "blobby" effect in React SVG is actually usually caused by TOO MANY overlapping lines.
    // Let's use 1px or 0.5px.
    const strokeWidth = 0.5;

    const ents: JSX.Element[] = [];

    // Pass 2: Generation
    resolvedEntities.forEach((ent: any, idx: number) => {
      const color = getColorForLayer(ent.layer || '0');

      if (ent.type === 'LINE') {
        const v1 = (ent.vertices && ent.vertices[0]) || ent.startPoint;
        const v2 = (ent.vertices && ent.vertices[1]) || ent.endPoint;
        if (!v1 || !v2 || typeof v1.x !== 'number') return;

        const x1 = v1.x, y1 = v1.y;
        const x2 = v2.x, y2 = v2.y;
        updateBounds(x1, y1); updateBounds(x2, y2);
        ents.push(
          <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
        );
      } else if (ent.type === 'CIRCLE') {
        const center = ent.center || ent.position;
        if (!center || typeof ent.radius !== 'number') return;
        const cx = center.x, cy = center.y, r = ent.radius;
        updateBounds(cx - r, cy - r); updateBounds(cx + r, cy + r);
        ents.push(
          <circle key={idx} cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
        );
      } else if (ent.type === 'LWPOLYLINE' || ent.type === 'POLYLINE') {
        if (ent.vertices && ent.vertices.length > 0) {
          ent.vertices.forEach((v: any) => { if (v) updateBounds(v.x, v.y) });
          const points = ent.vertices.filter((v:any) => v).map((v: any) => `${v.x},${v.y}`).join(' ');
          if (ent.shape && ent.shape === 'closed') {
             ents.push(
              <polygon key={idx} points={points} fill="none" stroke={color} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
            );
          } else {
            ents.push(
              <polyline key={idx} points={points} fill="none" stroke={color} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
            );
          }
        }
      } else if (ent.type === 'ARC') {
        const center = ent.center || ent.position;
        if (!center || typeof ent.radius !== 'number') return;
        
        const cx = center.x, cy = center.y, r = ent.radius;
        const startAngle = ent.startAngle || 0;
        const endAngle = ent.endAngle || 0;
        
        updateBounds(cx - r, cy - r); updateBounds(cx + r, cy + r);
        
        // Convert to radians
        const startRad = startAngle;
        const endRad = endAngle;

        const x1 = cx + r * Math.cos(startRad);
        const y1 = cy + r * Math.sin(startRad);
        const x2 = cx + r * Math.cos(endRad);
        const y2 = cy + r * Math.sin(endRad);

        let dAngle = endRad - startRad;
        if (dAngle < 0) dAngle += 2 * Math.PI;
        const largeArc = dAngle > Math.PI ? 1 : 0;

        ents.push(
          <path 
            key={idx} 
            d={`M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`} 
            fill="none" 
            stroke={color} 
            strokeWidth={strokeWidth} 
            vectorEffect="non-scaling-stroke" 
          />
        );
      } else if (ent.type === 'POINT') {
         const pt = ent.position || ent.startPoint;
         if (!pt || typeof pt.x !== 'number') return;
         const x = pt.x, y = pt.y;
         updateBounds(x, y);
         ents.push(
           <circle key={idx} cx={x} cy={y} r={0.5} fill="#ef4444" vectorEffect="non-scaling-stroke" />
         )
       } else if (ent.type === 'TEXT' || ent.type === 'MTEXT') {
         const pt = ent.startPoint || ent.position;
         if (!pt || typeof pt.x !== 'number') return;
         const x = pt.x, y = pt.y;
         
         // In DXF, the startPoint is typically the bottom-left of the text.
         // By using standard SVG text with baseline "auto" (bottom) and a scaleY(-1),
         // the text is visually anchored correctly but might need "text-after-edge" if the origin gets messed up.
         // We add a massive global font fallback to solve all CJK/CAD strange characters.
         const fontPatch = "'Arial Unicode MS', 'Microsoft YaHei', '微软雅黑', 'Microsoft JhengHei', 'SimSun', '宋体', 'SimHei', '黑体', 'PingFang SC', 'STHeiti', 'WenQuanYi Micro Hei', 'Droid Sans Fallback', sans-serif";
         
         const textHeight = ent.textHeight && ent.textHeight > 0 
           ? ent.textHeight 
           : finalW * 0.02; // Solid fallback to 2% of screen if 0 or missing

         ents.push(
           <g key={idx} transform={`translate(${x}, ${y}) scale(1, -1)`}>
             <text 
               x={0} 
               y={0} 
               fill={color} 
               fontSize={textHeight} 
               fontFamily={fontPatch}
               dominantBaseline="auto" // text resides strictly above the Y=0 line in its local space, matching CAD behavior
               style={{ whiteSpace: 'pre' }}
             >
               {ent.text}
             </text>
           </g>
         )
      }
    });

    return { viewBox: `${minX} ${minY} ${finalW} ${finalH}`, elements: ents };
  }, [parsedDxf]);

  const layers = useMemo(() => {
    const layerSet = new Set<string>();
    const resolvedEntities = flattenEntities(parsedDxf);
    if (resolvedEntities) {
      resolvedEntities.forEach((e: any) => layerSet.add(e.layer || '0'));
    }
    return Array.from(layerSet).sort();
  }, [parsedDxf]);

  return (
    <div className={`w-full h-full bg-zinc-950 p-4 rounded-xl flex items-center justify-center overflow-hidden border border-zinc-800 relative ${className || ''}`}>
       <svg 
         viewBox={viewBox} 
         className="w-full h-full"
         // Flip Y axis since CAD Y goes up natively, but SVG Y goes down
         style={{ transform: 'scaleY(-1)' }}
       >
         {elements}
       </svg>

       {layers.length > 0 && (
         <div className="absolute top-4 right-4 bg-zinc-900/90 backdrop-blur border border-zinc-700 p-3 rounded-lg shadow-xl max-h-[80%] overflow-y-auto z-10 pointer-events-auto shadow-black/50">
           <h4 className="text-[10px] font-semibold text-zinc-400 mb-2 uppercase tracking-wider sticky top-0 bg-zinc-900/90 pb-1">图层颜色 (Layers)</h4>
           <div className="space-y-1.5">
             {layers.map(l => (
               <div key={l} className="flex items-center text-[11px] font-mono">
                 <span className="w-2.5 h-2.5 rounded-sm mr-2.5 flex-shrink-0" style={{ backgroundColor: getColorForLayer(l) }} />
                 <span className="text-zinc-300 truncate max-w-[140px]" title={l}>{l}</span>
               </div>
             ))}
           </div>
         </div>
       )}
    </div>
  );
}
