'use client';

import React, { useState, useEffect, useRef } from 'react';
import { BotanicalLeafMotif } from '../motifs/SanctuaryMotifs';
import { useLanguage } from '@/context/LanguageContext';

interface BreathCyclePhase {
  name: 'inhale' | 'hold' | 'exhale';
  label: string;
  duration: number;
  prompt: string;
  scale: string;
  opacity: string;
}

interface BreathingPattern {
  id: string;
  title: string;
  subtitle: string;
  phases: BreathCyclePhase[];
}

export const BreathingGuide: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t } = useLanguage();
  const [selectedPatternId, setSelectedPatternId] = useState<string>('gentle');
  const [isActive, setIsActive] = useState<boolean>(false);
  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const [announcement, setAnnouncement] = useState<string>('');
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const b = t.breathing;

  const BREATHING_PATTERNS: BreathingPattern[] = [
    {
      id: 'gentle',
      title: b.patterns.gentle.title,
      subtitle: b.patterns.gentle.subtitle,
      phases: [
        { name: 'inhale', label: b.patterns.gentle.inhaleLabel, duration: 4, prompt: b.patterns.gentle.inhalePrompt, scale: 'scale-110', opacity: 'opacity-90' },
        { name: 'hold', label: b.patterns.gentle.holdLabel, duration: 4, prompt: b.patterns.gentle.holdPrompt, scale: 'scale-110', opacity: 'opacity-100' },
        { name: 'exhale', label: b.patterns.gentle.exhaleLabel, duration: 6, prompt: b.patterns.gentle.exhalePrompt, scale: 'scale-75', opacity: 'opacity-50' },
      ],
    },
    {
      id: 'relaxation',
      title: b.patterns.relaxation.title,
      subtitle: b.patterns.relaxation.subtitle,
      phases: [
        { name: 'inhale', label: b.patterns.relaxation.inhaleLabel, duration: 4, prompt: b.patterns.relaxation.inhalePrompt, scale: 'scale-115', opacity: 'opacity-90' },
        { name: 'hold', label: b.patterns.relaxation.holdLabel, duration: 7, prompt: b.patterns.relaxation.holdPrompt, scale: 'scale-115', opacity: 'opacity-100' },
        { name: 'exhale', label: b.patterns.relaxation.exhaleLabel, duration: 8, prompt: b.patterns.relaxation.exhalePrompt, scale: 'scale-70', opacity: 'opacity-45' },
      ],
    },
    {
      id: 'equal',
      title: b.patterns.equal.title,
      subtitle: b.patterns.equal.subtitle,
      phases: [
        { name: 'inhale', label: b.patterns.equal.inhaleLabel, duration: 4, prompt: b.patterns.equal.inhalePrompt, scale: 'scale-110', opacity: 'opacity-85' },
        { name: 'exhale', label: b.patterns.equal.exhaleLabel, duration: 4, prompt: b.patterns.equal.exhalePrompt, scale: 'scale-80', opacity: 'opacity-55' },
      ],
    },
  ];

  const pattern = BREATHING_PATTERNS.find((p) => p.id === selectedPatternId) || BREATHING_PATTERNS[0];
  const currentPhase = pattern.phases[phaseIndex] || pattern.phases[0];
  const phaseCount = pattern.phases.length;
  const nextPhaseIndex = (phaseIndex + 1) % phaseCount;
  const nextPhaseLabel = pattern.phases[nextPhaseIndex].label;

  useEffect(() => {
    if (!isActive) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    const durationMs = currentPhase.duration * 1000;
    timerRef.current = setTimeout(() => {
      setPhaseIndex(nextPhaseIndex);
      setAnnouncement(nextPhaseLabel);
    }, durationMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isActive, currentPhase.duration, nextPhaseIndex, nextPhaseLabel]);

  const handlePatternChange = (newPatternId: string) => {
    setSelectedPatternId(newPatternId);
    setPhaseIndex(0);
  };

  const togglePlay = () => {
    setAnnouncement(isActive ? b.pauseBtn : currentPhase.label);
    setIsActive(!isActive);
  };

  const resetCycle = () => {
    setIsActive(false);
    setPhaseIndex(0);
  };

  return (
    <section
      aria-label={b.ariaLabel}
      className={`relative overflow-hidden rounded-2xl border border-sage-soft/50 bg-gradient-to-b from-cream via-sand/70 to-cream p-6 sm:p-8 text-foreground shadow-xs ${className}`}
    >
      {/* Decorative Botanical Motif */}
      <div className="absolute -top-4 -right-4 pointer-events-none opacity-25 text-sage">
        <BotanicalLeafMotif size={130} />
      </div>

      {/* Header */}
      <div className="relative z-10 max-w-xl mx-auto text-center mb-6">
        <span className="inline-block text-xs uppercase tracking-widest font-medium text-gold-deep mb-2">
          {b.eyebrow}
        </span>
        <h3 className="font-serif text-2xl sm:text-3xl text-sage font-normal tracking-tight">
          {b.title}
        </h3>
        <p className="text-sm text-muted mt-2 font-normal leading-relaxed">
          {b.subtitle}
        </p>
      </div>

      {/* Rhythm Switcher (Pace selector) */}
      <div
        role="group"
        aria-label={b.groupAria}
        className="relative z-10 flex flex-wrap justify-center gap-2 max-w-md mx-auto mb-8"
      >
        {BREATHING_PATTERNS.map((p) => {
          const isSelected = p.id === pattern.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePatternChange(p.id)}
              aria-pressed={isSelected}
              className={`text-xs min-h-[40px] px-3.5 py-1.5 rounded-full transition-all duration-300 font-medium ${
                isSelected
                  ? 'btn-primary shadow-xs'
                  : 'bg-cream text-muted hover:bg-sage-tint border border-sage-soft/50'
              }`}
            >
              <span>{p.title}</span>
              <span className={`ml-1.5 text-[10px] ${isSelected ? 'text-gold-deep' : 'text-muted'}`}>
                ({p.subtitle})
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Breath Ring Visualizer */}
      <div className="relative z-10 flex flex-col items-center justify-center my-4">
        <div
          className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center"
        >
          {/* Subtle Outer Halo Ring */}
          <div
            className={`absolute inset-0 rounded-full bg-gradient-to-tr from-sage-soft/20 via-gold/15 to-gold/10 blur-xl transition-all duration-[3000ms] ease-in-out ${
              isActive ? currentPhase.scale : 'scale-90 opacity-40'
            }`}
          />

          {/* Outer Boundary Ring */}
          <div className="absolute inset-4 rounded-full border border-sage-soft/50 border-dashed pointer-events-none" />

          {/* Expanding / Contracting Organic Circle */}
          <div className="relative w-36 h-36 sm:w-40 sm:h-40 flex flex-col items-center justify-center text-center p-4">
            {/* Only the background layer scales and fades; text stays at full strength for contrast */}
            <div
              aria-hidden="true"
              className={`absolute inset-0 rounded-full bg-gradient-to-br from-border via-cream to-border border border-gold/40 shadow-inner transition-all ease-in-out ${
                isActive ? `${currentPhase.scale} ${currentPhase.opacity}` : 'scale-95 opacity-80'
              }`}
              style={{
                transitionDuration: isActive ? `${currentPhase.duration}s` : '0.8s',
              }}
            />
            <p className="relative z-10 font-serif text-lg sm:text-xl text-sage-deep transition-colors duration-700 font-medium px-2">
              {isActive ? currentPhase.prompt : b.restSoftly}
            </p>
            {isActive && (
              <span className="relative z-10 text-[11px] uppercase tracking-wider text-gold-ink font-medium mt-1">
                {currentPhase.label}
              </span>
            )}
          </div>
        </div>

        {/* Status Prompt & Reassurance */}
        <div className="mt-4 text-center min-h-[28px]">
          <p className="text-xs text-muted font-normal italic">
            {isActive ? b.activeHint : b.idleHint}
          </p>
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Controls */}
      <div className="relative z-10 flex items-center justify-center gap-3 mt-6">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isActive ? b.pauseAria : b.beginAria}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full btn-primary text-sm font-medium active:scale-98 transition-all shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {isActive ? (
            <>
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" rx="1.5" />
                <rect x="14" y="4" width="4" height="16" rx="1.5" />
              </svg>
              <span>{b.pauseBtn}</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z" />
              </svg>
              <span>{b.beginBtn}</span>
            </>
          )}
        </button>

        {isActive && (
          <button
            type="button"
            onClick={resetCycle}
            aria-label={b.resetAria}
            className="text-xs px-3 py-2 text-muted hover:text-foreground underline underline-offset-4 transition-colors"
          >
            {b.resetBtn}
          </button>
        )}
      </div>
    </section>
  );
};
