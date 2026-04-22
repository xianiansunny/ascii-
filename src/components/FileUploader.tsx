import React, { useCallback, useState } from 'react';
import { UploadCloud, FileType2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface FileUploaderProps {
  onFileLoaded: (filename: string, content: string) => void;
  className?: string;
}

export function FileUploader({ onFileLoaded, className }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        processFile(files[0]);
      }
    },
    [] // eslint-disable-next-line react-hooks/exhaustive-deps
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        processFile(files[0]);
      }
    },
    [] // eslint-disable-next-line react-hooks/exhaustive-deps
  );

  const processFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.dxf')) {
      alert('请上传有效的 .dxf 文件');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      onFileLoaded(file.name, text);
    };
    reader.readAsText(file);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-colors',
        isDragging
          ? 'border-indigo-500 bg-indigo-500/10'
          : 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800',
        className
      )}
    >
      <div className="flex flex-col items-center justify-center pt-5 pb-6 text-zinc-400">
        <UploadCloud className="w-12 h-12 mb-4 text-zinc-500" />
        <p className="mb-2 text-sm">
          <span className="font-semibold text-indigo-400">点击上传</span> 或将文件拖入此区域
        </p>
        <p className="text-xs text-zinc-500">AutoCAD DXF 文件 (.dxf)</p>
      </div>
      <input
        id="dropzone-file"
        type="file"
        className="hidden"
        accept=".dxf"
        onChange={handleFileInput}
      />
      <label
        htmlFor="dropzone-file"
        className="absolute inset-0 cursor-pointer w-full h-full"
      ></label>
    </div>
  );
}
