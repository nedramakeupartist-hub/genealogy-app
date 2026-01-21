import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';

export type TextSize = 'normal' | 'large' | 'extra-large';

export interface AccessibilitySettings {
  textSize: TextSize;
  highContrast: boolean;
  reduceMotion: boolean;
}

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  setTextSize: (size: TextSize) => void;
  setHighContrast: (enabled: boolean) => void;
  setReduceMotion: (enabled: boolean) => void;
  getTextSizeClass: (base: string) => string;
  getButtonSizeClass: (base: 'sm' | 'md' | 'lg') => string;
}

const defaultSettings: AccessibilitySettings = {
  textSize: 'normal',
  highContrast: false,
  reduceMotion: false,
};

const STORAGE_KEY = 'genealogy-accessibility-settings';

// Text size scaling map
const TEXT_SIZE_MAP: Record<TextSize, Record<string, string>> = {
  normal: {
    'text-xs': 'text-xs',
    'text-sm': 'text-sm',
    'text-base': 'text-base',
    'text-lg': 'text-lg',
    'text-xl': 'text-xl',
  },
  large: {
    'text-xs': 'text-sm',
    'text-sm': 'text-base',
    'text-base': 'text-lg',
    'text-lg': 'text-xl',
    'text-xl': 'text-2xl',
  },
  'extra-large': {
    'text-xs': 'text-base',
    'text-sm': 'text-lg',
    'text-base': 'text-xl',
    'text-lg': 'text-2xl',
    'text-xl': 'text-3xl',
  },
};

// Button padding scaling map
const BUTTON_SIZE_MAP: Record<TextSize, Record<string, string>> = {
  normal: {
    sm: 'px-3 py-1.5 text-sm min-h-[32px]',
    md: 'px-4 py-2 text-base min-h-[40px]',
    lg: 'px-6 py-3 text-lg min-h-[48px]',
  },
  large: {
    sm: 'px-4 py-2 text-base min-h-[40px]',
    md: 'px-5 py-2.5 text-lg min-h-[48px]',
    lg: 'px-7 py-3.5 text-xl min-h-[56px]',
  },
  'extra-large': {
    sm: 'px-5 py-2.5 text-lg min-h-[48px]',
    md: 'px-6 py-3 text-xl min-h-[56px]',
    lg: 'px-8 py-4 text-2xl min-h-[64px]',
  },
};

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(() => {
    // Load from localStorage on initial render
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          return { ...defaultSettings, ...JSON.parse(stored) };
        }
      } catch {
        // Ignore parse errors
      }
    }
    return defaultSettings;
  });

  // Persist settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  // Apply document-level attributes for CSS targeting
  useEffect(() => {
    document.documentElement.setAttribute('data-text-size', settings.textSize);
    document.documentElement.setAttribute('data-high-contrast', String(settings.highContrast));
    document.documentElement.setAttribute('data-reduce-motion', String(settings.reduceMotion));
  }, [settings]);

  // Detect system preferences on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const contrastQuery = window.matchMedia('(prefers-contrast: more)');

      // Only apply system preferences if user hasn't explicitly set them
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) {
        setSettings(prev => ({
          ...prev,
          reduceMotion: motionQuery.matches,
          highContrast: contrastQuery.matches,
        }));
      }
    }
  }, []);

  const setTextSize = useCallback((size: TextSize) => {
    setSettings(prev => ({ ...prev, textSize: size }));
  }, []);

  const setHighContrast = useCallback((enabled: boolean) => {
    setSettings(prev => ({ ...prev, highContrast: enabled }));
  }, []);

  const setReduceMotion = useCallback((enabled: boolean) => {
    setSettings(prev => ({ ...prev, reduceMotion: enabled }));
  }, []);

  const getTextSizeClass = useCallback((base: string): string => {
    return TEXT_SIZE_MAP[settings.textSize][base] || base;
  }, [settings.textSize]);

  const getButtonSizeClass = useCallback((base: 'sm' | 'md' | 'lg'): string => {
    return BUTTON_SIZE_MAP[settings.textSize][base];
  }, [settings.textSize]);

  const value: AccessibilityContextValue = {
    settings,
    setTextSize,
    setHighContrast,
    setReduceMotion,
    getTextSizeClass,
    getButtonSizeClass,
  };

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error('useAccessibility must be used within an AccessibilityProvider');
  }
  return context;
}
