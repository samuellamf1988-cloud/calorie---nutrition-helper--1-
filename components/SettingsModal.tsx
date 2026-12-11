// components/SettingsModal.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  KeyRound,
  Database,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  ExternalLink,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AVAILABLE_GEMINI_MODELS } from '../constants';
import {
  getEffectiveApiKey,
  loadApiSettings,
  saveApiSettings,
} from '../services/storageService';
import { getAiClient } from '../services/aiClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsChanged: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onSettingsChanged,
  onExportBackup,
  onImportBackup,
}) => {
  const { translations, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'api' | 'backup'>('api');
  const [apiKey, setApiKey] = useState('');
  const [modelName, setModelName] = useState<string>(AVAILABLE_GEMINI_MODELS[0].id);
  const [showKey, setShowKey] = useState(false);
  const [hasEnvKey, setHasEnvKey] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const saved = loadApiSettings();
      setApiKey(saved.apiKey);
      setModelName(saved.modelName);
      setHasEnvKey(Boolean((import.meta.env.VITE_GEMINI_API_KEY || '').trim()));
      setStatusMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    saveApiSettings({ apiKey, modelName });
    onSettingsChanged();
    setStatusMsg({ type: 'success', text: translations.settingsSaved });
  };

  const handleClearKey = () => {
    setApiKey('');
    saveApiSettings({ apiKey: '', modelName });
    onSettingsChanged();
    setStatusMsg({ type: 'success', text: translations.settingsSaved });
  };

  const handleTest = async () => {
    setIsTesting(true);
    setStatusMsg(null);
    try {
      const effectiveKey = apiKey.trim() || getEffectiveApiKey().apiKey;
      await getAiClient().testConnection(effectiveKey, modelName, language);
      setStatusMsg({ type: 'success', text: translations.connectionSuccess });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportBackup(String(reader.result || ''));
        setStatusMsg({ type: 'success', text: translations.importSuccess });
      } catch {
        setStatusMsg({ type: 'error', text: translations.importError });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto bg-[#2D231E]/50 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sm:my-auto bg-[#FFFDF9] border border-[#E8EAEE] rounded-t-[30px] sm:rounded-[30px] shadow-2xl w-full max-w-lg overflow-hidden animate-bottom-sheet sm:animate-editorial-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E8EAEE]">
          <div>
            <p className="editorial-eyebrow text-[#8D897F]">PREFERENCES</p>
            <h2 id="settings-modal-title" className="font-editorial text-xl font-bold text-[#2D231E]">
              {translations.settingsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#7A776E] hover:bg-[#EFEFF4] hover:text-[#2D231E] transition cursor-pointer"
            aria-label={translations.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EFEFF4] border border-[#E6E8EE] rounded-full">
            <button
              type="button"
              onClick={() => {
                setActiveTab('api');
                setStatusMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                activeTab === 'api'
                  ? 'bg-[#E06D44] text-[#F9F6EE] shadow-xs'
                  : 'text-[#595B55] hover:text-[#2D231E]'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {translations.apiSettingsTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('backup');
                setStatusMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                activeTab === 'backup'
                  ? 'bg-[#E06D44] text-[#F9F6EE] shadow-xs'
                  : 'text-[#595B55] hover:text-[#2D231E]'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {translations.dataBackupTab}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {activeTab === 'api' ? (
            <>
              <div>
                <label htmlFor="geminiApiKey" className="block text-xs font-bold uppercase tracking-wider text-[#4B504B] mb-1.5">
                  {translations.apiKeyLabel}
                </label>
                <div className="relative">
                  <input
                    id="geminiApiKey"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={translations.apiKeyPlaceholder}
                    className="w-full pl-4 pr-11 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-white focus:border-[#E06D44] focus:ring-2 focus:ring-[#E06D44]/12 outline-none text-sm font-mono text-[#2D231E] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8D897F] hover:text-[#2D231E] cursor-pointer"
                    aria-label="Toggle visibility"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-[#7A776E] mt-2 leading-relaxed">
                  {hasEnvKey ? translations.apiKeyEnvHint : translations.apiKeyLocalHint}
                </p>
              </div>

              <div>
                <label htmlFor="geminiModel" className="block text-xs font-bold uppercase tracking-wider text-[#4B504B] mb-1.5">
                  {translations.modelLabel}
                </label>
                <select
                  id="geminiModel"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-white focus:border-[#E06D44] outline-none text-sm font-medium text-[#2D231E]"
                >
                  {AVAILABLE_GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E06D44] hover:text-[#2D231E] transition"
              >
                {translations.getApiKeyLink}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#E06D44] text-[#F9F6EE] text-xs font-bold hover:bg-[#CC5C35] transition cursor-pointer"
                >
                  {translations.saveSettings}
                </button>
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={isTesting}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#EFEFF4] text-[#2D231E] text-xs font-bold hover:bg-[#E5E7EE] disabled:opacity-50 transition cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#D4663A]" />
                  {isTesting ? translations.testingConnection : translations.testConnection}
                </button>
                {apiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="p-2.5 rounded-full border border-[#F0D6D3] text-[#B23D32] hover:bg-[#FBEAE8] transition cursor-pointer"
                    title={translations.clearApiKey}
                    aria-label={translations.clearApiKey}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[#6E6C64] leading-relaxed bg-[#F7F8FA] border border-[#E8EAEE] p-4 rounded-2xl">
                {translations.backupHint}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#E06D44] text-[#F9F6EE] text-xs font-bold hover:bg-[#CC5C35] transition cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  {translations.exportBackup}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#EFEFF4] text-[#2D231E] text-xs font-bold hover:bg-[#E5E7EE] transition cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  {translations.importBackup}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`flex items-start gap-2 p-3.5 rounded-2xl text-xs font-semibold ${
                statusMsg.type === 'success'
                  ? 'bg-[#E6F1EA] text-[#1F5E47] border border-[#F5D6C6]'
                  : 'bg-[#FBEAE8] text-[#9E3228] border border-[#F0CFCB]'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
