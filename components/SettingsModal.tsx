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
import { testApiConnection } from '../services/geminiService';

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
      await testApiConnection(effectiveKey, modelName, language);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <h2 id="settings-modal-title" className="text-lg font-bold text-slate-900">
            {translations.settingsTitle}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            aria-label={translations.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex px-6 pt-4 gap-2">
          <button
            onClick={() => {
              setActiveTab('api');
              setStatusMsg(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'api'
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            {translations.apiSettingsTab}
          </button>
          <button
            onClick={() => {
              setActiveTab('backup');
              setStatusMsg(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Database className="h-4 w-4" />
            {translations.dataBackupTab}
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {activeTab === 'api' ? (
            <>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {translations.apiKeyLabel}
                </label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={translations.apiKeyPlaceholder}
                    className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Toggle API Key visibility"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  {hasEnvKey ? translations.apiKeyEnvHint : translations.apiKeyLocalHint}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {translations.modelLabel}
                </label>
                <select
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm transition"
                >
                  {AVAILABLE_GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
                >
                  {translations.getApiKeyLink}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {apiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {translations.clearApiKey}
                  </button>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={isTesting}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  {isTesting ? translations.testingConnection : translations.testConnection}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
                >
                  {translations.saveSettings}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
                {translations.backupHint}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 transition cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  {translations.exportBackup}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  {translations.importBackup}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleFileImport}
                />
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`flex items-start gap-2.5 p-3.5 rounded-xl text-sm ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
              role="status"
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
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
