export interface AIConfig {
  useCustom: boolean;
  apiKey: string;
  baseURL: string;
  model: string;
}

export const defaultAIConfig: AIConfig = {
  useCustom: true,
  apiKey: '',
  baseURL: 'https://api.nuwaflux.com/v1',
  model: 'gemini-3-flash-preview',
};

export function getAIConfig(): AIConfig {
  try {
    const saved = localStorage.getItem('dxf_aiconfig');
    if (saved) return { ...defaultAIConfig, ...JSON.parse(saved) };
  } catch (e) {
    // Ignore schema errors
  }
  return defaultAIConfig;
}

export function saveAIConfig(config: AIConfig) {
  localStorage.setItem('dxf_aiconfig', JSON.stringify(config));
}
