import React, { useState, useCallback } from 'react';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { UnidentifiedPhotoUpload } from '../components/photo-analysis/UnidentifiedPhotoUpload';
import { PhotoAnalysisResults } from '../components/photo-analysis/PhotoAnalysisResults';
import { analyzeUnidentifiedPhoto, buildFamilyTreeContext } from '../services/photoAnalysis';
import { getApiKey, setApiKey, clearApiKey } from '../services/photoAnalysis/config';
import { PhotoAnalysisResult } from '../types/photoAnalysis';
import { Button } from '../components/common';

export function PhotoAnalysisPage() {
  const { state } = useFamilyTree();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<PhotoAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [hasApiKey, setHasApiKey] = useState(() => !!getApiKey());
  const [showKeyInput, setShowKeyInput] = useState(false);

  const handleSaveApiKey = useCallback(() => {
    const trimmed = apiKeyInput.trim();
    if (trimmed) {
      setApiKey(trimmed);
      setHasApiKey(true);
      setApiKeyInput('');
      setShowKeyInput(false);
      setError(null);
    }
  }, [apiKeyInput]);

  const handleClearApiKey = useCallback(() => {
    clearApiKey();
    setHasApiKey(false);
    setApiKeyInput('');
  }, []);

  const handleUpload = useCallback(
    async (data: {
      photoData: string;
      fileName: string;
      mimeType: string;
      contextHints: {
        estimatedYear?: number;
        possibleLocation?: string;
        notes?: string;
      };
    }) => {
      if (!getApiKey()) {
        setError('Please enter your Anthropic API key before analyzing photos.');
        setShowKeyInput(true);
        return;
      }

      setIsAnalyzing(true);
      setError(null);
      setResult(null);

      const persons = Array.from(state.persons.values());
      const familyTreeContext = buildFamilyTreeContext(persons, state.relationships);

      const response = await analyzeUnidentifiedPhoto({
        photoData: data.photoData,
        fileName: data.fileName,
        contextHints: {
          estimatedYear: data.contextHints.estimatedYear,
          possibleLocation: data.contextHints.possibleLocation,
        },
        familyTreeContext,
      });

      setIsAnalyzing(false);

      if (response.success && response.result) {
        setResult(response.result);
      } else {
        setError(response.error || 'Analysis failed. Please try again.');
      }
    },
    [state.persons, state.relationships]
  );

  const handleNewAnalysis = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Photo Analysis</h1>
            <p className="text-sm text-gray-500 mt-1">
              Upload an unidentified photo to analyze visual features and find potential family connections.
            </p>
          </div>
        </div>

        {/* API Key Configuration */}
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${hasApiKey ? 'bg-green-500' : 'bg-red-400'}`}
              />
              <span className="text-sm text-gray-600">
                {hasApiKey ? 'API key configured' : 'API key required'}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (hasApiKey) {
                  handleClearApiKey();
                } else {
                  setShowKeyInput(!showKeyInput);
                }
              }}
            >
              {hasApiKey ? 'Remove Key' : showKeyInput ? 'Cancel' : 'Set API Key'}
            </Button>
          </div>

          {showKeyInput && !hasApiKey && (
            <div className="mt-3 flex gap-2">
              <input
                type="password"
                placeholder="sk-ant-..."
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveApiKey()}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <Button size="sm" onClick={handleSaveApiKey}>
                Save
              </Button>
            </div>
          )}

          {!hasApiKey && (
            <p className="mt-2 text-xs text-gray-500">
              Your key is stored locally in your browser and sent directly to the Anthropic API. It is never stored on any server.
            </p>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="text-sm text-red-800">
                <p className="font-medium">Analysis Error</p>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        {result ? (
          <PhotoAnalysisResults
            result={result}
            onNewAnalysis={handleNewAnalysis}
          />
        ) : (
          <UnidentifiedPhotoUpload
            onUpload={handleUpload}
            isAnalyzing={isAnalyzing}
          />
        )}
      </div>
    </div>
  );
}

export default PhotoAnalysisPage;
