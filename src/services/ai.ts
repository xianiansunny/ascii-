import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import { flattenEntities } from '../lib/dxf-resolver';
import { AIConfig } from '../lib/config';

// Initialize the Gemini API client using the automatically injected key
const sysAi = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function summarizeDxf(parsedDxf: any, config: AIConfig): Promise<string> {
  const entityCounts: Record<string, number> = {};
  const layerStats: Record<string, number> = {};
  const texts: Set<string> = new Set();
  const blocks: string[] = Object.keys(parsedDxf.blocks || {});

  const flatEntities = flattenEntities(parsedDxf);

  if (flatEntities) {
    flatEntities.forEach((e: any) => {
      // count entity types
      const typeKey = e._type || e.type;
      entityCounts[typeKey] = (entityCounts[typeKey] || 0) + 1;
      
      // count layers
      const layerName = e.layer || '0';
      layerStats[layerName] = (layerStats[layerName] || 0) + 1;
      
      // collect texts from anywhere (including inside dimensions and blocks!)
      if (e.text && typeof e.text === 'string' && e.text.trim()) {
        texts.add(e.text.trim());
      }
    });
  }

  // Calculate approximate physical dimensions if available
  let dimensions = '未知';
  if (parsedDxf.header?.extMin && parsedDxf.header?.extMax) {
    const w = Math.abs(parsedDxf.header.extMax.x - parsedDxf.header.extMin.x);
    const h = Math.abs(parsedDxf.header.extMax.y - parsedDxf.header.extMin.y);
    if (!isNaN(w) && !isNaN(h)) {
      dimensions = `${w.toFixed(2)} x ${h.toFixed(2)}`;
    }
  }

  // 2. Build the prompt payload
  const payload = {
    totalEntities: parsedDxf.entities?.length || 0,
    dimensions,
    entityTypes: entityCounts,
    layers: layerStats,
    sampleTexts: Array.from(texts).slice(0, 50), // Only take up to 50 distinct texts
    blocks: blocks.slice(0, 30)
  };

  const prompt = `
  作为一名专业的 CAD 工程师，请你根据以下提取的 DXF 文件元数据，来猜测并总结这份图纸的内容性质。
  
  【图纸元数据】
  ${JSON.stringify(payload, null, 2)}
  
  【回答要求】
  1. 语气专业、简明扼要（字数不超过 300 字）。
  2. 请根据图层名称（layers）和文本内容（sampleTexts）的语义，推断这张图纸的行业属性（例如：它是建筑平面图、机械零件图、电路图、还是地形图？）。
  3. 简要分析其复杂程度（例如根据实体数量和图层数量）。
  4. 回答必须是中文。如果提取到的信息不足以判断，请给出合理的猜测。
  `;

  try {
    if (config.useCustom) {
      if (!config.apiKey) {
        throw new Error('未配置 API 密钥 (API Key is missing)');
      }
      const client = new OpenAI({
        apiKey: config.apiKey,
        baseURL: config.baseURL || "https://api.nuwaflux.com/v1",
        dangerouslyAllowBrowser: true, // Needed for client side fetch
      });
      const chatCompletion = await client.chat.completions.create({
        model: config.model || "gemini-3-flash-preview",
        messages: [{ role: "user", content: prompt }]
      });
      return chatCompletion.choices[0]?.message?.content || '无法生成总结。';
    } else {
      const response = await sysAi.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      return response.text || '无法生成总结。';
    }
  } catch (error: any) {
    console.error('AI API Error:', error);
    throw new Error(error.message || '智能分析失败，请检查网络或 API 配置。');
  }
}
