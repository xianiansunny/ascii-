import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { getColorForLayer } from '../lib/utils';
import { flattenEntities } from '../lib/dxf-resolver';

interface AsciiArtPreviewProps {
  parsedDxf: any;
  className?: string;
  fileName?: string;
}

export function AsciiArtPreview({ parsedDxf, className, fileName = 'drawing' }: AsciiArtPreviewProps) {
  const asciiGrid = useMemo(() => {
    if (!parsedDxf || !parsedDxf.entities) {
      return '无画面数据';
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    // Track min/max for bounds
    const updateBounds = (x: number | undefined, y: number | undefined) => {
      if (typeof x !== 'number' || typeof y !== 'number') return;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };

    const resolvedEntities = flattenEntities(parsedDxf);

    // Calculate bounds
    resolvedEntities.forEach((ent: any) => {
      if (ent.type === 'LINE') {
        const v1 = (ent.vertices && ent.vertices[0]) || ent.startPoint;
        const v2 = (ent.vertices && ent.vertices[1]) || ent.endPoint;
        if (v1) updateBounds(v1.x, v1.y);
        if (v2) updateBounds(v2.x, v2.y);
      } else if (ent.type === 'CIRCLE' || ent.type === 'ARC') {
        const center = ent.center || ent.position;
        const r = ent.radius;
        if (center && typeof r === 'number') {
          updateBounds(center.x - r, center.y - r);
          updateBounds(center.x + r, center.y + r);
        }
      } else if (ent.type === 'LWPOLYLINE' || ent.type === 'POLYLINE') {
        ent.vertices?.forEach((v: any) => { if (v) updateBounds(v.x, v.y) });
      } else if (ent.type === 'POINT') {
        if (ent.position) updateBounds(ent.position.x, ent.position.y);
      } else if (ent.type === 'TEXT' || ent.type === 'MTEXT') {
        const pt = ent.startPoint || ent.position;
        if (pt) updateBounds(pt.x, pt.y);
      }
    });

    if (minX === Infinity) {
      minX = 0; minY = 0; maxX = 100; maxY = 100;
    }

    // Maximum limits for the grid
    const MAX_COLS = 320;
    const MAX_ROWS = 130;
    
    const charAspectRatioCorrection = 2.0; 
    const worldW = (maxX - minX) || 1;
    const worldH = (maxY - minY) || 1;
    
    // Calculate scale to fit within MAX limits
    const scaleX = MAX_COLS / worldW;
    const scaleY = (MAX_ROWS * charAspectRatioCorrection) / worldH;
    
    const scale = Math.min(scaleX, scaleY);
    
    // Dynamically size the grid to snugly fit the drawing's actual aspect ratio
    // This totally eliminates the massive padding/whitespace around the drawing!
    const cols = Math.max(10, Math.ceil(worldW * scale));
    const rows = Math.max(10, Math.ceil(worldH * scale / charAspectRatioCorrection));
    
    const offsetX = 0;
    const offsetY = 0;

    // Initialize properly-sized blank grid
    const grid: { char: string; color: string | null }[][] = Array(rows)
      .fill(null)
      .map(() => Array(cols).fill(null).map(() => ({ char: ' ', color: null })));

    const setPixel = (x: number, y: number, char: string, color: string) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix >= 0 && ix < cols && iy >= 0 && iy < rows) {
        // Prevent overwriting text or lines with blank spaces
        if (grid[iy][ix].char === ' ' || char !== ' ') {
          grid[iy][ix] = { char, color };
        }
      }
    };

    const drawLine = (wx1: number, wy1: number, wx2: number, wy2: number, color: string) => {
      const x1 = (wx1 - minX) * scale + offsetX;
      const y1 = (maxY - wy1) * (scale / charAspectRatioCorrection) + offsetY; // Y inverted
      const x2 = (wx2 - minX) * scale + offsetX;
      const y2 = (maxY - wy2) * (scale / charAspectRatioCorrection) + offsetY;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const steps = Math.max(Math.abs(dx), Math.abs(dy));
      
      if (steps === 0) {
        setPixel(x1, y1, '+', color);
        return;
      }

      let lineChar = '*';
      if (Math.abs(dx) > Math.abs(dy) * 2) lineChar = '-';
      else if (Math.abs(dy) > Math.abs(dx) * 2) lineChar = '|';
      else if (dx * dy > 0) lineChar = '\\'; // Y-down inversion makes dx*dy>0 be \
      else lineChar = '/';

      for (let i = 0; i <= steps; i++) {
        const x = x1 + dx * i / steps;
        const y = y1 + dy * i / steps;
        setPixel(x, y, lineChar, color);
      }
    };

    const drawText = (wx: number, wy: number, text: string, color: string) => {
      const x = Math.round((wx - minX) * scale + offsetX);
      const y = Math.round((maxY - wy) * (scale / charAspectRatioCorrection) + offsetY);
      
      let gridX = x;
      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        // Use a regex to identify characters like Chinese, Japanese, full-width punctuation 
        // that inherently take up 2 standard English spaces in monospace rendering.
        const isDoubleWidth = /[^\x00-\xff]/.test(char);
        
        setPixel(gridX, y, char, color);
        
        if (isDoubleWidth) {
           // Place a phantom "skip" marker in the logical grid slot immediately after 
           // this character. It protects the cell from being used by other text/lines 
           // but will be completely omitted from the HTML string so it doesn't add width.
           setPixel(gridX + 1, y, '\0', color);
           gridX += 2;
        } else {
           gridX += 1;
        }
      }
    };

    // Draw Entities (Pass 1: Geometry Background)
    resolvedEntities.forEach((ent: any) => {
      if (ent.type === 'TEXT' || ent.type === 'MTEXT') return;
      
      const color = getColorForLayer(ent.layer || '0');

      if (ent.type === 'LINE') {
        const v1 = (ent.vertices && ent.vertices[0]) || ent.startPoint;
        const v2 = (ent.vertices && ent.vertices[1]) || ent.endPoint;
        if (v1 && v2 && typeof v1.x === 'number' && typeof v2.x === 'number') {
           drawLine(v1.x, v1.y, v2.x, v2.y, color);
        }
      } else if (ent.type === 'CIRCLE') {
        const center = ent.center || ent.position;
        if (!center || typeof ent.radius !== 'number') return;
        const cx = center.x, cy = center.y, r = ent.radius;
        const segments = 40;
        let lastX = cx + r, lastY = cy;
        for (let i = 1; i <= segments; i++) {
          const theta = (i / segments) * Math.PI * 2;
          const nx = cx + r * Math.cos(theta);
          const ny = cy + r * Math.sin(theta);
          drawLine(lastX, lastY, nx, ny, color);
          lastX = nx;
          lastY = ny;
        }
      } else if (ent.type === 'ARC') {
        const center = ent.center || ent.position;
        if (!center || typeof ent.radius !== 'number') return;
        const cx = center.x, cy = center.y, r = ent.radius;
        const startRad = ent.startAngle || 0;
        let endRad = ent.endAngle || 0;
        if (endRad < startRad) endRad += Math.PI * 2;
        
        const segments = Math.max(10, Math.floor(((endRad - startRad) / (Math.PI * 2)) * 40));
        let lastX = cx + r * Math.cos(startRad);
        let lastY = cy + r * Math.sin(startRad);
        
        for (let i = 1; i <= segments; i++) {
          const theta = startRad + (endRad - startRad) * (i / segments);
          const nx = cx + r * Math.cos(theta);
          const ny = cy + r * Math.sin(theta);
          drawLine(lastX, lastY, nx, ny, color);
          lastX = nx;
          lastY = ny;
        }
      } else if (ent.type === 'LWPOLYLINE' || ent.type === 'POLYLINE') {
        if (ent.vertices && ent.vertices.length > 0) {
          for (let i = 1; i < ent.vertices.length; i++) {
            if (ent.vertices[i-1] && ent.vertices[i]) {
                drawLine(ent.vertices[i-1].x, ent.vertices[i-1].y, ent.vertices[i].x, ent.vertices[i].y, color);
            }
          }
          if (ent.shape === 'closed' && ent.vertices[0] && ent.vertices[ent.vertices.length - 1]) {
            const first = ent.vertices[0];
            const last = ent.vertices[ent.vertices.length - 1];
            drawLine(last.x, last.y, first.x, first.y, color);
          }
        }
      } else if (ent.type === 'POINT') {
        if (ent.position && typeof ent.position.x === 'number') {
            const x = (ent.position.x - minX) * scale + offsetX;
            const y = (maxY - ent.position.y) * (scale / charAspectRatioCorrection) + offsetY;
            setPixel(x, y, 'O', color);
        }
      }
    });

    // Draw Entities (Pass 2: Texts on Top)
    // By drawing texts in a second pass, they safely overlay lines without being corrupted
    resolvedEntities.forEach((ent: any) => {
      if (ent.type === 'TEXT' || ent.type === 'MTEXT') {
        const color = getColorForLayer(ent.layer || '0');
        const pt = ent.startPoint || ent.position;
        if (pt && typeof pt.x === 'number') {
            drawText(pt.x, pt.y, ent.text || '#TEXT#', color);
        }
      }
    });

    // Chunk formatting
    const renderedRows = grid.map((row) => {
      const chunks: { str: string; color: string | null }[] = [];
      let currentChunk = { str: '', color: row[0].color };

      // We need to carefully build strings.
      for (let x = 0; x < cols; x++) {
        const cell = row[x];
        if (!cell || cell.char === '\0') continue; // Completely skip phantom/sentinel cells

        if (cell.color === currentChunk.color) {
          currentChunk.str += cell.char;
        } else {
          if (currentChunk.str) chunks.push(currentChunk);
          currentChunk = { str: cell.char, color: cell.color };
        }
      }
      if (currentChunk.str) chunks.push(currentChunk);
      return chunks;
    });

    return renderedRows;
  }, [parsedDxf]);

  const layers = useMemo(() => {
    const layerSet = new Set<string>();
    const resolvedEntities = flattenEntities(parsedDxf);
    if (resolvedEntities) {
      resolvedEntities.forEach((e: any) => layerSet.add(e.layer || '0'));
    }
    return Array.from(layerSet).sort();
  }, [parsedDxf]);

  const handleDownload = () => {
    if (typeof asciiGrid === 'string') return;
    
    // We map the row chunks back into a raw string
    const textContent = asciiGrid.map(rowChunks => 
      rowChunks.map(c => c.str).join('')
    ).join('\n');
    
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}_ascii.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`w-full h-full bg-black p-4 rounded-xl flex items-center justify-center overflow-auto border border-zinc-800 relative group ${className || ''}`}>
      <button 
        onClick={handleDownload}
        className="absolute top-4 left-4 z-20 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-all opacity-0 group-hover:opacity-100 backdrop-blur"
        title="下载由字符组成的纯文本文档"
      >
        <Download className="w-3.5 h-3.5" />
        下载 ASCII
      </button>

      <pre 
        className="font-mono text-[5px] leading-[5px] sm:text-[7px] sm:leading-[7px] whitespace-pre inline-block select-all cursor-text font-bold"
      >
        {asciiGrid.map((rowChunks, y) => (
           <React.Fragment key={y}>
             {rowChunks.map((c, i) => (
               <span 
                 key={i} 
                 style={
                   c.color && c.str.trim()
                     ? { color: c.color, textShadow: `0 0 5px ${c.color}80` }
                     : { color: '#27272a' }
                 }
               >
                 {c.str}
               </span>
             ))}
             {'\n'}
           </React.Fragment>
        ))}
      </pre>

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
