export function flattenEntities(parsedDxf: any): any[] {
  if (!parsedDxf || !parsedDxf.entities) return [];

  const blocks = parsedDxf.blocks || {};
  const flat: any[] = [];

  const processEntities = (entities: any[], transform: DOMMatrix, depth: number, parentLayer?: string) => {
    if (depth > 20) return; // Prevent max recursion stack safely

    for (const ent of entities) {
      if (!ent) continue;

      // Inherit layer if the entity is on "0" layer, which is AutoCAD standard fallback behavior
      const layer = (ent.layer === '0' || !ent.layer) && parentLayer ? parentLayer : (ent.layer || '0');

      if (ent.type === 'INSERT') {
        const blockName = ent.name || ent.block;
        const block = blocks[blockName];
        
        if (block && block.entities) {
          let m = DOMMatrix.fromMatrix(transform);
          // Block positioning
          m = m.translate(ent.position?.x || 0, ent.position?.y || 0, ent.position?.z || 0);
          
          // Block rotation (Degrees)
          if (ent.rotation) {
            m = m.rotate(ent.rotation);
          }
          
          // Block Scaling
          if (ent.scaleX !== undefined || ent.scaleY !== undefined || ent.scaleZ !== undefined) {
             m = m.scale(
                ent.scaleX !== undefined ? ent.scaleX : 1, 
                ent.scaleY !== undefined ? ent.scaleY : 1,
                ent.scaleZ !== undefined ? ent.scaleZ : 1
             );
          }

          // Recursively process nested block entities
          processEntities(block.entities, m, depth + 1, layer);
        }
      } else if (ent.type === 'DIMENSION') {
        // Dimension annotations are encapsulated in anonymous blocks (e.g. *D123)
        // DXF generally stores these block coordinates natively in World Space.
        const blockName = ent.block;
        const block = blocks[blockName];
        if (block && block.entities) {
           let m = DOMMatrix.fromMatrix(transform);
           // We process these dimensions transparently
           processEntities(block.entities, m, depth + 1, layer);
        }
      } else {
        // Safe transform and clone basic geometries
        const transformedEntity = cloneAndTransform(ent, transform);
        transformedEntity.layer = layer; // Override to resolved layer
        flat.push(transformedEntity);
      }
    }
  };

  processEntities(parsedDxf.entities, new DOMMatrix(), 0);
  return flat;
}

function cloneAndTransform(ent: any, m: DOMMatrix) {
  // If the transformation matrix is the identity, no math is needed.
  if (m.isIdentity) return { ...ent };

  const res = { ...ent };

  const applyMatrix = (pt: any) => {
    if (!pt || typeof pt.x !== 'number') return pt;
    try {
      const dp = new DOMPoint(pt.x, pt.y, pt.z || 0, 1);
      const tp = dp.matrixTransform(m);
      return { ...pt, x: tp.x, y: tp.y, z: tp.z };
    } catch {
      return pt; // Fallback just in case
    }
  };

  // Transform core points of various entity types
  if (res.vertices) {
    res.vertices = res.vertices.map(applyMatrix);
  }
  if (res.startPoint) res.startPoint = applyMatrix(res.startPoint);
  if (res.endPoint) res.endPoint = applyMatrix(res.endPoint);
  if (res.position) res.position = applyMatrix(res.position);
  if (res.center) res.center = applyMatrix(res.center);

  // For circles and arcs, calculate the approximate scale factor to adjust the radius
  if (typeof res.radius === 'number') {
      const scaleFactor = Math.sqrt(m.a * m.a + m.b * m.b);
      res.radius *= scaleFactor;
  }
  
  return res;
}
