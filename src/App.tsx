/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { Send, Sparkles, Terminal, Loader2, AlertCircle, Settings, X, Cpu, Zap, ShieldCheck, Globe, Monitor, RefreshCw } from 'lucide-react';

// Initialize Gemini API
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const CLOUD_MODELS = [
  { id: 'auto', name: 'Auto (Best Free)', icon: Sparkles, description: 'Automatically routes to the best model based on prompt complexity.', provider: 'cloud' },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash', icon: Zap, description: 'Fast and efficient for quick tasks and simple queries.', provider: 'cloud' },
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', icon: Cpu, description: 'Advanced reasoning for complex tasks and deep analysis.', provider: 'cloud' },
];

interface OllamaModel {
  name: string;
  model: string;
  details: {
    family: string;
    parameter_size: string;
  };
}

export default function App() {
  const [input, setInput] = useState('');
  const [response, setResponse] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState('auto');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeModel, setActiveModel] = useState<string | null>(null);
  
  // Ollama State
  const [ollamaModels, setOllamaModels] = useState<any[]>([]);
  const [isFetchingOllama, setIsFetchingOllama] = useState(false);
  const [ollamaError, setOllamaError] = useState<string | null>(null);

  const fetchOllamaModels = async () => {
    setIsFetchingOllama(true);
    setOllamaError(null);
    try {
      const res = await fetch('http://localhost:11434/api/tags');
      if (!res.ok) throw new Error('Ollama not responding');
      const data = await res.json();
      const models = data.models.map((m: OllamaModel) => ({
        id: `ollama-${m.name}`,
        name: m.name,
        icon: Monitor,
        description: `Local model: ${m.details.family} (${m.details.parameter_size})`,
        provider: 'local',
        rawName: m.name
      }));
      setOllamaModels(models);
    } catch (err) {
      console.warn('Ollama fetch failed:', err);
      setOllamaError('Could not connect to local Ollama. Ensure it is running and OLLAMA_ORIGINS is set.');
    } finally {
      setIsFetchingOllama(false);
    }
  };

  useEffect(() => {
    fetchOllamaModels();
  }, []);

  const allModels = useMemo(() => [...CLOUD_MODELS, ...ollamaModels], [ollamaModels]);

  const currentModel = useMemo(() => 
    allModels.find(m => m.id === selectedModelId) || allModels[0], 
    [selectedModelId, allModels]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setIsLoading(true);
    setError(null);
    setResponse(null);

    try {
      let modelToUse = selectedModelId;
      
      // Auto Routing Logic
      if (selectedModelId === 'auto') {
        const isComplex = input.length > 500 || 
                          /\b(analyze|complex|deep|detailed|reasoning|code|explain)\b/i.test(input);
        modelToUse = isComplex ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview';
      }
      
      setActiveModel(modelToUse);

      // Check if it's an Ollama model
      if (modelToUse.startsWith('ollama-')) {
        const ollamaName = modelToUse.replace('ollama-', '');
        const res = await fetch('http://localhost:11434/api/generate', {
          method: 'POST',
          body: JSON.stringify({
            model: ollamaName,
            prompt: input,
            stream: false
          }),
        });
        
        if (!res.ok) throw new Error('Local Ollama request failed');
        const data = await res.json();
        setResponse(data.response);
      } else {
        // Cloud Gemini Logic
        const result = await genAI.models.generateContent({
          model: modelToUse,
          contents: [{ parts: [{ text: input }] }],
          config: {
            systemInstruction: "You are a highly capable AI assistant. Provide clear, concise, and helpful responses."
          }
        });
        setResponse(result.text || "No response received.");
      }
    } catch (err) {
      console.error("AI Processing Error:", err);
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* Background Glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-indigo-500/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-emerald-500/5 blur-[120px] rounded-full" />
      </div>

      <div className="relative max-w-3xl mx-auto px-6 py-12 md:py-24">
        {/* Header */}
        <header className="mb-12 flex justify-between items-start">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Terminal size={20} className="text-white" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">AI Nexus</h1>
            </div>
            <p className="text-zinc-400 text-lg max-w-xl">
              Next-gen intelligence router. Cloud & Local.
            </p>
          </div>
          
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 bg-zinc-900 border border-zinc-800 rounded-xl hover:bg-zinc-800 transition-colors text-zinc-400 hover:text-white"
          >
            <Settings size={20} />
          </button>
        </header>

        {/* Model Selector Bar */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {allModels.map((model) => (
            <button
              key={model.id}
              onClick={() => setSelectedModelId(model.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm whitespace-nowrap transition-all ${
                selectedModelId === model.id 
                  ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400' 
                  : 'bg-zinc-900/50 border-zinc-800 text-zinc-500 hover:border-zinc-700'
              }`}
            >
              <model.icon size={14} />
              {model.name}
              {model.provider === 'local' && <span className="text-[8px] bg-zinc-800 px-1 rounded">LOCAL</span>}
            </button>
          ))}
        </div>

        {/* Form Section */}
        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 shadow-xl backdrop-blur-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <textarea
                id="user-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask ${currentModel.name}...`}
                className="w-full min-h-[160px] bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all resize-none"
                disabled={isLoading}
              />
              <div className="absolute bottom-3 right-3 text-xs text-zinc-600 font-mono">
                {input.length} characters
              </div>
            </div>

            <button
              id="submit-button"
              type="submit"
              disabled={isLoading || !input.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  <span>Processing with {activeModel?.replace('ollama-', '') || 'AI'}...</span>
                </>
              ) : (
                <>
                  <Send size={18} />
                  <span>Generate Response</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Response Section */}
        <AnimatePresence mode="wait">
          {(response || error) && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-8 space-y-4"
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-zinc-500 text-xs font-bold uppercase tracking-widest">
                  {error ? (
                    <AlertCircle size={14} className="text-red-500" />
                  ) : (
                    <Sparkles size={14} className="text-indigo-400" />
                  )}
                  <span>{error ? 'Error' : 'AI Response'}</span>
                </div>
                {!error && activeModel && (
                  <div className="text-[10px] text-zinc-600 font-mono uppercase">
                    Source: {activeModel.startsWith('ollama-') ? 'Local Ollama' : 'Cloud Gemini'}
                  </div>
                )}
              </div>

              <div className={`p-6 rounded-2xl border ${
                error 
                  ? 'bg-red-500/5 border-red-500/20 text-red-200' 
                  : 'bg-zinc-900/30 border-zinc-800 text-zinc-300'
              } shadow-lg backdrop-blur-sm leading-relaxed whitespace-pre-wrap`}>
                {error || response}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Footer Info */}
        <footer className="mt-12 pt-8 border-t border-zinc-800/50 flex flex-col md:flex-row justify-between items-center gap-4 text-zinc-600 text-xs font-mono">
          <div className="flex items-center gap-4">
            <span>MODE: {selectedModelId.toUpperCase()}</span>
            <span className="w-1 h-1 bg-zinc-800 rounded-full" />
            <span>OLLAMA: {ollamaModels.length} MODELS</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
            <span>SYSTEMS OPERATIONAL</span>
          </div>
        </footer>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Settings className="text-indigo-400" size={20} />
                  <h2 className="text-xl font-bold">Settings</h2>
                </div>
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-500 hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-8 max-h-[70vh] overflow-y-auto">
                {/* Cloud Models */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                    <Globe size={14} /> Cloud Models
                  </h3>
                  <div className="grid gap-3">
                    {CLOUD_MODELS.map((model) => (
                      <button
                        key={model.id}
                        onClick={() => setSelectedModelId(model.id)}
                        className={`w-full p-4 rounded-xl border text-left transition-all ${
                          selectedModelId === model.id 
                            ? 'bg-indigo-600/10 border-indigo-600' 
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 mb-1">
                          <model.icon size={18} className={selectedModelId === model.id ? 'text-indigo-400' : 'text-zinc-500'} />
                          <span className={`font-bold ${selectedModelId === model.id ? 'text-white' : 'text-zinc-300'}`}>
                            {model.name}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          {model.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ollama Section */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                      <Monitor size={14} /> Local Ollama
                    </h3>
                    <button 
                      onClick={fetchOllamaModels}
                      disabled={isFetchingOllama}
                      className="p-1 hover:bg-zinc-800 rounded text-zinc-500 hover:text-indigo-400 transition-colors"
                      title="Refresh models"
                    >
                      <RefreshCw size={14} className={isFetchingOllama ? 'animate-spin' : ''} />
                    </button>
                  </div>
                  
                  {ollamaError ? (
                    <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl text-[10px] text-red-400 leading-relaxed">
                      {ollamaError}
                      <p className="mt-2 text-zinc-500 italic">
                        Tip: Run <code className="bg-zinc-950 px-1 rounded">OLLAMA_ORIGINS="*" ollama serve</code> to allow access.
                      </p>
                    </div>
                  ) : ollamaModels.length === 0 ? (
                    <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl text-center text-xs text-zinc-600">
                      No local models found.
                    </div>
                  ) : (
                    <div className="grid gap-3">
                      {ollamaModels.map((model) => (
                        <button
                          key={model.id}
                          onClick={() => setSelectedModelId(model.id)}
                          className={`w-full p-4 rounded-xl border text-left transition-all ${
                            selectedModelId === model.id 
                              ? 'bg-indigo-600/10 border-indigo-600' 
                              : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-center gap-3 mb-1">
                            <model.icon size={18} className={selectedModelId === model.id ? 'text-indigo-400' : 'text-zinc-500'} />
                            <span className={`font-bold ${selectedModelId === model.id ? 'text-white' : 'text-zinc-300'}`}>
                              {model.name}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 leading-relaxed">
                            {model.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 bg-zinc-950/50 border-t border-zinc-800">
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-full bg-zinc-100 hover:bg-white text-zinc-950 font-bold py-3 rounded-xl transition-all"
                >
                  Save & Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
