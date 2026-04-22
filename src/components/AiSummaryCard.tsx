import React, { useState, useEffect } from 'react';
import { Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { summarizeDxf } from '../services/ai';
import Markdown from 'react-markdown';
import { AIConfig } from '../lib/config';

interface AiSummaryCardProps {
  parsedDxf: any;
  config: AIConfig;
}

export function AiSummaryCard({ parsedDxf, config }: AiSummaryCardProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!parsedDxf) return;
    let isMounted = true;

    const fetchSummary = async () => {
      setLoading(true);
      setError(null);
      
      // Require API Key if using custom provider
      if (config.useCustom && !config.apiKey) {
         setError('MISSING_KEY');
         setLoading(false);
         return;
      }
      
      try {
        const result = await summarizeDxf(parsedDxf, config);
        if (isMounted) {
          setSummary(result);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || '分析时出现未知错误');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchSummary();

    return () => {
      isMounted = false;
    };
  }, [parsedDxf, config]);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden relative shadow-lg">
      <div className="bg-indigo-500/10 border-b border-indigo-500/20 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center text-indigo-400 font-medium">
          <Sparkles className="w-4 h-4 mr-2" />
          AI 图纸深度理解 (智能推理引擎)
        </div>
      </div>
      <div className="p-4">
        {error === 'MISSING_KEY' && (
          <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl flex items-start gap-4">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-medium text-amber-500 mb-1">需要配置 API 密钥</h4>
                <p className="text-sm text-amber-400/80 mb-3">
                  您当前开启了自定义 API 模式 (例如 NuwaFlux)，但尚未配置有效密钥。请点击上方导航栏的齿轮图标进行设置。
                </p>
              </div>
          </div>
        )}

        {loading && (
          <div className="flex flex-col flex-1 items-center justify-center py-6 text-zinc-500">
             <Loader2 className="w-6 h-6 animate-spin mb-2 text-indigo-400" />
             <p className="text-xs">正在分析图层语义与文本坐标规律，请稍候...</p>
          </div>
        )}
        
        {error && !loading && (
          <div className="text-red-400 bg-red-500/10 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {summary && !loading && !error && (
          <div className="text-sm text-zinc-300 leading-relaxed">
             <div className="markdown-body prose prose-invert prose-indigo max-w-none">
                <Markdown>{summary}</Markdown>
             </div>
          </div>
        )}
      </div>
    </div>
  );
}
