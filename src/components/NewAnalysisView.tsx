import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  EXAMPLE_TEMPLATES,
  PROJECT_TYPES,
  SUPPORTED_LANGUAGES,
  type ExampleTemplate,
} from '../data/templates';

interface NewAnalysisViewProps {
  initialTemplate?: ExampleTemplate | null;
  defaultLanguage?: string;
  defaultProjectType?: string;
  isAnalyzing: boolean;
  error: string | null;
  onAnalyze: (params: {
    projectName: string;
    projectType: string;
    language: string;
    clientRequest: string;
  }) => void;
}

export const NewAnalysisView: React.FC<NewAnalysisViewProps> = ({
  initialTemplate,
  defaultLanguage = 'English',
  defaultProjectType = 'Website',
  isAnalyzing,
  error,
  onAnalyze,
}) => {
  const [projectName, setProjectName] = useState(initialTemplate?.projectName || '');
  const [projectType, setProjectType] = useState(
    initialTemplate?.projectType || defaultProjectType
  );
  const [language, setLanguage] = useState(defaultLanguage);
  const [clientRequest, setClientRequest] = useState(initialTemplate?.clientRequest || '');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTemplate) {
      setProjectName(initialTemplate.projectName);
      setProjectType(initialTemplate.projectType);
      setClientRequest(initialTemplate.clientRequest);
      setValidationError(null);
    }
  }, [initialTemplate]);

  const handleLoadExample = (tpl: ExampleTemplate) => {
    setProjectName(tpl.projectName);
    setProjectType(tpl.projectType);
    setClientRequest(tpl.clientRequest);
    setValidationError(null);
  };

  const handleClear = () => {
    setProjectName('');
    setProjectType(defaultProjectType);
    setClientRequest('');
    setValidationError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      setValidationError('Please enter a project name.');
      return;
    }
    if (clientRequest.trim().length < 5) {
      setValidationError('Please paste a client request of at least 5 characters.');
      return;
    }
    setValidationError(null);
    onAnalyze({
      projectName: projectName.trim(),
      projectType,
      language,
      clientRequest: clientRequest.trim(),
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#1C1917]">
          Analyse your project
        </h1>
        <p className="text-sm text-[#78716C] mt-1">
          Paste a client request to identify requirements and missing details.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-6">
            <label
              htmlFor="project-name-input"
              className="block text-xs font-medium text-[#57534E] mb-1.5"
            >
              Project Name
            </label>
            <input
              id="project-name-input"
              type="text"
              maxLength={140}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Online Shopping Support System"
              className="w-full px-3 py-2 text-sm text-[#1C1917] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D] focus:border-[#A45A3D]"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="project-type-select"
              className="block text-xs font-medium text-[#57534E] mb-1.5"
            >
              Project Type
            </label>
            <select
              id="project-type-select"
              value={projectType}
              onChange={(e) => setProjectType(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#1C1917] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D] focus:border-[#A45A3D]"
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="output-language-select"
              className="block text-xs font-medium text-[#57534E] mb-1.5"
            >
              Output Language
            </label>
            <select
              id="output-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#1C1917] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D] focus:border-[#A45A3D]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="client-request-textarea" className="text-xs font-medium text-[#57534E]">
              Client Request
            </label>
            <span className="text-xs font-mono tabular-nums text-[#78716C]">
              {clientRequest.length.toLocaleString()} / 20,000
            </span>
          </div>
          <textarea
            id="client-request-textarea"
            rows={9}
            maxLength={20000}
            value={clientRequest}
            onChange={(e) => setClientRequest(e.target.value)}
            placeholder="Paste the client's message, email, or project description here..."
            className="w-full px-3.5 py-3 text-sm text-[#1C1917] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#A45A3D] focus:border-[#A45A3D] resize-y"
          />
        </div>

        {/* Example Quick-Fill Buttons matching Screenshot 1 */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs text-[#78716C] mr-1">Examples:</span>
          {EXAMPLE_TEMPLATES.slice(0, 3).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleLoadExample(tpl)}
              className="px-3 py-1 text-xs font-medium text-[#44403C] bg-[#F5F1EB] hover:bg-[#EAE3D8] border border-[#E6E0D6] rounded-md transition-colors whitespace-nowrap"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        {(validationError || error) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{validationError || error}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-[#EEE9E1]">
          <button
            type="button"
            onClick={handleClear}
            disabled={isAnalyzing}
            className="px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            Clear
          </button>

          <button
            type="submit"
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analysing Requirements...
              </>
            ) : (
              'Analyse Requirements'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
