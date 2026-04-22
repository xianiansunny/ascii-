import React, { useState } from 'react';
import DxfParser from 'dxf-parser';
import { FileDown, Eye, Code, Layers, FileTerminal, Settings, Download } from 'lucide-react';
import { FileUploader } from './components/FileUploader';
import { SvgPreview } from './components/SvgPreview';
import { EntityTable } from './components/EntityTable';
import { AsciiArtPreview } from './components/AsciiArtPreview';
import { AiSummaryCard } from './components/AiSummaryCard';
import { AiSettingsModal } from './components/AiSettingsModal';
import { getAIConfig, AIConfig } from './lib/config';
import { cn } from './lib/utils';

export default function App() {
  const [dxfText, setDxfText] = useState<string | null>(null);
  const [parsedDxf, setParsedDxf] = useState<any | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'preview' | 'asciiImg' | 'ascii' | 'raw'>('preview');
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIConfig>(getAIConfig());

  const handleFileLoaded = (name: string, content: string) => {
    setFileName(name);
    setDxfText(content);
    setError(null);
    try {
      const parser = new DxfParser();
      console.log('Parsing DXF...');
      const parsed = parser.parseSync(content);
      console.log('Parsed result:', parsed);
      setParsedDxf(parsed);
      setActiveTab('preview');
    } catch (err: any) {
      console.error(err);
      setError(err.message || '解析 DXF 文件时出错');
      setParsedDxf(null);
    }
  };

  const handleClear = () => {
    setDxfText(null);
    setParsedDxf(null);
    setFileName('');
  };

  const handleDownloadJson = () => {
    if (!parsedDxf) return;
    const blob = new Blob([JSON.stringify(parsedDxf, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName || 'drawing'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-indigo-500/30">
      <AiSettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onSave={(config) => setAiConfig(config)} 
      />

      <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur top-0 sticky z-10 px-6 py-4 flex items-center justify-between shadow-lg">
        <div>
          <h1 className="text-xl font-semibold bg-gradient-to-r from-indigo-400 to-cyan-400 text-transparent bg-clip-text flex items-center gap-2">
            DXF 解析与可视化分析器
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="ml-3 text-zinc-400 hover:text-indigo-400 bg-zinc-800/80 hover:bg-zinc-800 transition-colors p-1.5 rounded-full"
              title="AI Api 设置"
            >
              <Settings className="w-4 h-4" />
            </button>
          </h1>
          <p className="text-xs text-zinc-500 mt-1">DXF 文件原生解析与结构化数据提取</p>
        </div>
        {parsedDxf && (
          <button
            onClick={handleClear}
            className="text-sm px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
          >
            重新上传
          </button>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {!dxfText && !parsedDxf && (
          <div className="max-w-2xl mx-auto mt-10">
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-medium text-zinc-200 mb-2">分析您的 CAD 图纸</h2>
              <p className="text-zinc-400">
                将 DXF 文件中的线、圆弧、文字等几何属性原生提取，并在浏览器中直接转换为结构化的中文属性数据和可视化图像。
              </p>
            </div>
            <FileUploader onFileLoaded={handleFileLoaded} />
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-lg mt-4 max-w-2xl mx-auto">
            <h3 className="font-semibold text-sm">DXF 解析失败</h3>
            <p className="text-xs mt-1 font-mono">{error}</p>
            <button onClick={handleClear} className="mt-4 text-xs underline hover:text-red-300">
              重试
            </button>
          </div>
        )}

        {parsedDxf && (
          <div className="space-y-6">
            <AiSummaryCard parsedDxf={parsedDxf} config={aiConfig} />

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-center">
                <p className="text-zinc-500 text-xs mb-1">文件名</p>
                <p className="font-medium truncate">{fileName}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-center">
                <p className="text-zinc-500 text-xs mb-1">总实体数</p>
                <p className="font-medium text-indigo-400 text-2xl">{parsedDxf.entities?.length || 0}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-center">
                <p className="text-zinc-500 text-xs mb-1">图层</p>
                <p className="font-medium text-cyan-400 text-2xl">
                   {parsedDxf.tables && parsedDxf.tables.layer && parsedDxf.tables.layer.layers 
                     ? Object.keys(parsedDxf.tables.layer.layers).length 
                     : 0}
                </p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-center">
                <p className="text-zinc-500 text-xs mb-1">块引用</p>
                <p className="font-medium text-emerald-400 text-2xl">
                   {parsedDxf.blocks ? Object.keys(parsedDxf.blocks).length : 0}
                </p>
              </div>
            </div>

            <div className="border border-zinc-800 bg-zinc-900/50 rounded-xl overflow-hidden flex flex-col" style={{ minHeight: '600px' }}>
              <div className="border-b border-zinc-800 bg-zinc-900 flex space-x-1 p-2 overflow-x-auto">
                <button
                  onClick={() => setActiveTab('preview')}
                  className={cn(
                    "flex items-center px-4 py-2 whitespace-nowrap text-sm font-medium rounded-lg transition-colors",
                    activeTab === 'preview' 
                      ? "bg-indigo-500/10 text-indigo-400" 
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  可视化图像预览
                </button>
                <button
                  onClick={() => setActiveTab('asciiImg')}
                  className={cn(
                    "flex items-center px-4 py-2 whitespace-nowrap text-sm font-medium rounded-lg transition-colors",
                    activeTab === 'asciiImg' 
                      ? "bg-emerald-500/10 text-emerald-400" 
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <FileTerminal className="w-4 h-4 mr-2" />
                  ASCII 字符画
                </button>
                <button
                  onClick={() => setActiveTab('ascii')}
                  className={cn(
                    "flex items-center px-4 py-2 whitespace-nowrap text-sm font-medium rounded-lg transition-colors",
                    activeTab === 'ascii' 
                      ? "bg-cyan-500/10 text-cyan-400" 
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Layers className="w-4 h-4 mr-2" />
                  实体解析 (中文属性)
                </button>
                <button
                  onClick={() => setActiveTab('raw')}
                  className={cn(
                    "flex items-center px-4 py-2 whitespace-nowrap text-sm font-medium rounded-lg transition-colors",
                    activeTab === 'raw' 
                      ? "bg-zinc-800 text-zinc-200" 
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Code className="w-4 h-4 mr-2" />
                  原始层 JSON
                </button>
              </div>

              <div className="flex-1 p-4 overflow-y-auto">
                {activeTab === 'preview' && (
                  <div className="relative w-full h-[600px]">
                    <SvgPreview parsedDxf={parsedDxf} className="absolute inset-0" />
                  </div>
                )}
                
                {activeTab === 'asciiImg' && (
                  <div className="relative w-full h-[600px]">
                    <AsciiArtPreview parsedDxf={parsedDxf} className="absolute inset-0" fileName={fileName} />
                  </div>
                )}
                
                {activeTab === 'ascii' && (
                  <EntityTable parsedDxf={parsedDxf} />
                )}

                {activeTab === 'raw' && (
                  <div className="relative">
                    <div className="absolute top-4 right-8 z-10">
                      <button 
                        onClick={handleDownloadJson} 
                        className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 rounded-lg transition-colors border border-zinc-700 text-xs shadow-xl backdrop-blur group"
                      >
                        <Download className="w-3.5 h-3.5" /> 
                        <span className="hidden group-hover:inline">保存 JSON</span>
                      </button>
                    </div>
                    <div className="bg-zinc-950 p-4 pt-12 rounded-lg overflow-x-auto border border-zinc-800 max-h-[800px] overflow-y-auto">
                      <pre className="text-xs font-mono text-emerald-400 leading-relaxed">
                        {JSON.stringify(parsedDxf, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
