'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, File, Twitter, Send, Link2, Check, Image, Download, ExternalLink } from 'lucide-react';
import { Trans } from '@/components/Trans';
import { useTranslation } from '@/lib/translator';
import { AudioPlayer } from '@/components/ui/AudioPlayer';
import manuscriptCatalog from '@/data/manuscriptCatalog.json';

interface DownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DownloadModal = ({ isOpen, onClose }: DownloadModalProps) => {
  const [copied, setCopied] = React.useState(false);
  const { locale, t } = useTranslation();

  // Language-specific files
  const getInfographicPath = () => {
    const infographicMap: { [key: string]: string } = {
      'en': '/docs/infografic-EN.png',
      'es': '/docs/infografic-ES.png', 
      'pt': '/docs/infografic-PT.png',
      'cl': '/docs/infografic-ES.png' // Use Spanish for Chilean
    };
    return infographicMap[locale] || infographicMap['en'];
  };

  const getAudioFiles = () => {
    return [
      {
        name: locale === 'pt' ? 'BRICS, Bitcoin e o Futuro do Dólar' : 
              locale === 'es' || locale === 'cl' ? 'Regulación de stablecoins y refugio Bitcoin' :
              'Global Crypto Use Drives Stablecoin Rules',
        path: '/docs/audio/BRICS,_Bitcoin_e_o_Futuro_do_Dólar.m4a',
        lang: 'PT'
      },
      {
        name: 'Global Crypto Use Drives Stablecoin Rules',
        path: '/docs/audio/Global_Crypto_Use_Drives_Stablecoin_Rules.m4a',
        lang: 'EN'
      },
      {
        name: locale === 'es' || locale === 'cl' ? 'Regulación de stablecoins y refugio Bitcoin' : 'Regulation of stablecoins and Bitcoin refuge',
        path: '/docs/audio/Regulación_de_stablecoins_y_refugio_Bitcoin.m4a',
        lang: 'ES' 
      }
    ];
  };

  const handleDownload = (type: 'txt' | 'image' | 'audio', audioPath?: string) => {
    let path = '';
    
    switch (type) {
      case 'txt':
        path = '/docs/lukas_manifesto_block_927773.txt';
        break;
      case 'image':
        path = getInfographicPath();
        break;
      case 'audio':
        path = audioPath || '';
        break;
    }
    
    if (path) {
      const link = document.createElement('a');
      link.href = path;
      link.download = '';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const dateLocale = locale === 'cl' ? 'es-CL' : locale;
  const formatReleaseDate = (date: string) => new Intl.DateTimeFormat(dateLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));

  const handleShare = (platform: 'twitter' | 'telegram' | 'copy') => {
    const url = typeof window !== 'undefined' ? window.location.origin : 'https://lukas.lat';
    const text = t('download.share_message');
    
    if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
    } else if (platform === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank');
    } else if (platform === 'copy') {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          
          {/* Modal */}
          <motion.div
            className="fixed left-4 right-4 top-4 sm:top-1/2 sm:-translate-y-1/2 z-50 max-w-lg max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)] overflow-y-auto mx-auto"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            <div className="bg-background border border-border rounded-2xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h2 className="text-lg font-semibold">
                  <Trans i18nKey="download.title" fallback="Download" />
                </h2>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-accent/60 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-3 sm:p-4 space-y-3 sm:space-y-4 max-h-[60vh] sm:max-h-none overflow-y-auto">
                {/* Foundational edition and versioned manuscript upgrades */}
                <section className="space-y-4" aria-labelledby="manuscript-downloads-title">
                  <div className="space-y-1.5">
                    <h3 id="manuscript-downloads-title" className="text-sm text-muted-foreground font-medium">
                      <Trans i18nKey="download.documents" fallback="Documents" />
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      <Trans i18nKey="download.upgrades_description" fallback="The original edition stays available alongside each later technical revision." />
                    </p>
                  </div>

                  <div className="rounded-xl border border-primary/30 bg-primary/[0.04] p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-full bg-red-500/10">
                        <FileText className="w-5 h-5 text-red-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">
                            <Trans i18nKey="download.foundation" fallback="Foundational whitepaper" />
                          </span>
                          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            v{manuscriptCatalog.foundational.version}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <Trans i18nKey="download.foundation_description" fallback="The original LUKAS whitepaper and foundational edition." />
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <span className="text-xs text-muted-foreground">
                            PDF <span aria-hidden="true">·</span> {formatReleaseDate(manuscriptCatalog.foundational.asOf)}
                          </span>
                          <div className="flex items-center gap-3">
                            <a
                              href={manuscriptCatalog.foundational.pdf}
                              download
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <Trans i18nKey="download.download_pdf" fallback="Download PDF" />
                            </a>
                            <a
                              href={manuscriptCatalog.foundational.githubPdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${t('download.view_on_github')} v${manuscriptCatalog.foundational.version}`}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline"><Trans i18nKey="download.view_on_github" fallback="View on GitHub" /></span>
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {manuscriptCatalog.upgrades.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground font-medium">
                        <Trans i18nKey="download.upgrades" fallback="Manuscript upgrades" />
                      </p>
                      <div className="space-y-2">
                        {manuscriptCatalog.upgrades.map((release, index) => (
                          <div
                            key={release.version}
                            className="flex items-center gap-3 rounded-xl border border-border bg-accent/20 p-3"
                          >
                            <div className="p-2 rounded-full bg-sky-500/10">
                              <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium">v{release.version}</span>
                                {index === 0 && (
                                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                                    <Trans i18nKey="download.latest" fallback="Latest" />
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                <Trans i18nKey="download.research_draft" fallback="Technical research draft" />
                                <span aria-hidden="true"> · </span>
                                <time dateTime={release.asOf}>{formatReleaseDate(release.asOf)}</time>
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <a
                                href={release.pdf}
                                download
                                aria-label={`${t('download.download_pdf')} v${release.version}`}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                              >
                                <Download className="w-4 h-4" />
                                <span className="hidden sm:inline"><Trans i18nKey="download.download_pdf" fallback="Download PDF" /></span>
                              </a>
                              <a
                                href={release.githubPdf}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${t('download.view_on_github')} v${release.version}`}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                              >
                                <ExternalLink className="w-4 h-4" />
                                <span className="hidden sm:inline"><Trans i18nKey="download.view_on_github" fallback="View on GitHub" /></span>
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-border pt-3">
                    <a
                      href={manuscriptCatalog.githubHistory}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <Trans i18nKey="download.version_history" fallback="Browse all versions on GitHub" />
                    </a>
                  </div>
                </section>

                {/* Manifesto download */}
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground font-medium">
                    <Trans i18nKey="download.manifesto_section" fallback="Manifesto" />
                  </p>
                  <button
                    onClick={() => handleDownload('txt')}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-border bg-accent/30 hover:bg-accent/60 transition-colors group"
                  >
                    <div className="p-2 rounded-full bg-emerald-500/10 group-hover:bg-emerald-500/20 transition-colors">
                      <File className="w-4 h-4 text-emerald-500" />
                    </div>
                    <span className="flex-1 text-left text-sm font-medium">
                      <Trans i18nKey="download.manifesto" fallback="Manifesto" />
                    </span>
                    <span className="text-xs text-muted-foreground">TXT</span>
                  </button>
                </div>

                {/* Infographic Download Option */}
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground font-medium">
                    <Trans i18nKey="download.infographic" fallback="Infographic" />
                  </p>
                  <button
                    onClick={() => handleDownload('image')}
                    className="w-full flex items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-xl border border-border bg-accent/30 hover:bg-accent/60 transition-colors group"
                  >
                    <div className="p-1.5 sm:p-2 rounded-full bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
                      <Image className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" />
                    </div>
                    <div className="flex-1 text-left">
                      <span className="text-xs sm:text-sm font-medium block">
                        <Trans i18nKey="download.infographic_title" fallback="LUKAS Infographic" />
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {locale === 'en' ? 'English' : locale === 'es' || locale === 'cl' ? 'Español' : locale === 'pt' ? 'Português' : 'English'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Audio Options */}
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground font-medium">
                    <Trans i18nKey="download.audio" fallback="Audio Content" />
                  </p>
                  <AudioPlayer 
                    tracks={getAudioFiles()} 
                    onDownload={(audioPath) => handleDownload('audio', audioPath)}
                  />
                </div>

                {/* Divider */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground">
                    <Trans i18nKey="download.or_share" fallback="or share" />
                  </span>
                  <div className="flex-1 h-px bg-border" />
                </div>

                {/* Share Options */}
                <div className="flex justify-center gap-2 sm:gap-3">
                  <button
                    onClick={() => handleShare('twitter')}
                    className="p-2 sm:p-3 rounded-full border border-border bg-accent/30 hover:bg-[#1DA1F2]/20 hover:border-[#1DA1F2]/50 transition-colors group"
                    title="Share on X"
                  >
                    <Twitter className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground group-hover:text-[#1DA1F2] transition-colors" />
                  </button>
                  
                  <button
                    onClick={() => handleShare('telegram')}
                    className="p-2 sm:p-3 rounded-full border border-border bg-accent/30 hover:bg-[#0088cc]/20 hover:border-[#0088cc]/50 transition-colors group"
                    title="Share on Telegram"
                  >
                    <Send className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground group-hover:text-[#0088cc] transition-colors" />
                  </button>
                  
                  <button
                    onClick={() => handleShare('copy')}
                    className="p-2 sm:p-3 rounded-full border border-border bg-accent/30 hover:bg-accent/60 transition-colors group"
                    title="Copy link"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500" />
                    ) : (
                      <Link2 className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default DownloadModal;
