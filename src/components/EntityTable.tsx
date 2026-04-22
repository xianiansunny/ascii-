import React, { useMemo } from 'react';

interface EntityTableProps {
  parsedDxf: any;
  className?: string;
}

const typeMap: Record<string, string> = {
  LINE: '直线 (LINE)',
  CIRCLE: '圆 (CIRCLE)',
  ARC: '圆弧 (ARC)',
  LWPOLYLINE: '轻量多段线 (LWPOLYLINE)',
  POLYLINE: '多段线 (POLYLINE)',
  TEXT: '单行文字 (TEXT)',
  MTEXT: '多行文字 (MTEXT)',
  POINT: '点 (POINT)',
  INSERT: '块参照 (INSERT)',
  SPLINE: '样条曲线 (SPLINE)',
  ELLIPSE: '椭圆 (ELLIPSE)',
  DIMENSION: '尺寸标注 (DIMENSION)',
  HATCH: '填充 (HATCH)'
};

const keyMap: Record<string, string> = {
  layer: '图层',
  lineType: '线型',
  color: '颜色号',
  colorIndex: '颜色索引',
  vertices: '顶点坐标集合',
  center: '中心点坐标',
  radius: '半径',
  startAngle: '起始角度',
  endAngle: '结束角度',
  thickness: '厚度',
  text: '文本内容',
  textHeight: '文本高度',
  position: '位置坐标',
  startPoint: '起点坐标',
  endPoint: '终点坐标',
  shape: '形状状态',
  extrusionZ: 'Z轴挤出方向',
  name: '名称',
  block: '引用块名称',
  rotation: '旋转角度',
  x: 'X坐标 (x)',
  y: 'Y坐标 (y)',
  z: 'Z坐标 (z)',
  scaleX: 'X轴缩放参数',
  scaleY: 'Y轴缩放参数',
  scaleZ: 'Z轴缩放参数',
  columnCount: '列数',
  rowCount: '行数',
  columnSpacing: '列间距',
  rowSpacing: '行间距'
};

const translateKeys = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(translateKeys);
  } else if (obj !== null && typeof obj === 'object') {
    const newObj: any = {};
    for (const [k, v] of Object.entries(obj)) {
      const translatedKey = keyMap[k] || k;
      newObj[translatedKey] = translateKeys(v);
    }
    return newObj;
  }
  return obj;
};

export function EntityTable({ parsedDxf, className }: EntityTableProps) {
  const entityGroups = useMemo(() => {
    if (!parsedDxf || !parsedDxf.entities) return {};

    const groups: Record<string, any[]> = {};
    parsedDxf.entities.forEach((ent: any) => {
      if (!groups[ent.type]) groups[ent.type] = [];
      groups[ent.type].push(ent);
    });
    return groups;
  }, [parsedDxf]);

  if (!parsedDxf || !parsedDxf.entities) {
    return <div className="text-zinc-500 italic p-4">暂未找到任何实体信息。</div>;
  }

  return (
    <div className={`space-y-6 ${className || ''}`}>
      {Object.keys(entityGroups).map((type) => (
        <div key={type} className="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/50">
          <div className="bg-zinc-800 px-4 py-3 font-medium text-zinc-200 flex justify-between items-center">
            <span>{typeMap[type] || type}</span>
            <span className="text-xs bg-zinc-700 px-2 py-1 rounded-full text-zinc-300">
              数量: {entityGroups[type].length}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-zinc-400">
              <thead className="bg-zinc-900/50 border-b border-zinc-800 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3 w-20">序号</th>
                  <th className="px-4 py-3 w-32">所属图层</th>
                  <th className="px-4 py-3">ASCII 转换数据 (中文属性)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {entityGroups[type].slice(0, 50).map((ent: any, idx: number) => {
                  // Omit the 'type' since it's already grouped, stringify the rest.
                  const { type: _t, ...properties } = ent;
                  const translatedProps = translateKeys(properties);
                  return (
                    <tr key={idx} className="hover:bg-zinc-800/50">
                      <td className="px-4 py-3 font-mono text-zinc-500">{idx + 1}</td>
                      <td className="px-4 py-3 font-medium text-zinc-300">{ent.layer || '0'}</td>
                      <td className="px-4 py-3 whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-emerald-400/90 break-words max-w-lg">
                        {JSON.stringify(translatedProps, null, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {entityGroups[type].length > 50 && (
              <div className="p-3 text-center text-xs text-zinc-500 border-t border-zinc-800">
                当前仅显示前 50 行。(剩余的 {entityGroups[type].length - 50} 行数据已折叠以保证性能)
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
